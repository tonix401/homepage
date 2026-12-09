import { describe, it, expect } from "vitest";
import { mkdirSync, mkdtempSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { checkOptions, type OpenFolderPluginOptions } from "./FilesConverterService";

const root = mkdtempSync(join(tmpdir(), "checks-"));
const folder = join(root, "site");
mkdirSync(join(folder, "1#docs"), { recursive: true });
writeFileSync(join(folder, "0#README.md"), "# hi\n[docs](docs/a.md)\n");
writeFileSync(join(folder, "1#docs", "a.md"), "a");

/** Each problem as `level: first line`, which is what tells them apart. */
const problems = (options: OpenFolderPluginOptions) =>
  [...checkOptions({ folderPath: folder, ...options })].map(({ level, message }) => {
    const text = typeof message === "string" ? message : message.message;
    return `${level}: ${text.split("\n")[0]}`;
  });

describe("checkOptions", () => {
  it("finds nothing wrong with a valid folder and config", () => {
    expect(
      problems({
        defaultFile: "README.md",
        collapsedFolders: ["docs"],
        menuItems: [{ label: "Home", file: null }, { label: "Docs", file: "docs/a.md" }],
        faviconPath: "/favicon.svg",
      }),
    ).toEqual([]);
  });

  it("stops at a missing folder, since every later check reads it", () => {
    expect(problems({ folderPath: join(root, "nope"), rootFolderName: "" })).toEqual([
      `error: folderPath "${join(root, "nope")}" does not exist.`,
    ]);
  });

  it("warns about each half-configured activity and menu item, in order", () => {
    expect(
      problems({
        searchBarText: "$nope",
        activities: [
          { name: "A", iconPath: "a", title: "A" },
          { name: "B", iconPath: "b", title: "B", panel: "search", text: "t" },
        ],
        menuItems: [{ label: "Both", file: "README.md", url: "https://example.com" }],
      }),
    ).toEqual([
      "warning: searchBarText contains unknown placeholder(s): $nope",
      'warning: Activity "A" specifies neither "text" nor "textFile".',
      'warning: Activity "B" specifies "panel" and also "text" or "textFile".',
      'warning: Menu item "Both" sets both "file" and "url".',
    ]);
  });

  it("reports only the first of several errors", () => {
    expect(problems({ menuItems: [{ label: "Gone", file: "gone.md" }], defaultFile: "gone.md" })).toEqual([
      'error: Menu item "Gone" points at "gone.md", which is not in the open folder.',
    ]);
  });

  it("names folder options that match no folder", () => {
    expect(problems({ reversedFolders: ["docs", "blog"] })).toEqual([
      "error: reversedFolders lists folder(s) that do not exist:",
    ]);
  });

  it("lists every broken link, with its line, as one error", () => {
    const broken = join(root, "broken");
    mkdirSync(broken);
    writeFileSync(join(broken, "README.md"), "x\n[gone](gone.md)\n[also](docs/none.md)\n");
    const [problem, ...rest] = [...checkOptions({ folderPath: broken })];
    expect(rest).toEqual([]);
    expect(problem.level).toBe("error");
    const stack = (problem.message as Error).stack ?? "";
    expect(stack).toMatch(/^Error: 2 broken links in the open folder/);
    expect(stack).toContain("line 2 of");
    expect(stack).toContain("does not exist: gone.md");
    expect(stack).toContain("line 3 of");
  });
});
