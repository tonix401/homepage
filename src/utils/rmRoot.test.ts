import { describe, expect, it } from "vitest";
import { ROOT_WIPE_MS, isRootWipe, rootWipeLines } from "./rmRoot";

const text = (elapsed: number) => rootWipeLines(elapsed).map((l) => l.map((s) => s.text).join(""));

describe("isRootWipe", () => {
  it("takes / recursively, however it is spelled", () => {
    expect(isRootWipe(["-rf", "/"])).toBe(true);
    expect(isRootWipe(["-r", "/*"])).toBe(true);
    expect(isRootWipe(["--recursive", "--no-preserve-root", "//"])).toBe(true);
  });

  it("leaves other removals alone", () => {
    expect(isRootWipe(["/"])).toBe(false);
    expect(isRootWipe(["-rf", "/README.md"])).toBe(false);
    expect(isRootWipe(["-rf", "projects"])).toBe(false);
  });
});

describe("rootWipeLines", () => {
  it("fills the bar over the run, and says goodbye at the end", () => {
    expect(text(0)[1]).toBe(`[${"-".repeat(30)}]   0%`);
    expect(text(ROOT_WIPE_MS / 2)[1]).toBe(`[${"#".repeat(15)}${"-".repeat(15)}]  50%`);
    expect(text(ROOT_WIPE_MS)).toEqual(["Removing French language pack…", `[${"#".repeat(30)}] 100%`, "Done. Au revoir !"]);
  });
});
