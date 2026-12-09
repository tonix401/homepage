import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { Marked } from "./Marked";

const html = (text: string, ranges: { start: number; end: number }[]) =>
  renderToStaticMarkup(<Marked text={text} ranges={ranges} />);

describe("Marked", () => {
  it("marks each range and keeps the text between them", () => {
    expect(html("src/App.tsx", [{ start: 0, end: 3 }, { start: 4, end: 7 }])).toBe("<mark>src</mark>/<mark>App</mark>.tsx");
  });

  it("is the plain text with no ranges", () => {
    expect(html("README.md", [])).toBe("README.md");
  });
});
