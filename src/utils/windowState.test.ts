import { afterEach, describe, it, expect, vi } from "vitest";
import { forgetWindowsExcept, onWindowClosed, windowSlot as slot } from "./windowState";

afterEach(() => forgetWindowsExcept([]));

describe("window state", () => {
  it("keeps a value for a window and runs init once", () => {
    const init = vi.fn(() => 1);
    slot("w1", "n", init).set(4);
    expect(slot("w1", "n", init).value).toBe(4);
    expect(init).toHaveBeenCalledTimes(1);
  });

  it("keeps windows and keys apart", () => {
    slot("w1", "n", () => 1).set(5);
    expect(slot("w2", "n", () => 1).value).toBe(1);
    expect(slot("w1", "other", () => 0).value).toBe(0);
    expect(slot("w1", "n", () => 1).value).toBe(5);
  });

  it("takes an updater, and tells a listener only when the value changed", () => {
    const s = slot("w1", "n", () => 1);
    const listener = vi.fn();
    s.listeners.add(listener);
    s.set((n) => n + 1);
    s.set(2);
    expect(s.value).toBe(2);
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it("forgets a closed window and keeps the live ones", () => {
    slot("w1", "n", () => 1).set(5);
    slot("w2", "n", () => 2).set(6);
    forgetWindowsExcept(["w2"]);
    expect(slot("w1", "n", () => "fresh").value).toBe("fresh");
    expect(slot("w2", "n", () => "fresh").value).toBe(6);
  });

  it("lets a closed window's old setter write without bringing anything back", () => {
    const old = slot("w1", "n", () => 1);
    forgetWindowsExcept([]);
    old.set(7);
    expect(slot("w1", "n", () => 1).value).toBe(1);
  });

  it("runs a closing window's cleanup once, and not one that was withdrawn", () => {
    const run = vi.fn();
    const withdrawn = vi.fn();
    onWindowClosed("w1", run);
    onWindowClosed("w1", withdrawn)();
    forgetWindowsExcept(["w2"]);
    forgetWindowsExcept(["w2"]);
    expect(run).toHaveBeenCalledTimes(1);
    expect(withdrawn).not.toHaveBeenCalled();
  });

  it("does not run the cleanup of a window that is still open", () => {
    const run = vi.fn();
    onWindowClosed("w1", run);
    forgetWindowsExcept(["w1"]);
    expect(run).not.toHaveBeenCalled();
  });
});
