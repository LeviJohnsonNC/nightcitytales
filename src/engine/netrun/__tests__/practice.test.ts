import { describe, it, expect } from "vitest";
import { checkPercent, opposedPercent } from "../../checkOdds";
import { seededRng } from "../../dice";
import { newRun, defaults, rules, practiceRun } from "../afterHours";
import { testProgram, testOdds } from "../practice";
import { perform } from "../turn";

describe("Interface program bench", () => {
  it("accepts the whole Interface scale without opening up After Hours settings", () => {
    expect(() => newRun({ ...defaults, rank: 10 })).toThrow();
    for (const invalid of [NaN, 0, 3.2, 11]) expect(() => practiceRun(invalid)).toThrow();
    for (const rank of [1, 4, 7, 10]) {
      const run = practiceRun(rank);
      expect(run.live).toBeUndefined();
      expect(testOdds(rank, "sword")).toBe(
        opposedPercent(rank + rules.sword.attack, rules.hunter.defense),
      );
      expect(testOdds(rank, "armor")).toBe(opposedPercent(rules.hunter.attack, rank));
      expect(testOdds(rank, "worm")).toBe(checkPercent(rank + rules.worm, rules.password));
    }
  });
  it("matches real turn results including counterattacks and critical dice", () => {
    const base = practiceRun(9);
    for (const seed of [1, 5, 15, 77]) {
      for (const chip of ["worm", "armor", "sword"] as const) {
        const rng = seededRng(seed);
        const after =
          chip === "worm"
            ? perform(perform({ ...base, floor: "vault" }, "worm"), "backdoor", rng)
            : perform(
                { ...base, floor: "aisle", left: chip === "armor" ? 1 : base.left },
                chip,
                rng,
              );
        const result = testProgram(9, chip, seededRng(seed));
        expect(result.log).toEqual(after.history.at(-1));
        expect(result.check.move).toBe(
          chip === "worm" ? "backdoor" : chip === "armor" ? "bite" : "sword",
        );
        expect(result.rez).toBe(after.rez);
        expect(result.hp).toBe(after.hp);
      }
    }
    expect(base.history).toEqual([]);
    expect(base.hp).toBe(rules.hp);
  });
});
