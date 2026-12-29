/** What a friend showed the player how to do: once a fight, on their own, by the rules
 * everything else goes by. */
import { describe, expect, it } from "vitest";
import {
  act,
  learnedOdds,
  learnedRefusal,
  lend,
  refusal,
  shotOdds,
  youIn,
  type FriendRole,
  type Skirmish,
  type SkirmishAction,
} from "..";
import gameplay from "@/data/atlas/places.gameplay.json";
import { seededRng } from "../../dice";
import { fightAt } from "./anywhere";
import { anything } from "./fixtures";

const PLACES = Object.keys(gameplay.places);
const ROLES: FriendRole[] = ["trigger", "bruiser", "sawbones", "wirehead"];
const fight = (n: number, as?: FriendRole, told = false): Skirmish =>
  fightAt(PLACES[(n * 7) % PLACES.length]!, ["pistol", "smg", "pistol"], seededRng(n + 1), {
    ...(as && { learned: { as, from: "Sam" } }),
    ...(told && { friend: "smg", told, as: "trigger" }),
  });
const can = (s: Skirmish): SkirmishAction | undefined =>
  [undefined, ...s.order]
    .map((targetId) => ({ kind: "learned" as const, ...(targetId && { targetId }) }))
    .find((a) => !refusal(s, a));

describe("what somebody showed them", () => {
  it.each(ROLES)("%s: once a fight, with nobody there but them", (as) => {
    const s = fight(3, as);
    if (as === "sawbones") expect(learnedRefusal({ ...s, fighters: whole(s) })).toBeTruthy();
    const a = can(s)!;
    expect(a).toBeTruthy();
    const { state, events } = act(s, a, seededRng(4));
    expect(events.find((e) => e.type === "learned")).toMatchObject({ id: "you", as, from: "Sam" });
    expect(state.learned).toEqual({ as, from: "Sam", used: true });
    expect(can(state)).toBeUndefined();
    const what = events.map((e) => e.type);
    if (as === "trigger") {
      expect(what).toContain("shot");
      expect(youIn(state).marks).toBeNull();
      expect(state.actions).toBe(s.actions);
    }
    if (as === "bruiser") expect(state.actions).toBe(0);
    if (as === "sawbones") expect(youIn(state).hp).toBeGreaterThan(youIn(s).hp);
    if (as === "wirehead") {
      const jammed = Object.values(state.fighters).filter((f) => f.trouble === "jammed");
      expect(jammed.length).toBeGreaterThan(0);
      expect(jammed.length).toBeLessThan(3);
    }
  });

  it("is a surer shot than theirs would be, by what the board says of it", () => {
    const s = fight(3, "trigger");
    const { targetId } = can(s) as { targetId: string };
    const plain = shotOdds(s, youIn(s), s.fighters[targetId]!)!;
    expect(learnedOdds(s, targetId)!.tenths).toBeGreaterThanOrEqual(plain.tenths);
  });

  it("is theirs, and not whoever came along's, and nobody's who was never shown", () => {
    expect(can(fight(3))).toBeUndefined();
    const s = fight(3, "wirehead", true);
    expect(can(s)).toBeTruthy();
    expect(can(lend(s))).toBeUndefined();
  });

  it("breaks nothing, whatever else is done around it", () => {
    for (let n = 0; n < 60; n++) {
      const rng = seededRng(n + 90);
      let s = fight(n, ROLES[n % 4], n % 2 > 0);
      let used = 0;
      for (let i = 0; i < 70 && !s.outcome; i++) {
        const done = act(s, anything(s, rng), rng);
        used += done.events.filter((e) => e.type === "learned").length;
        s = done.state;
      }
      expect(used).toBeLessThan(2);
    }
  });
});
const whole = (s: Skirmish) => ({
  ...s.fighters,
  you: { ...s.fighters["you"]!, hp: s.fighters["you"]!.hpMax },
});
