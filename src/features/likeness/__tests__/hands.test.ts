import { describe, it, expect } from "vitest";
import type { Bones } from "@/features/play/people/bones";
import { BUILT, type HeldKind } from "@/features/play/people/figureParts";
import { dot, len, sub, at } from "@/features/play/people/frames";
import { Body } from "@/features/skirmish/figures/body";
import { RELOAD, FINISH, type Manner } from "@/features/skirmish/figures/moves";
import { heldFits, supporting } from "../models/hands";

const actor = (kind: HeldKind, manner: Manner = "runner", woman = false) => {
  const body = new Body(
    { x: 0, y: 0 },
    Math.PI / 2,
    BUILT[woman ? "body-runner-w" : "body-runner-m"]!,
    manner,
    kind,
  );
  body.mode = "aim";
  body.settle();
  return body;
};
function fit(body: Body) {
  const part = "held-" + body.kind;
  return supporting(body.bones, part, body.behind);
}
// During an action these are the lengths in the instantaneous animated
// pose. They should survive a change to the placement of the wrist.
function check(b: Bones, now: Bones) {
  if (now.grip !== b.grip || now.chest !== b.chest) throw Error("Moved the weapon or torso");
  for (const s of ["L", "R"] as const) {
    const a = now[`arm${s}`],
      f = now[`fore${s}`],
      h = now[`hand${s}`];
    const elbow = b[`fore${s}`].o;
    if (a.o !== b[`arm${s}`].o) throw Error("Shoulder moved");
    const upper = len(sub(elbow, a.o)),
      lower = len(sub(b[`hand${s}`].o, elbow));
    for (const frame of [a, f, h]) {
      const { x, y, z } = frame;
      const lengths = [x, y, z].map((v) => Math.abs(len(v) - 1));
      if (
        !(
          Math.max(...lengths, Math.abs(dot(x, y)), Math.abs(dot(y, z)), Math.abs(dot(x, z))) <
          0.00001
        )
      )
        throw Error("Distorted palm or sleeve");
    }
    const e = len(sub(at(a, [0, upper, 0]), f.o));
    const w = len(sub(at(f, [0, lower, 0]), h.o));
    if (!(Math.max(e, w) < 0.00001))
      throw Error("Disconnected arm or changed length at " + s + " by " + [e, w].join("/"));
  }
}

describe("visible grips", () => {
  it("keeps both hands around the pistol handle and out of the barrel", () => {
    for (const kind of ["pistol", "heavyPistol", "zap"] as const) {
      const body = actor(kind);
      const raw = structuredClone(body.bones);
      const { bones, primary, brace, support } = fit(body);
      check(body.bones, bones);
      expect(body.bones).toEqual(raw);
      expect([primary, brace, support]).toEqual([1, 1, 0]);
      const { grip, handR, handL } = bones;
      for (const palm of [handR, handL]) {
        const wrist = sub(palm.o, grip.o);
        expect(dot(wrist, grip.y)).toBeLessThan(-0.04);
        expect(dot(wrist, grip.z)).toBeLessThan(0);
      }
      expect(dot(sub(handL.o, handR.o), grip.x)).toBeLessThan(-0.064);
    }
  });
  it("supports the fore-end on a long weapon, leaves a shield arm alone", () => {
    for (const kind of ["smg", "rifle", "shotgun", "sniper", "launcher", "rail"] as const) {
      const body = actor(kind);
      const { bones, primary, support, brace } = fit(body);
      expect([primary, support, brace], kind).toEqual([1, 1, 0]);
      expect(dot(sub(bones.handL.o, bones.grip.o), bones.grip.y)).toBeGreaterThan(0.096);
      check(body.bones, bones);
    }
    const guard = actor("heavyPistol", "shield");
    const shield = fit(guard);
    expect(shield.bones.handL).toBe(guard.bones.handL);
    expect(shield.bones.foreL).toBe(guard.bones.foreL);
    expect(shield.brace).toBe(0);
    expect(heldFits.has("held-shield")).toBe(false);
  });
  it("preserves shoulder anchors, arm lengths, orthonormal frames and original muzzle through stance and reload", () => {
    for (const part of heldFits) {
      const kind = part.slice(5) as HeldKind;
      for (const manner of ["runner", "ghost", "heavy", "rusher", "suit"] as const) {
        for (const woman of [false, true]) {
          const body = actor(kind, manner, woman);
          for (const mode of ["ready", "low", "aim", "lowAim", "hunker"] as const) {
            body.mode = mode;
            body.settle();
            check(body.bones, fit(body).bones);
          }
        }
      }
    }
    for (const kind of ["heavyPistol", "rifle"] as const) {
      const set = kind === "rifle" ? "long" : "pistol";
      const body = actor(kind);
      for (const move of [RELOAD[set], FINISH[set]]) {
        body.play(move);
        for (let i = 0; i < 78; i++) {
          body.update(25);
          check(body.bones, fit(body).bones);
        }
      }
    }
  });
});
