import { describe, expect, it } from "vitest";
import { decodeDesktop } from "../utils/urlState";
import { fileLink, rssItems, rssXml, type RssOptions } from "./rss";
import type { FileNode, TreeNode } from "./types";

const options: RssOptions = { title: "Tom & co", description: "d", folder: "blog" };

const post = (name: string, content: string, modified?: string): FileNode => ({
  kind: "file",
  name,
  path: `blog/${name}`,
  type: "md",
  content,
  modified,
});

const tree: TreeNode[] = [
  { kind: "file", name: "README.md", path: "README.md", type: "md", content: "# Home" },
  {
    kind: "folder",
    name: "blog",
    children: [
      post("old.md", "# Old <post>\n\nFirst **bold** [link](x.md) text.", "2026-01-01T00:00:00Z"),
      post("new.md", "No heading here.", "2026-03-01T00:00:00Z"),
      { kind: "file", name: "pic.png", path: "blog/pic.png", type: "unsupported", content: "" },
    ],
  },
];

describe("fileLink", () => {
  it("opens the file in one fullscreen editor", () => {
    const hash = fileLink("https://a.dev/", "blog/ī.md").split("#")[1];
    const desktop = decodeDesktop(hash);
    expect(desktop?.fullscreen).toBe(true);
    expect(Object.values(desktop?.windows ?? {})).toMatchObject([{ app: "editor", arg: "blog/ī.md" }]);
  });
});

describe("rssItems", () => {
  it("lists the folder's markdown in the tree's order, not by date", () => {
    expect(rssItems(tree, "blog").map((item) => item.path)).toEqual(["blog/old.md", "blog/new.md"]);
  });

  it("takes the title from the heading, else the file name", () => {
    const items = rssItems(tree, "blog");
    expect(items.map((item) => item.title)).toEqual(["Old <post>", "new"]);
  });

  it("summarises the first paragraph without Markdown marks", () => {
    expect(rssItems(tree, "blog")[0].summary).toBe("First bold link text.");
  });

  it("keeps angle brackets and snake_case, drops emphasis and quote marks", () => {
    const items = rssItems(
      [{ kind: "folder", name: "blog", children: [post("a.md", "> Use <b> and my_var, _really_ **now**.")] }],
      "blog",
    );
    expect(items[0].summary).toBe("Use <b> and my_var, really now.");
  });

  it("is empty for a missing folder", () => {
    expect(rssItems(tree, "nope")).toEqual([]);
  });
});

describe("rssXml", () => {
  const xml = rssXml(options, "https://a.dev/", rssItems(tree, "blog"));

  it("escapes what it writes", () => {
    expect(xml).toContain("<title>Tom &amp; co</title>");
    expect(xml).toContain("<title>Old &lt;post&gt;</title>");
  });

  it("escapes a summary for HTML as well, since a reader renders it as HTML", () => {
    const xml = rssXml(options, "https://a.dev/", [{ title: "t", path: "blog/a.md", summary: "R&D <div>", date: null }]);
    expect(xml).toContain("<description>R&amp;amp;D &amp;lt;div&amp;gt;</description>");
  });

  it("dates items in RFC 822", () => {
    expect(xml).toContain("<pubDate>Sun, 01 Mar 2026 00:00:00 GMT</pubDate>");
  });

  it("is a valid empty feed with no posts", () => {
    expect(rssXml(options, "https://a.dev/", [])).not.toContain("<item>");
  });
});
