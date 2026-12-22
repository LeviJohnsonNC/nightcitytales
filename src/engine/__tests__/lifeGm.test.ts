import { describe, expect, it } from "vitest";
import data from "@/data/rules/life-gm.json";
import {
  betCovered,
  cashFoundEventData,
  everydayPrices,
  fitsInAPocket,
  getSkill,
  gmNotesEventData,
  gmStakesEventData,
  noticedWhenItFails,
  PLACE_ACTION_TEMPLATES,
  readCashFound,
  readGmNotes,
  readGmStakes,
  resistSkill,
  rollHaul,
  seededRng,
  turnMinutes,
} from "..";

describe("what a won roll turns up", () => {
  it("stays inside its range and runs out for the day", () => {
    const rng = seededRng(4);
    for (const haul of ["small", "decent"] as const)
      for (let i = 0; i < 200; i++) {
        const amount = rollHaul(haul, 0, rng);
        const { from, to, step } = data.found[haul];
        expect(amount).toBeGreaterThanOrEqual(from);
        expect(amount).toBeLessThanOrEqual(to);
        expect((amount - from) % step).toBe(0);
      }
    expect(rollHaul("none", 0, () => 0.99)).toBe(0);
    expect(rollHaul("decent", data.found.perDay, () => 0.99)).toBe(0);
    expect(rollHaul("decent", data.found.perDay - 10, () => 0.99)).toBe(10);
  });

  it("is never something to fight with, or anything dear", () => {
    expect(fitsInAPocket("weapon", "medium_pistol")).toBe(false);
    expect(fitsInAPocket("cyberware", "chipware_socket")).toBe(false);
  });
});

describe("a bet", () => {
  it("is for what they put on it, what they have, and what is left to win today", () => {
    expect(betCovered(20, 500, 0)).toBe(20);
    expect(betCovered(20, 5, 0)).toBe(5);
    expect(betCovered(900, 5000, data.found.perDay - 30)).toBe(30);
    expect(betCovered(20, 500, data.found.perDay)).toBe(0);
  });
});

describe("who resists, and what is heard", () => {
  it("names printed Skills only", () => {
    for (const used of ["pick_pocket", "stealth", "persuasion", "bribery", "acting", "brawling"])
      expect(getSkill(resistSkill(used)).id).toBe(resistSkill(used));
    expect(resistSkill("pick_pocket")).toBe("perception");
    expect(resistSkill("persuasion")).toBe("persuasion");
    expect(resistSkill("brawling")).toBe("evasion");
  });

  it("tells the city about a hand in a pocket, not a bad joke", () => {
    expect(noticedWhenItFails("pick_pocket")).toBe("seen");
    expect(noticedWhenItFails("persuasion")).toBeNull();
  });

  it("takes minutes, not a figure from the model", () => {
    expect(turnMinutes("moments")).toBeLessThan(turnMinutes("a while"));
    expect(turnMinutes("a while")).toBeLessThan(turnMinutes("an hour"));
  });
});

describe("what a turn leaves on the ledger", () => {
  it("reads back what was written, and nothing else", () => {
    const notes = {
      where: "the bar",
      remember: [{ who: "gio", fact: "Is learning the accordion." }],
      warmer: [{ who: "gio", by: 1 }],
    };
    expect(readGmNotes(gmNotesEventData(notes))).toEqual(notes);
    const stakes = {
      win: "It opens.",
      lose: "It clicks.",
      cash: "small" as const,
      bet: 0,
      item: "a key",
    };
    expect(readGmStakes(gmStakesEventData(stakes))).toEqual(stakes);
    expect(readCashFound(cashFoundEventData({ amount: 40, day: 3 }))).toEqual({
      amount: 40,
      day: 3,
    });
    for (const read of [readGmNotes, readGmStakes, readCashFound])
      for (const other of [null, {}, [], "x", { amount: 40 }]) expect(read(other)).toBeNull();
  });
});

describe("what an ordinary place charges", () => {
  it("is what the same thing costs on a card there", () => {
    const priced = (key: string) => PLACE_ACTION_TEMPLATES.find((a) => a.key === key)!.cost;
    const at = (...tags: string[]) => new Map(everydayPrices(tags).map((p) => [p.id, p.price]));
    expect(at("bar").get("beer")).toBe(priced("drink"));
    expect(at("hotel").get("room")).toBe(priced("a_room"));
    expect(at("bar").has("room")).toBe(false);
    // There is a vendit on every corner, including this one.
    expect([...at().keys()]).toEqual(["vendit"]);
  });
});
