import { describe, it, expect } from "vitest";
import { barFight, opening } from "../case";
import { company, tableau, knuckles } from "../actors";
import { film } from "../lens";
import { socket } from "../optic";
import { lengthOf, type Clip, type Moment } from "../score";
import type { V } from "@/features/play/people/frames";

const actors = company(barFight(opening()));
function mark(clip: Clip, t: number): Moment {
  return {
    clip,
    t,
    clock: t + (clip === "enter" ? 0 : 11.4),
    alone: false,
    first: false,
    door: false,
  };
}
function project(point: V, view: number[]) {
  const [x, y, , w] = [0, 1, 2, 3].map(
    (row) =>
      point[0] * view[row]! +
      point[1] * view[row + 4]! +
      point[2] * view[row + 8]! +
      view[row + 12]!,
  ) as [number, number, number, number];
  return [0.5 + (0.5 * x) / w, 0.5 - (0.5 * y) / w];
}

describe("Totentanz blocking", () => {
  it("keeps a valid rig and camera across cuts and changes of initiative", () => {
    for (const clip of Object.keys(lengthOf) as Clip[]) {
      for (const first of clip === "draw" ? [false, true] : [false]) {
        for (let t = 0; t <= lengthOf[clip]; t += 0.13) {
          const m = { ...mark(clip, t), first },
            p = tableau(actors, m);
          expect(socket(p).every(Number.isFinite)).toBe(true);
          for (const aspect of [0.46, 1, 1.78, 2.3]) {
            const shot = film(p, m, aspect);
            expect(shot.view.every(Number.isFinite) && shot.distance > 0).toBe(true);
          }
        }
      }
    }
  });
  it("introduces both threats in the same frame as Ember on phones", () => {
    for (const t of [0, 0.48, 0.86]) {
      const m = mark("enter", t),
        scene = tableau(actors, m);
      for (const aspect of [0.45, 0.46, 0.56, 0.63]) {
        const view = film(scene, m, aspect).view;
        for (const actor of Object.values(scene)) {
          const [x, y] = project(actor.eye, view);
          expect(x, actor.id + " at " + aspect).toBeGreaterThan(0.07);
          expect(x, actor.id + " at " + aspect).toBeLessThan(0.937);
          expect(y).toBeGreaterThan(0.28);
          expect(y).toBeLessThan(0.64);
        }
      }
    }
  });
  it("keeps each close-up in frame including Pin leaving in portrait", () => {
    for (const [clip, t, who] of [
      ["enter", 4.1, "krail"],
      ["enter", 6.48, "pin"],
      ["enter", 11.45, "you"],
      ["win", 1.4, "krail"],
      ["split", 2.19, "pin"],
      ["split", 3.79, "krail"],
      ["split", 5.2, "krail"],
      ["draw", 2.78, "krail"],
    ] as const) {
      const moment = mark(clip, t),
        p = tableau(actors, moment);
      for (const aspect of [0.46, 0.6, 1, 1.78, 2.3]) {
        const [x, y] = project(p[who].eye, film(p, moment, aspect).view);
        expect(x, `${clip} ${t} at ${aspect}`).toBeGreaterThan(0.1);
        expect(x, `${clip} ${t} at ${aspect}`).toBeLessThan(0.91);
        expect(y).toBeGreaterThan(0.16);
        expect(y).toBeLessThan(0.57);
      }
    }
  });
  it("plants the same wrist through the stare, then frees it for the draw", () => {
    const at = (clip: Clip, t: number) => tableau(actors, mark(clip, t)).you.wrist;
    for (const [clip, t] of [
      ["enter", 0.5],
      ["enter", 8.73],
      ["split", 4.25],
      ["win", 2],
    ] as const)
      at(clip, t).forEach((n, i) => expect(n).toBeCloseTo(knuckles[i]!, 4));
    expect(at("enter", 7.9)[2]).toBeGreaterThan(knuckles[2]);
    expect(at("draw", 2.5)[1]).toBeLessThan(knuckles[1]);
  });
});
