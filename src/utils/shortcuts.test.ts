import { describe, it, expect } from "vitest";
import { shortcutFor, type KeyInput } from "./shortcuts";

const press = (key: string, extra: Partial<KeyInput> = {}): KeyInput => ({
  key,
  ctrlKey: true,
  shiftKey: false,
  altKey: false,
  metaKey: false,
  repeat: false,
  isComposing: false,
  ...extra,
});

describe("shortcutFor", () => {
  it("maps Ctrl+Enter, Ctrl+Q and Ctrl+Space", () => {
    expect(shortcutFor(press("Enter"))).toBe("kitty");
    expect(shortcutFor(press("q"))).toBe("close");
    expect(shortcutFor(press(" "))).toBe("launcher");
  });

  it("maps Alt with the same keys", () => {
    const alt = { ctrlKey: false, altKey: true };
    expect(shortcutFor(press("Enter", alt))).toBe("kitty");
    expect(shortcutFor(press("q", alt))).toBe("close");
    expect(shortcutFor(press(" ", alt))).toBe("launcher");
  });

  it("reads Q with caps lock on", () => {
    expect(shortcutFor(press("Q"))).toBe("close");
  });

  it("needs Ctrl or Alt", () => {
    expect(shortcutFor(press("q", { ctrlKey: false }))).toBeNull();
  });

  it("leaves Ctrl or Alt combined with Shift or Meta alone", () => {
    for (const extra of [{ shiftKey: true }, { metaKey: true }]) {
      expect(shortcutFor(press("q", extra))).toBeNull();
      expect(shortcutFor(press("q", { ctrlKey: false, altKey: true, ...extra }))).toBeNull();
    }
  });

  it("leaves Ctrl and Alt together alone", () => {
    expect(shortcutFor(press("q", { altKey: true }))).toBeNull();
  });

  it("ignores a held key and an IME composition", () => {
    expect(shortcutFor(press("q", { repeat: true }))).toBeNull();
    expect(shortcutFor(press(" ", { isComposing: true }))).toBeNull();
  });

  it("ignores other keys", () => {
    expect(shortcutFor(press("c"))).toBeNull();
    expect(shortcutFor(press("constructor"))).toBeNull();
  });
});
