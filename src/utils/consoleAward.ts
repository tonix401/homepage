/**
 * Inspector 2: a note in the browser's real DevTools console, and an
 * `award()` there that earns the award. A page cannot tell when DevTools
 * opens (every trick for it is a heuristic that breaks or pauses the page),
 * but it can tell when someone types into the console, which nobody does
 * without opening it.
 */

import { awardState, setAllAwards, unlock } from "./awardStore";

declare global {
  interface Window {
    award?: () => string;
    allAwards?: (on?: boolean) => void;
  }
}

/** `award()` in figlet's standard font, so it stands out among the other messages. */
const BANNER = [
  "                             _  ____",
  "  __ ___      ____ _ _ __ __| |/ /\\ \\ ",
  " / _` \\ \\ /\\ / / _` | '__/ _` | |  | |",
  "| (_| |\\ V  V / (_| | | | (_| | |  | |",
  " \\__,_| \\_/\\_/ \\__,_|_|  \\__,_| |  | |",
  "                               \\_\\/_/",
].join("\n");

const GREETING = `%cHi, fellow developer. Type%c\n${BANNER}\n%cfor a trophy.`;
const TEXT_STYLE = "font-weight: bold;";
const BANNER_STYLE = "font-family: monospace; font-weight: bold; color: #7aa2f7;";

/** What a visitor who already has the trophy sees: one quiet line, no banner. */
const WELCOME_BACK = "%c🏆 Welcome back, inspector.";

function earned(): boolean {
  return awardState().unlocked.console !== undefined;
}

/**
 * Puts `award` on `target` and says so in the console: the banner until the
 * award is earned, a short line after.
 */
export function greetConsole(target: Pick<Window, "award" | "allAwards"> = window, log = console.log) {
  target.award = () => {
    if (earned()) return "You already have Inspector 2. Nothing more to find here.";
    unlock("console");
    return "🏆 Inspector 2: you found the console.";
  };
  // Unannounced: every award, or none, for trying the page out.
  target.allAwards = (on = true) => setAllAwards(on);
  if (earned()) log(WELCOME_BACK, TEXT_STYLE);
  else log(GREETING, TEXT_STYLE, BANNER_STYLE, TEXT_STYLE);
}
