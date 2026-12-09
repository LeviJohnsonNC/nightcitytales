import { describe, expect, it } from "vitest";
import { walkIntoMelee } from "../combatPreview";
import { arenaFor, metresBetween } from "../battlefield";
import { applyDamage, resolveMeleeAttack } from "../combat";
import { BRAWLING_WEAPON, meleeDefense, withinMeleeReach } from "../melee";
import { weaponProfile } from "../weaponProfile";

const dice =
  (...faces: number[]) =>
  () =>
    (faces.shift()! - 0.5) / 10;
const attack = { statLabel: "DEX", statValue: 6, skillLabel: "Brawling", skillValue: 4 };

describe("close-quarters combat", () => {
  it.each([
    [4, 1],
    [5, 2],
    [6, 2],
    [7, 3],
    [10, 3],
    [11, 4],
  ])("uses BODY %i to give unarmed attacks %i damage dice", (body, damageDice) => {
    expect(weaponProfile(BRAWLING_WEAPON, body)).toMatchObject({
      damageDice,
      magazine: null,
      rof: 2,
      melee: true,
    });
  });

  it("reaches the next square but falls short of a diagonal", () => {
    expect(withinMeleeReach(2)).toBe(true);
    expect(withinMeleeReach(Math.hypot(2, 2))).toBe(false);
  });

  it("approaches over multiple turns and stops in reach without entering the target square", () => {
    const arena = arenaFor("alley");
    const target = { x: 5, y: 15 };
    const input = { arena, cover: {}, target, occupied: [target] };
    const first = walkIntoMelee({ ...input, from: { x: 5, y: 5 }, squares: 2 });
    expect(first.metres).toBe(4);
    expect(withinMeleeReach(metresBetween(first.position, target))).toBe(false);
    const second = walkIntoMelee({ ...input, from: first.position, squares: 6 });
    expect(second.position).not.toEqual(target);
    expect(withinMeleeReach(metresBetween(second.position, target))).toBe(true);
  });

  it("rolls both sides and gives tied totals to Evasion", () => {
    const defense = meleeDefense("Raider", 7, 3, "none");
    const result = resolveMeleeAttack(attack, defense, dice(7, 7));
    expect(result).toMatchObject({
      total: 17,
      defense: { total: 17, rolls: [7] },
      hit: false,
      success: false,
      margin: 0,
    });
    expect(result.formula).toContain("Evasion(3)");
    expect(result.formula).toContain("defender wins the tie");
  });

  it("applies independent critical dice and the defender's wound penalty", () => {
    const defense = meleeDefense("Raider", 7, 3, "serious");
    const result = resolveMeleeAttack(attack, defense, dice(1, 5, 1, 10));
    expect(result).toMatchObject({
      total: 6,
      defense: { total: -1, rolls: [1, 10] },
      hit: true,
    });
  });

  it("rounds melee weapon protection up and ablates actual armor", () => {
    const armor = { hpBefore: 30, sp: 7, damage: 5 };
    expect(applyDamage(armor)).toMatchObject({ hpAfter: 30, spAfter: 7 });
    expect(applyDamage({ ...armor, halfArmor: true })).toMatchObject({
      hpAfter: 29,
      spBefore: 7,
      spAfter: 6,
    });
    expect(applyDamage({ ...armor, damage: 4, halfArmor: true })).toMatchObject({
      hpAfter: 30,
      spAfter: 7,
    });
  });
});
