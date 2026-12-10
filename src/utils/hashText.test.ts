import { describe, expect, it } from "vitest";
import { decodeHash, formatState } from "./hashText";

const encode = (value: unknown) =>
  "#" + Buffer.from(JSON.stringify(value)).toString("base64url");

describe("hashText", () => {
  it("decodes a hash, UTF-8 included", () => {
    const value = [1, "cn", 0, 2, [[2, 0, [["editor-a3f9c1", "editor", "jīzǐ.md"]]]]];
    expect(decodeHash(encode(value))).toEqual(value);
  });

  it("names nothing for an empty or broken hash", () => {
    expect(decodeHash("")).toBeNull();
    expect(decodeHash("#not json!")).toBeNull();
  });

  it("lays the array out a line per workspace and window", () => {
    const value = [1, "en", 0, 1, [[1, 1, [["editor-a", "editor", "README.md"], ["kitty-b", "kitty", null]]]]];
    expect(formatState(value)).toBe(
      '[1, "en", 0, 1, [\n' +
        "  [1, 1, [\n" +
        '    ["editor-a", "editor", "README.md"],\n' +
        '    ["kitty-b", "kitty", null]\n' +
        "  ]]\n" +
        "]]",
    );
  });
});
