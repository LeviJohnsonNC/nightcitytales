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
import { CAST, type Look } from "@/features/skirmish/skirmishCast";
import { castBearing } from "@/features/skirmish/figures/castBearing";
import { opponents } from "@/features/play/people/opponents";
import { residents, residentOf } from "../../../../tools/art/models/residents";
import { presenceOf } from "../models/stance";
const directed = [
  "netrunner",
  "tech",
  "medtech",
  "rockerboy",
  "media",
  "lawman",
  "exec",
  "fixer",
  "nomad",
  "personal",
] as const;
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
const fitted = (presence: (typeof directed)[number]): Bearing => ({
  ...bearing(presence === "personal" ? "solo" : presence),
  presence,
});
describe("stance and handoff for the fitted cast", () => {
  it("keeps a personal Tech's eyes level at rest", () => {
    const tech: Bearing = { ...bearing("tech", undefined, "steady"), presence: "personal" };
    for (const still of [true, false])
      expect(Math.abs(idle(tech, 0, still)[AT.head + 1]!)).toBeLessThan(4);
  });
  it.each(directed)(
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
  it.each(directed)(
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
    ["netrunner", "l"],
    ["exec", "r"],
    ["tech", "l"],
    ["media", "r"],
    ["fixer", "r"],
  ] as const)("keeps %s's wrist on the moving garment until the role gesture", (id, side) => {
    const person = fitted(id);
    const local = (t: number) => {
      const pose = poseOf(idle(person, t));
      const { chest, pelvis, arms } = skeleton({ ...pose, give: 1 }, { woman: true });
      // The tool pouch rides on the apron below the belt. The camera
      // strap and lapels turn with the upper torso.
      const anchor = id === "tech" ? pelvis : chest;
      const wrist = sub(arms[side].wrist, anchor.o);
      return [dot(wrist, anchor.x), dot(wrist, anchor.y), dot(wrist, anchor.z)] as const;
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
  it("keeps the room's choreography off the combat tracks, including on guests and crew", () => {
    const all: [string, Look][] = [];
    for (const [id, person] of Object.entries(CAST))
      if (id !== "magpie") all.push([id, person.look]);
    for (const id of [...residents, ...Object.keys(opponents)])
      all.push([id, residentOf(id).appearance]);
    for (const [id, look] of all) {
      const original = castBearing(look, look.signature ? CAST[look.signature].manner : "runner");
      const p = { ...original, presence: presenceOf(look) };
      const home = idle(p, 0);
      const feet = home.slice(AT.rightFoot, AT.aim);
      for (let i = 1; i <= 48; i++) {
        const sample = idle(p, i * 0.47);
        if (!sample.every(Number.isFinite) || !feet.every((v, i) => sample[i + AT.rightFoot] === v))
          throw new Error(id + " moved a resting foot or returned a non-finite joint");
      }
      expect(idle(p, 0, true), id).toEqual(idle(p, 14.5, true));
      expect(hand(p, 0), id).toEqual(hand(p, 12.5));
      expect(guard(p, 1, "ready", false, true), id).toEqual(guard(p, 4, "ready", false, true));
      for (const mode of ["aim", "lowAim", "low", "stagger"] as const)
        expect(guard(p, 2.52, mode), id).toEqual(guard(original, 2.52, mode));
      expect(guard(p, 3, "ready", true), id).toEqual(guard(original, 3, "ready", true));
      const injured = { ...p, injury: "arm" as const };
      expect(guard(injured, 1, "ready"), id).toEqual(
        guard({ ...original, injury: "arm" }, 1, "ready"),
      );
    }
  });
  it("brings the Tech's free hand in to the belt without moving kit, injury or gesture targets", () => {
    const base = bearing("tech", undefined, "steady");
    const standard = { ...base, waist: 0 };
    const fitted = { ...standard, presence: "personal" as const };
    const left = (person: Bearing, t = 0) => idle(person, t).slice(AT.left, AT.left + 3);
    const rest = left(fitted);
    // The free hand curls progressively. On the other side the index
    // hooks inside the mouth of the pocket while the remaining fingers
    // slide down the seam. The little finger turns back in at its edge.
    const fingers = hand(fitted, 0);
    expect(fingers[4]).toBeGreaterThan(0.55);
    for (let i = 1; i < 4; i++) {
      expect(fingers[i]).toBeLessThan(fingers[i - 1]!);
      expect(fingers[i + 4]).toBeGreaterThan(fingers[i]!);
      expect(fingers[i + 4]).toBeGreaterThan(fingers[4]! + 0.09);
    }
    expect(fingers[7]).toBeLessThan(fingers[6]!);
    expect(rest[1]).toBeLessThan(left(base)[1]! - 0.025);
    expect(left({ ...fitted, waist: -0.016 })[1]).toBeLessThan(rest[1]!);
    expect(left({ ...fitted, waist: 0.034 })[1]).toBeGreaterThan(rest[1]!);
    expect(left(fitted, 3)).toEqual(left(base, 3));
    for (const kit of [
      { beltRig: true },
      { toolRoll: true },
      { load: 0.4 },
      { coat: true },
      { injury: "leg" as const },
      { injury: "arm" as const },
    ]) {
      expect(left({ ...fitted, ...kit })).toEqual(left({ ...base, ...kit }));
    }
    for (const t of [0, 1, 2.4, 7]) {
      expect(left(standard, t)).toEqual(left(fitted, t));
    }
  });
  it("carries the player's role and attitude through a change of clothes", () => {
    const original = bearing("tech", undefined, "restless");
    const personalized = { ...original, presence: "personal" as const };
    for (const t of [0, 2.4, 7]) {
      const pose = idle(personalized, t);
      const base = idle(original, t);
      expect(pose.slice(AT.right)).toEqual(base.slice(AT.right));
    }
  });
});
