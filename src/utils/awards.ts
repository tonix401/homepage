/**
 * Awards: trophies for exploring the site, the way a game hands out
 * achievements. Some are progress (every app closed, every command, every theme),
 * counted against a goal; the rest are secrets, shown by name with a hint
 * until they are found.
 *
 * This module is the table and the state, pure: `awardStore.ts` keeps the
 * visitor's copy in `localStorage` and tells the toasts and the Awards page.
 * Goals are passed in rather than imported, so nothing here reaches the file
 * tree or the kitty programs, and the tests can make up their own.
 */

/**
 * A progress award counts the distinct items seen in one of these. `pages`
 * has no award of its own: Fine print reads it for the privacy policy.
 */
export const AWARD_SETS = ["pages", "apps", "closed", "commands", "themes", "wallpapers", "languages"] as const;
export type AwardSet = (typeof AWARD_SETS)[number];

/** Everything each set has to hold for its award: every page path, every app id… */
export type Goals = Record<AwardSet, readonly string[]>;

export interface Award {
  id: string;
  name: string;
  /** What it is for, shown once unlocked (always, for a progress award). */
  description: string;
  /** Shown in place of the description while a secret is still locked. */
  hint?: string;
  secret: boolean;
  /** How hard it is to earn, from 0 (it comes by itself) to 3. */
  stars: Stars;
  /** A progress award: unlocked when this set holds every item of its goal. */
  set?: AwardSet;
}

export type Stars = 0 | 1 | 2 | 3;

export const AWARDS: readonly Award[] = [
  { id: "cabinet",       name: "Trophy cabinet", description: "Open the Awards page",                                                             stars: 0, secret: false },
  { id: "apps",          name: "Appmaniac",      description: "Open every app",                                                                   stars: 1, secret: false, set: "apps" },
  { id: "closed",        name: "Explorer",       description: "Close every app",                                                                  stars: 1, secret: false, set: "closed" },
  { id: "themes",        name: "Artist",         description: "Try every theme",                                                                  stars: 1, secret: false, set: "themes" },
  { id: "wallpapers",    name: "Decorator",      description: "Try every wallpaper",                                                              stars: 1, secret: false, set: "wallpapers" },
  { id: "languages",     name: "Polyglot",       description: "Try all workspace numerals",                                                       stars: 1, secret: false, set: "languages" },
  { id: "commands",      name: "Nerd",           description: "Run every command",                                                                stars: 2, secret: false, set: "commands" },
  { id: "donut",         name: "Sweet tooth",    description: "Run donut in kitty",                      hint: "I love ASCII, yummy",             stars: 1, secret: true },
  { id: "rickroll",      name: "A Classic",      description: "Get Rick Rolled",                         hint: "What is that music?",             stars: 1, secret: true },
  { id: "debugger",      name: "Inspector",      description: "Start debugging in Codium",               hint: "There are no bugs in Ba Sing Se", stars: 1, secret: true },
  { id: "bell",          name: "Ding!",          description: "Ring the notification bell",              hint: "Anyone order pizza?",             stars: 1, secret: true },
  { id: "hello-world",   name: "Hello, World!",  description: "Ran figlet with hello world",             hint: "In a funky font",                 stars: 1, secret: true },
  { id: "window-cap",    name: "Too many",       description: "Open too many windows",                   hint: "I want mooore!",                  stars: 1, secret: true },
  { id: "fine-print",    name: "Fine print",     description: "Read the privacy policy",                 hint: "Uh, boring",                      stars: 1, secret: true },
  { id: "history",       name: "Archaeologist",  description: "Open the commit history",                 hint: "Don't blame me!",                 stars: 2, secret: true },
  { id: "rm-root",       name: "Sans français",  description: "Run rm -rf /",                            hint: "Do you speak french?",            stars: 2, secret: true },
  { id: "console",       name: "Inspector 2",    description: "Call award() in the browser's console",   hint: "Time for the big guns",           stars: 2, secret: true },
  { id: "ctrl-c",        name: "Interrupted",    description: "Interrupt a command with Ctrl+C",         hint: "Kill it before it forks itself!", stars: 2, secret: true },
  { id: "shuttle",       name: "Fast forward",   description: "Run Kdenlive at 16x speed",               hint: "Whoa there, not so fast",         stars: 2, secret: true },
  { id: "upload",        name: "IO",             description: "Upload a file with curl",                 hint: "That's not mine",                 stars: 2, secret: true },
  { id: "spin",          name: "Ctrl R???",      description: "Turn an image 360 in imv",                hint: "You spin me right round",         stars: 3, secret: true },
  { id: "sl",            name: "Typo",           description: "Run sl instead of ls",                    hint: "Choo choo",                       stars: 3, secret: true },
  { id: "night-owl",     name: "Night owl",      description: "Visit between 0:00 and 4:00",             hint: "Wrong time, right place",         stars: 3, secret: true },
  { id: "completionist", name: "Completionist",  description: "Earn all other awards",                                                            stars: 3, secret: false },
];

/**
 * The Awards page's two sections: the progress awards in table order, then
 * the single unlocks from easiest to hardest (table order among equals).
 */
export function awardSections(awards: readonly Award[] = AWARDS): { progress: Award[]; single: Award[] } {
  return {
    progress: awards.filter((a) => a.set),
    single: awards.filter((a) => !a.set).sort((a, b) => a.stars - b.stars),
  };
}

export type AwardId = string;

export interface AwardState {
  /** When each award was earned, in epoch ms. */
  unlocked: Record<AwardId, number>;
  /** The distinct items seen of each set, in the order they were seen. */
  seen: Partial<Record<AwardSet, string[]>>;
}

export const EMPTY_STATE: AwardState = { unlocked: {}, seen: {} };

export function findAward(id: AwardId): Award | undefined {
  return AWARDS.find((a) => a.id === id);
}

/** What a change earned: the next state, and the awards new in it, in order. */
export interface Change {
  state: AwardState;
  newly: AwardId[];
}

/**
 * Earns `id`, and `completionist` with it once every other award is in.
 * An award already earned, or one that does not exist, changes nothing and
 * returns the same state object, so a caller can skip saving.
 */
export function unlock(state: AwardState, id: AwardId, now: number): Change {
  if (state.unlocked[id] !== undefined || !findAward(id)) return { state, newly: [] };
  const unlocked = { ...state.unlocked, [id]: now };
  const newly = [id];
  const rest = AWARDS.filter((a) => a.id !== "completionist");
  if (unlocked.completionist === undefined && rest.every((a) => unlocked[a.id] !== undefined)) {
    unlocked.completionist = now;
    newly.push("completionist");
  }
  return { state: { ...state, unlocked }, newly };
}

/**
 * Records `item` as seen in `set`, and earns that set's award once it holds
 * everything in the goal. An item the goal does not list is ignored: a page
 * the visitor added is not one of the site's.
 */
export function see(state: AwardState, set: AwardSet, item: string, goals: Goals, now: number): Change {
  const seen = state.seen[set] ?? [];
  if (seen.includes(item) || !goals[set].includes(item)) return { state, newly: [] };
  const next: AwardState = { ...state, seen: { ...state.seen, [set]: [...seen, item] } };
  const award = AWARDS.find((a) => a.set === set);
  return award && progress(next, set, goals).done === progress(next, set, goals).total
    ? unlock(next, award.id, now)
    : { state: next, newly: [] };
}

/** How far a set is: items of the goal seen, of how many. */
export function progress(state: AwardState, set: AwardSet, goals: Goals): { done: number; total: number } {
  const seen = state.seen[set] ?? [];
  const goal = goals[set];
  return { done: goal.filter((item) => seen.includes(item)).length, total: goal.length };
}

/** Applies several changes in turn, gathering what each one earned. */
export function chain(state: AwardState, steps: ((state: AwardState) => Change)[]): Change {
  const newly: AwardId[] = [];
  for (const step of steps) {
    const change = step(state);
    state = change.state;
    newly.push(...change.newly);
  }
  return { state, newly };
}

/**
 * The stored state, or an empty one: storage may hold anything, from an older
 * build or a hand edit. Unknown awards and sets are dropped rather than
 * failing the whole record.
 */
export function parseState(text: string | null): AwardState {
  if (!text) return EMPTY_STATE;
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return EMPTY_STATE;
  }
  if (!isRecord(raw)) return EMPTY_STATE;
  const unlocked: Record<AwardId, number> = {};
  if (isRecord(raw.unlocked)) {
    for (const [id, at] of Object.entries(raw.unlocked)) {
      if (findAward(id) && typeof at === "number" && Number.isFinite(at)) unlocked[id] = at;
    }
  }
  const seen: AwardState["seen"] = {};
  if (isRecord(raw.seen)) {
    for (const set of AWARD_SETS) {
      const items = raw.seen[set];
      if (Array.isArray(items)) seen[set] = [...new Set(items.filter((i): i is string => typeof i === "string"))];
    }
  }
  return { unlocked, seen };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Night owl: from midnight up to four in the morning, local time. */
export function isNight(date: Date): boolean {
  return date.getHours() < 4;
}

/** The pieces of a window the awards care about. */
interface ShownWindow {
  app: string;
  arg: string | null;
}

/**
 * The site pages the desktop's windows are showing, for Fine print.
 * `null` is the default page, as in every file app. kitty's payload is a
 * command line, not a page, and Kdenlive's moves on by itself while it plays,
 * so neither counts; imv only shows a visitor's own images.
 */
export function shownPages(windows: readonly ShownWindow[], defaultPage: string | null): string[] {
  const pages = new Set<string>();
  for (const w of windows) {
    if (w.app !== "editor" && w.app !== "browser" && w.app !== "notes") continue;
    const page = w.arg ?? defaultPage;
    if (page) pages.add(page);
  }
  return [...pages];
}

/** Feather's award rosette and padlock, drawn like every icon on the desktop (`Icon.tsx`). */
export const AWARD_ICON = "M12 15a7 7 0 1 0 0-14 7 7 0 0 0 0 14M8.2 13.9 7 23l5-3 5 3-1.2-9.1";
export const LOCK_ICON = "M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4";
