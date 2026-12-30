import { describe, expect, it } from "vitest";
import { bonesOf, REST } from "@/features/play/people/bones";
import { skeleton } from "@/features/play/people/skeleton";
import { WORLD } from "@/features/play/people/frames";
import {
  closeFrame,
  portraitView,
  previewSize,
  PreviewPace,
  previewCentre,
} from "../previewSurface";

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
  it("fills a phone close-up without shrinking the face or cropping the shoulders at a portrait edge", () => {
    const square = closeFrame(800, 900);
    const phone = previewSize(364, 243, 2, true);
    expect(phone).toEqual({ width: 728, height: 486 });
    expect(closeFrame(phone.width, phone.height)).toEqual(square);
    const tall = previewSize(299, 432, 2, true);
    expect(tall).toEqual({ width: 598, height: 864 });
    const portrait = closeFrame(tall.width, tall.height);
    expect((portrait.span * tall.width) / tall.height).toBeCloseTo((square.span * 8) / 9);
    expect(portrait.below - square.below).toBeCloseTo((portrait.span - square.span) / 4);
  });
  it("keeps framing and depth order through a portrait turn at different body sizes", () => {
    for (const [width, height] of [
      [810, 920],
      [374, 244],
      [530, 851],
    ] as const) {
      const { span, below } = closeFrame(width, height);
      for (const scale of [0.92, 1.12]) {
        for (const y of [-0.055, 0, 0.055]) {
          const { matrix: m, to, up } = portraitView(width, height, [0, y, 1.66], scale);
          const project = (distance: number) => {
            // A 30 mm span at cheek height at each of three depths.
            const p = [
              0.03 * scale,
              (y + to[1] * distance) * scale,
              (1.66 - below + to[2] * distance) * scale,
              1,
            ];
            const row = (r: number) => p.reduce((sum, x, i) => sum + m[4 * i + r]! * x, 0);
            return { width: -row(0) / row(3), level: row(1) / row(3), depth: row(2) / row(3) };
          };
          const nose = project(0.11),
            cheek = project(0.036),
            ear = project(-0.02);
          expect(cheek.width).toBeCloseTo((0.06 * height) / (span * width));
          expect(nose.level).toBeCloseTo(0);
          expect(ear.level).toBeCloseTo(0);
          expect(nose.width).toBeGreaterThan(ear.width);
          expect(nose.width / ear.width).toBeLessThan(1.1);
          expect(ear.depth).toBeGreaterThan(cheek.depth);
          expect(cheek.depth).toBeGreaterThan(nose.depth);
          expect(to[1] * up[1] + to[2] * up[2]).toBeCloseTo(0);
        }
      }
    }
  });
  it("keeps oversized or rotated close-ups in the existing pixel budget", () => {
    for (const [w, h] of [
      [390, 239],
      [120, 710],
      [2128, 2020],
      [2048, 340],
      [0, 0],
    ] as const) {
      const size = previewSize(w, h, 3, true);
      expect(size.width * size.height).toBeLessThanOrEqual(1024 * 1152);
      expect(size.width * size.height).toBeGreaterThan(0);
      expect(size.width / size.height).toBeGreaterThanOrEqual(0.55);
      expect(size.width / size.height).toBeLessThanOrEqual(2.01);
    }
  });
  it("keeps long props inside both mirror edges without chasing short grips or aiming at camera", () => {
    const view = 1.027;
    for (const angle of [0, Math.PI]) {
      const pan = previewCentre(WORLD, 1.36, angle, 1.07, view);
      expect(Math.abs(1.36 * 1.07 * Math.cos(angle) - pan)).toBeLessThan(view - 0.1);
      expect(Math.abs(pan)).toBeLessThan(view - 0.45);
      expect(Math.abs(previewCentre(WORLD, 0.29, angle, 1, view))).toBe(0);
    }
    expect(previewCentre(WORLD, 1.1, Math.PI / 2, 1.05, view)).toBe(0);
  });
  it("lets a slung gun leave the mirror without following the loose hand", () => {
    const start = { ...bonesOf(skeleton(REST, { woman: true, build: 1 })), grip: WORLD };
    const empty = { ...WORLD, y: [0, -1, 0] as const };
    const pan = (amount: number, returning = false) =>
      previewCentre(empty, 1.3, 0, 1, 1.02, { kind: "rifle", start, amount, returning });
    expect(pan(0)).toBeGreaterThan(pan(0.5));
    expect(pan(0.5)).toBeGreaterThan(0);
    expect(pan(1)).toBeCloseTo(0);
    expect(pan(1, true)).toBeCloseTo(0);
    expect(pan(0, true)).toBeCloseTo(previewCentre(empty, 1.3, 0, 1, 1.02));
  });
  it("gives input a turn on a slow renderer and always resumes the animation", () => {
    const pace = new PreviewPace();
    pace.optIn();
    expect(pace.yieldToInput(0, 33)).toBe(false);
    expect(pace.yieldToInput(900, 900)).toBe(true);
    expect(pace.yieldToInput(936, 936)).toBe(true);
    expect(pace.yieldToInput(1080, 1080)).toBe(false);
    expect(pace.yieldToInput(1480, 400)).toBe(true);
    expect(pace.yieldToInput(1890, 810)).toBe(false);
    expect(pace.yieldToInput(12000, 10110)).toBe(false);
    expect(pace.yieldToInput(12039, 39)).toBe(false);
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
