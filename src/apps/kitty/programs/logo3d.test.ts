import { describe, expect, it } from "vitest";
import { COLS, ROWS, buildCloud, renderFrame } from "./logo3d";

/** A filled square, 40 of 64 pixels a side, centred. */
function square() {
  const size = 64;
  const mask = new Uint8Array(size * size);
  for (let j = 12; j < 52; j++) for (let i = 12; i < 52; i++) mask[j * size + i] = 1;
  return buildCloud(mask, size);
}

const inked = (frame: string) => frame.replace(/[ \n]/g, "").length;

describe("logo3d", () => {
  const cloud = square();

  it("draws ROWS lines of COLS columns, in the donut's characters", () => {
    const lines = renderFrame(cloud, 0.4).split("\n");
    expect(lines).toHaveLength(ROWS);
    for (const line of lines) expect(line).toMatch(new RegExp(`^[ .,\\-~:;=!*#$@]{${COLS}}$`));
  });

  it("extrudes: the edge-on solid is not a hairline", () => {
    const edgeOn = renderFrame(cloud, Math.PI / 2);
    expect(inked(edgeOn)).toBeGreaterThan(0);
    expect(inked(edgeOn)).toBeLessThan(inked(renderFrame(cloud, 0)));
  });

  it("still shows the back face after a half turn", () => {
    expect(inked(renderFrame(cloud, Math.PI))).toBeGreaterThan(0);
  });

  it("shades by light: a turn changes the picture", () => {
    expect(renderFrame(cloud, 0.3)).not.toBe(renderFrame(cloud, 0.9));
  });
});
