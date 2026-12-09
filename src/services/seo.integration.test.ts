/**
 * The built site as a crawler and a link preview see it. `seo.test.ts` checks
 * each helper on its own; this builds the real site with the real config,
 * once, and checks what lands in `dist`: that the plugins agree with each
 * other, that every file a tag names was emitted, and that the result follows
 * the usual SEO rules (one title of search-result length, one canonical URL,
 * a complete Open Graph card, a sitemap the robots file points at).
 */
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { build } from "vite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const root = resolve(import.meta.dirname, "../..");
const outDir = mkdtempSync(join(tmpdir(), "homepage-seo-"));
const siteUrl = `https://${readFileSync(join(root, "public/CNAME"), "utf-8").trim()}/`;

let html = "";
const read = (file: string) => readFileSync(join(outDir, file), "utf-8");

beforeAll(async () => {
  await build({
    root,
    configFile: join(root, "vite.config.ts"),
    logLevel: "silent",
    build: { outDir, emptyOutDir: true },
  });
  html = read("index.html");
}, 60_000);

afterAll(() => rmSync(outDir, { recursive: true, force: true }));

function decode(text: string): string {
  return text
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&");
}

/** Every `<tag …>` in `source`, as its decoded attributes. */
function tags(source: string, tag: string): Record<string, string>[] {
  return [...source.matchAll(new RegExp(`<${tag}\\b([^>]*)>`, "gi"))].map(([, attrs]) =>
    Object.fromEntries(
      [...attrs.matchAll(/([\w:-]+)(?:="([^"]*)")?/g)].map(([, key, value]) => [key, decode(value ?? "")]),
    ),
  );
}

const head = () => html.slice(0, html.indexOf("</head>"));
const metas = () => tags(head(), "meta");
const links = () => tags(head(), "link");

/** The `content` of every meta tag with this `name` or `property`. */
const meta = (key: string) =>
  metas()
    .filter((m) => m.name === key || m.property === key)
    .map((m) => m.content);

/** The one meta tag with this `name` or `property`; fails on none or several. */
function only(key: string): string {
  const found = meta(key);
  expect(found, key).toHaveLength(1);
  return found[0];
}

/** A URL on this site, as the file in `dist` it is served from. */
function servedFile(url: string): string {
  const path = new URL(url, siteUrl);
  expect(path.origin, url).toBe(new URL(siteUrl).origin);
  return join(outDir, decodeURIComponent(path.pathname));
}

function pngSize(file: string): { width: number; height: number } {
  const bytes = readFileSync(file);
  expect(bytes.subarray(1, 4).toString("ascii"), file).toBe("PNG");
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
}

function text(markup: string): string {
  return decode(markup.replace(/<[^>]*>/g, " ")).replace(/\s+/g, " ").trim();
}

describe("the document", () => {
  it("is HTML5 in a declared language, with the charset early and a mobile viewport", () => {
    expect(html).toMatch(/^<!doctype html>/i);
    expect(tags(html, "html")[0].lang).toBe("en");
    // A browser only honours a charset declared in the first 1024 bytes.
    expect(html.search(/<meta charset="utf-8"/i)).toBeGreaterThan(-1);
    expect(html.search(/<meta charset="utf-8"/i)).toBeLessThan(1024);
    expect(only("viewport")).toContain("width=device-width");
  });

  it("matches its language to the Open Graph locale", () => {
    expect(only("og:locale").split("_")[0]).toBe(tags(html, "html")[0].lang);
  });

  it("lets search engines index it", () => {
    for (const key of ["robots", "googlebot"]) {
      for (const content of meta(key)) expect(content).not.toMatch(/noindex|nofollow|none/i);
    }
  });

  it("declares no meta tag twice", () => {
    const keys = metas()
      .map((m) => m.name ?? m.property)
      .filter(Boolean);
    expect(keys).toEqual([...new Set(keys)]);
  });
});

describe("title and description", () => {
  it("has one title, short enough to show uncut in a search result", () => {
    const titles = [...html.matchAll(/<title>([^<]*)<\/title>/g)].map(([, t]) => decode(t));
    expect(titles).toHaveLength(1);
    expect(titles[0].length).toBeGreaterThanOrEqual(30);
    expect(titles[0].length).toBeLessThanOrEqual(60);
  });

  it("gives the preview cards the same title", () => {
    const title = decode(html.match(/<title>([^<]*)<\/title>/)![1]);
    expect(only("og:title")).toBe(title);
    expect(only("twitter:title")).toBe(title);
  });

  it("has one description of snippet length, the same in the preview cards", () => {
    const description = only("description");
    expect(description.length).toBeGreaterThanOrEqual(70);
    expect(description.length).toBeLessThanOrEqual(160);
    expect(only("og:description")).toBe(description);
    expect(only("twitter:description")).toBe(description);
  });
});

describe("canonical URL", () => {
  it("is one absolute https URL: the site's root, from public/CNAME", () => {
    const canonical = links().filter((l) => l.rel === "canonical");
    expect(canonical).toHaveLength(1);
    expect(canonical[0].href).toBe(siteUrl);
    expect(siteUrl).toMatch(/^https:\/\/[^/]+\/$/);
  });

  it("is the URL the preview card links to", () => {
    expect(only("og:url")).toBe(siteUrl);
  });

  it("is also what 404.html says, so a mistyped path points crawlers home", () => {
    expect(read("404.html")).toBe(html);
  });
});

describe("link previews", () => {
  it("has a complete Open Graph card", () => {
    expect(only("og:type")).toBe("website");
    for (const key of ["og:site_name", "og:image:alt"]) expect(only(key)).not.toBe("");
  });

  it("points og:image at an emitted 1200×630 PNG of the declared size", () => {
    const image = only("og:image");
    expect(image).toMatch(/^https:\/\//);
    const file = servedFile(image);
    expect(existsSync(file), image).toBe(true);
    expect(pngSize(file)).toEqual({
      width: Number(only("og:image:width")),
      height: Number(only("og:image:height")),
    });
    expect(pngSize(file)).toEqual({ width: 1200, height: 630 });
    // Facebook refuses images over 8 MB; WhatsApp is stricter, around 600 kB.
    expect(statSync(file).size).toBeLessThan(5 * 1024 * 1024);
  });

  it("shows the same image, large, on X", () => {
    expect(only("twitter:card")).toBe("summary_large_image");
    expect(only("twitter:image")).toBe(only("og:image"));
    expect(only("twitter:image:alt")).toBe(only("og:image:alt"));
  });
});

describe("icons", () => {
  it("links a favicon and a 180×180 touch icon, both emitted", () => {
    const icon = links().find((l) => l.rel === "icon");
    expect(icon).not.toBeUndefined();
    expect(existsSync(servedFile(icon!.href)), icon!.href).toBe(true);

    const touch = links().find((l) => l.rel === "apple-touch-icon");
    expect(touch).not.toBeUndefined();
    expect(pngSize(servedFile(touch!.href))).toEqual({ width: 180, height: 180 });
  });

  it("sets a theme colour", () => {
    expect(only("theme-color")).toMatch(/^#[0-9a-f]{6}$/i);
  });
});

describe("structured data", () => {
  const graph = () => {
    const scripts = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
    expect(scripts).toHaveLength(1);
    const data = JSON.parse(scripts[0][1]);
    expect(data["@context"]).toBe("https://schema.org");
    return data["@graph"] as Record<string, unknown>[];
  };

  it("describes the site as a WebSite at the canonical URL", () => {
    const site = graph().find((node) => node["@type"] === "WebSite");
    expect(site).toMatchObject({ url: siteUrl, description: only("description") });
  });

  it("describes its author as a Person whose image and profiles resolve", () => {
    const person = graph().find((node) => node["@type"] === "Person")!;
    expect(person.name).toBe(only("author"));
    expect(person.url).toBe(siteUrl);
    expect(existsSync(servedFile(String(person.image)))).toBe(true);
    for (const profile of person.sameAs as string[]) expect(profile).toMatch(/^https:\/\//);
  });
});

describe("robots.txt and sitemap.xml", () => {
  it("allows every crawler and names the sitemap by absolute URL", () => {
    const robots = read("robots.txt");
    expect(robots).toMatch(/^User-agent: \*$/m);
    expect(robots).not.toMatch(/^Disallow: \/\s*$/m);
    expect(robots).toMatch(new RegExp(`^Sitemap: ${siteUrl}sitemap\\.xml$`, "m"));
  });

  it("lists the canonical URL, dated by a real day that is not in the future", () => {
    const sitemap = read("sitemap.xml");
    expect(sitemap).toMatch(/^<\?xml version="1.0" encoding="UTF-8"\?>/);
    expect(sitemap).toContain('xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"');
    expect([...sitemap.matchAll(/<loc>([^<]*)<\/loc>/g)].map(([, loc]) => loc)).toEqual([siteUrl]);
    const lastmod = sitemap.match(/<lastmod>(\d{4}-\d{2}-\d{2})<\/lastmod>/)?.[1];
    // Outside a git checkout there is no lastmod, which the sitemap allows.
    if (lastmod) {
      expect(Number.isNaN(Date.parse(lastmod))).toBe(false);
      expect(Date.parse(lastmod)).toBeLessThanOrEqual(Date.now());
    }
  });
});

describe("rss.xml", () => {
  it("is announced in the head and emitted", () => {
    const feed = links().find((l) => l.rel === "alternate" && l.type === "application/rss+xml");
    expect(feed?.href).toBe(`${siteUrl}rss.xml`);
    expect(existsSync(servedFile(feed!.href))).toBe(true);
  });

  it("links the channel and every post to the site", () => {
    const rss = read("rss.xml");
    const linksIn = [...rss.matchAll(/<link>([^<]*)<\/link>/g)].map(([, link]) => decode(link));
    expect(linksIn[0]).toBe(siteUrl);
    expect(linksIn.length).toBeGreaterThan(1);
    for (const link of linksIn) expect(link.startsWith(siteUrl), link).toBe(true);
  });
});

describe("the prerendered content", () => {
  const main = () => {
    const match = html.match(/<div id="root"><main class="prerender">([\s\S]*?)<\/main><\/div>/);
    expect(match, "#root holds the prerender").not.toBeNull();
    return match![1];
  };

  it("opens with the page title as its heading and the description under it", () => {
    const title = decode(html.match(/<title>([^<]*)<\/title>/)![1]);
    expect(main()).toMatch(/^<h1>[^<]*<\/h1><p>[^<]*<\/p>/);
    expect(text(main().match(/^<h1>([^<]*)<\/h1>/)![1])).toBe(title);
    expect(text(main().match(/<\/h1><p>([^<]*)<\/p>/)![1])).toBe(only("description"));
  });

  it("gives a crawler without JavaScript the site's text", () => {
    expect(text(main()).split(" ").length).toBeGreaterThan(300);
  });

  it("has no empty headings", () => {
    for (const [, heading] of main().matchAll(/<h[1-6][^>]*>([\s\S]*?)<\/h[1-6]>/g)) {
      expect(text(heading)).not.toBe("");
    }
  });

  it("loads nothing and links only off the site", () => {
    expect(main()).not.toMatch(/<(img|video|audio|source|iframe|style|script)\b/);
    for (const { href } of tags(main(), "a")) expect(href).toMatch(/^(https?:|mailto:)/);
  });
});
