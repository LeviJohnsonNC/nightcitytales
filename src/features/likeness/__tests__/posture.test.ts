import { describe, expect, it } from "vitest";
import { CHARACTERS } from "@/engine/skirmish";
import { IDLE } from "@/features/home/stage/acts";
import { at, dot, sub } from "@/features/play/people/frames";
import { personAppearance } from "@/features/play/people/appearance";
import { castBearing } from "@/features/skirmish/figures/castBearing";
import { presenceOf } from "../models/stance";
import { CAST } from "@/features/skirmish/skirmishCast";
import { bearing, type Bearing } from "@/features/skirmish/figures/bearing";
import { ball, heel } from "@/features/skirmish/figures/stroll";
import { Body } from "@/features/skirmish/figures/body";
import { paceOf } from "@/features/skirmish/figures/gait";
import { restingWrists, supporting } from "../models/hands";

function atHome(person: Bearing, woman: boolean, quiet = true) {
  const rig = new Body({ x: 0, y: 0 }, 0, { woman, build: 1 }, CAST[person.role].manner, null);
  rig.strolls = true;
  rig.bearing = person;
  rig.as = IDLE(0);
  rig.idleAt = 0;
  rig.quiet = quiet;
  rig.settle();
  return rig;
}

describe("standing on the fitted skeleton", () => {
  it.each(CHARACTERS)("balances %s over the straighter leg and keeps the gaze level", (role) => {
    for (const woman of [false, true])
      for (const mood of ["steady", "loose", "watchful", "restless"] as const) {
        const { bones: b } = atHome(
          { ...bearing(role, undefined, mood), presence: "personal" },
          woman,
        );
        const right = b.pelvis.o[0] > 0;
        const knees = [dot(b.thighR.y, b.shinR.y), dot(b.thighL.y, b.shinL.y)];
        expect(knees[right ? 0 : 1]!).toBeGreaterThan(knees[right ? 1 : 0]!);
        expect(Math.max(...knees)).toBeLessThan(0.985);
        expect(b.pelvis.x[2] * b.chest.x[2]).toBeLessThan(0);
        expect(Math.abs(b.head.y[2])).toBeLessThan(0.15);
        expect(Math.abs(b.head.o[0] - b.pelvis.o[0])).toBeLessThan(0.055);
        for (const side of ["L", "R"] as const) {
          expect(b[`foot${side}`].o[2]).toBeCloseTo(0.08, 6);
          expect(dot(b[`arm${side}`].y, b[`fore${side}`].y)).toBeLessThan(0.98);
        }
      }
  });
  it.each(CHARACTERS)(
    "keeps %s facing the editor with both wrists clear for inspection",
    (role) => {
      for (const woman of [false, true])
        for (const equipped of [false, true]) {
          const rig = atHome(
            {
              ...bearing(role, undefined, "restless"),
              presence: "inspection",
              load: equipped ? 1 : 0,
              beltRig: equipped,
              toolRoll: equipped,
              waist: 0.034,
              front: 0.176,
            },
            woman,
          );
          // The pause button and reduced motion both start on this pose.
          // Let the chest breathe past the usual gesture without advancing the idle.
          for (let step = 0; step <= 100; step++) {
            if (step) {
              rig.quiet = false;
              rig.update(1000 / 30);
            }
            if (step % 25) continue;
            const b = rig.bones;
            expect(rig.projection).toBeUndefined();
            expect(rig.pocket).toBe(0);
            expect(Math.abs(b.pelvis.o[0])).toBeGreaterThan(0.02);
            expect(Math.abs(b.head.y[0])).toBeLessThan(0.015);
            expect(Math.abs(b.head.y[2])).toBeLessThan(0.018);
            for (const side of ["L", "R"] as const) {
              const relative = sub(b[`hand${side}`].o, b.pelvis.o);
              const width = equipped ? (side === "R" ? 0.33 : 0.303) : 0.269;
              expect(relative[0] * (side === "R" ? 1 : -1)).toBeGreaterThan(width);
              expect(Math.abs(relative[2])).toBeLessThan(0.052);
              expect(b[`foot${side}`].o[2]).toBeCloseTo(0.08, 5);
            }
          }
        }
    },
  );
  it("rests the hands above covered pockets on the actual service and evening clothes", () => {
    const uniforms = [
      [personAppearance({ key: "gio", name: "Gio Katz" }), "bartender", "LR"],
      [personAppearance({ key: "ma-tsatsu", name: "Ma Tsatsu" }), "shopkeeper", "L"],
      [personAppearance({ key: "meiling-zhou", name: "Meiling Zhou" }), "evening", "L"],
      [CAST.mercy.look, "mercy", "R"],
    ] as const;
    for (const [look, expected, hands] of uniforms) {
      const presence = presenceOf(look);
      expect(presence).toBe(expected);
      const rig = atHome({ ...castBearing(look, "runner"), presence }, look.build === "w");
      expect(rig.pocket).toBe(0);
      for (const side of ["L", "R"] as const) {
        const { pelvis } = rig.bones;
        const wrist = sub(rig.bones[`hand${side}`].o, pelvis.o);
        if (hands.includes(side)) {
          expect(dot(wrist, pelvis.z), expected + side).toBeGreaterThan(0.14);
          const around = Math.hypot(dot(wrist, pelvis.x), dot(wrist, pelvis.y));
          expect(around, expected + side).toBeGreaterThan(0.142);
        }
      }
    }
  });
  it("allows for each resident's build at the belt", () => {
    const slim = personAppearance({ key: "gio", name: "Gio Katz" });
    const broad = personAppearance({
      key: "marcus-tally-oyelaran",
      name: 'Marcus "Tally" Oyelaran',
    });
    expect(castBearing(broad, "runner").waist!).toBeGreaterThan(castBearing(slim, "runner").waist!);
  });
  it("keeps the Tech's cuff on the tilted belt while the upper body looks around", () => {
    for (const woman of [false, true]) {
      const rig = atHome(
        { ...bearing("tech", undefined, "steady"), presence: "personal", waist: 0 },
        woman,
        false,
      );
      let min = 1,
        max = -1;
      for (let i = 0; i < 135; i++) {
        rig.idleAt = i / 60;
        rig.update(1000 / 60);
        const { handL, pelvis } = rig.bones;
        const height = dot(sub(handL.o, pelvis.o), pelvis.z);
        if (rig.pocket < -0.99) {
          expect(Math.abs(rig.bones.armL.y[0])).toBeLessThan(0.42);
          min = Math.min(min, height);
          max = Math.max(max, height);
          expect(dot(sub(handL.o, pelvis.o), pelvis.x)).toBeLessThan(-0.167);
        }
      }
      expect(min).toBeGreaterThan(0.126);
      expect(max).toBeLessThan(0.163);
      expect(max - min).toBeLessThan(0.009);
    }
  });
  it("keeps a resting Tech's palm at the pocket and fingers down the thigh", () => {
    for (const woman of [false, true])
      for (const waist of [-0.016, 0, 0.012, 0.034]) {
        const rig = atHome(
          { ...bearing("tech", undefined, "steady"), presence: "personal", waist },
          woman,
        );
        const { handL, handR, pelvis } = restingWrists(rig.bones, rig.pocket);
        const fingers = sub(at(handL, [0, 0.14, 0]), pelvis.o);
        expect(fingers[0]).toBeLessThan(-0.083);
        expect(fingers[1]).toBeLessThan(0.18);
        expect(handL.y[2]).toBeLessThan(-0.75);
        expect(handR.o[2]).toBeLessThan(pelvis.o[2]);
      }
  });
  it.each([
    ["tech", -1],
    ["medtech", 1],
  ] as const)("uses only the occupied %s pocket and lets it go on the first step", (role, side) => {
    for (const woman of [false, true]) {
      for (const waist of [-0.025, 0.034]) {
        const rig = atHome(
          { ...bearing(role, undefined, "steady"), presence: "personal", waist },
          woman,
          false,
        );
        const b = restingWrists(rig.bones, rig.pocket);
        const resting = side === 1 ? b.handR : b.handL;
        const fore = side === 1 ? b.foreR : b.foreL;
        const loose = side === 1 ? b.handL : b.handR;
        expect(rig.pocket).toBe(side);
        expect(dot(resting.y, fore.y)).toBeGreaterThan(0.55);
        expect(dot(resting.y, b.pelvis.z)).toBeLessThan(-0.83);
        expect(-side * (loose.o[0] - b.pelvis.o[0])).toBeGreaterThan(0.237 + waist);
        rig.idleAt = null;
        for (let f = 1; f <= 32; f++) {
          rig.pace = Math.min(f / 12, 1.44);
          rig.at.x += rig.pace / 60;
          rig.update(1000 / 60);
          expect(rig.pocket * side).toBeGreaterThan(-0.1);
        }
        expect(Math.abs(rig.pocket)).toBeLessThan(0.05);
      }
    }
  });
  it.each(["nomad", "lawman", "rockerboy", "exec"] as const)(
    "keeps %s grounded through a reach without flipping a forearm",
    (role) => {
      for (const woman of [true, false]) {
        const rig = atHome(
          { ...bearing(role, undefined, "restless"), presence: "personal" },
          woman,
          false,
        );
        // Use the fastest gesture and real springs through lift, hold and release.
        let last = restingWrists(rig.bones, rig.pocket),
          minDot = 1,
          lift = 0;
        for (let frame = 1; frame <= 180; frame++) {
          rig.idleAt = frame / 36;
          rig.update(1000 / 36);
          const current = restingWrists(rig.bones, rig.pocket);
          for (const key of ["foreR", "foreL", "handR", "handL"] as const) {
            minDot = Math.min(
              minDot,
              dot(last[key].z, current[key].z),
              dot(last[key].y, current[key].y),
            );
          }
          for (const key of ["footR", "footL"] as const)
            lift = Math.max(lift, Math.abs(current[key].o[2] - 0.08));
          last = current;
        }
        expect(minDot).toBeGreaterThan(0.7);
        expect(lift).toBeLessThan(0.0001);
      }
    },
  );
});

describe("leaving a pose and coming back to it", () => {
  it.each(["tech", "media", "exec", "fixer", "rockerboy"] as const)(
    "carries %s into a walk without a wrist flip or a floating step",
    (role) => {
      for (const woman of [false, true]) {
        const rig = atHome({ ...bearing(role), presence: role }, woman, false);
        let prev = restingWrists(rig.bones, rig.pocket);
        let minTurn = 1,
          worstContact = 0,
          lead = 0,
          follow = 0;
        for (let f = 0; f < 230; f++) {
          rig.pace = Math.max(0, Math.min(f / 12, 1.5, (180 - f) / 12));
          rig.at.x += rig.pace / 60;
          rig.idleAt = rig.pace ? null : 0;
          rig.update(1000 / 60);
          const b = restingWrists(rig.bones, rig.pocket);
          for (const name of ["handL", "handR", "foreR", "foreL"] as const) {
            minTurn = Math.min(minTurn, dot(b[name].y, prev[name].y), dot(b[name].z, prev[name].z));
          }
          if (f >= 48 && f <= 150) {
            const floor = Math.min(
              ...[b.footL, b.footR].flatMap((foot) => [at(foot, heel)[2], at(foot, ball)[2]]),
            );
            worstContact = Math.max(worstContact, Math.abs(floor));
            const stride = b.footL.o[1] - b.footR.o[1],
              swing = b.handR.o[1] - b.handL.o[1];
            if (stride > 0.4) lead = Math.max(lead, swing);
            if (stride < -0.4) follow = Math.min(follow, swing);
          }
          prev = b;
        }
        expect(worstContact).toBeLessThan(0.003);
        expect(lead).toBeGreaterThan(0.21);
        expect(follow).toBeLessThan(-0.21);
        expect(minTurn).toBeGreaterThan(0.8);
      }
    },
  );
});

describe("breaking into a sprint and returning to guard", () => {
  it.each(["pistol", "rifle", "gatling", "sword", "knife", "claws", null] as const)(
    "keeps the elbows down and the boots close to the floor with %s",
    (kind) => {
      for (const low of [false, true]) {
        const rig = new Body({ x: 0, y: 0 }, Math.PI / 2, { woman: low, build: 1 }, "rusher", kind);
        rig.bearing = bearing("rockerboy", undefined, "restless");
        rig.crouched = Number(low);
        rig.quiet = true;
        rig.settle();
        const fitted = () =>
          kind && kind !== "claws" ? supporting(rig.bones, `held-${kind}`) : undefined;
        let prev = fitted()?.bones ?? rig.bones;
        let turn = 1,
          moving = 1,
          floor = 0,
          air = 0,
          contact = 1,
          elbow = 1;
        for (let frame = 0; frame < 126; frame++) {
          rig.pace = frame < 92 ? paceOf(rig.manner) * (low ? 0.68 : 1) : 0;
          rig.at.y += rig.pace / 60;
          rig.update(1000 / 60);
          const fit = fitted();
          const b = fit?.bones ?? rig.bones;
          const steady = frame > 25 && frame < 92;
          for (const key of ["armR", "foreR", "handR", "armL", "foreL", "handL"] as const) {
            const step = Math.min(dot(b[key].y, prev[key].y), dot(b[key].z, prev[key].z));
            turn = Math.min(turn, step);
            if (steady) moving = Math.min(moving, step);
          }
          if (steady) {
            const height = Math.min(
              ...[b.footL, b.footR].flatMap((f) => [at(f, heel)[2], at(f, ball)[2]]),
            );
            floor = Math.min(floor, height);
            air = Math.max(air, height);
            elbow = Math.min(elbow, b.armR.o[2] - b.foreR.o[2], b.armL.o[2] - b.foreL.o[2]);
            if (fit) {
              contact = Math.min(contact, fit.handle?.[0] ?? fit.primary);
              if (kind !== "knife")
                contact = Math.min(contact, fit.handle?.[1] ?? fit.brace + fit.support);
            }
          }
          prev = b;
        }
        expect(floor).toBeGreaterThan(-0.005);
        expect(air).toBeLessThan(0.14);
        expect(contact).toBeGreaterThan(0.96);
        expect(elbow).toBeGreaterThan(0.075);
        expect(moving).toBeGreaterThan(0.94);
        expect(turn).toBeGreaterThan(0.8);
      }
    },
  );
});
