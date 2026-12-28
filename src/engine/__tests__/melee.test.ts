import { describe, expect, it } from "vitest";
import { BRAWLING_WEAPON, withinMeleeReach } from "../melee";
import { weaponProfile } from "../weaponProfile";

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
});
