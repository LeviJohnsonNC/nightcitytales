import { describe, expect, it } from "vitest";
import { dot, type V } from "@/features/play/people/frames";
import { charging, duelAngle, firingAngle, portraitAngle } from "../stage/closeUp";

describe("the defender's shoulder", () => {
  it.each([
    [1440, 900],
    [390, 844],
    [320, 568],
    [568, 320],
    [2560, 1080],
  ])("holds the attacker in frame as the defender leaves it at %i × %i", (width, height) => {
    for (const side of [-1, 1])
      for (const t of [0, 0.25, 0.5, 0.75, 1]) {
        for (const span of [1.4, 2, 3.2]) {
          const face: V = [0, 0, 1.56];
          const near: V = [0, span, 1.75];
          const lens = duelAngle({ width, height }, 2, face, near, side, t);
          const farEye = lens.project(face);
          expect((lens.project(near).x - farEye.x) * side).toBeGreaterThan(0);
          const fromCentre = side * (0.5 - farEye.x / width);
          expect(fromCentre).toBeGreaterThan(0.1);
          expect(fromCentre).toBeLessThan(0.32);
          expect(farEye.y / height).toBeGreaterThan(0.35);
          expect(farEye.y / height).toBeLessThan(0.65);
        }
      }
  });
});

describe("over the shoulder", () => {
  it("moves the charge from the coils to the muzzle without lighting a conventional gun", () => {
    const hand: V = [0, 0, 1.36],
      end: V = [0, 1, 1.36];
    const pulse = (t: number) => charging({ t, gun: { power: 2.4, charge: "rail" } }, hand, end)!;
    expect(pulse(0).power).toBe(0);
    expect(pulse(0.5).at[1]).toBeGreaterThan(pulse(0).at[1]);
    expect(pulse(0.5).at[1]).toBeLessThan(pulse(1).at[1]);
    expect(pulse(1).at).toEqual(end);
    expect(pulse(1).power).toBe(1);
    expect(charging({ t: 1, gun: { power: 1, charge: null } }, hand, end)).toBeUndefined();
    expect(charging({ t: 1 }, hand, end)).toBeUndefined();
  });

  it("reveals the face first, clearing the scope on the way to profile", () => {
    const lens = (reach: number, t: number) =>
      portraitAngle({ width: 390, height: 844 }, 2, [0, 0, 1.65], [reach, 0, 1.46], 0, 1, t);
    const start = lens(1.23, 0).to;
    expect(start[0]).toBeGreaterThan(0.7);
    expect(start[2]).toBeGreaterThan(lens(0.68, 0).to[2]);
    expect(Math.abs(lens(1.23, 1).to[0])).toBeLessThan(0.1);
    expect(
      firingAngle({ width: 390, height: 844 }, 2, [0, 0, 1.65], [1.23, 0, 1.46], 0, 1, 0).to[2],
    ).toBeLessThan(0);
  });
  it.each([
    [1440, 900],
    [390, 844],
    [320, 568],
    [568, 320],
    [2560, 1080],
  ])(
    "keeps the eye and the flash on the same side of the line throughout the cut at %i x %i",
    (width, height) => {
      for (const angle of [firingAngle, portraitAngle])
        for (const side of [1, -1])
          for (const t of [0, 0.25, 0.5, 0.75, 1]) {
            const head: V = [0, 0.1, 1.65];
            for (const muzzle of [
              [0.1, 0.76, 1.48],
              [0.1, 1.27, 1.39],
              [0.1, 0.97, 1.7],
            ] as const) {
              const lens = angle({ width, height }, 2, head, muzzle, Math.PI / 2, side, t);
              expect(lens.width).toBeLessThanOrEqual(1600);
              expect(lens.height).toBeLessThanOrEqual(1280);
              expect(dot(lens.to, lens.up)).toBeCloseTo(0);
              expect(dot(lens.to, lens.right)).toBeCloseTo(0);
              expect((lens.project(muzzle).x - lens.project(head).x) * side).toBeGreaterThan(0);
              for (const p of [head, muzzle]) {
                const pos = lens.project(p);
                expect(pos.x).toBeGreaterThan(0);
                expect(pos.x).toBeLessThan(width);
                expect(pos.y).toBeGreaterThan(height * 0.09);
                expect(pos.y).toBeLessThan(height * 0.91);
                // The glow in CSS pixels must stay on the point drawn in WebGL.
                const clip = (r: number) =>
                  [...p, 1].reduce((s, v, i) => s + v * lens.view[4 * i + r]!, 0);
                expect(clip(3)).toBeGreaterThan(0);
                expect(((clip(0) / clip(3) + 1) * width) / 2).toBeCloseTo(pos.x, 2);
                expect(((1 - clip(1) / clip(3)) * height) / 2).toBeCloseTo(pos.y, 2);
              }
            }
          }
    },
  );
});
