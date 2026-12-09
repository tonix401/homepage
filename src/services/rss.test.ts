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
      post("old.md", "# Old <post>\n\n<!-- description: What R&D\n  means here. -->\n\nFirst **bold** [link](x.md) text.", "2026-01-01T00:00:00Z"),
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

  it("takes the description from the post's comment, on one line", () => {
    expect(rssItems(tree, "blog")[0].summary).toBe("What R&D means here.");
  });

  it("has no description without the comment, whatever the post opens with", () => {
    const items = rssItems(
      [{ kind: "folder", name: "blog", children: [post("a.md", "<style>p { color: red }</style>\n\nSome text.")] }],
      "blog",
    );
    expect(items[0].summary).toBe("");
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

  it("leaves out the description of a post without one", () => {
    expect(xml.split("<item>")[2]).not.toContain("<description>");
  });

  it("dates items in RFC 822", () => {
    expect(xml).toContain("<pubDate>Sun, 01 Mar 2026 00:00:00 GMT</pubDate>");
  });

  it("is a valid empty feed with no posts", () => {
    expect(rssXml(options, "https://a.dev/", [])).not.toContain("<item>");
  });
});
