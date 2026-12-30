import { describe, expect, it } from "vitest";
import { CHARACTERS } from "@/engine/skirmish";
import { IDLE } from "@/features/home/stage/acts";
import { at, dot, sub } from "@/features/play/people/frames";
import { CAST } from "@/features/skirmish/skirmishCast";
import { bearing, type Bearing } from "@/features/skirmish/figures/bearing";
import { Body } from "@/features/skirmish/figures/body";
import { restingWrists } from "../models/hands";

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
  it("keeps a resting Tech's palm at the pocket and fingers down the thigh", () => {
    for (const woman of [false, true])
      for (const waist of [-0.016, 0, 0.012, 0.034]) {
        const { bones } = atHome(
          { ...bearing("tech", undefined, "steady"), presence: "personal", waist },
          woman,
        );
        const { handL, handR, pelvis } = restingWrists(bones);
        const fingers = sub(at(handL, [0, 0.14, 0]), pelvis.o);
        expect(fingers[0]).toBeLessThan(-0.083);
        expect(fingers[1]).toBeLessThan(0.18);
        expect(handL.y[2]).toBeLessThan(-0.75);
        expect(handR.o[2]).toBeLessThan(pelvis.o[2]);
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
        let last = restingWrists(rig.bones),
          minDot = 1,
          lift = 0;
        for (let frame = 1; frame <= 180; frame++) {
          rig.idleAt = frame / 36;
          rig.update(1000 / 36);
          const current = restingWrists(rig.bones);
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
