import { describe, expect, it } from "vitest";
import { carriedPose, mountFrame } from "@/features/likeness/mounts";
import { sided } from "../../stage/implantPlayback";
import { gripFingers, supporting } from "@/features/likeness/models/hands";
import { elbowFrames } from "@/features/play/people/bones";
import type { HeldKind } from "@/features/play/people/figureParts";
import { at, dot, len, rad, sub, type Frame, type V } from "@/features/play/people/frames";
import { bend } from "@/features/play/people/skeleton";
import { bearing } from "../bearing";
import { Body } from "../body";
import { changeHands, EXCHANGE } from "../handling";
import {
  BUTT,
  CALL,
  REACH,
  REVIVE,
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

describe("using gear during combat", () => {
  const fit = (actor: Body) =>
    supporting(
      actor.bones,
      "held-" + actor.kind,
      actor.behind,
      actor.sight,
      actor.release,
      !!actor.stow,
    );
  it.each([false, true])(
    "lets go to touch the ear, signal and take the weight back (woman %s)",
    (woman) => {
      const actor = begin(CALL, "rifle", woman);
      const hand = new Float32Array(8);
      let prev = fit(actor).bones.handL;
      let peak = 0;
      for (let i = 1; i <= 80; i++) {
        actor.update(dt);
        const take = fit(actor);
        const { handL, head } = take.bones;
        peak = Math.max(peak, turn(prev, handL));
        prev = handL;
        if (i === 24 || i === 48) {
          expect(take.primary).toBeGreaterThan(0.95);
          expect(take.support).toBe(0);
          gripFingers("held-rifle", take, hand, actor.fingers);
          expect(hand[4]).toBeGreaterThan(0.92);
          if (i === 24) {
            const ear = at(head, [-0.087, 0.02, -0.019]);
            expect(len(sub(ear, at(handL, [0, 0.111, 0])))).toBeLessThan(0.063);
            expect(hand[5]).toBeGreaterThan(0.8);
          } else expect(hand[5]).toBeLessThan(0.2);
        }
      }
      expect(peak).toBeLessThan(43);
      expect(fit(actor).support).toBeGreaterThan(0.95);
      expect(actor.release).toBe(0);
    },
  );
  it("puts the prop on its mount during a rescue and leaves the director's marks alone", () => {
    for (const [kind, site] of [
      ["pistol", "hip"],
      ["rifle", "sling"],
      ["sword", "sheath"],
      ["bow", "sling"],
    ] as const) {
      const actor = begin(REVIVE, kind, true);
      for (let i = 0; i < 42; i++) actor.update(dt);
      const mark = actor.bones.grip;
      const spare = actor.stow!;
      expect(spare.amount).toBe(1);
      const { bones, primary, support, handle } = fit(actor);
      expect(handle ?? [primary, support]).toEqual([0, 0]);
      expect(carriedPose(bones, spare).grip).toEqual(
        mountFrame(bones, site, undefined, undefined, `held-${kind}`),
      );
      expect(actor.bones.grip).toBe(mark);
      for (let i = 42; i < 140; i++) actor.update(dt);
      expect(actor.stow).toBeUndefined();
      expect(actor.kind).toBe(kind);
      expect(fit(actor).handle?.[0] ?? fit(actor).primary).toBeGreaterThan(0.94);
    }
  });
  it.each([1, 0.56])(
    "exchanges props on their mounts without snapping the elbows (rate %s)",
    (rate) => {
      for (const [old, next, shield] of [
        ["rifle", "pistol", false],
        ["pistol", "rifle", false],
        ["pistol", "launcher", false],
        ["gatling", "club", false],
        ["knife", "bow", false],
        ["heavyPistol", "knife", true],
      ] as const) {
        const actor = new Body(
          { x: 0, y: 0 },
          Math.PI / 2,
          { woman: rate === 1, build: 1 },
          next === "launcher" ? "suit" : "runner",
          old,
        );
        actor.behind = shield;
        actor.bearing = bearing("solo");
        actor.settle();
        actor.play(changeHands(old, next, shield), rate);
        let previous = fit(actor).bones;
        let wristStep = 0,
          elbow = 0;
        const advance = (ms: number) => {
          actor.update(ms);
          const b = fit(actor).bones;
          wristStep = Math.max(
            wristStep,
            len(sub(b.handL.o, previous.handL.o)),
            len(sub(b.handR.o, previous.handR.o)),
          );
          elbow = Math.max(elbow, turn(b.foreL, previous.foreL), turn(b.foreR, previous.foreR));
          if (shield) expect(len(sub(b.handL.o, [-0.04, 0.4, 1.02]))).toBeLessThan(0.045);
          previous = b;
        };
        const at = EXCHANGE / rate;
        for (let t = 0; t < at; t += dt) advance(Math.min(dt, at - t));
        expect(actor.stow).toMatchObject({ kind: old, returning: false, amount: 1 });
        expect(actor.release).toBe(1);
        const palm = previous.handL.o;
        actor.kind = next;
        expect(actor.stow).toMatchObject({ kind: next, returning: true, amount: 1 });
        expect(fit(actor).bones.handL.o).toEqual(palm);
        for (let i = 0; i < 60; i++) advance(dt);
        expect(actor.stow).toBeUndefined();
        expect(actor.release).toBe(0);
        expect(wristStep).toBeLessThan(0.125);
        expect(elbow).toBeLessThan(40);
        expect(fit(actor).handle?.[0] ?? fit(actor).primary).toBeGreaterThan(0.94);
      }
    },
  );
  it("clears the correct hand when a fitted launcher is on the firing side", () => {
    for (const side of ["left", "right"] as const) {
      const device = { side, kind: "popup_grenade_launcher" as const, name: "Launcher" };
      const actor = begin(sided(REACH, device, "left"), "rifle", false);
      for (let i = 0; i < 35; i++) actor.update(dt);
      const b = fit(actor).bones;
      const hand = side === "left" ? b.handL : b.handR;
      expect(hand.o[1]).toBeGreaterThan(0.59);
      expect(actor.fingers?.[side === "left" ? 4 : 0]).toBeGreaterThan(0.8);
      expect(!!actor.stow).toBe(side === "right");
      expect(actor.kind).toBe("rifle");
    }
  });
});
