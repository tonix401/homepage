import { describe, expect, it } from "vitest";
import { FIGLET_USAGE, isHelloWorld, parseFiglet } from "./figlet";

describe("parseFiglet", () => {
  it("uses standard without a flag, and joins the words", () => {
    expect(parseFiglet(["hello", "world"])).toEqual({ font: "standard", text: "hello world" });
  });

  it("takes a font from its flag, wherever it stands", () => {
    expect(parseFiglet(["hi", "--shadow"])).toEqual({ font: "shadow", text: "hi" });
    expect(parseFiglet(["--isometric", "hi"])).toEqual({ font: "isometric", text: "hi" });
  });

  it("refuses an unknown font, and no text", () => {
    expect(parseFiglet(["--comic", "hi"])).toEqual({ error: ["figlet: unknown font 'comic'", FIGLET_USAGE] });
    expect(parseFiglet(["--shadow"])).toEqual({ error: [FIGLET_USAGE] });
    expect(parseFiglet([])).toEqual({ error: [FIGLET_USAGE] });
  });
});

describe("isHelloWorld", () => {
  it("matches in any case, spacing and punctuation", () => {
    for (const text of ["hello world", "Hello, World!", "HELLO   WORLD", "hElLo wOrLd."]) expect(isHelloWorld(text)).toBe(true);
  });

  it("matches nothing else", () => {
    for (const text of ["hello", "hello world again", "helloworld", "goodbye world"]) expect(isHelloWorld(text)).toBe(false);
  });
});
