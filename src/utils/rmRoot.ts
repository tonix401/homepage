/**
 * kitty's `rm -rf /`, as data: the old joke that the French language pack
 * lives at `/` and removing it speeds the computer up. A bar fills over
 * `ROOT_WIPE_MS`, and then the window closes, as if there were nothing left.
 */

import { type Line, line } from "./shell";

export const ROOT_WIPE_MS = 7000;
const BAR = 30;

/** Whether `rm` was asked to remove `/` recursively: `rm -rf /`, `rm -r /*`, `--no-preserve-root`… */
export function isRootWipe(args: readonly string[]): boolean {
  const recursive = args.some((a) => a === "--recursive" || /^-[a-z]*[rR]/.test(a));
  return recursive && args.some((a) => /^\/+\*?$/.test(a));
}

/** What the screen shows `elapsed` ms in. */
export function rootWipeLines(elapsed: number): Line[] {
  const done = Math.min(1, Math.max(0, elapsed / ROOT_WIPE_MS));
  const filled = Math.round(done * BAR);
  const percent = `${Math.floor(done * 100)}%`.padStart(4);
  const lines: Line[] = [
    line("Removing French language pack…"),
    [
      { text: "[" },
      { text: "#".repeat(filled), tone: "green" },
      { text: "-".repeat(BAR - filled), tone: "dim" },
      { text: `] ${percent}` },
    ],
  ];
  if (done === 1) lines.push(line("Done. Au revoir !", "bold"));
  return lines;
}
