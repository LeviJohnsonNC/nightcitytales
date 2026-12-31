import { describe, it, expect } from "vitest";
import { combatAwarenessEffects } from "../roleAbility";
import { weaponProfile } from "../weaponProfile";
import { practiceLanes, practiceShot } from "../rangePractice";

describe("Solo's paper range", () => {
  const pistol = weaponProfile("very_heavy_pistol");
  it("offers only the weapon's supported bands, without guessing an unknown base", () => {
    expect(practiceLanes(pistol, 10).map((l) => l.meters)).toEqual([6, 12, 25, 50, 100, 200]);
    expect(practiceLanes(pistol, null)).toEqual([]);
    expect(practiceLanes({ ...pistol, rangeType: null }, 10)).toEqual([]);
  });
  it("uses the same accuracy for previews and rolls, including the critical failure rule", () => {
    const effects = combatAwarenessEffects({ precision_attack: 3, fumble_recovery: 4 }, 7);
    const lane = practiceLanes(pistol, 12, effects)[0]!;
    expect(lane.modifier).toBe(13);
    const shot = practiceShot(lane, () => 0);
    expect(shot.roll.total).toBe(14);
    expect(shot.roll.success).toBe(true);
    expect(lane.chance).toBe(100);
    expect(shot.dice).toEqual([1, 1, 1, 1]);
    expect(shot.total).toBe(4);
  });
  it("respects ties and rolls no damage on a miss", () => {
    const lane = practiceLanes(pistol, 8)[0]!;
    const shot = practiceShot(lane, () => 0.4);
    expect(shot.roll.total).toBe(lane.dv);
    expect(shot.roll.success).toBe(false);
    expect(shot.dice).toEqual([]);
    expect(shot.total).toBe(0);
  });
});
