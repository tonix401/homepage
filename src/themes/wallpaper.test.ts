import { describe, it, expect } from "vitest";
import { THEME_IDS, themeTokens } from "./theme";
import { SUBJECT_IDS } from "./subjects";
import { backgroundSvg, backgroundUrl, subjectIconSvg, subjectIconUrl, wallpaperSvg, wallpaperUrl } from "./wallpaper";

const DRAWINGS: readonly string[] = ["cat"];

describe("backgroundSvg", () => {
  it("is the wallpaper's gradient with no subject on it", () => {
    for (const theme of THEME_IDS) {
      const svg = backgroundSvg(theme);
      const { wallInner, wallOuter } = themeTokens(theme);
      expect(svg).toContain(`stop-color="${wallInner}"`);
      expect(svg).toContain(`stop-color="${wallOuter}"`);
      expect(svg).not.toMatch(/<(filter|path|ellipse|g) /);
      // The same frame and gradient as the wallpaper with a subject.
      expect(wallpaperSvg(theme, "cat").startsWith(svg.split("</defs>")[0])).toBe(true);
    }
  });

  it("is built once per theme", () => {
    expect(backgroundUrl("teal")).toBe(backgroundUrl("teal"));
    expect(backgroundUrl("teal")).not.toBe(backgroundUrl("rose"));
  });
});

describe("wallpaperSvg", () => {
  it("paints every subject in every theme's colours, with nothing left over", () => {
    for (const theme of THEME_IDS) {
      for (const subject of SUBJECT_IDS) {
        const svg = wallpaperSvg(theme, subject);
        const { wallLogo, primary, wallInner, wallOuter } = themeTokens(theme);
        // Logos are filled with the logo colour; drawings are lines in primary.
        expect(svg).toContain(DRAWINGS.includes(subject) ? `color="${primary}"` : `fill="${wallLogo}"`);
        expect(svg).toContain(`stop-color="${wallInner}"`);
        expect(svg).toContain(`stop-color="${wallOuter}"`);
        expect(svg).not.toContain("undefined");
        expect(svg).not.toContain("NaN");
        expect(svg).not.toContain("${");
      }
    }
  });

  it("glows a logo with stacked strokes, not a filter, and the cat with one blur filter", () => {
    // A large blur filter showed a hard tile seam in Chrome at a fractional display scale.
    for (const subject of SUBJECT_IDS.filter((s) => s !== "cat")) {
      const svg = wallpaperSvg("blue", subject);
      expect(svg).not.toContain("<filter");
      expect(svg.match(/<use href="#glow-shape"/g)!.length).toBeGreaterThan(8);
      // The shape is written once, under the glow, and once as the crisp logo.
      expect(svg.match(/<path /g)).toHaveLength(2);
    }
    const cat = wallpaperSvg("blue", "cat");
    expect(cat.match(/<filter /g)).toHaveLength(1);
    expect(cat.match(/filter="url\(#glow\)"/g)).toHaveLength(1);
  });

  it("makes each glow layer fainter and wider, and the light fall off outwards", () => {
    const svg = wallpaperSvg("blue", "nixos");
    const layers = [...svg.matchAll(/<use href="#glow-shape" stroke-width="([\d.]+)" stroke-opacity="([\d.]+)"/g)].map(
      (m) => [Number(m[1]), Number(m[2])],
    );
    for (let i = 1; i < layers.length; i++) expect(layers[i][0]).toBeGreaterThan(layers[i - 1][0]);
    // Light at the edge is the old glow's: 1.5a - 0.5a² of the blur's half, give or take a band.
    const light = (from: number) => 1 - layers.slice(from).reduce((rest, [, opacity]) => rest * (1 - opacity), 1);
    expect(light(0)).toBeGreaterThan(0.55);
    expect(light(0)).toBeLessThan(0.65);
    expect(light(layers.length - 1)).toBeLessThan(0.01);
  });

  it("gives each subject a different picture", () => {
    const bodies = SUBJECT_IDS.map((s) => wallpaperSvg("blue", s).split("</defs>").slice(1).join("</defs>"));
    expect(new Set(bodies).size).toBe(SUBJECT_IDS.length);
  });

  it("no longer carries the original blue in any other theme", () => {
    expect(wallpaperSvg("rose", "nixos")).not.toContain("#0027a3");
  });
});

describe("wallpaperUrl", () => {
  it("is an SVG data URL, and the same string on every call", () => {
    const url = wallpaperUrl("teal", "tux");
    expect(url.startsWith("data:image/svg+xml,")).toBe(true);
    expect(wallpaperUrl("teal", "tux")).toBe(url);
    expect(decodeURIComponent(url.slice("data:image/svg+xml,".length))).toBe(
      wallpaperSvg("teal", "tux"),
    );
  });

  it("differs by theme and by subject", () => {
    expect(wallpaperUrl("teal", "tux")).not.toBe(wallpaperUrl("rose", "tux"));
    expect(wallpaperUrl("teal", "tux")).not.toBe(wallpaperUrl("teal", "hyprland"));
  });
});

describe("subjectIconSvg", () => {
  it("draws every subject in the theme's primary, with no background", () => {
    for (const theme of THEME_IDS) {
      const { primary, wallLogo, wallInner } = themeTokens(theme);
      for (const subject of SUBJECT_IDS) {
        const svg = subjectIconSvg(theme, subject);
        expect(svg).toContain(primary);
        expect(svg).not.toContain(wallLogo);
        expect(svg).not.toContain(wallInner);
      }
    }
  });

  it("crops to the box every subject is fitted into, so all four share a shape", () => {
    const boxes = SUBJECT_IDS.map((subject) =>
      /viewBox="([^"]+)"/.exec(subjectIconSvg("blue", subject))![1],
    );
    expect(new Set(boxes).size).toBe(1);
  });

  it("builds each icon's URL once", () => {
    expect(subjectIconUrl("teal", "tux")).toBe(subjectIconUrl("teal", "tux"));
  });
});
