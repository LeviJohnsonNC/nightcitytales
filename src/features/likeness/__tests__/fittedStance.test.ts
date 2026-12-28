import { describe, expect, it } from "vitest";
import { IDLE } from "@/features/home/stage/acts";
import { dot, len, sub } from "@/features/play/people/frames";
import { skeleton } from "@/features/play/people/skeleton";
import { AT, poseOf, rowOf } from "@/features/skirmish/figures/pose";
import {
  atEase,
  bearing,
  freeHands,
  onGuard,
  type Bearing,
} from "@/features/skirmish/figures/bearing";
import { SITTINGS, type Sitting } from "../models/sittings";
const roles = { nia: "netrunner", ren: "exec", canyon: "nomad", kaia: "solo" } as const;
const idle = (p: Bearing, t: number, still = false) => {
  const row = rowOf(IDLE(0));
  atEase(row, p, t, still);
  return row;
};
const guard = (
  p: Bearing,
  t: number,
  mode: Parameters<typeof onGuard>[3],
  shield = false,
  still = false,
) => {
  const row = rowOf({});
  onGuard(row, p, t, mode, "rifle", shield, still);
  return row;
};
const hand = (p: Bearing, t: number) => {
  const fingers = new Float32Array(8);
  freeHands(p, t, true, fingers);
  return fingers;
};
const fitted = (sitting: Sitting): Bearing => ({ ...bearing(roles[sitting]), sitting });
describe("stance and handoff for the four fitted people", () => {
  it.each(SITTINGS)(
    "keeps %s planted from rest through the personal gesture, with an independent still pose",
    (id) => {
      const person = fitted(id),
        home = idle(person, 0);
      const foot = (row: Float64Array) => row.slice(AT.rightFoot, AT.aim);
      expect(idle(person, 3)).not.toEqual(home);
      expect(idle(person, 0, true)).toEqual(idle(person, 5, true));
      expect(hand(person, 0)).toEqual(hand(person, 5));
      for (let n = 1; n <= 180; n++) {
        const next = idle(person, n * 0.125);
        expect(foot(next)).toEqual(foot(home));
        expect(next.every(Number.isFinite)).toBe(true);
      }
      expect(guard(person, 0, "ready", false, true)).toEqual(
        guard(person, 8, "ready", false, true),
      );
    },
  );
  it.each(SITTINGS)(
    "does not move %s's shot, shield, injury response or loadout with a resting gesture",
    (id) => {
      const p = fitted(id),
        original = bearing(p.role);
      expect(guard(p, 2, "ready")).not.toEqual(guard(original, 2, "ready"));
      for (const mode of ["aim", "lowAim", "low", "stagger"] as const)
        expect(guard(p, 2, mode)).toEqual(guard(original, 2, mode));
      expect(guard(p, 1, "ready", true)).toEqual(guard(original, 1, "ready", true));
      const wrist = (row: Float64Array) => row.slice(AT.right, AT.right + 3);
      const arm = { ...p, injury: "arm" as const };
      expect(wrist(idle(arm, 2))).toEqual(wrist(idle({ ...original, injury: "arm" }, 2)));
      const full = { load: 0.71, coat: true, beltRig: true, toolRoll: true };
      expect(wrist(idle({ ...p, ...full }, 0))).toEqual(wrist(idle({ ...original, ...full }, 0)));
    },
  );
  it.each([
    ["nia", "l"],
    ["ren", "r"],
  ] as const)("keeps %s's wrist on the turned jacket until the role gesture", (id, side) => {
    const person = fitted(id);
    const local = (t: number) => {
      const pose = poseOf(idle(person, t));
      const { chest, arms } = skeleton({ ...pose, give: 1 }, { woman: true });
      const wrist = sub(arms[side].wrist, chest.o);
      return [dot(wrist, chest.x), dot(wrist, chest.y), dot(wrist, chest.z)] as const;
    };
    const neutral = local(0);
    // Both glances turn the torso. Allow the few millimetres of vertical
    // movement over the fabric, with no slide away from the front.
    for (const t of [0.7, 6, 7, 8.25, 9.5, 10.1, 11.4, 12.9]) {
      const [across, out, up] = sub(local(t), neutral);
      expect(Math.hypot(across, out)).toBeLessThan(0.001);
      expect(Math.abs(up)).toBeLessThan(0.005);
    }
    expect(len(sub(local(2.95), neutral))).toBeGreaterThan(0.09);
  });
  it("carries the player's role and attitude through a change of clothes", () => {
    const original = bearing("tech", undefined, "restless");
    const personalized = { ...original, sitting: "kaia" as const };
    for (const t of [0, 2.4, 7]) {
      const pose = idle(personalized, t);
      const base = idle(original, t);
      expect(pose.slice(AT.right)).toEqual(base.slice(AT.right));
    }
  });
});
