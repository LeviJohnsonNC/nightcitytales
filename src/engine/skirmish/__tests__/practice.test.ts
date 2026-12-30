/** Every Level of every weapon Skill does something, and says what. */
import { describe, expect, it } from "vitest";
import { seededRng } from "../../dice";
import {
  bitesFrom,
  CHARACTERS,
  enlist,
  gradeOf,
  nextInFight,
  practised,
  shotOdds,
  strikeOdds,
  youIn,
} from "..";
import { fightAt, SHEET } from "./anywhere";
import { playedOut } from "./sensible";

const LEVELS = Array.from({ length: 10 }, (_, i) => i + 1);
const STATS = Array.from({ length: 9 }, (_, i) => i + 2);
/** What each face of the die is, for somebody that good, at somebody beside them or across the
 * room, with something in the way or nothing. */
const faces = (() => {
  const s = fightAt("g2", ["pistol"], seededRng(5));
  const you = youIn(s);
  const at = (col: number) => ({
    ...s.fighters["foe_0"]!,
    tile: { col: you.tile.col + col, row: you.tile.row },
  });
  return (total: number, near: boolean, open: boolean) => {
    const { aim, keen } = practised(total);
    const one = { ...you, aims: you.aims!.map(() => aim), keens: you.aims!.map(() => keen) };
    const odds = shotOdds(s, one, at(near ? 1 : 3))!;
    const shield = open ? ("none" as const) : ("half" as const);
    return Array.from({ length: 10 }, (_, i) => gradeOf(i + 1, { ...odds, shield }, false));
  };
})();
const worth = (grades: string[]) =>
  grades.reduce((n, g) => n + (g === "critical" ? 1.5 : g === "hit" ? 1 : 0), 0);

describe("weapon Levels", () => {
  it("each do something, for anybody, from the first to the tenth", () => {
    for (const stat of STATS)
      for (const level of LEVELS) {
        const [was, is] = [practised(stat + level - 1), practised(stat + level)];
        expect(is, `${stat} + ${level}`).not.toEqual(was);
        // Never the worse for it, whoever is being shot at.
        for (const near of [true, false])
          for (const open of [true, false])
            expect(worth(faces(stat + level, near, open))).toBeGreaterThanOrEqual(
              worth(faces(stat + level - 1, near, open)),
            );
      }
  });
  it("reach the gun, the trigger held down and the blade", () => {
    const rng = seededRng(5);
    const odds = (total: number) => {
      const s = fightAt("g2", ["pistol"], rng, {
        sheet: {
          guns: [{ id: "r", itemId: "assault_rifle", loaded: null, total, burst: total }],
          blades: [{ itemId: "light_melee", total }],
          brawl: 2,
        },
      });
      const you = youIn(s);
      const foe = { ...s.fighters["foe_0"]!, tile: { col: you.tile.col + 1, row: you.tile.row } };
      return [
        shotOdds(s, you, foe),
        shotOdds(s, you, foe, { how: "burst" }),
        strikeOdds({ ...you, blade: s.arms![0]!.blade }, foe),
      ].map((o) => o!.keen ?? 0);
    };
    expect(odds(13)).toEqual([0, 0, 0]);
    expect(odds(14)).toEqual([1, 1, 1]);
    expect(odds(20)).toEqual([3, 3, 3]);
  });
  it("leave everybody else as they were", () => {
    const s = fightAt("g2", ["smg", "enforcer"], seededRng(3), { friend: "pistol" });
    for (const f of Object.values(s.fighters))
      if (f.id !== "you")
        expect([f.keens, f.keenBursts, f.keenHand]).toEqual([undefined, undefined, undefined]);
  });
  it("make a critical come from one lower on the die", () => {
    expect(bitesFrom({ shield: "none" }, false)).toBe(8);
    expect(bitesFrom({ shield: "none", keen: 1 }, false)).toBe(7);
    expect(bitesFrom({ shield: "half", keen: 1 }, false)).toBe(9);
    expect(bitesFrom({ shield: "none", keen: 1 }, true)).toBe(9);
  });
  it("still end", () => {
    const { guns } = enlist({ ...SHEET, tile: { col: 0, row: 0 } });
    expect(guns.length).toBeGreaterThan(0);
    const rng = seededRng(8);
    const s = fightAt("g6", ["pistol"], rng, {
      sheet: { guns: [{ id: "r", itemId: "assault_rifle", loaded: null, total: 18 }] },
    });
    expect(playedOut(s, rng).state.outcome).toBeTruthy();
  });
});

describe("what the next Level does", () => {
  const next = (skillId: string, level: number, stat: number, levels = {}) =>
    nextInFight({ skillId, level, stat, levels, most: 10 });
  it("is said for every Level there is of a weapon", () => {
    for (const id of ["handgun", "shoulder_arms", "autofire", "archery", "heavy_weapons"])
      for (const stat of STATS)
        for (const level of LEVELS.slice(0, 9)) expect(next(id, level, stat)).toMatch(/10% more/);
    expect(next("handgun", 5, 8)).toMatch(/critical/);
    expect(next("handgun", 6, 8)).toMatch(/hit 10% more often/);
  });
  it("says when it is not yet", () => {
    expect(next("evasion", 2, 7)).toBe("In a fight it counts next at Level 5.");
    expect(next("evasion", 4, 7)).toMatch(/hits you 10% less/);
    expect(next("evasion", 9, 9)).toMatch(/No more/);
    expect(next("brawling", 2, 7, { martial_arts: 6 })).toBe(
      "In a fight it counts next at Level 7.",
    );
    expect(next("library_search", 2, 7)).toBeNull();
  });
});

/** What is measured with it is only worth reading if it plays the Role it was given. */
describe("the stand-in", () => {
  it.each(CHARACTERS)("uses what a %s can do", (role) => {
    let used = 0;
    for (let n = 0; n < 12 && !used; n++) {
      const start = fightAt(
        ["g6", "a13", "d1"][n % 3]!,
        ["pistol", "smg", "pistol"],
        seededRng(n),
        {
          sheet: { role, rank: 5, hp: 20 },
        },
      );
      const { state } = playedOut(start, seededRng(n + 5), { role: true });
      used += start.special - state.special;
    }
    expect(used).toBeGreaterThan(0);
  });
});
