/**
 * The writing half of the address bar's desktop (`urlState.ts` documents the
 * format and does the reading). A leaf of its own, with only a type import, so
 * the Vite config — which runs in Node and has no `window` — can build a link
 * (`services/rss.ts`) without pulling in `session.ts`.
 */

import type { Desktop } from "./desktop";

/** Bumped whenever the array's shape changes; a link of another version names no desktop. */
export const FORMAT = 1;

type Tuple = [number, number, [string, string, string | null][]];

/** The desktop as the hash's text, without the `#`. UTF-8, since a path may hold `ī`. */
export function encodeDesktop(desktop: Desktop): string {
  const workspaces = Object.entries(desktop.workspaces)
    .filter(([, record]) => record.windows.length > 0)
    .map(([key, record]): Tuple => [
      Number(key),
      record.focus === null ? -1 : record.windows.indexOf(record.focus),
      record.windows.flatMap((id) => {
        const window = desktop.windows[id];
        return window ? [[id, window.app, window.arg] as [string, string, string | null]] : [];
      }),
    ]);
  const array = [FORMAT, desktop.language, desktop.fullscreen ? 1 : 0, desktop.workspace, workspaces];
  const bytes = new TextEncoder().encode(JSON.stringify(array));
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
