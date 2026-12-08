/**
 * The NixOS logo as a solid, drawn the way the donut is: points on the
 * surface are turned, projected, kept only if nearest in their cell, and the
 * slope towards the light picks a character from `.,-~:;=!*#$@`.
 *
 * The logo is flat, so it is first rasterised once into a mask, and every
 * filled pixel becomes surface: a front and a back face, and, where a pixel
 * borders an empty one, a wall between them. Walls face outwards in the
 * logo's own plane. The faces' rim pixels lean towards their wall, which
 * rounds the edge off the way a bevel would.
 */

import { NIXOS_PATH } from "../../../themes/subjects";

export const COLS = 42;
export const ROWS = 20;
const SHADES = ".,-~:;=!*#$@";

/** A character cell is about twice as tall as it is wide. */
const CELL_ASPECT = 2;
/** The logo's width in cells, and how thick the extrusion is, in the same units. */
const SIZE = 38;
const HALF_DEPTH = 0.75;
/** The camera's distance: far enough that perspective is gentle. */
const CAMERA = 120;
/** The logo leans back a little, so its top face and edge catch the light. */
const TILT = 0.3;
/** Where the light is, towards the viewer, from the upper left. */
const LIGHT = normalise([-0.35, -0.45, 0.82]);
/** How far a rim pixel's normal leans towards its wall. */
const BEVEL = 0.7;

/** Points per cloud entry: position, then normal. */
const STRIDE = 6;

function normalise([x, y, z]: number[]): [number, number, number] {
  const length = Math.hypot(x, y, z) || 1;
  return [x / length, y / length, z / length];
}

/** A `size`×`size` mask of the logo, 1 where it is filled, or `null` where there is no canvas. */
export function nixosMask(size = 96): Uint8Array | null {
  if (typeof document === "undefined" || typeof Path2D === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) return null;
  context.scale(size / 24, size / 24);
  context.fill(new Path2D(NIXOS_PATH));
  const { data } = context.getImageData(0, 0, size, size);
  const mask = new Uint8Array(size * size);
  for (let i = 0; i < mask.length; i++) mask[i] = data[i * 4 + 3] > 127 ? 1 : 0;
  return mask;
}

/** The surface of the mask, extruded: a flat array of `STRIDE` numbers per point. */
export function buildCloud(mask: Uint8Array, size: number): Float32Array {
  const unit = SIZE / size;
  const filled = (i: number, j: number) => i >= 0 && j >= 0 && i < size && j < size && mask[j * size + i] === 1;
  const points: number[] = [];
  const step = 0.4;

  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      if (!filled(i, j)) continue;
      const x = (i + 0.5 - size / 2) * unit;
      const y = (j + 0.5 - size / 2) * unit;

      // Which way is outside: the sum of the directions to the empty neighbours.
      let wx = 0;
      let wy = 0;
      for (let dj = -1; dj <= 1; dj++) {
        for (let di = -1; di <= 1; di++) {
          if ((di || dj) && !filled(i + di, j + dj)) {
            const length = Math.hypot(di, dj);
            wx += di / length;
            wy += dj / length;
          }
        }
      }
      const rim = wx !== 0 || wy !== 0;
      const [ox, oy] = rim ? normalise([wx, wy, 0]) : [0, 0];

      // Front and back, the rim's normals leaning outwards.
      for (const side of [1, -1]) {
        const [nx, ny, nz] = rim
          ? normalise([ox * BEVEL, oy * BEVEL, side * (1 - BEVEL * 0.5)])
          : [0, 0, side];
        points.push(x, y, side * HALF_DEPTH, nx, ny, nz);
      }
      // The wall between them.
      if (rim) {
        for (let z = -HALF_DEPTH + step; z < HALF_DEPTH; z += step) points.push(x, y, z, ox, oy, 0);
      }
    }
  }
  return Float32Array.from(points);
}

/** One frame: the cloud turned by `angle` about its vertical axis, as `ROWS` lines. */
export function renderFrame(cloud: Float32Array, angle: number): string {
  const chars = new Array<string>(COLS * ROWS).fill(" ");
  const depth = new Array<number>(COLS * ROWS).fill(-Infinity);
  const sinA = Math.sin(angle);
  const cosA = Math.cos(angle);
  const sinT = Math.sin(TILT);
  const cosT = Math.cos(TILT);

  for (let p = 0; p < cloud.length; p += STRIDE) {
    // Turn about y, then lean about x. The normal goes through the same two turns.
    const x1 = cloud[p] * cosA + cloud[p + 2] * sinA;
    const z1 = -cloud[p] * sinA + cloud[p + 2] * cosA;
    const y2 = cloud[p + 1] * cosT - z1 * sinT;
    const z2 = cloud[p + 1] * sinT + z1 * cosT;

    const near = CAMERA / (CAMERA - z2);
    const col = Math.floor(COLS / 2 + x1 * near);
    const row = Math.floor(ROWS / 2 + (y2 * near) / CELL_ASPECT);
    if (col < 0 || col >= COLS || row < 0 || row >= ROWS) continue;
    const cell = col + COLS * row;
    if (z2 <= depth[cell]) continue;
    depth[cell] = z2;

    const nx1 = cloud[p + 3] * cosA + cloud[p + 5] * sinA;
    const nz1 = -cloud[p + 3] * sinA + cloud[p + 5] * cosA;
    const ny2 = cloud[p + 4] * cosT - nz1 * sinT;
    const nz2 = cloud[p + 4] * sinT + nz1 * cosT;
    const lit = Math.max(0, nx1 * LIGHT[0] + ny2 * LIGHT[1] + nz2 * LIGHT[2]);
    chars[cell] = SHADES[Math.min(SHADES.length - 1, Math.floor((0.12 + 0.88 * lit) * SHADES.length))];
  }

  const lines: string[] = [];
  for (let row = 0; row < ROWS; row++) lines.push(chars.slice(row * COLS, (row + 1) * COLS).join(""));
  return lines.join("\n");
}

/** The cloud for the real logo, built on first use; `null` without a canvas. */
let logoCloud: Float32Array | null | undefined;
export function nixosCloud(): Float32Array | null {
  if (logoCloud === undefined) {
    const mask = nixosMask();
    logoCloud = mask ? buildCloud(mask, 96) : null;
  }
  return logoCloud;
}
