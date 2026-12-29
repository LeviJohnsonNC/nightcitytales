import { describe, expect, it } from "vitest";
import data from "@/data/rules/people-ties.json";
import { readWordTravelled, wordTravelledEventData } from "../ledger";
import { HEARD, heardMoves, heardSays, mendHint, TIED, tieSays, tiesOf } from "../ties";

const many = Array.from({ length: 400 }, (_, n) => tiesOf(`campaign-${n}`));
const plain = (text: string) => {
  expect(text).toBeTruthy();
  expect(text).not.toMatch(/[{}]|undefined|null|—|\d/);
};

describe("which of the player's people know each other", () => {
  it("is the same for the same campaign, however often it is asked", () => {
    expect(tiesOf("campaign-7")).toEqual(tiesOf("campaign-7"));
    expect(new Set(many.map((t) => JSON.stringify(t))).size).toBeGreaterThan(300);
  });

  it("is two who get on and two who don't, and never the same two people twice", () => {
    for (const ties of many) {
      expect(ties.map((t) => t.bad)).toEqual([
        ...Array(data.close).fill(false),
        ...Array(data.bad).fill(true),
      ]);
      const pairs = ties.map((t) => [...t.between].sort().join("+"));
      expect(new Set(pairs).size).toBe(ties.length);
      for (const { between } of ties) expect(between[0]).not.toBe(between[1]);
    }
    // Everybody has somebody, somewhere, and every reason gets given.
    expect(new Set(many.flat().flatMap((t) => t.between)).size).toBe(TIED.length);
    expect(new Set(many.flat().map((t) => t.why)).size).toBe(
      data.why.close.length + data.why.bad.length,
    );
  });

  it("never has the enemy in it", () => expect(TIED).not.toContain("enemy"));

  it("is told in words", () => {
    for (const { bad, why } of many.flat())
      for (const mended of bad ? [false, true] : [false])
        plain(tieSays({ bad, mended, why }, "Ana", "Bern"));
    plain(mendHint("Ana", "Bern"));
    for (const what of HEARD) {
      plain(heardSays(what, false, "Ana", "Bern"));
      if (what !== "mended") plain(heardSays(what, true, "Ana", "Bern"));
    }
  });
});

describe("what hearing it does", () => {
  it("is one at most, and stops short of either end", () => {
    for (const what of HEARD)
      for (const bad of [false, true])
        for (let d = -3; d <= 3; d++) {
          const by = heardMoves(what, bad, d);
          expect(Math.abs(by)).toBeLessThanOrEqual(1);
          if (by > 0) expect(d + by).toBeLessThanOrEqual(data.upTo);
          if (by < 0) expect(d + by).toBeGreaterThanOrEqual(data.downTo);
        }
    expect(heardMoves("bleed", false, 0)).toBe(1);
    expect(heardMoves("bleed", true, 0)).toBe(-1);
    expect(heardMoves("family", true, 0)).toBe(0);
  });

  it("comes back off its row as it went in, and not as anything else", () => {
    const word = { who: "a", about: "b", what: "bleed" as const, day: 4, by: 1 };
    expect(readWordTravelled(wordTravelledEventData(word))).toEqual(word);
    for (const bad of [null, {}, { ...word, what: "kissed" }, { ...word, who: 3 }])
      expect(readWordTravelled(bad)).toBeNull();
  });
});
