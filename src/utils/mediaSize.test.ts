import { describe, expect, it } from "vitest";
import { imageSize, mediaKey, videoAspect } from "./mediaSize";

const sizes = { "/a/b c.webp": [400, 200], "/clip.mp4": [1920, 1080], "/poster.webp": [4, 3] } as const;

describe("mediaKey", () => {
  it("treats relative, dot and root paths as the one file, and drops query and hash", () => {
    for (const src of ["a/b c.webp", "./a/b c.webp", "/a/b c.webp", "a/b%20c.webp?v=2#x"]) expect(mediaKey(src)).toBe("/a/b c.webp");
  });

  it("keeps a name a stray % cannot decode", () => {
    expect(mediaKey("100%.png")).toBe("/100%.png");
  });
});

describe("imageSize", () => {
  it("gives an image without sizes the file's own", () => {
    expect(imageSize("a/b c.webp", undefined, undefined, sizes)).toEqual({ width: 400, height: 200 });
  });

  it("fills in the missing side in proportion", () => {
    expect(imageSize("a/b c.webp", "200", undefined, sizes)).toEqual({ height: 100 });
    expect(imageSize("a/b c.webp", undefined, 50, sizes)).toEqual({ width: 100 });
  });

  it("leaves both sides, a percentage and an unknown file alone", () => {
    expect(imageSize("a/b c.webp", "10", "10", sizes)).toEqual({});
    expect(imageSize("a/b c.webp", "50%", undefined, sizes)).toEqual({});
    expect(imageSize("https://example.com/x.png", undefined, undefined, sizes)).toEqual({});
    expect(imageSize(undefined, undefined, undefined, sizes)).toEqual({});
  });
});

describe("videoAspect", () => {
  it("takes the first file the build knows: the poster, then the sources", () => {
    expect(videoAspect(["poster.webp", "clip.mp4"], sizes)).toBe("4 / 3");
    expect(videoAspect([undefined, "gone.mp4", "clip.mp4"], sizes)).toBe("1920 / 1080");
    expect(videoAspect(["gone.mp4"], sizes)).toBeNull();
  });
});
