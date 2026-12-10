import { describe, expect, it } from "vitest";
import {
  AWARDS,
  EMPTY_STATE,
  awardSections,
  chain,
  isNight,
  parseState,
  progress,
  see,
  shownPages,
  unlock,
  type Award,
  type AwardSet,
  type AwardState,
  type Goals,
  type Stars,
} from "./awards";

const goals: Goals = {
  pages: ["README.md", "a.md"],
  apps: ["editor"],
  closed: ["editor"],
  commands: ["ls", "cd"],
  themes: ["teal"],
  wallpapers: ["cat"],
  languages: ["en"],
};

describe("unlock", () => {
  it("earns an award once, with its time", () => {
    const first = unlock(EMPTY_STATE, "donut", 5);
    expect(first.newly).toEqual(["donut"]);
    expect(first.state.unlocked.donut).toBe(5);
    const again = unlock(first.state, "donut", 9);
    expect(again.newly).toEqual([]);
    expect(again.state).toBe(first.state);
  });

  it("ignores an award that does not exist", () => {
    expect(unlock(EMPTY_STATE, "nope", 1).state).toBe(EMPTY_STATE);
  });

  it("earns Completionist with the last other award", () => {
    const rest = AWARDS.filter((a) => a.id !== "completionist" && a.id !== "bell");
    const almost: AwardState = { unlocked: Object.fromEntries(rest.map((a) => [a.id, 1])), seen: {} };
    expect(unlock(almost, "bell", 2).newly).toEqual(["bell", "completionist"]);
  });
});

describe("see", () => {
  it("counts distinct items of the goal and earns the set's award when complete", () => {
    const one = see(EMPTY_STATE, "commands", "ls", goals, 1);
    expect(one.newly).toEqual([]);
    expect(progress(one.state, "commands", goals)).toEqual({ done: 1, total: 2 });
    expect(see(one.state, "commands", "ls", goals, 2).state).toBe(one.state);
    const both = see(one.state, "commands", "cd", goals, 3);
    expect(both.newly).toEqual(["commands"]);
    expect(both.state.unlocked.commands).toBe(3);
  });

  it("ignores items the goal does not list", () => {
    expect(see(EMPTY_STATE, "pages", "added.md", goals, 1).state).toBe(EMPTY_STATE);
  });

  it("chains changes and gathers what each earned", () => {
    const change = chain(EMPTY_STATE, [
      (s) => see(s, "apps", "editor", goals, 1),
      (s) => unlock(s, "bell", 1),
    ]);
    expect(change.newly).toEqual(["apps", "bell"]);
  });
});

describe("parseState", () => {
  it("round-trips a state", () => {
    const state = see(unlock(EMPTY_STATE, "donut", 7).state, "pages", "a.md", goals, 8).state;
    expect(parseState(JSON.stringify(state))).toEqual(state);
  });

  it("drops junk rather than failing", () => {
    expect(parseState(null)).toEqual(EMPTY_STATE);
    expect(parseState("{")).toEqual(EMPTY_STATE);
    expect(parseState("[1]")).toEqual(EMPTY_STATE);
    expect(
      parseState(JSON.stringify({ unlocked: { donut: 1, nope: 2, bell: "x" }, seen: { pages: ["a", 3, "a"], bogus: ["x"] } })),
    ).toEqual({ unlocked: { donut: 1 }, seen: { pages: ["a"] } });
  });
});

describe("shownPages", () => {
  it("counts file apps, the default page for null, and skips kitty and Kdenlive", () => {
    const windows = [
      { app: "editor", arg: null },
      { app: "browser", arg: "a.md" },
      { app: "notes", arg: "a.md" },
      { app: "kitty", arg: "btop" },
      { app: "video", arg: "b.md" },
    ];
    expect(shownPages(windows, "README.md")).toEqual(["README.md", "a.md"]);
  });
});

it("isNight is midnight to four", () => {
  expect(isNight(new Date(2026, 0, 1, 3, 59))).toBe(true);
  expect(isNight(new Date(2026, 0, 1, 4, 0))).toBe(false);
});

describe("awardSections", () => {
  const award = (id: string, stars: Stars, set?: AwardSet): Award => ({ id, name: id, description: "", secret: false, stars, set });

  it("puts the progress awards first, in table order, and sorts the rest by stars", () => {
    const { progress, single } = awardSections([
      award("hard", 3),
      award("pages", 2, "pages"),
      award("easy", 0),
      award("medium-a", 2),
      award("apps", 1, "apps"),
      award("medium-b", 2),
    ]);
    expect(progress.map((a) => a.id)).toEqual(["pages", "apps"]);
    expect(single.map((a) => a.id)).toEqual(["easy", "medium-a", "medium-b", "hard"]);
  });

  it("rates every award from 0 to 3 stars", () => {
    for (const a of AWARDS) expect([0, 1, 2, 3]).toContain(a.stars);
  });
});
