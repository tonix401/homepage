/**
 * The visitor's awards: `awards.ts`'s state, kept in `localStorage` so a
 * trophy outlasts the visit (a preference, not layout — see `preferences.ts`),
 * and announced to whoever listens. There is one per page, so it lives here
 * and every reader subscribes, as the debugger's status does.
 *
 * Two kinds of listener: `subscribeAwards` for anything showing the state
 * (the Awards page), `subscribeUnlocks` for the toasts, which only want what
 * was just earned. Another tab earning something arrives through the
 * `storage` event and redraws the page, but pops no toast here.
 *
 * Every hook in the site is one call: `unlock("donut")` or
 * `see("commands", name)`. Both are cheap no-ops once the award is in.
 */

import folderFiles from "virtual:open-folder-files";
import { PROGRAMS } from "../apps/kitty/programs";
import { APP_IDS } from "../apps/ids";
import { THEME_IDS } from "../themes/theme";
import { SUBJECT_IDS } from "../themes/subjects";
import { WORKSPACE_LANGUAGES } from "./desktop";
import { flattenFiles } from "./search";
import { webStorage } from "./storage";
import {
  AWARDS,
  EMPTY_STATE,
  chain,
  parseState,
  see as seeItem,
  unlock as unlockAward,
  type AwardId,
  type AwardSet,
  type AwardState,
  type Change,
  type Goals,
} from "./awards";

const AWARDS_KEY = "homepage.awards.v1";

let goalsMemo: Goals | null = null;

/**
 * Built on first use, not at import: the kitty programs import this module
 * to hand out their own awards, so `PROGRAMS` is not there yet while it loads.
 */
export function awardGoals(): Goals {
  return (goalsMemo ??= {
    // The site's own pages, as built: what a visitor adds is not one of them.
    pages: flattenFiles(folderFiles).map((f) => f.path),
    apps: APP_IDS,
    closed: APP_IDS,
    commands: PROGRAMS.filter((p) => !p.hidden).map((p) => p.name),
    themes: THEME_IDS,
    wallpapers: SUBJECT_IDS,
    languages: WORKSPACE_LANGUAGES,
  });
}

/** The site's HTML pages: the imprint and the privacy policy, for Fine print. */
function legalPages(): string[] {
  return flattenFiles(folderFiles)
    .filter((f) => f.type === "html")
    .map((f) => f.path);
}

function read(): AwardState {
  try {
    return parseState(webStorage("localStorage")?.getItem(AWARDS_KEY) ?? null);
  } catch {
    return EMPTY_STATE;
  }
}

let state: AwardState = read();
const listeners = new Set<() => void>();
const unlockListeners = new Set<(ids: AwardId[]) => void>();

function apply(change: Change) {
  if (change.state === state) return;
  state = change.state;
  try {
    webStorage("localStorage")?.setItem(AWARDS_KEY, JSON.stringify(state));
  } catch {
    // Full or blocked storage costs the trophy, not the page.
  }
  listeners.forEach((listener) => listener());
  if (change.newly.length) unlockListeners.forEach((listener) => listener(change.newly));
}

export function awardState(): AwardState {
  return state;
}

export function subscribeAwards(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Called with the awards just earned in this tab, in order. */
export function subscribeUnlocks(listener: (ids: AwardId[]) => void): () => void {
  unlockListeners.add(listener);
  return () => unlockListeners.delete(listener);
}

export function unlock(id: AwardId): void {
  apply(unlockAward(state, id, Date.now()));
}

/** Several items at once, so a desktop showing three pages saves once. */
export function see(set: AwardSet, ...items: string[]): void {
  const now = Date.now();
  const goals = awardGoals();
  const steps = items.map((item) => (s: AwardState) => seeItem(s, set, item, goals, now));
  if (set === "pages") {
    steps.push((s) => {
      const read = s.seen.pages ?? [];
      const legal = legalPages();
      return legal.length && legal.every((p) => read.includes(p)) ? unlockAward(s, "fine-print", now) : { state: s, newly: [] };
    });
  }
  apply(chain(state, steps));
}

/** Every award earned (dates kept for those already in), or none; no toasts either way. */
export function setAllAwards(on: boolean): void {
  const unlocked = on ? { ...Object.fromEntries(AWARDS.map((a) => [a.id, Date.now()])), ...state.unlocked } : {};
  apply({ state: on ? { ...state, unlocked } : EMPTY_STATE, newly: [] });
}

if (typeof window !== "undefined") {
  window.addEventListener("storage", (event) => {
    if (event.key !== AWARDS_KEY) return;
    state = parseState(event.newValue);
    listeners.forEach((listener) => listener());
  });
}

/** Where the Awards page is, for a toast to open it; by name, as the sort prefix may move. */
export function awardsPage(): string | null {
  return flattenFiles(folderFiles).find((f) => f.name === "Awards.md")?.path ?? null;
}
