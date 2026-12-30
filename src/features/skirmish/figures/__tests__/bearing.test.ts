import { describe, it, expect } from "vitest";
import { CHARACTERS } from "@/engine/skirmish";
import { BONES } from "@/features/play/people/bones";
import { at, len, sub } from "@/features/play/people/frames";
import { BUILT } from "@/features/play/people/figureParts";
import { reviewDweller } from "@/features/likeness/examples";
import { IDLE } from "@/features/home/stage/acts";
import { CAST, figureOf } from "../../skirmishCast";
import { Body } from "../body";
import { AT, rowOf } from "../pose";
import { freeHands, atEase, bearing, expression, inStride, onGuard } from "../bearing";
import { changeHands, EXCHANGE } from "../handling";

describe("the moving player", () => {
  it.each(["solo", "nomad"] as const)(
    "rests the %s wrist at a fitted opening or outside the occupied belt",
    (role) => {
      const pose = (model: string, guns = "", carry = "") => {
        const look = reviewDweller(new URLSearchParams({ model, guns, carry }))!.appearance;
        const shape = bearing(role, look.kit, "steady", null, 0, look.likeness!.build);
        const row = rowOf(IDLE(0));
        atEase(row, shape, 0, true);
        return [
          row[AT.right]! - row[AT.hip]!,
          row[AT.left]! - row[AT.hip]!,
          row[AT.right + 1]!,
        ] as const;
      };
      const regular = pose("ember"),
        wide = pose("rook"),
        slim = pose("echo");
      expect(slim[0]).toBeLessThan(regular[0]);
      expect(regular[0]).toBeLessThan(wide[0]);
      expect(wide[2]).toBeGreaterThan(slim[2]);
      for (const model of ["ember", "rook", "echo"]) {
        const clear = pose(model);
        const sidearm = pose(model, "heavy_pistol");
        const kit = pose(model, "", "cyberdeck,medscanner");
        expect(sidearm[0] - clear[0]).toBeGreaterThan(0.09);
        expect(sidearm[1]).toBeCloseTo(clear[1]);
        expect(kit[0]).toBeCloseTo(sidearm[0]);
        expect(kit[1]).toBeLessThan(-0.24);
      }
    },
  );
  it("fits all ten roles over a plate and releases both cuffs into their gestures", () => {
    for (const body of ["kevlar", "metalgear"]) {
      const poses = new Set<string>();
      for (const role of CHARACTERS) {
        const look = reviewDweller(
          new URLSearchParams({ model: "ember", who: role, body, carry: "radio" }),
        )!.appearance;
        const person = bearing(role, look.kit, "steady", null, 0, look.likeness!.build);
        const rest = rowOf(IDLE(0));
        atEase(rest, person, 0, true);
        expect(rest[AT.pocket]).toBe(0);
        const cuffs = (row: Float64Array) => row[AT.cuffs]! + row[AT.cuffs + 1]!;
        if (role !== "lawman") expect(cuffs(rest), role).toBeGreaterThanOrEqual(1);
        const points = rest.slice(AT.right, AT.rightElbow);
        expect(Math.max(points[2]!, points[5]!), role).toBeGreaterThan(rest[AT.hip + 2]! + 0.09);
        poses.add(points.join("/"));
        const active = rowOf(IDLE(0));
        atEase(active, person, 3.15);
        expect(cuffs(active), role).toBe(0);
        const hurt = rowOf(IDLE(0));
        atEase(hurt, { ...person, injury: "arm" }, 0);
        expect(cuffs(hurt), role).toBe(0);
      }
      expect(poses.size).toBe(CHARACTERS.length);
    }
  });
  it("gives every Role its own gesture and eases back onto the same feet", () => {
    const gestures = new Set<string>();
    for (const role of CHARACTERS) {
      const style = bearing(role, undefined, "steady");
      const row = rowOf(IDLE(0));
      atEase(row, style, 3.1);
      gestures.add([row[AT.left], row[AT.right], row[AT.right + 2]].join("/"));
      const quiet = rowOf(IDLE(0));
      atEase(quiet, style, 0, true);
      expect(row.slice(AT.rightFoot, AT.aim)).toEqual(quiet.slice(AT.rightFoot, AT.aim));
      const reduced = rowOf(IDLE(0));
      atEase(reduced, style, 3.1, true);
      expect(reduced).toEqual(quiet);
    }
    expect(gestures.size).toBe(CHARACTERS.length);
  });
  it.each(CHARACTERS)(
    "keeps %s shoulders and wrists joined through the gesture and a turn",
    (role) => {
      const body = new Body({ x: 0, y: 0 }, 0, BUILT["body-street-w"]!, CAST[role].manner, null);
      body.strolls = true;
      body.as = IDLE(0);
      body.idleAt = 0;
      body.bearing = bearing(role);
      body.settle();
      const bounds = [];
      for (let k = 0; k < 141; k++) {
        body.idleAt = k * 0.05;
        body.face = Math.sin(body.idleAt);
        body.update(50);
        for (const bone of BONES) {
          const { x, y, z, o } = body.bones[bone];
          if (![...x, ...y, ...z, ...o].every(Number.isFinite)) throw Error(bone);
        }
        const { handR, foreR, armR, handL, foreL, armL } = body.bones;
        for (const [a, b, c] of [
          [handR, foreR, armR],
          [handL, foreL, armL],
        ] as const) {
          bounds.push(
            Math.abs(Math.hypot(...a.o.map((v, i) => v - b.o[i]!)) - 0.262),
            Math.abs(Math.hypot(...b.o.map((v, i) => v - c.o[i]!)) - 0.285),
          );
        }
      }
      expect(Math.max(...bounds)).toBeLessThan(1e-5);
    },
  );
  it("keeps ten distinct stances when motion is reduced, including between gestures", () => {
    const feet = new Set<string>();
    const hands = new Set<string>();
    for (const role of CHARACTERS) {
      const pose = rowOf(IDLE(0));
      atEase(pose, bearing(role), 3.5, true);
      feet.add(pose.slice(AT.rightFoot, AT.rightToe).join());
      hands.add(pose.slice(AT.right, AT.rightElbow).join());
      expect(pose[AT.rightFoot + 2]).toBe(0.08);
      expect(pose[AT.leftFoot + 2]).toBe(0.08);
    }
    expect(feet.size).toBe(CHARACTERS.length);
    expect(hands.size).toBe(CHARACTERS.length);
  });

  it.each(["exec", "lawman"] as const)(
    "keeps %s wrists outside the coat as hands leave a rest, walk, settle and gesture",
    (role) => {
      const { look, manner } = CAST[role];
      const body = new Body({ x: 0, y: 0 }, 0, BUILT[figureOf(look, null).body]!, manner, null);
      body.as = IDLE(0);
      body.bearing = bearing(role);
      body.strolls = true;
      body.idleAt = 0;
      body.settle();
      let nearest = Infinity,
        start = 0,
        reached = 0;
      for (let frame = 0; frame < 495; frame++) {
        const walking = frame >= 20 && frame < 90;
        body.pace = walking ? 1.45 : 0;
        body.at.y += body.pace / 60;
        body.idleAt = walking ? null : Math.max(0, frame - 90) / 60;
        body.update(1000 / 60);
        const { chest, pelvis, handR, handL } = body.bones;
        if (frame === 0) start = handR.o[1];
        reached = Math.max(reached, handL.o[2]);
        for (const {
          o: [x, y, z],
        } of [handR, handL]) {
          if (z < pelvis.o[2] - 0.026 || z > chest.o[2] + 0.08) continue;
          // The wrist must clear the centre of the moving rib cage.
          const t = Math.max(0, Math.min(1, (z - pelvis.o[2]) / (chest.o[2] - pelvis.o[2])));
          const dx = x - pelvis.o[0] * (1 - t) - chest.o[0] * t;
          const dy = y - pelvis.o[1] * (1 - t) - chest.o[1] * t;
          nearest = Math.min(nearest, Math.hypot(dx, dy));
        }
      }
      expect(nearest).toBeGreaterThan(0.124);
      if (role === "exec") expect(start).toBeLessThan(-0.19);
      else expect(start).toBeGreaterThan(0.18);
      expect(reached).toBeGreaterThan(role === "lawman" ? 1.49 : 1.16);
    },
  );

  it.each([false, true])("brings the Lawman's wrist to the ear under load (woman=%s)", (woman) => {
    const { look, manner } = CAST.lawman;
    const spec = { ...BUILT[figureOf(look, null).body]!, woman };
    const listen = (load: number) => {
      const body = new Body({ x: 0, y: 0 }, 0, spec, manner, null);
      body.as = IDLE(0);
      body.bearing = { ...bearing("lawman"), presence: "lawman", load };
      body.strolls = true;
      body.idleAt = 0;
      body.settle();
      // Start walking, settle back into the stance and follow the actual
      // elbow and wrist springs through the hold, including their inertia.
      const hold = [];
      for (let f = -45; f < 270; f++) {
        body.pace = f < 0 ? 1.44 : 0;
        body.at.y += body.pace / 60;
        body.idleAt = f < 0 ? null : f / 60;
        body.update(1000 / 60);
        if (f < 192) continue;
        const { head, armL, foreL, handL } = body.bones;
        const ear = at(head, [-0.086, -0.013, -0.03]);
        // Allow the span of an open hand. The elbow stays below the
        // shoulder and the fingers can reach without crossing the face.
        const reach = len(sub(ear, handL.o));
        expect(reach).toBeGreaterThan(0.13);
        expect(reach).toBeLessThan(0.165);
        expect(foreL.o[2]).toBeLessThan(armL.o[2]);
        hold.push(reach);
      }
      return hold;
    };
    const bare = listen(0);
    listen(0.8).forEach((reach, i) => expect(Math.abs(reach - bare[i]!)).toBeLessThan(0.004));
  });

  it("lets a sling or heavy coat replace the Exec's hands-behind-back pose", () => {
    for (const state of [{ load: 0.11 }, { coat: true }, { injury: "arm" as const }]) {
      const pose = rowOf(IDLE(0));
      atEase(pose, { ...bearing("exec"), ...state }, 0, true);
      expect(pose[AT.left + 1]).toBeGreaterThan(0);
      expect(pose[AT.right + 1]).toBeGreaterThan(0);
    }
  });
  it("keeps the same rifle grip and feet through ten different checks on guard", () => {
    const stances = new Set<string>();
    for (const role of CHARACTERS) {
      const row = rowOf({});
      onGuard(row, bearing(role, undefined, "steady"), 3.4, "ready", "rifle", false);
      stances.add([row[AT.lean], row[AT.roll], row[AT.yaw], row[AT.head + 1]].join("/"));
      const other = rowOf({});
      onGuard(other, bearing("solo", undefined, "steady"), 3.4, "ready", "rifle", false);
      expect(row.slice(AT.right)).toEqual(other.slice(AT.right));
    }
    expect(stances.size).toBe(CHARACTERS.length);
  });
  it("retains the same moving coat and hair across a slow frame", () => {
    const traveler = () => {
      const body = new Body(
        { x: 0, y: 0 },
        Math.PI / 2,
        BUILT["body-duster-w"]!,
        CAST.nomad.manner,
        null,
      );
      body.strolls = true;
      body.bearing = bearing("nomad");
      body.pace = 1.5;
      body.settle();
      return body;
    };
    const slow = traveler(),
      fast = traveler();
    for (let i = 0; i < 20; i++) {
      const start = i * 0.12;
      slow.at = { x: 0, y: start + 0.12 };
      slow.update(80);
      fast.at = { x: 0, y: start + 0.06 };
      fast.update(40);
      fast.at = { x: 0, y: start + 0.12 };
      fast.update(40);
      expect(slow.at).toEqual(fast.at);
      for (const key of ["hemBR", "hemFL"] as const) {
        fast.bones[key].z.forEach((c, j) => expect(slow.bones[key].z[j]).toBeCloseTo(c, 8));
      }
      fast.drape!.forEach((c, j) => expect(slow.drape![j]).toBeCloseTo(c, 8));
      fast.hairTips!.forEach((c, j) => expect(slow.hairTips![j]).toBeCloseTo(c, 8));
    }
  });
  it("keeps motion on the body clock and clears it in reduced motion", () => {
    const body = new Body({ x: 0, y: 0 }, 0, BUILT["body-street-w"]!, CAST.nomad.manner, null);
    body.bearing = bearing("nomad");
    body.settle();
    body.face = 2.2;
    body.update(60);
    const frame = body.drape!.slice();
    const ends = body.hairTips!.slice();
    expect(Math.abs(ends[0]!)).toBeLessThan(Math.abs(frame[0]!));
    expect(Math.abs(ends[3]!)).toBeGreaterThan(0.001);
    expect(Math.abs(frame[0]!)).toBeGreaterThan(0.001);
    for (let shadow = 0; shadow < 6; shadow++) {
      expect(body.drape).toEqual(frame);
      expect(body.hairTips).toEqual(ends);
    }
    body.quiet = true;
    body.update(60);
    expect(body.drape).toBeUndefined();
    expect(body.hairTips).toBeUndefined();
    body.quiet = false;
    body.update(20);
    expect(body.drape).toEqual([0, 0, 0, 0]);
    expect(body.hairTips).toEqual([0, 0, 0, 0]);
  });
  it("taps separate keys and leaves weapon hands with their closed grip", () => {
    const pose = bearing("netrunner");
    const hand = (t: number, quiet = false) => {
      const out = new Float32Array(8);
      freeHands(pose, t, quiet, out);
      return out;
    };
    expect(hand(2.6)[0]).not.toEqual(hand(2.7)[0]);
    expect(hand(2.6)[0]).not.toEqual(hand(2.6)[1]);
    expect(hand(2.6, true)).toEqual(hand(0));
    for (const role of CHARACTERS) {
      const out = new Float32Array(8);
      for (let t = 1.2; t <= 6; t += 0.041) {
        freeHands(bearing(role), t, false, out);
        if (out.some((n) => !(n >= 0 && n <= 1))) throw Error(role);
      }
    }
    const body = new Body(
      { x: 0, y: 0 },
      0,
      BUILT["body-street-w"]!,
      CAST.netrunner.manner,
      "pistol",
    );
    body.bearing = pose;
    body.settle();
    expect(body.fingers).toBeUndefined();
    body.kind = null;
    body.strolls = true;
    body.idleAt = 2.6;
    body.update(30);
    expect(body.fingers).toEqual(hand(2.6));
  });
  it("loads the upper body without altering contacts, aim, cover or shield holds", () => {
    const mobile = bearing("rockerboy");
    const heavy = { ...mobile, load: 1 };
    const base = rowOf({});
    const row = base.slice();
    const weighted = base.slice();
    inStride(row, mobile, 0.4, true, null, false);
    inStride(weighted, heavy, 0.4, true, null, false);
    expect(weighted[AT.lean]).toBeGreaterThan(row[AT.lean]!);
    expect(weighted[AT.hip + 2]).toBeLessThan(row[AT.hip + 2]!);
    expect(weighted.slice(AT.rightFoot, AT.aim)).toEqual(row.slice(AT.rightFoot, AT.aim));
    for (const mode of ["aim", "lowAim", "hunker", "stagger", "yield", "fright"] as const) {
      const moving = base.slice();
      onGuard(moving, heavy, 2.9, mode, "rifle", false);
      expect(moving).toEqual(base);
    }
    const shield = base.slice();
    onGuard(shield, heavy, 3, "ready", "pistol", true);
    expect(shield).toEqual(base);
  });
  it("spares an injured leg, cradles a hurt arm and never gestures while asleep", () => {
    const row = rowOf({});
    const sound = row.slice();
    const sore = bearing("medtech", undefined, "loose", "leg");
    inStride(row, sore, 0.3, true, null, false);
    inStride(sound, { ...sore, injury: null }, 0.3, true, null, false);
    expect(row[AT.hip + 2]).toBeLessThan(sound[AT.hip + 2]!);
    const arm = bearing("nomad", undefined, "loose", "arm");
    atEase(row, arm, 3);
    expect(row[AT.right]).toBeLessThan(0);
    expect(expression(arm, 1.315, true, false, 3)).toEqual([0, 0, 0, 0]);
    expect(expression(arm, 1.315, false, false, 3)[0]).toBeCloseTo(1);
    expect(expression(arm, 1.617, false, false, 3)[0]).toBe(0);
    expect(expression(arm, 2, false, true, null)).toEqual([1, 0, 0, 0]);
  });
  it("reaches a different mount at the same exchange for each weapon", () => {
    const hands = ["pistol", "rifle", "sword"].map((k) =>
      changeHands("smg", k as "pistol" | "rifle" | "sword"),
    );
    const grips = hands.map((m) => m.keys.find(([at]) => at === EXCHANGE)![1].right!);
    expect(grips[0]![2]).toBeLessThan(grips[1]![2]);
    expect(grips[2]![0]).toBeLessThan(0);
    expect(hands.every((m) => m.keys.at(-1)![0] <= EXCHANGE + 170)).toBe(true);
  });
});
