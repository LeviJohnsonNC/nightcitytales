import { describe, expect, it } from "vitest";
import { DEFAULT_DV, PUBLISHED_DVS, snapDv } from "../narratorRules";
import { normalizeLifeResponse } from "@/features/life/lifeResponse";

/**
 * The DV ladder is a printed table, and the prompt tells the narrator to use
 * one of its seven rungs. This is what makes that true rather than requested.
 *
 * A narrator that could name DV 12 or DV 19 would be setting a difficulty nobody
 * published, which is the one thing the narrator may never do.
 */
describe("snapping a proposed difficulty onto the ladder", () => {
  it("leaves every printed rung exactly where it is", () => {
    for (const dv of PUBLISHED_DVS) expect(snapDv(dv)).toBe(dv);
  });

  it("pulls a number between rungs onto the nearest one", () => {
    expect(snapDv(12)).toBe(13);
    expect(snapDv(18)).toBe(17);
    expect(snapDv(23)).toBe(24);
    expect(snapDv(27)).toBe(29);
    expect(snapDv(10)).toBe(9);
  });

  it("breaks a tie toward the easier rung, as Life always has", () => {
    // 11 is equidistant from Simple 9 and Everyday 13, and 14 from 13 and 15.
    // Pinned because it is behaviour, not arithmetic: a change of mind about
    // which way a tie falls should break this test rather than slip through it.
    expect(snapDv(11)).toBe(9);
    expect(snapDv(14)).toBe(13);
    expect(snapDv(19)).toBe(17);
  });

  it("clamps beyond either end of the table", () => {
    expect(snapDv(1)).toBe(9);
    expect(snapDv(-40)).toBe(9);
    expect(snapDv(99)).toBe(29);
  });

  it("falls back to Everyday for a difficulty that is not a number", () => {
    expect(snapDv(undefined)).toBe(DEFAULT_DV);
    expect(snapDv(null)).toBe(DEFAULT_DV);
    expect(snapDv(Number.NaN)).toBe(DEFAULT_DV);
    expect(snapDv(Number.POSITIVE_INFINITY)).toBe(DEFAULT_DV);
  });
});

describe("the narrator is held to the ladder", () => {
  const offLadder = [12, 14, 16, 19, 22, 26, 100, 0];

  it("snaps a Life turn's proposed DV", () => {
    for (const dv of offLadder) {
      const { proposedActions } = normalizeLifeResponse({
        situation: { title: "The lockup", description: "It is still shut." },
        proposedActions: [{ kind: "skill_check", skillId: "pick_lock", dv, intent: "force it" }],
      });
      const action = proposedActions[0];
      expect(action?.kind).toBe("skill_check");
      if (action?.kind !== "skill_check") throw new Error("expected a skill check");
      expect(PUBLISHED_DVS).toContain(action.dv);
      expect(action.dv).toBe(snapDv(dv));
    }
  });
});
