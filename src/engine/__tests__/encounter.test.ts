import { describe, expect, it } from "vitest";
import { startEncounter, type Combatant } from "../encounter";

/** Scripted RNG from (face, sides) pairs, so d10 and d6 can be mixed in one call. */
const seq = (rolls: [number, number][]) => {
  let i = 0;
  return () => {
    const pair = rolls[i++]!;
    return (pair[0] - 1) / pair[1];
  };
};

const mk = (id: string, over: Partial<Combatant> = {}): Combatant => ({
  id,
  name: id,
  side: "hostile",
  isPlayer: false,
  ref: 6,
  body: 6,
  hpMax: 40,
  hp: 40,
  seriouslyWoundedThreshold: 20,
  woundState: "none",
  deathSavePenalty: 0,
  spHead: 0,
  spBody: 0,
  defeated: false,
  initiative: null,
  ...over,
});

describe("startEncounter", () => {
  it("rolls REF + 1d10 initiative and orders high-to-low", () => {
    const pc = mk("pc", { side: "friendly", isPlayer: true, ref: 8 });
    const goon = mk("goon", { ref: 6 });
    // pc rolls 5 -> 13, goon rolls 9 -> 15.
    const state = startEncounter(
      [pc, goon],
      seq([
        [5, 10],
        [9, 10],
      ]),
    );
    expect(state.order).toEqual(["goon", "pc"]);
    expect(state.combatants["goon"]!.initiative).toBe(15);
    expect(state.combatants["pc"]!.initiative).toBe(13);
  });
});

describe("Combat Awareness at the table", () => {
  it("adds Initiative Reaction to the Initiative roll", () => {
    const solo = mk("solo", {
      side: "friendly",
      isPlayer: true,
      ref: 8,
      roleEffects: { initiative: 3 },
    });
    // A d10 of 5: REF 8 + 3 points + 5 = 16, where an ordinary 8 REF gets 13.
    const state = startEncounter([solo], seq([[5, 10]]));
    expect(state.combatants["solo"]!.initiative).toBe(16);
  });
});
