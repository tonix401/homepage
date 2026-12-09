/**
 * An RSS feed of the open folder's blog, generated at build time like
 * `seo.ts`' sitemap: `rss.xml`, and the `<link rel="alternate">` that lets a
 * reader find it.
 *
 * The site has no per-file URL (`utils/urlState.ts`: the address is the whole
 * desktop), so an item links to a desktop of one fullscreen editor on the post.
 * A post's date is its last commit (`FileNode.modified`), so a post needs no
 * frontmatter. Its description is what it says in a comment of its own,
 * `<!-- description: … -->`, which the page doesn't show; a post without one
 * has none.
 */
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { HtmlTagDescriptor, Plugin } from "vite";
import type { Desktop } from "../utils/desktop.ts";
import { encodeDesktop } from "../utils/desktopHash.ts";
import { readConfiguredTree, type OpenFolderPluginOptions } from "./FilesConverterService.ts";
import { siteUrlFromCname } from "./seo.ts";
import type { FileNode, TreeNode } from "./types.ts";

export interface RssOptions {
  title: string;
  description: string;
  /** The folder whose markdown files are the posts, as the viewer names it: `blog`. */
  folder: string;
}

export interface RssItem {
  title: string;
  /** The post's path in the viewer: `blog/hello.md`. */
  path: string;
  /** From the post's `<!-- description: … -->`; empty when it has none. */
  summary: string;
  /** ISO 8601; `null` when unknown, and the item then carries no date. */
  date: string | null;
}

/** Fixed, so the same post always has the same link. */
const WINDOW_ID = "editor-rss000";
/** Literals, not `desktop.ts`' defaults: that module imports without extensions, which Node's config loader can't follow. */
const WORKSPACE = 1;

/** The link to `path` as a fullscreen Codium window: `https://site/#<desktop>`. */
export function fileLink(siteUrl: string, path: string): string {
  const desktop: Desktop = {
    workspace: WORKSPACE,
    language: "cn",
    fullscreen: true,
    workspaces: { [WORKSPACE]: { windows: [WINDOW_ID], focus: WINDOW_ID } },
    windows: { [WINDOW_ID]: { id: WINDOW_ID, app: "editor", arg: path } },
  };
  return `${siteUrl}#${encodeDesktop(desktop)}`;
}

function escapeXml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** The first `# heading`, else the file's name without its extension. */
function titleOf(file: FileNode): string {
  return file.content.match(/^#\s+(.+)$/m)?.[1].trim() ?? file.name.replace(/\.md$/, "");
}

/**
 * The post's own `<!-- description: … -->`, on one line or several, else
 * nothing. A guess from the text would take whatever a post opens with, and
 * posts here often open with a `<style>` block.
 */
function summaryOf(content: string): string {
  return content.match(/<!--\s*description:\s*([\s\S]*?)\s*-->/i)?.[1].replace(/\s+/g, " ") ?? "";
}

function findFolder(tree: readonly TreeNode[], path: string): TreeNode[] {
  let level = [...tree];
  for (const name of path.split("/")) {
    const next = level.find((node) => node.kind === "folder" && node.name === name);
    if (!next || next.kind !== "folder") return [];
    level = next.children;
  }
  return level;
}

/** The folder's markdown files (subfolders included), in the order the tree has them: the `NN#` prefixes. */
export function rssItems(tree: readonly TreeNode[], folder: string): RssItem[] {
  const items: RssItem[] = [];
  const walk = (nodes: readonly TreeNode[]) => {
    for (const node of nodes) {
      if (node.kind === "folder") walk(node.children);
      else if (node.type === "md") {
        items.push({
          title: titleOf(node),
          path: node.path,
          summary: summaryOf(node.content),
          date: node.modified ?? null,
        });
      }
    }
  };
  walk(findFolder(tree, folder));
  return items;
}

export function rssXml(options: RssOptions, siteUrl: string, items: readonly RssItem[]): string {
  const date = (iso: string) => new Date(iso).toUTCString();
  const newest = items.map((item) => item.date ?? "").reduce((a, b) => (b > a ? b : a), "");
  return [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">`,
    `  <channel>`,
    `    <title>${escapeXml(options.title)}</title>`,
    `    <link>${siteUrl}</link>`,
    `    <description>${escapeXml(options.description)}</description>`,
    `    <atom:link href="${siteUrl}rss.xml" rel="self" type="application/rss+xml"/>`,
    ...(newest ? [`    <lastBuildDate>${date(newest)}</lastBuildDate>`] : []),
    ...items.flatMap((item) => {
      const link = escapeXml(fileLink(siteUrl, item.path));
      return [
        `    <item>`,
        `      <title>${escapeXml(item.title)}</title>`,
        `      <link>${link}</link>`,
        `      <guid isPermaLink="false">${escapeXml(item.path)}</guid>`,
        ...(item.date ? [`      <pubDate>${date(item.date)}</pubDate>`] : []),
        // A reader renders `description` as HTML, so the summary is text to escape twice.
        // A post with none has no `description`: an item needs only a title.
        ...(item.summary ? [`      <description>${escapeXml(escapeXml(item.summary))}</description>`] : []),
        `    </item>`,
      ];
    }),
    `  </channel>`,
    `</rss>`,
    ``,
  ].join("\n");
}

export function rssLinkTag(title: string, siteUrl: string): HtmlTagDescriptor {
  return {
    tag: "link",
    attrs: { rel: "alternate", type: "application/rss+xml", title, href: `${siteUrl}rss.xml` },
    injectTo: "head",
  };
}

export function rssPlugin(options: RssOptions, folder: OpenFolderPluginOptions): Plugin {
  let siteUrl = "";
  const build = () => rssXml(options, siteUrl, rssItems(readConfiguredTree(folder), options.folder));
  return {
    name: "rss",
    configResolved(config) {
      const cname = resolve(config.publicDir, "CNAME");
      if (!existsSync(cname)) {
        throw new Error(
          `rss: ${cname} does not exist.\n` +
            `  Fix: add the site's domain there, as GitHub Pages expects it.`,
        );
      }
      siteUrl = siteUrlFromCname(readFileSync(cname, "utf-8"));
    },
    transformIndexHtml() {
      return [rssLinkTag(options.title, siteUrl)];
    },
    generateBundle() {
      this.emitFile({ type: "asset", fileName: "rss.xml", source: build() });
    },
    configureServer(server) {
      server.middlewares.use("/rss.xml", (_req, res) => {
        res.setHeader("Content-Type", "application/rss+xml; charset=utf-8");
        res.end(build());
      });
    },
  };
}
