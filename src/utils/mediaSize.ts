/**
 * The size a markdown `<img>` or `<video>` should have before its file has
 * loaded, from the sizes the build read (`virtual:media-sizes`), so the page
 * does not jump as each one arrives. Pure: the sizes are passed in.
 */

export type Size = readonly [width: number, height: number];

/** `src` as a key of the sizes: the site serves everything from the root, so `a.png`, `./a.png` and `/a.png` are one file. */
export function mediaKey(src: string): string {
  let path = src.split(/[?#]/)[0];
  try {
    path = decodeURI(path);
  } catch {
    // A stray `%` is a name like any other.
  }
  return `/${path.replace(/^(\.?\/)+/, "")}`;
}

/** A length attribute that is a plain number of pixels, as `width="200"`; `100%` is not. */
function pixels(value: string | number | undefined): number | null {
  if (typeof value === "number") return value;
  return value !== undefined && /^\s*\d+(\.\d+)?\s*$/.test(value) ? Number(value) : null;
}

/**
 * The `width` and `height` an image should carry: the file's own when it has
 * neither, the missing one in proportion when it has one, none when it has
 * both or the file is unknown (a remote image, a visitor's own).
 */
export function imageSize(
  src: string | undefined,
  width: string | number | undefined,
  height: string | number | undefined,
  sizes: Readonly<Record<string, Size>>,
): { width?: number; height?: number } {
  const size = src ? sizes[mediaKey(src)] : undefined;
  if (!size) return {};
  const [w, h] = [pixels(width), pixels(height)];
  if (width === undefined && height === undefined) return { width: size[0], height: size[1] };
  if (w !== null && height === undefined) return { height: Math.round((w * size[1]) / size[0]) };
  if (h !== null && width === undefined) return { width: Math.round((h * size[0]) / size[1]) };
  return {};
}

/** A video's `aspect-ratio`: that of the first of `srcs` (its poster, then its sources) the build knows. */
export function videoAspect(srcs: readonly (string | undefined)[], sizes: Readonly<Record<string, Size>>): string | null {
  for (const src of srcs) {
    const size = src ? sizes[mediaKey(src)] : undefined;
    if (size) return `${size[0]} / ${size[1]}`;
  }
  return null;
}
