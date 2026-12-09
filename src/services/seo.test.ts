import { describe, expect, it } from "vitest";
import { applyTitle, headTags, robotsTxt, siteUrlFromCname, sitemapXml, type SeoOptions } from "./seo";

const options: SeoOptions = {
  title: "Tom Weise",
  pageTitle: "Tom Weise – Web & <More>",
  themeColor: "#081011",
  touchIcon: "apple-touch-icon.png",
  description: "A description with \"quotes\" & <brackets>",
  image: "og-image.png",
  imageAlt: "alt",
  locale: "en_US",
  contentDir: "./open_folder",
  person: { name: "Tom Weise", jobTitle: "</script><script>alert(1)" },
};

describe("siteUrlFromCname", () => {
  it("makes an https root URL of the domain", () => {
    expect(siteUrlFromCname("tomweise.dev\n")).toBe("https://tomweise.dev/");
  });

  it("refuses an empty file", () => {
    expect(() => siteUrlFromCname("  \n")).toThrow();
  });
});

describe("robots and sitemap", () => {
  it("allows everything and names the sitemap", () => {
    expect(robotsTxt("https://a.dev/")).toBe(
      "User-agent: *\nAllow: /\n\nSitemap: https://a.dev/sitemap.xml\n",
    );
  });

  it("lists the site, with lastmod only when there is one", () => {
    expect(sitemapXml("https://a.dev/", "2026-09-24")).toContain(
      "<loc>https://a.dev/</loc>\n    <lastmod>2026-09-24</lastmod>",
    );
    expect(sitemapXml("https://a.dev/", null)).not.toContain("lastmod");
  });
});

describe("headTags", () => {
  const tags = headTags(options, "https://a.dev/");
  const attr = (key: string, value: string) =>
    tags.find((t) => t.attrs?.[key] === value)?.attrs;

  it("points the canonical URL and the preview at the site", () => {
    expect(attr("rel", "canonical")?.href).toBe("https://a.dev/");
    expect(attr("property", "og:url")?.content).toBe("https://a.dev/");
    expect(attr("property", "og:image")?.content).toBe("https://a.dev/og-image.png");
  });

  it("describes the page with the configured text, unescaped for Vite to escape", () => {
    expect(attr("name", "description")?.content).toBe(options.description);
    expect(attr("property", "og:description")?.content).toBe(options.description);
  });

  it("titles the preview with the page title and names the site", () => {
    expect(attr("property", "og:title")?.content).toBe(options.pageTitle);
    expect(attr("property", "og:site_name")?.content).toBe("Tom Weise");
    expect(attr("name", "twitter:title")?.content).toBe(options.pageTitle);
    expect(attr("name", "twitter:image")?.content).toBe("https://a.dev/og-image.png");
  });

  it("adds the theme colour and a root-relative touch icon", () => {
    expect(attr("name", "theme-color")?.content).toBe("#081011");
    expect(attr("rel", "apple-touch-icon")?.href).toBe("/apple-touch-icon.png");
  });

  it("writes JSON-LD that cannot close its own script element", () => {
    const script = tags.find((t) => t.tag === "script");
    const json = String(script?.children);
    expect(json).not.toContain("</script>");
    const data = JSON.parse(json);
    expect(data["@graph"][1]).toMatchObject({
      "@type": "Person",
      name: "Tom Weise",
      url: "https://a.dev/",
      image: "https://a.dev/og-image.png",
      jobTitle: "</script><script>alert(1)",
    });
  });
});

describe("applyTitle", () => {
  const html =
    '<head><title>Tom Weise</title></head><div id="root"><main class="prerender"><h1>Tom Weise</h1><section><h1>Post</h1></section></main></div>';

  it("replaces the title and the prerender's heading, escaped, with the description under it", () => {
    const out = applyTitle(html, options);
    expect(out).toContain("<title>Tom Weise – Web &amp; &lt;More&gt;</title>");
    expect(out).toContain(
      '<main class="prerender"><h1>Tom Weise – Web &amp; &lt;More&gt;</h1><p>A description with &quot;quotes&quot; &amp; &lt;brackets&gt;</p>',
    );
  });

  it("leaves the content's own headings alone", () => {
    expect(applyTitle(html, options)).toContain("<section><h1>Post</h1></section>");
  });
});
