import { describe, expect, it } from "vitest";
import { IDLE } from "@/features/home/stage/acts";
import { dot, len, sub } from "@/features/play/people/frames";
import { skeleton } from "@/features/play/people/skeleton";
import { AT, poseOf, rowOf } from "@/features/skirmish/figures/pose";
import { atEase, bearing, type Bearing } from "@/features/skirmish/figures/bearing";

const player: Bearing = {
  ...bearing("netrunner", undefined, "steady"),
  presence: "personal",
  front: 0.11,
};
function idle(p: Bearing, seconds = 0, reduced = false) {
  const row = rowOf(IDLE(0));
  atEase(row, p, seconds, reduced);
  return poseOf(row);
}

describe("Netrunner in the creator and apartment", () => {
  it.each([-0.025, 0, 0.034])(
    "keeps the thumb at the pocket and the other arm loose at belt allowance %s",
    (waist) => {
      const runner = { ...player, waist };
      const anchor = (t: number) => {
        const pose = idle(runner, t);
        expect(pose.pocket).toBe(1);
        const { arms, pelvis } = skeleton(
          { ...pose, give: 1 },
          { woman: waist < 0, build: 1 + 4 * waist },
        );
        expect(arms.l.wrist[2]).toBeLessThan(arms.r.wrist[2] - 0.07);
        expect(arms.r.elbow[1]).toBeLessThan(arms.r.wrist[1]);
        const delta = sub(arms.r.wrist, pelvis.o);
        return [dot(delta, pelvis.x), dot(delta, pelvis.y), dot(delta, pelvis.z)] as const;
      };
      const start = anchor(0);
      for (const t of [0.8, 7.9, 10.2, 15.5, 20.1])
        expect(len(sub(anchor(t), start))).toBeLessThan(0.001);
      expect(idle(runner, 3, true)).toEqual(idle(runner, 0, true));
    },
  );

  it("frees the hip with a deck or holster and catches the opposite strap", () => {
    for (const gear of [
      { beltRig: true },
      { load: 0.51, beltRig: true },
      { load: 1 },
      { coat: true },
    ]) {
      const pose = idle({ ...player, ...gear });
      expect(pose.pocket).toBe(0);
      expect(pose.cuffs).toEqual([0, 1]);
      expect(pose.right[0] - pose.hip[0]).toBeGreaterThan(0.26);
      expect(pose.left[2]).toBeGreaterThan(pose.right[2] + 0.25);
    }
  });

  it("leaves visitors, an injured arm and inspection out of the pocket pose", () => {
    for (const p of [
      { ...player, presence: "visitor" },
      { ...player, offset: 0.3 },
      { ...player, injury: "arm" },
      { ...player, presence: "inspection" },
    ] as const) {
      expect(idle(p).pocket).toBe(0);
      expect(idle(p).cuffs).toEqual([0, 0]);
    }
  });
});
