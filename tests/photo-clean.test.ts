import { describe, expect, it } from "vitest";
import { evenLight, isSideways, quarterTurn, slopes, straighten, type Grey } from "@/lib/photo-clean";

/** Rows of small dark marks, like lines of text, sloping by `slope` and with a shadow on the left. */
function textLines(slope: number, shadow = 0): Grey {
  const [width, height] = [600, 800];
  const data = new Uint8ClampedArray(width * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const row = y - (x - width / 2) * slope;
      const ink = row > 40 && row < 760 && ((row % 24) + 24) % 24 < 8 && x > 60 && x < 540 && (x * (3 + Math.floor(row / 24))) % 11 < 7;
      data[y * width + x] = (ink ? 60 : 230) * (1 - shadow * (1 - x / width));
    }
  }
  return { data, width, height };
}

describe("cleaning a photo", () => {
  it("makes sloping text level", () => {
    const photo = evenLight(textLines(0.05));
    const found = slopes(photo);
    for (const s of found) expect(s.slope).toBeCloseTo(0.05, 2);
    for (const s of slopes(straighten(photo, found))) expect(Math.abs(s.slope)).toBeLessThan(0.005);
  });

  it("evens out a shadow without losing the ink", () => {
    const { data, width } = evenLight(textLines(0, 0.6));
    const paper = [5, 300, 595].map((x) => data[20 * width + x]!);
    for (const p of paper) expect(p).toBeGreaterThan(235);
    const line = data.slice((24 * 5 + 3) * width, (24 * 5 + 4) * width);
    for (const from of [70, 300, 500]) expect(Math.min(...line.slice(from, from + 30))).toBeLessThan(120);
  });

  it("notices a page lying on its side", () => {
    expect(isSideways(evenLight(textLines(0.02)))).toBe(false);
    expect(isSideways(evenLight(quarterTurn(textLines(0.02))))).toBe(true);
  });
});
