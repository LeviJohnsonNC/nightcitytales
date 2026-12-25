import { describe, expect, it } from "vitest";
import {
  bodyWith,
  currentStats,
  getCyberware,
  hitPointsMax,
  isNumb,
  missingGrafts,
  planCyberwarePlacement,
  platingSp,
  vitalsWith,
  woundPenalty,
} from "@/engine";
import data from "@/data/rules/body-chrome.json";

const GRAFT = "grafted_muscle_bone_lace";
const SIGMA = "implanted_linear_frame_sigma";
const BETA = "implanted_linear_frame_beta";
const has = (...ids: string[]) =>
  ids.map((itemId, i) => ({ id: `${i}`, itemId, foundationId: null }));

describe("the body with things in it", () => {
  it("names only chrome the shops sell, at the numbers printed on it", () => {
    const { grafts, frames, plating, numbs, needs } = data;
    for (const id of [...numbs, ...Object.keys({ ...grafts, ...frames, ...plating, ...needs })])
      expect(getCyberware(id).id).toBe(id);
    for (const [id, sp] of Object.entries(plating))
      expect(getCyberware(id).notes).toContain(`SP${sp}.`);
    for (const [id, body] of Object.entries(frames))
      expect(getCyberware(id).notes).toContain(`BODY to ${body}.`);
  });

  it("adds a graft at a time, no further than ten, and a frame says what it is", () => {
    expect(bodyWith(5, [])).toBe(5);
    expect(bodyWith(5, [GRAFT])).toBe(7);
    expect(bodyWith(5, [GRAFT, GRAFT])).toBe(9);
    expect(bodyWith(9, [GRAFT])).toBe(10);
    expect(bodyWith(5, [GRAFT, SIGMA])).toBe(12);
    expect(bodyWith(8, [GRAFT, GRAFT, BETA])).toBe(14);
  });

  it("is what every roll that reads BODY gets", () => {
    const stats = currentStats({ base: { body: 5, ref: 6 }, humanityCurrent: 40, fitted: [GRAFT] });
    expect(stats).toMatchObject({ body: 7, ref: 6 });
  });

  it("makes for more Hit Points than were written down when they began", () => {
    const row = { hp_current: 20, hp_max: 35, seriously_wounded_threshold: 18, eurobucks: 5 };
    const now = vitalsWith(row, { body: 5, will: 5 }, [GRAFT]);
    expect(now).toEqual({
      ...row,
      hp_max: hitPointsMax(7, 5),
      seriously_wounded_threshold: 20,
      wound_state: "light",
    });
    // Whichever way it is come at, and however often, it is the same.
    expect(vitalsWith(now, { body: 5, will: 5 }, [GRAFT])).toEqual(now);
    expect(vitalsWith(row, { body: 5, will: 5 }, ["skin_weave"])).toMatchObject(row);
    expect(vitalsWith(row, null, [GRAFT])).toMatchObject(row);
  });

  it("has a frame wait for the muscle to move it", () => {
    expect(missingGrafts(SIGMA, [GRAFT])).toBeNull();
    expect(missingGrafts(BETA, [GRAFT])).toMatch(/2 times/);
    expect(planCyberwarePlacement([], SIGMA)).toMatchObject({ ok: false });
    expect(planCyberwarePlacement(has(GRAFT), SIGMA)).toMatchObject({ ok: true });
    expect(planCyberwarePlacement(has(GRAFT), BETA)).toMatchObject({ ok: false });
    expect(planCyberwarePlacement(has(GRAFT, GRAFT), BETA)).toMatchObject({ ok: true });
  });

  it("is worth the better of two lots of plating, not both", () => {
    expect(platingSp([])).toBe(0);
    expect(platingSp(["skin_weave", "subdermal_armor", "wolvers"])).toBe(11);
  });

  it("feels nothing with a Pain Editor, until it is dying", () => {
    expect(isNumb(["wolvers"])).toBe(false);
    expect(isNumb(["pain_editor"])).toBe(true);
    expect(woundPenalty("serious", false)).toBe(-2);
    expect(woundPenalty("serious", true)).toBeCloseTo(0);
    expect(woundPenalty("mortal", true)).toBe(-4);
  });
});
