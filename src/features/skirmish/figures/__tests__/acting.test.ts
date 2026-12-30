import { describe, expect, it } from "vitest";
import { CHARACTERS } from "@/engine/skirmish";
import { IDLE } from "@/features/home/stage/acts";
import { at, len, sub, WORLD, type V } from "@/features/play/people/frames";
import { Body } from "../body";
import { bearing, atEase, freeHands, type Bearing } from "../bearing";
import { character, expression } from "../acting";
import { AT, rowOf } from "../pose";

const performer = { ...bearing("tech", undefined, "steady"), presence: "personal" as const };
const time = (beat: number) => beat / character.steady.cadence;
const sample = (beat: number, p: Bearing = performer) => {
  const t = time(beat);
  const row = rowOf(IDLE(0));
  const fingers = new Float32Array(8);
  freeHands(p, t, false, fingers);
  atEase(row, p, t);
  return { row, fingers, face: expression(p, t, false, false, t) };
};

describe("hands, weight and gaze", () => {
  it.each(["netrunner", "media"] as const)(
    "anchors the %s projection to the posed hands only while they are in use",
    (role) => {
      for (const woman of [false, true]) {
        const body = new Body(
          { x: 0, y: 0 },
          Math.PI / 2,
          { woman, build: woman ? 0.9 : 1.1 },
          "runner",
          null,
        );
        body.bearing = { ...bearing(role, undefined, "steady"), load: woman ? 0 : 0.83 };
        body.strolls = true;
        body.as = IDLE(0);
        const hold = (beat: number) => {
          body.idleAt = time(beat);
          body.settle();
          return body.projection;
        };
        expect(hold(1.98)).toBeUndefined();
        expect(hold(2.43)!.opacity).toBeLessThan(0.5);
        const a = hold(2.88)!;
        expect(a.finder).toBe(role === "media");
        expect(a.opacity).toBe(1);
        const { handL, handR } = body.bones;
        if (role === "media") {
          expect(a.centre[0]).toBeCloseTo((handR.o[0] + handL.o[0]) / 2, 5);
          expect(a.centre[0] - a.across[0]).toBeGreaterThan(handL.o[0]);
          expect(a.centre[0] + a.across[0]).toBeLessThan(handR.o[0]);
          expect(a.centre[2]).toBeGreaterThan(handL.o[2]);
        } else {
          expect(a.centre[2] - handL.o[2]).toBeGreaterThan(0.095);
          expect(Math.abs(a.cursor[0])).toBeLessThan(1);
          expect(Math.abs(a.cursor[1])).toBeLessThan(1);
          expect(Math.abs(a.cursor[0] - hold(3.64)!.cursor[0])).toBeGreaterThan(0.18);
        }
        expect(hold(4.65)).toBeUndefined();
        expect(hold(3.08)).toBeDefined();
        body.pace = 1.1;
        expect(body.projection).toBeUndefined();
        body.pace = 0;
        body.quiet = true;
        expect(body.projection).toBeUndefined();
        body.quiet = false;
        body.bearing = { ...body.bearing, injury: "arm" };
        expect(body.projection).toBeUndefined();
        body.bearing = { ...body.bearing, injury: null };
        body.kind = "pistol";
        expect(body.projection).toBeUndefined();
        body.kind = null;
        body.strolls = false;
        expect(body.projection).toBeUndefined();
        body.strolls = true;
        body.idleAt = null;
        expect(body.projection).toBeUndefined();
      }
    },
  );

  it("keeps the free hand supporting the Fixer's elbow through the chin stroke", () => {
    for (const woman of [false, true]) {
      const body = new Body({ x: 0, y: 0 }, Math.PI / 2, { woman, build: 1 }, "suit", null);
      body.bearing = bearing("fixer", undefined, "steady");
      body.strolls = true;
      body.as = IDLE(0);
      for (const beat of [2.52, 3.14, 3.9]) {
        body.idleAt = time(beat);
        body.settle();
        const { handL, foreR, handR } = body.bones;
        const palm = at(handL, [0, 0.074, 0]);
        expect(len(sub(palm, foreR.o))).toBeLessThan(0.115);
        expect(palm[2]).toBeLessThan(foreR.o[2]);
        expect(handR.o[2] - foreR.o[2]).toBeGreaterThan(0.16);
      }
    }
  });

  it("leads the first turn with the eyes and settles on the new point before looking back", () => {
    const before = sample(5.99);
    const lead = sample(6.14);
    const turned = sample(7.22);
    expect(lead.face[1]).toBeGreaterThan(0.85);
    expect(Math.abs(lead.row[AT.head]! - before.row[AT.head]!)).toBeLessThan(1);
    expect(turned.row[AT.head]! - lead.row[AT.head]!).toBeGreaterThan(10);
    expect(turned.row[AT.yaw]! - lead.row[AT.yaw]!).toBeGreaterThan(5);
    expect(Math.abs(turned.face[1])).toBeLessThan(0.47);
    expect(sample(8.53).face[1]).toBeLessThan(-0.6);
    expect(sample(11.46).face[1]).toBeLessThan(-0.79);
  });

  it("looks down at the actual wrist, then presses twice and releases", () => {
    const t = time(2.75);
    const gaze = (o: V) =>
      expression(performer, t, false, false, t, "home", {
        head: WORLD,
        handL: WORLD,
        handR: { ...WORLD, o },
      });
    const near = gaze([0.06, 0.38, -0.1]);
    expect(near[1]).toBeLessThan(-0.3);
    expect(near[4]).toBeGreaterThan(0.7);
    expect(gaze([-0.06, 0.38, 0.05])[1]).toBeGreaterThan(0.3);
    expect(gaze([-0.06, 0.38, 0.05])[4]).toBeLessThan(0);
    expect(near[7]).toBeGreaterThan(gaze([0.06, 0.84, -0.1])[7]!);
    const taps = [2.4, 2.76, 3.16, 3.58, 4.03].map((t) => sample(t));
    expect(taps.map((v) => v.fingers[4]! < 0.6)).toEqual([false, true, false, true, false]);
    expect(taps[1]!.row[AT.left]! - taps[2]!.row[AT.left]!).toBeGreaterThan(0.02);
    expect(sample(3, { ...performer, injury: "arm" }).face[7]).toBe(0);
    expect(sample(5.02).face[7]).toBe(0);
  });

  it("keeps attention on the other person through a turn, and leaves aimed fire on target", () => {
    const body = new Body({ x: 0, y: 0 }, Math.PI / 2, { woman: false, build: 1 }, "runner", null);
    body.bearing = performer;
    body.strolls = true;
    body.as = IDLE(0);
    body.idleAt = time(3);
    body.settle();
    body.look = { x: -2, y: 0.7 };
    expect(body.expression![1]).toBeGreaterThan(0.5);
    expect(body.expression![7]).toBe(0);
    body.look = { x: 2, y: 0.7 };
    expect(body.expression![1]).toBeLessThan(-0.5);
    body.strolls = false;
    for (const mode of ["aim", "lowAim"] as const) {
      body.mode = mode;
      const e = body.expression!;
      expect([e[1], e[4], e[7]]).toEqual([0, 0, 0]);
    }
    body.sleeping = true;
    expect(body.expression).toEqual([1, 0, 0, 0]);
    body.sleeping = false;
    body.quiet = true;
    expect(body.expression).toEqual([0, 0, 0, 0]);
  });

  it("keeps breathing, lip pressure, cheek and brow cues in range through repeated cycles", () => {
    for (const role of CHARACTERS)
      for (const mood of ["steady", "loose", "watchful", "restless"] as const) {
        const p = bearing(role, undefined, mood, null, 0.27);
        for (let frame = 0; frame < 28 * 24; frame++) {
          const t = frame / 24;
          const pose = expression(p, t, false, false, t);
          if (
            pose.length !== 8 ||
            !pose.every((v) => Math.abs(v) <= 1) ||
            pose[0] < 0 ||
            pose[7] < 0
          )
            throw Error(role + " " + mood + " at " + t + " out of range");
        }
      }
    const show = (mode: "fright" | "stagger" | "aim" | "yield") =>
      expression(performer, 0.7, false, false, null, mode);
    expect(show("fright")[6]).toBeGreaterThan(show("yield")[6]!);
    expect(show("stagger")[0]).toBeGreaterThan(0.6);
    expect(show("aim")[6]).toBeLessThan(0);
  });
});
