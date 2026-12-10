/**
 * The width and height of every picture and video in `public/`, read from the
 * files at build time and exposed as `virtual:media-sizes`: the markdown's
 * `<img>` and `<video>` get them before anything has loaded, so the page
 * keeps its place instead of jumping as each one arrives.
 *
 * Only the headers are read, by hand: PNG, GIF, JPEG and WebP say their size
 * up front, an SVG on its root, an MP4 in its video track's `tkhd` box. A file
 * this cannot read is left out, and its element loads as it did before.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { Plugin } from "vite";
import { type Size } from "../utils/mediaSize.ts";
import { readPublicFolder, type PublicEntry } from "./publicFolder.ts";

const MEDIA = /\.(png|gif|jpe?g|webp|svg|mp4)$/i;

/** The size an image or video file declares, or null. */
export function mediaSize(name: string, data: Buffer): Size | null {
  const ext = name.toLowerCase().split(".").pop();
  try {
    if (ext === "png") return data.toString("ascii", 12, 16) === "IHDR" ? [data.readUInt32BE(16), data.readUInt32BE(20)] : null;
    if (ext === "gif") return [data.readUInt16LE(6), data.readUInt16LE(8)];
    if (ext === "jpg" || ext === "jpeg") return jpegSize(data);
    if (ext === "webp") return webpSize(data);
    if (ext === "svg") return svgSize(data.toString("utf8"));
    if (ext === "mp4") return mp4Size(data);
  } catch {
    // A truncated header reads past the end: no size, as for any unknown file.
  }
  return null;
}

/** The frame's size from the first start-of-frame marker (SOF0–SOF15, not DHT, JPG or DAC). */
function jpegSize(data: Buffer): Size | null {
  let at = 2;
  while (at + 9 < data.length) {
    if (data[at] !== 0xff) return null;
    const marker = data[at + 1];
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      return [data.readUInt16BE(at + 7), data.readUInt16BE(at + 5)];
    }
    at += 2 + data.readUInt16BE(at + 2);
  }
  return null;
}

function webpSize(data: Buffer): Size | null {
  if (data.toString("ascii", 0, 4) !== "RIFF" || data.toString("ascii", 8, 12) !== "WEBP") return null;
  const chunk = data.toString("ascii", 12, 16);
  // Lossy: 14-bit sizes after the frame tag. Lossless: 14 bits each, packed. Extended: 24-bit sizes minus one.
  if (chunk === "VP8 ") return [data.readUInt16LE(26) & 0x3fff, data.readUInt16LE(28) & 0x3fff];
  if (chunk === "VP8L") {
    const bits = data.readUInt32LE(21);
    return [(bits & 0x3fff) + 1, ((bits >> 14) & 0x3fff) + 1];
  }
  if (chunk === "VP8X") return [data.readUIntLE(24, 3) + 1, data.readUIntLE(27, 3) + 1];
  return null;
}

/** `width` and `height` on the root in pixels, else the `viewBox`'s. */
function svgSize(text: string): Size | null {
  const root = text.match(/<svg\b[^>]*>/i)?.[0];
  if (!root) return null;
  const attr = (name: string) => root.match(new RegExp(`\\s${name}=["']\\s*([\\d.]+)(px)?\\s*["']`, "i"))?.[1];
  const [w, h] = [attr("width"), attr("height")].map(Number);
  if (w > 0 && h > 0) return [w, h];
  const box = root.match(/\sviewBox=["']([^"']+)["']/i)?.[1].trim().split(/[\s,]+/).map(Number);
  return box?.length === 4 && box[2] > 0 && box[3] > 0 ? [box[2], box[3]] : null;
}

/** The first track header with a picture: its last eight bytes are width and height, 16.16 fixed point. */
function mp4Size(data: Buffer): Size | null {
  for (let at = data.indexOf("tkhd"); at > 3; at = data.indexOf("tkhd", at + 4)) {
    const end = at - 4 + data.readUInt32BE(at - 4);
    if (end > data.length) return null;
    const [w, h] = [data.readUInt32BE(end - 8) / 65536, data.readUInt32BE(end - 4) / 65536];
    if (w > 0 && h > 0) return [Math.round(w), Math.round(h)];
  }
  return null;
}

/** Every media file under `dir` with a size, by the URL the site serves it at. */
export function readMediaSizes(dir: string): Record<string, Size> {
  const sizes: Record<string, Size> = {};
  const walk = (entries: PublicEntry[]) => {
    for (const entry of entries) {
      if (entry.children) walk(entry.children);
      else if (MEDIA.test(entry.name)) {
        const size = mediaSize(entry.name, readFileSync(resolve(dir, `.${entry.url}`)));
        if (size) sizes[entry.url] = size;
      }
    }
  };
  walk(readPublicFolder(dir));
  return sizes;
}

export function mediaSizesPlugin(folder = "public"): Plugin {
  const moduleId = "virtual:media-sizes";
  const resolvedId = "\0" + moduleId;
  const dir = resolve(folder);
  return {
    name: "media-sizes",
    resolveId(id) {
      if (id === moduleId) return resolvedId;
    },
    load(id) {
      if (id !== resolvedId) return;
      return `export const sizes = ${JSON.stringify(readMediaSizes(dir))};`;
    },
    configureServer(server) {
      // `publicFolderPlugin` reloads the page on a change; the sizes just have to be read again.
      server.watcher.on("all", (_event, file) => {
        if (!file.startsWith(dir)) return;
        const mod = server.moduleGraph.getModuleById(resolvedId);
        if (mod) server.moduleGraph.invalidateModule(mod);
      });
    },
  };
}
