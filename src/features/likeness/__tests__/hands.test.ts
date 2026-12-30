import { describe, it, expect } from "vitest";
import { sighted } from "../models/sight";
import { gripUp, type Bones } from "@/features/play/people/bones";
import { BUILT, type HeldKind } from "@/features/play/people/figureParts";
import { dot, len, sub, at, unit, along, mix, type Frame } from "@/features/play/people/frames";
import { bearing } from "@/features/skirmish/figures/bearing";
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
function stockClearance({ grip, armR, foreR, handR }: Bones) {
  let margin = Infinity;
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
      margin = Math.min(margin, distance - r0 * (1 - t) - r1 * t);
    }
  }
  return margin;
}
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
      for (const mode of ["ready", "aim", "lowered"] as const) {
        // In the new chest carry the elbow has room to bend. Also exercise
        // the original, low and forward reach that needs a sliding palm.
        body.as =
          mode === "lowered"
            ? {
                hip: [0.01, -0.02, 0.885],
                lean: 5,
                yaw: -14,
                right: [0.21, 0.15, 1.07],
                aim: [-0.55, 0.78, -0.42],
                rightElbow: [1, 0.62, -0.52],
                both: 1,
                grab: kind === "shotgun" ? 0.34 : 0.31,
              }
            : null;
        body.mode = mode === "lowered" ? "ready" : mode;
        body.settle();
        const { bones, reach } = fit(body);
        const wrist = sub(bones.handL.o, bones.grip.o);
        if (kind === "bow") {
          expect(dot(wrist, bones.grip.y)).toBeGreaterThan(0.201);
          expect(dot(wrist, bones.grip.z)).toBeGreaterThan(0.04);
        } else {
          expect(dot(wrist, bones.grip.z)).toBeLessThan(-0.025);
          if (mode === "lowered") expect(reach).toBeGreaterThan(0);
          else expect(reach).toBe(0);
          if (mode === "ready") {
            const lifted = dot(bones.armL.y, bones.foreL.y);
            expect(lifted).toBeLessThan(Math.cos(Math.PI / 4));
          }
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
  it("keeps the hands in line with the forearms and extends both arms past a short grip", () => {
    for (const kind of [
      "pistol",
      "heavyPistol",
      "zap",
      "smg",
      "rifle",
      "sniper",
      "rail",
      "shotgun",
      "launcher",
    ] as const)
      for (const mode of ["aim", "lowAim"] as const)
        for (const brace of [0, 1])
          for (const woman of [false, true])
            for (const build of [0.88, 1, 1.28]) {
              const body = new Body({ x: 0, y: 0 }, Math.PI / 2, { woman, build }, "runner", kind);
              body.mode = mode;
              body.brace = brace;
              body.quiet = true;
              body.settle();
              const {
                bones,
                primary,
                brace: braceHand,
                support,
              } = supporting(body.bones, "held-" + kind, false, body.sight);
              const label = [kind, mode, brace, woman, build].join(" ");
              expect(primary, label).toBe(1);
              expect(braceHand + support, label).toBe(1);
              expect(bones.grip).toBe(body.bones.grip);
              for (const side of ["R", "L"] as const) {
                const hand = bones[`hand${side}`];
                const forearm = bones[`fore${side}`];
                expect(dot(hand.y, forearm.y), label).toBeGreaterThan(0.4);
                // Without a stock, the arm has room to reach. The SMG's
                // forward grip leaves the trigger elbow a little flex.
                if (braceHand || kind === "smg") {
                  const reach = len(sub(hand.o, bones[`arm${side}`].o));
                  expect(reach, label).toBeGreaterThan(
                    kind === "smg" && side === "R" ? 0.35 : 0.46,
                  );
                }
              }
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
  it("keeps the stock clear of both sleeve sizes through a shoulder check", () => {
    for (const manner of ["runner", "heavy", "suit"] as const)
      for (const woman of [false, true]) {
        const body = actor("rifle", manner, woman);
        body.mode = "ready";
        body.quiet = true;
        body.settle();
        expect(stockClearance(fit(body).bones), manner).toBeGreaterThan(0);
        body.bearing = { ...bearing("fixer", undefined, "loose"), presence: "personal" };
        body.quiet = false;
        body.settle();
        let clearance = Infinity;
        for (let t = 0; t < 5000; t += 40) {
          body.update(40);
          clearance = Math.min(clearance, stockClearance(fit(body).bones));
        }
        expect(clearance, manner).toBeGreaterThan(0);
      }
  });

  it("keeps both hands with a carry through kneeling, hunkering and wall cover", () => {
    for (const part of heldFits) {
      const body = actor(part.slice(5) as HeldKind);
      body.bearing = bearing("solo");
      body.quiet = true;
      body.mode = "ready";
      body.settle();
      let last = fit(body).bones;
      for (const mode of ["low", "hunker", "low", "ready", "tall", "ready"] as const) {
        body.mode = mode;
        let turn = 1;
        for (let frame = 0; frame < 42; frame++) {
          body.update(1000 / 60);
          const next = fit(body).bones;
          for (const arm of ["foreL", "foreR", "handL", "handR", "grip"] as const) {
            turn = Math.min(turn, dot(next[arm].y, last[arm].y), dot(next[arm].z, last[arm].z));
          }
          last = next;
        }
        const label = part + " " + mode;
        expect(turn, label).toBeGreaterThan(0.81);
        const { bones, handle, primary, brace, support } = fit(body);
        expect(handle?.[0] ?? primary, label).toBeCloseTo(1, 2);
        expect(handle?.[1] ?? brace + support, label).toBeCloseTo(part === "held-knife" ? 0 : 1, 2);
        if (part === "held-rifle") expect(stockClearance(bones), label).toBeGreaterThan(0);
      }
    }
  });

  it("lets go of a lost shield and takes the pistol in both hands", () => {
    const body = actor("pistol", "shield");
    body.mode = "ready";
    body.quiet = true;
    body.settle();
    expect(fit(body).brace).toBe(0);
    body.behind = false;
    body.settle();
    expect(fit(body).brace).toBeCloseTo(1);
  });
  it("holds the weight in both arms on guard and leaves the knife hand free to parry", () => {
    for (const part of heldFits)
      for (const manner of ["runner", "heavy", "suit", "rusher"] as const)
        for (const woman of [false, true]) {
          const body = actor(part.slice(5) as HeldKind, manner, woman);
          body.mode = "ready";
          body.quiet = true;
          body.settle();
          const { bones, handle, primary, brace, support } = fit(body);
          const label = part + " " + manner;
          const parry = part === "held-knife";
          expect(handle?.[0] ?? primary, label).toBeCloseTo(1, 2);
          expect(handle?.[1] ?? brace + support, label).toBeCloseTo(parry ? 0 : 1, 2);
          if (parry) expect(bones.handL.o[2]).toBeGreaterThan(bones.handR.o[2]);
          for (const side of ["R", "L"] as const) {
            const elbow = bones[`fore${side}`];
            const shoulder = bones[`arm${side}`];
            expect(dot(shoulder.y, elbow.y), label).toBeLessThan(Math.cos(Math.PI / 5));
            expect(dot(bones[`hand${side}`].y, elbow.y), label).toBeGreaterThan(0.22);
            expect(bones[`foot${side}`].o[2]).toBeCloseTo(0.08, 5);
          }
        }
  });
  it("separates two wrist blades, guards the jaw bare-handed and relaxes after the fight", () => {
    for (const manner of ["runner", "rusher", "ghost", "heavy", "suit"] as const) {
      const body = actor("claws", manner);
      body.bearing = bearing("solo");
      body.mode = "ready";
      body.quiet = true;
      body.settle();
      const { handR, handL } = body.bones;
      expect(handL.o[2] - handR.o[2]).toBeGreaterThan(0.2);
      expect(handR.o[0] - handL.o[0]).toBeGreaterThan(0.4);
      expect(handR.y[2]).toBeLessThan(-0.08);
      expect(handL.y[2]).toBeGreaterThan(0.16);
      body.kind = null;
      body.settle();
      expect(body.clenched).toBe(true);
      expect(body.bones.handR.o[2]).toBeGreaterThan(1.25);
      expect(body.bones.handL.o[1]).toBeGreaterThan(body.bones.handR.o[1] + 0.08);
      body.mode = "calm";
      body.settle();
      expect(body.clenched).toBe(false);
      expect(body.fingers?.every((n) => n > 0)).toBe(true);
      expect(body.bones.handR.o[2]).toBeLessThan(1.05);
    }
  });
  it("fits a cheek and a visor to the same shot without changing its frame", () => {
    for (const kind of ["rifle", "shotgun", "sniper", "rail", "launcher", "smg"] as const)
      for (const woman of [false, true])
        for (const mode of ["aim", "lowAim"] as const) {
          const body = actor(kind, "runner", woman);
          body.quiet = true;
          body.mode = mode;
          body.brace = 1;
          body.settle();
          const part = "held-" + kind;
          expect(body.sight).toBe(1);
          const original = body.bones;
          const bare = fit(body).bones;
          const armed = supporting(original, part, false, body.sight).bones;
          const lean = sighted(armed, part, body.sight, false);
          const visor = sighted(armed, part, body.sight, true);
          check(original, lean);
          expect(lean.grip).toBe(original.grip);
          expect(lean.foreR.o[2]).toBeLessThan(bare.foreR.o[2] - 0.018);
          expect(dot(lean.handR.y, lean.foreR.y), kind).toBeGreaterThan(0.17);
          // The first finger stays by the trigger as the elbow drops.
          const knuckle = (p: Bones) => at(p.handR, [0, 0.075, 0]);
          expect(len(sub(knuckle(lean), knuckle(bare)))).toBeLessThan(0.008);
          if (kind !== "smg") {
            const clearance = (b: Bones) => -dot(sub(b.head.o, b.grip.o), b.grip.x);
            expect(clearance(lean)).toBeGreaterThan(0.087);
            expect(clearance(visor)).toBeGreaterThanOrEqual(clearance(lean));
            expect(visor.head.o[2]).toBeGreaterThanOrEqual(lean.head.o[2]);
            if (kind === "rifle") {
              expect(clearance(lean)).toBeLessThan(clearance(visor) - 0.02);
              expect(lean.head.o[2]).toBeLessThan(original.head.o[2] - 0.01);
            }
            expect(len(lean.head.x)).toBeCloseTo(len(original.head.x), 8);
            expect(lean.head.y).toBe(original.head.y);
          }
          expect(sighted(bare, part, 0, false)).toBe(bare);
        }
  });
  it("eases off the stock for movement, cover and a shield", () => {
    const body = actor("rifle");
    body.update(100);
    expect(body.sight).toBeCloseTo(1);
    body.mode = "hunker";
    body.update(50);
    expect(body.sight).toBeGreaterThan(0);
    expect(body.sight).toBeLessThan(1);
    body.settle();
    expect(body.sight).toBe(0);
    body.mode = "aim";
    body.pace = 4;
    body.settle();
    expect(body.sight).toBe(0);
    const shield = actor("smg", "shield");
    expect(shield.sight).toBe(0);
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
