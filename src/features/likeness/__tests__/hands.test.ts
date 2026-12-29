import { describe, it, expect } from "vitest";
import { gripUp, type Bones } from "@/features/play/people/bones";
import { BUILT, type HeldKind } from "@/features/play/people/figureParts";
import { dot, len, sub, at, unit, along, mix, type Frame } from "@/features/play/people/frames";
import { Body } from "@/features/skirmish/figures/body";
import { RELOAD, FINISH, type Manner } from "@/features/skirmish/figures/moves";
import { heldFits, supporting, gripFingers, restingWrists } from "../models/hands";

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
  it("lets go with the off hand and keeps the trigger finger independent", () => {
    const out = new Float32Array(8);
    for (const kind of [
      "pistol",
      "rifle",
      "sniper",
      "shotgun",
      "rail",
      "launcher",
      "smg",
    ] as const) {
      const aim = fit(actor(kind));
      gripFingers("held-" + kind, aim, out);
      expect(out[0]).toBeGreaterThan(out[1]! + 0.28);
      const gripped = out.slice();
      const shield = supporting(aim.bones, "held-" + kind, true);
      gripFingers("held-" + kind, shield, out);
      expect(out.slice(0, 4)).toEqual(gripped.slice(0, 4));
      expect(out.slice(4).every((n, i) => n > gripped[4 + i]!)).toBe(true);
    }
    for (const part of heldFits) {
      const body = actor(part.slice(5) as HeldKind);
      body.mode = "ready";
      for (let i = 0; i < 24; i++) {
        body.update(16);
        gripFingers(part, fit(body), out);
        if (out.some((n) => !(n >= 0 && n <= 1)))
          throw Error(part + " grip outside its articulation");
      }
    }
  });
  it("seats the bow on the limb and cradles the heavy fore-end as the barrel lowers", () => {
    for (const kind of ["bow", "shotgun", "rail", "launcher"] as const) {
      const body = actor(kind);
      body.quiet = true;
      for (const mode of ["ready", "aim"] as const) {
        body.mode = mode;
        body.settle();
        const { bones, reach } = fit(body);
        const wrist = sub(bones.handL.o, bones.grip.o);
        if (kind === "bow") {
          expect(dot(wrist, bones.grip.y)).toBeGreaterThan(0.201);
          expect(dot(wrist, bones.grip.z)).toBeGreaterThan(0.04);
        } else {
          expect(dot(wrist, bones.grip.z)).toBeLessThan(-0.025);
          if (mode === "aim") expect(reach).toBe(0);
          else expect(reach).toBeGreaterThan(0);
          // Breathing moves the heel along the receiver. The palm
          // must stay underneath it throughout the weight transfer.
          body.quiet = false;
          for (let frame = 0; frame < 110; frame++) {
            body.update(33);
            const { bones: b } = fit(body);
            const heel = sub(b.handL.o, b.grip.o);
            expect(dot(heel, b.grip.z)).toBeLessThan(-0.025);
            expect(dot(heel, b.grip.y)).toBeGreaterThan(0.19);
          }
          body.quiet = true;
        }
      }
    }
  });
  it("rolls a hanging wrist without changing the forearm, grip or wrist centre", () => {
    const body = actor("pistol");
    const original = body.bones;
    const { pelvis, handR } = original;
    const loose = along(at(pelvis, [0.29, 0.044, -0.052]), [0.05, 0.13, -1]);
    const pose = { ...original, handR: loose };
    const turned = restingWrists(pose);
    expect(turned.handR.o).toBe(loose.o);
    expect(dot(turned.handR.z, loose.z)).toBeLessThan(0.99);
    expect(turned.foreR).toBe(original.foreR);
    expect(turned.grip).toBe(original.grip);
    const raised = { ...original, handR: { ...handR, o: at(pelvis, [0.27, 0.15, 0.52]) } };
    expect(restingWrists(raised).handR).toBe(raised.handR);
  });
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
  it("follows through vertical lifts without rolling the sights over", () => {
    for (const across of [-0.04, 0, 0.04]) {
      let last: Frame | undefined;
      for (let step = -107; step <= 107; step++) {
        const t = (step * Math.PI) / 180;
        const dir = unit([across, Math.cos(t), Math.sin(t)]);
        const now = along([0, 0, 0], dir, gripUp(dir));
        if (dot(now.y, dir) < 0.99999 || (last && dot(last.z, now.z) < 0.997))
          throw Error("Sight rolled at " + step);
        last = now;
      }
    }
    expect(gripUp([0, -1, 0])).toEqual([0, 0, 1]);
    const smg = actor("smg");
    smg.quiet = true;
    smg.mode = "ready";
    smg.settle();
    smg.mode = "aim";
    let last = fit(smg).bones;
    for (let i = 0; i < 40; i++) {
      smg.update(16);
      const now = fit(smg).bones;
      for (const key of ["grip", "handR", "handL"] as const) {
        expect(dot(last[key].z, now[key].z), key).toBeGreaterThan(Math.cos(Math.PI / 4));
      }
      last = now;
    }
  });
  it("carries the stock inside the firing elbow on both frames", () => {
    for (const manner of ["runner", "heavy"] as const)
      for (const woman of [false, true]) {
        const body = actor("rifle", manner, woman);
        body.mode = "ready";
        body.quiet = true;
        body.settle();
        const {
          bones: { grip, armR, foreR, handR },
        } = fit(body);
        // A conservative box around the stock in rifle.ts. Allow a
        // full sleeve on the arm, tapering toward the trigger hand.
        for (const [start, end, r0, r1] of [
          [armR.o, foreR.o, 0.072, 0.067],
          [foreR.o, handR.o, 0.067, 0.032],
        ] as const) {
          for (let i = 0; i <= 16; i++) {
            const t = i / 16;
            const d = sub(mix(start, end, t), grip.o);
            const x = dot(d, grip.x),
              y = dot(d, grip.y),
              z = dot(d, grip.z);
            const distance = Math.hypot(
              Math.max(0, Math.abs(x) - 0.024),
              Math.max(0, -0.321 - y, y + 0.168),
              Math.max(0, z - 0.07, (y < -0.25 ? -0.049 : -0.016) - z),
            );
            expect(distance, manner).toBeGreaterThan(r0 * (1 - t) + r1 * t);
          }
        }
      }
  });
  it("braces the two-handled pieces but keeps a knife in one hand", () => {
    for (const kind of ["gatling", "flame", "sword", "club", "knife", "bow"] as const) {
      const body = actor(kind);
      body.quiet = true;
      body.settle();
      const { bones, handle } = fit(body);
      check(body.bones, bones);
      expect(handle?.[0], kind).toBeCloseTo(1, 2);
      if (kind === "knife") {
        expect(handle?.[1]).toBe(0);
        expect(bones.handL).toBe(body.bones.handL);
      } else {
        expect(handle?.[1], kind).toBeGreaterThan(0.97);
        const space = dot(sub(bones.handL.o, bones.handR.o), bones.grip.y);
        if (kind === "club" || kind === "sword") expect(space).toBeLessThan(-0.07);
        else expect(space).toBeGreaterThan(0.13);
      }
    }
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
