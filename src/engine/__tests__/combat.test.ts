import { describe, expect, it } from "vitest";
import {
  orderByInitiative,
  rollInitiative,
  woundActionPenalty,
  woundMovePenalty,
  type InitiativeEntry,
} from "../combat";

/** Scripted RNG returning exact die faces for `sides`-sided dice. */
const scripted = (faces: number[], sides: number) => {
  let i = 0;
  return () => (faces[i++]! - 1) / sides;
};

describe("initiative", () => {
  it("rolls REF + 1d10", () => {
    const init = rollInitiative(8, scripted([5], 10));
    expect(init).toEqual({ roll: 5, ref: 8, total: 13 });
  });

  it("orders high-to-low, breaking ties by REF then stable order", () => {
    const entries: InitiativeEntry<string>[] = [
      { combatant: "A", initiative: { roll: 5, ref: 6, total: 14 } },
      { combatant: "B", initiative: { roll: 8, ref: 5, total: 14 } }, // tie total, lower REF
      { combatant: "C", initiative: { roll: 9, ref: 8, total: 17 } },
    ];
    expect(orderByInitiative(entries).map((e) => e.combatant)).toEqual(["C", "A", "B"]);
  });
});

describe("wound penalties (CP:R pg. 186)", () => {
  it("applies -2 Seriously, -4 Mortally to Actions", () => {
    expect(woundActionPenalty("none")).toBe(0);
    expect(woundActionPenalty("light")).toBe(0);
    expect(woundActionPenalty("serious")).toBe(-2);
    expect(woundActionPenalty("mortal")).toBe(-4);
  });

  it("applies -6 MOVE only when Mortally Wounded", () => {
    expect(woundMovePenalty("serious")).toBe(0);
    expect(woundMovePenalty("mortal")).toBe(-6);
  });
});
