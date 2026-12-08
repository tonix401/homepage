import { describe, expect, it } from "vitest";
import { mkdirSync, mkdtempSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { readPublicFolder } from "./publicFolder";

describe("readPublicFolder", () => {
  it("lists folders before files, with the URL each is served at", () => {
    const dir = mkdtempSync(join(tmpdir(), "public-"));
    mkdirSync(join(dir, "img"));
    mkdirSync(join(dir, "empty"));
    writeFileSync(join(dir, "img", "a.png"), "");
    writeFileSync(join(dir, "CNAME"), "");
    expect(readPublicFolder(dir)).toEqual([
      { name: "empty", url: "/empty", children: [] },
      { name: "img", url: "/img", children: [{ name: "a.png", url: "/img/a.png" }] },
      { name: "CNAME", url: "/CNAME" },
    ]);
  });
});
