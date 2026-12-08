/**
 * What is in `public/`, read at build time and exposed as the virtual module
 * `virtual:public-folder` for the Public panel: the files the site serves as
 * they are, which the open folder's tree does not show.
 *
 * Folders come first, then files, each sorted by name. In the dev server a
 * file added to or removed from `public/` reloads the page.
 */
import { readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import type { Plugin } from "vite";

export interface PublicEntry {
  name: string;
  /** The URL the site serves it at, from the root. */
  url: string;
  /** Present on a folder, empty or not. */
  children?: PublicEntry[];
}

export function readPublicFolder(dir: string, prefix = ""): PublicEntry[] {
  return readdirSync(dir, { withFileTypes: true })
    .map((entry): PublicEntry => {
      const url = `${prefix}/${entry.name}`;
      return entry.isDirectory()
        ? { name: entry.name, url, children: readPublicFolder(join(dir, entry.name), url) }
        : { name: entry.name, url };
    })
    .sort((a, b) => Number(!!b.children) - Number(!!a.children) || a.name.localeCompare(b.name));
}

export function publicFolderPlugin(folder = "public"): Plugin {
  const moduleId = "virtual:public-folder";
  const resolvedId = "\0" + moduleId;
  const dir = resolve(folder);
  return {
    name: "public-folder",
    resolveId(id) {
      if (id === moduleId) return resolvedId;
    },
    load(id) {
      if (id !== resolvedId) return;
      return `export const entries = ${JSON.stringify(readPublicFolder(dir))};`;
    },
    configureServer(server) {
      // Vite serves `public/` without putting it in the module graph.
      server.watcher.add(dir);
      const reload = (file: string) => {
        if (!file.startsWith(dir)) return;
        const mod = server.moduleGraph.getModuleById(resolvedId);
        if (mod) server.moduleGraph.invalidateModule(mod);
        server.ws.send({ type: "full-reload" });
      };
      server.watcher.on("add", reload).on("unlink", reload).on("addDir", reload).on("unlinkDir", reload);
    },
  };
}
