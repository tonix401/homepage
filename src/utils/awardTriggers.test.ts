import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { AWARDS, AWARD_SETS } from "./awards";

/**
 * Every award has a hook somewhere in the site, and every hook names an award:
 * a secret nobody can earn, or a typo in an `unlock("id")`, fails here rather
 * than on a visitor. Read from the source, since the hooks sit in components
 * the Node tests cannot render.
 */

const SRC = join(import.meta.dirname, "..");

/** Every non-test source file under `src/`, with its text. */
const sources = readdirSync(SRC, { recursive: true, encoding: "utf8" })
  .filter((path) => /\.tsx?$/.test(path) && !/\.test\.tsx?$/.test(path) && !path.endsWith(".d.ts"))
  .map((path) => ({ path, text: readFileSync(join(SRC, path), "utf8") }));

/**
 * The literal id or set in each call to `name`, with where it is: the first
 * argument, or the second for the reducer's `unlockAward(state, "id", now)`,
 * which `awardStore.ts` calls for awards it works out itself. A call in
 * backticks is a doc comment's example, and a method (`.see`) is not the
 * store's.
 */
function calls(name: string, skip = 0): { arg: string; path: string }[] {
  const before = "[^,()]+,\\s*".repeat(skip);
  const call = new RegExp(`(?<![\`\\w.])${name}\\(\\s*${before}"([^"]+)"`, "g");
  return sources.flatMap(({ path, text }) => [...text.matchAll(call)].map((m) => ({ arg: m[1], path })));
}

const unlocks = [...calls("unlock"), ...calls("unlockAward", 1)];
const sees = calls("see");

/** Earned by `awards.ts` itself, with the last of the others: no call site of its own. */
const BUILT_IN = ["completionist"];

/** Sets counted for another award rather than one of their own. */
const FEEDS: readonly string[] = ["pages"];

describe("award triggers", () => {
  it("finds the hooks at all", () => {
    expect(unlocks.length).toBeGreaterThan(5);
    expect(sees.length).toBeGreaterThan(3);
  });

  it("gives every award a trigger", () => {
    const unlocked = new Set(unlocks.map((c) => c.arg));
    const seen = new Set(sees.map((c) => c.arg));
    const untriggered = AWARDS.filter((a) =>
      a.set ? !seen.has(a.set) : !unlocked.has(a.id) && !BUILT_IN.includes(a.id),
    ).map((a) => a.id);
    expect(untriggered).toEqual([]);
  });

  it("gives every trigger an award", () => {
    const ids = new Set(AWARDS.map((a) => a.id));
    const sets = new Set(AWARDS.flatMap((a) => (a.set ? [a.set] : [])));
    const unknown = [
      ...unlocks.filter((c) => !ids.has(c.arg)).map((c) => `unlock("${c.arg}") in ${c.path}`),
      ...sees.filter((c) => !sets.has(c.arg as (typeof AWARD_SETS)[number]) && !FEEDS.includes(c.arg)).map((c) => `see("${c.arg}") in ${c.path}`),
    ];
    expect(unknown).toEqual([]);
  });

  it("leaves the built-in awards to awards.ts", () => {
    for (const id of BUILT_IN) {
      expect(AWARDS.some((a) => a.id === id)).toBe(true);
      expect(unlocks.some((c) => c.arg === id)).toBe(false);
    }
  });
});
