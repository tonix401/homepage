import { describe, expect, it } from "vitest";
import { renderFiglet } from "./figletRender";

describe("renderFiglet", () => {
  it("draws each font in its own characters, with no blank rows at the end", () => {
    const standard = renderFiglet("standard", "Hi");
    expect(standard.join("\n")).toContain("| |_| |");
    expect(renderFiglet("shadow", "Hi").join("")).toContain("█");
    expect(renderFiglet("isometric", "Hi").join("")).toContain("/\\__\\");
    expect(standard.at(-1)?.trim()).not.toBe("");
  });

  it("breaks between words rather than past 80 columns", () => {
    const rows = renderFiglet("shadow", "hello world");
    expect(Math.max(...rows.map((r) => r.length))).toBeLessThanOrEqual(80);
    expect(rows.length).toBeGreaterThan(6);
  });
});
