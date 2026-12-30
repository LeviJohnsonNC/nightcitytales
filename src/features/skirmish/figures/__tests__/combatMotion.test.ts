import { describe, expect, it } from "vitest";
import { supporting } from "@/features/likeness/models/hands";
import { elbowFrames } from "@/features/play/people/bones";
import type { HeldKind } from "@/features/play/people/figureParts";
import { dot, len, rad, sub, type Frame, type V } from "@/features/play/people/frames";
import { bend } from "@/features/play/people/skeleton";
import { bearing } from "../bearing";
import { Body } from "../body";
import {
  BUTT,
  CUT,
  HOOK,
  JUMP,
  PUNCH,
  SLIDE,
  STAB,
  STUMBLE,
  THRUST,
  UPPERCUT,
  WEAVE,
  type Move,
} from "../moves";

const dt = 1000 / 60;
const turn = (a: Frame, b: Frame) =>
  Math.acos(Math.min(1, Math.max(-1, (dot(a.x, b.x) + dot(a.y, b.y) + dot(a.z, b.z) - 1) / 2))) /
  rad;

function begin(move: Move, kind: HeldKind | null, woman: boolean) {
  const actor = new Body({ x: 0, y: 0 }, Math.PI / 2, { woman, build: 1 }, "runner", kind);
  actor.bearing = bearing("solo");
  actor.settle();
  actor.play(move);
  return actor;
}

describe("combat movement through the delivered grip", () => {
  it("keeps both arm lengths and one hinge as the wrist folds past the elbow", () => {
    const root: V = [0, 0, 0];
    for (const gap of [0.2, 0.12, 0.1, 0.04, 0.005, 0]) {
      const { joint, end, side } = bend(root, [0, gap, 0], 0.285, 0.262, [0, 0, -1]);
      const [arm, fore] = elbowFrames(root, joint, end, side);
      expect(len(joint)).toBeCloseTo(0.285, 6);
      expect(len(sub(end, joint))).toBeCloseTo(0.262, 6);
      expect(dot(arm.x, fore.x)).toBeCloseTo(1, 6);
      expect(dot(arm.x, [-1, 0, 0])).toBeCloseTo(1, 6);
    }
  });

  it.each([false, true])(
    "guards the jaw through a punch and reaches the strike line (woman %s)",
    (woman) => {
      for (const move of [PUNCH, HOOK, UPPERCUT]) {
        const actor = begin(move, null, woman);
        let previous = actor.bones;
        let peak = 0,
          lift = 1,
          forward = 1;
        for (let i = 1; i < 80; i++) {
          actor.update(dt);
          const b = actor.bones;
          for (const key of ["armL", "foreL", "handL", "armR", "foreR", "handR"] as const)
            peak = Math.max(peak, turn(previous[key], b[key]));
          if (i >= 11 && i <= 24) {
            const guard = sub(b.handL.o, b.chest.o);
            lift = Math.min(lift, dot(guard, b.chest.z));
            forward = Math.min(forward, dot(guard, b.chest.y));
          }
          if (i === 19) {
            const fist = actor.spot("handR", [0, 0.11, 0]);
            expect(Math.abs(fist.x)).toBeLessThan(0.11);
            expect(fist.y).toBeGreaterThan(0.69);
            expect(fist.z).toBeGreaterThan(1.3);
          }
          previous = b;
        }
        expect(peak).toBeLessThan(30);
        expect(lift).toBeGreaterThan(0.09);
        expect(forward).toBeGreaterThan(0.07);
      }
    },
  );

  it.each([false, true])("meets the target at the existing impact beats (woman %s)", (woman) => {
    // Strike surfaces in weapon or hand coordinates. The two knife hits
    // land 210 ms apart. Check both, including the retraction in between.
    for (const [move, kind, bone, along, times, reach] of [
      [BUTT, "rifle", "grip", -0.28, [317], 0.74],
      [STAB, null, "handL", 0.11, [233], 0.71],
      [THRUST, "knife", "grip", 0.26, [300, 517], 0.87],
    ] as const) {
      const actor = begin(move, kind, woman);
      let elapsed = 0;
      for (const ms of times) {
        while (elapsed < Math.round(ms / dt)) {
          actor.update(dt);
          elapsed++;
        }
        const hit = actor.spot(bone, [0, along, 0]);
        expect(Math.abs(hit.x)).toBeLessThan(0.11);
        expect(hit.y).toBeGreaterThan(reach);
        expect(hit.z).toBeGreaterThan(1.02);
      }
    }
  });

  it.each([false, true])(
    "keeps both palms on a cut or an evasive carry through recovery (woman %s)",
    (woman) => {
      for (const move of [CUT, JUMP, SLIDE, WEAVE, STUMBLE]) {
        const sword = move === CUT;
        const actor = begin(move, sword ? "sword" : "rifle", woman);
        const end = move.keys.at(-1)![0];
        const fit = () => supporting(actor.bones, sword ? "held-sword" : "held-rifle");
        let previous = fit().bones;
        let peak = 0,
          step = 0,
          engaged = 1,
          clear = 1;
        for (let i = 1; i * dt <= end + 450; i++) {
          actor.update(dt);
          const fitted = fit(),
            b = fitted.bones;
          for (const part of ["armL", "foreL", "handL", "armR", "foreR", "handR", "grip"] as const)
            peak = Math.max(peak, turn(previous[part], b[part]));
          if (i * dt > end) step = Math.max(step, len(sub(b.pelvis.o, previous.pelvis.o)));
          engaged = Math.min(engaged, fitted.handle?.[1] ?? fitted.support);
          clear = Math.min(clear, dot(sub(b.grip.o, b.chest.o), b.chest.y));
          previous = b;
        }
        expect(peak).toBeLessThan(40);
        expect(engaged).toBeGreaterThan(0.9);
        expect(clear).toBeGreaterThan(0.12);
        expect(step).toBeLessThan(0.07);
      }
    },
  );
});
