import { beforeEach, describe, expect, it, vi } from "vitest";

const store = vi.hoisted(() => ({ unlocked: {} as Record<string, number> }));
const unlock = vi.hoisted(() => vi.fn((id: string) => (store.unlocked[id] = 1)));
const setAllAwards = vi.hoisted(() => vi.fn());
vi.mock("./awardStore", () => ({ unlock, setAllAwards, awardState: () => ({ unlocked: store.unlocked, seen: {} }) }));

const { greetConsole } = await import("./consoleAward");
const { findAward } = await import("./awards");

beforeEach(() => {
  store.unlocked = {};
  unlock.mockClear();
});

describe("greetConsole", () => {
  it("names award() in a banner, and award() earns Inspector 2", () => {
    const target: { award?: () => string } = {};
    const log = vi.fn();
    greetConsole(target, log);
    expect(log.mock.calls[0][0]).toContain("| (_| |\\ V  V / (_| |");
    expect(unlock).not.toHaveBeenCalled();
    expect(target.award?.()).toContain("Inspector 2: you found");
    expect(unlock).toHaveBeenCalledWith("console");
    expect(findAward("console")?.name).toBe("Inspector 2");
  });

  it("calling award() again only says the trophy is already in", () => {
    const target: { award?: () => string } = {};
    greetConsole(target, vi.fn());
    target.award?.();
    expect(target.award?.()).toContain("already have");
    expect(unlock).toHaveBeenCalledTimes(1);
  });

  it("greets a visitor who has it with one line, no banner", () => {
    store.unlocked.console = 1;
    const log = vi.fn();
    greetConsole({}, log);
    expect(log.mock.calls[0][0]).toContain("Welcome back");
    expect(log.mock.calls[0][0]).not.toContain("(_|");
  });

  it("passes allAwards() on to the store, true when called bare, and never mentions it", () => {
    const target: { allAwards?: (on?: boolean) => void } = {};
    const log = vi.fn();
    greetConsole(target, log);
    target.allAwards?.();
    target.allAwards?.(false);
    expect(setAllAwards.mock.calls).toEqual([[true], [false]]);
    expect(JSON.stringify(log.mock.calls)).not.toContain("allAwards");
  });
});
