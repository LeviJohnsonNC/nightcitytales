import { supporting } from "@/features/likeness/models/hands";
import { describe, it, expect } from "vitest";
import { barFight, opening } from "../case";
import { company, tableau, knuckles } from "../actors";
import { film } from "../lens";
import { socket } from "../optic";
import { lengthOf, type Clip, type Moment } from "../score";
import { at, len, sub, type V } from "@/features/play/people/frames";
import { contact, sole, type Role } from "../steps";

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
  it("holds both exits in frame until Pin leaves the shot", () => {
    for (const [clip, start, end] of [
      ["win", 2.67, 5.61],
      ["split", 1.96, 3.49],
    ] as const) {
      for (let t = start; t < end; t += 0.048) {
        const m = mark(clip, t),
          scene = tableau(actors, m);
        for (const aspect of [0.42, 0.48, 0.7, 1, 1.4, 1.78, 2.24]) {
          const { view } = film(scene, m, aspect);
          for (const person of [scene.krail, scene.pin]) {
            const [x, y] = project(person.eye, view);
            expect(x, person.id + " at " + t + "/" + aspect).toBeGreaterThan(0.075);
            expect(x).toBeLessThan(0.94);
            expect(y).toBeGreaterThan(0.165);
            expect(y).toBeLessThan(0.56);
          }
        }
      }
    }
  });

  it.each(["you", "krail"] as const)(
    "passes %s’s sidearm from belt to hand without a jump",
    (id) => {
      const first = id === "you";
      const lift = first ? 0.35 : 1.18;
      let previous: V[] | undefined;
      let peak = 0;
      for (let i = -42; i <= 120; ++i) {
        const t = lift + i / 120;
        const actor = tableau(actors, { ...mark("draw", t), first })[id];
        const { bones, parts } = actor.sitter;
        const held = parts.some((p) => p.part === "held-heavyPistol" && !p.mount);
        const rig = held ? supporting(bones, "held-heavyPistol").bones : bones;
        const points = [
          rig.handR.o,
          at(rig.handR, [0, 0.108, 0]),
          rig.grip.o,
          at(rig.grip, [0, 0.17, 0]),
        ].map(actor.world);
        if (previous)
          for (const [j, p] of points.entries())
            peak = Math.max(peak, len(sub(p, previous[j]!)) * 120);
        previous = points;
      }
      expect(peak).toBeLessThan(3.5);
    },
  );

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

describe("Steps on the club floor", () => {
  function sample(m: Moment, id: Role) {
    const {
      sitter: { bones },
      world,
    } = tableau(actors, m)[id];
    return {
      floor: [bones.footL, bones.footR].flatMap((f) => sole.map((p) => world(at(f, p)))),
      hip: world(bones.pelvis.o),
      head: world(bones.head.o),
      hand: world(at(bones.handL, [0, 0.13, 0])),
    };
  }

  // Compare in the room, after scaling, turning and solving the joints.
  // An ankle can move during push-off, but a heel or toe must carry the weight.
  it.each([
    ["enter", "krail", 0, 1.72],
    ["win", "krail", 2.34, 6.35],
    ["win", "pin", 1.96, 5.6],
    ["split", "pin", 1.46, 4.35],
    ["flee", "you", 0.18, 2.8],
    ["draw", "you", 0.18, 3.3],
  ] as const)("%s keeps %s grounded without a jump at the handoff", (clip, id, from, to) => {
    const hz = 120;
    const frame = (t: number) => sample({ ...mark(clip, t), door: clip === "draw" }, id);
    let prev = frame(from),
      velocity: V | undefined;
    let drift = 0,
      acceleration = 0,
      handTravel = 0,
      headTravel = 0,
      lift = 0,
      depth = 0;
    for (let k = 1; k <= (to - from) * hz; k++) {
      const next = frame(from + k / hz);
      const fixed = next.floor.map((p, i) => Math.max(Math.abs(p[2]), len(sub(p, prev.floor[i]!))));
      drift = Math.max(drift, Math.min(...fixed));
      for (const p of next.floor) {
        lift = Math.max(lift, p[2]);
        depth = Math.min(depth, p[2]);
      }
      const change = sub(next.hip, prev.hip);
      if (velocity) acceleration = Math.max(acceleration, len(sub(change, velocity)) * hz * hz);
      velocity = change;
      handTravel = Math.max(handTravel, len(sub(next.hand, prev.hand)) * hz);
      headTravel = Math.max(headTravel, len(sub(next.head, prev.head)) * hz);
      prev = next;
    }
    expect(drift).toBeLessThan(0.0001);
    expect(depth).toBeGreaterThan(-0.001);
    expect(lift).toBeGreaterThan(0.048);
    expect(acceleration).toBeLessThan(16);
    expect(headTravel).toBeLessThan(2);
    expect(handTravel).toBeLessThan(3.5);
  });

  it("alternates contacts on the sound marks, leaving Pin out of a solo exit", () => {
    const m = mark("win", 0);
    expect(contact("pin", { ...m, alone: true }, 0)).toBe(Infinity);
    expect(contact("pin", m, 0)).toBeLessThan(contact("krail", m, 0));
    for (const id of ["pin", "krail", "you"] as const) {
      const m = mark(id === "you" ? "flee" : "win", 0);
      for (let i = 0; i < 5; i++) {
        const t = contact(id, m, i);
        const heel = i % 2 === (id === "you" ? 1 : 0) ? 0 : 2;
        const before = sample({ ...m, t: t - 0.101 }, id).floor[heel]!;
        const hit = sample({ ...m, t }, id).floor[heel]!;
        const after = sample({ ...m, t: t + 0.082 }, id).floor[heel]!;
        expect(before[2]).toBeGreaterThan(0.003);
        expect(hit[2]).toBeCloseTo(0, 5);
        expect(len(sub(hit, after))).toBeLessThan(0.0001);
      }
    }
  });
});
