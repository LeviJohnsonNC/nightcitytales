import { describe, expect, it } from "vitest";
import { previewSize, PreviewPace } from "../previewSurface";

describe("the appearance mirror", () => {
  it("sizes the image to the visible portrait and caps larger surfaces", () => {
    expect(previewSize(400, 1000, 2)).toEqual({ width: 800, height: 900 });
    expect(previewSize(700, 450, 1)).toEqual({ width: 488, height: 549 });
    expect(previewSize(1400, 1400, 3)).toEqual({ width: 1024, height: 1152 });
    expect(previewSize(0, 0, 1).height).toBeGreaterThan(0);
    for (const [w, h] of [
      [266, 339],
      [102, 540],
      [710, 258],
      [2000, 3000],
    ] as const) {
      const size = previewSize(w, h, 2.625);
      expect(9 * size.width).toBe(8 * size.height);
    }
  });
  it("only rests a passive editor after repeated slow frames", () => {
    const pace = new PreviewPace();
    for (const delay of [800, 24, 35, 240, 520, 6000, 50, 230, 290]) {
      expect(pace.hold(delay, true)).toBe(false);
    }
    expect(pace.hold(544, true)).toBe(true);
    pace.optIn();
    for (let i = 0; i < 6; i++) expect(pace.hold(693, true)).toBe(false);
  });
  it("leaves deliberate motion, outfit changes and deployables alone", () => {
    const pace = new PreviewPace();
    for (let i = 0; i < 6; i++) expect(pace.hold(478, false)).toBe(false);
    expect(pace.hold(378, true)).toBe(false);
    expect(pace.hold(650, true)).toBe(false);
    expect(pace.hold(19, true)).toBe(false);
  });
});
