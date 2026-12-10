/**
 * The career soak, as a gate. It plays a few hundred short careers through the
 * engine's own functions and fails if any of them breaks a rule the rest of the
 * game relies on — money that is not a number, a Reputation that goes down,
 * work that gets worse, an I.P. balance below zero — which a rule change can do
 * without any single unit test noticing, because the break is in how the pieces
 * compose over a hundred days, not in any one of them.
 *
 * It is not a balance test: the playstyles are assumptions (see the sim's
 * header), so nothing here asserts that the climb is the right length. The
 * report, `bun run tools/pacing/soak.ts`, is for reading that.
 */
import { describe, expect, it } from "vitest";
import { JOB_TIERS, ROLE_OPENING_IDS } from "@/engine";
import { PLAYSTYLES, median, playCareer, roleFor, sweep, type Playstyle } from "../careerSim";
import { CAREER_COMBAT_MIXES, recoverCareerCombat } from "../careerCombat";

const base = {
  playstyle: PLAYSTYLES[1]!,
  daysBetweenJobs: 7,
  horizon: 120,
  startingEb: 500,
  spend: "rank" as const,
};

describe("a career", () => {
  it("is the same career for the same seed, and a different one for another", () => {
    const a = playCareer({ ...base, seed: 7, roleId: "solo" });
    const b = playCareer({ ...base, seed: 7, roleId: "solo" });
    const c = playCareer({ ...base, seed: 8, roleId: "solo" });
    expect(b.days).toEqual(a.days);
    expect(b.receipts).toEqual(a.receipts);
    expect(c.days).not.toEqual(a.days);
  });

  it("runs a day at a time, for as long as it was asked to", () => {
    const career = playCareer({ ...base, seed: 1, roleId: "tech", horizon: 90 });
    expect(career.days).toHaveLength(90);
    expect(career.days.map((d) => d.day)).toEqual(Array.from({ length: 90 }, (_, i) => i + 1));
  });

  it("takes a job on the cadence it was given, and no more", () => {
    const career = playCareer({ ...base, seed: 3, roleId: "nomad", daysBetweenJobs: 10 });
    expect(career.days[career.days.length - 1]!.jobs).toBe(Math.floor(120 / 10));
  });
});

describe("the soak", () => {
  for (const style of PLAYSTYLES) {
    it(`breaks no rule over 30 ${style.id} careers, half saving for the Rank and half for Skills`, () => {
      const broken: string[] = [];
      for (const spend of ["rank", "skills"] as const) {
        const { careers } = sweep({
          ...base,
          playstyle: style,
          spend,
          careers: 15,
          horizon: 100,
          // A different set of careers per playstyle, so the gate is not the same fifteen each time.
          seed: PLAYSTYLES.indexOf(style) + 11,
        });
        for (const c of careers) {
          for (const v of c.violations) broken.push(`${c.params.roleId}/${c.params.seed}: ${v}`);
        }
      }
      expect(broken).toEqual([]);
    });
  }

  it("covers every Role", () => {
    const seen = new Set(Array.from({ length: ROLE_OPENING_IDS.length }, (_, n) => roleFor(n)));
    expect(seen.size).toBe(ROLE_OPENING_IDS.length);
  });
});

describe("combat costs over a career", () => {
  it("mixes job outcomes and keeps the offer sequence when recovery costs a job", () => {
    const params = { ...base, seed: 6, roleId: "solo", combat: CAREER_COMBAT_MIXES[0] };
    const weekly = playCareer({ ...params, horizon: 35 });
    const frequent = playCareer({ ...params, daysBetweenJobs: 2, horizon: 10 });
    expect(weekly.combatJobs).toMatchObject([
      { profile: "escape", outcome: "escaped" },
      { profile: "holdout", outcome: "escaped", recoveryDays: 5 },
      { profile: "escape", outcome: "escaped" },
      { profile: "withdrawal", outcome: "withdrew", paid: 0 },
      { profile: "holdout", outcome: "escaped" },
    ]);
    expect(weekly.offersMissedRecovering).toBe(0);
    expect(frequent.combatJobs.map(({ day }) => day)).toEqual([2, 4, 10]);
    expect(frequent.combatJobs.map(({ profile }) => profile)).toEqual(
      [0, 1, 4].map((index) => weekly.combatJobs[index]!.profile),
    );
    expect(frequent.offersMissedRecovering).toBe(2);
    expect(playCareer({ ...params, horizon: 35 }).combatJobs).toEqual(weekly.combatJobs);
  });

  it("pays for a clean escape and withholds the fee on withdrawal, even after spending ammo", () => {
    const oneJob = { ...base, seed: 4, roleId: "solo", horizon: 7 } as const;
    const clean = playCareer({ ...oneJob, combat: "escape" });
    const withdrew = playCareer({ ...oneJob, combat: "withdrawal" });
    const escape = clean.combatJobs[0]!;
    expect(escape).toMatchObject({ outcome: "escaped", roundsSpent: 0, recoveryDays: 0 });
    expect(escape.paid).toBe(escape.agreed);
    expect(clean.days.at(-1)?.eurobucks).toBe(oneJob.startingEb + escape.paid);
    const retreat = withdrew.combatJobs[0]!;
    expect(retreat).toMatchObject({ outcome: "withdrew", paid: 0, roundsSpent: 1, ammoCost: 10 });
    expect(withdrew.days.at(-1)?.eurobucks).toBe(
      oneJob.startingEb - retreat.ammoCost - retreat.armorCost,
    );
  });

  it("prices the kit and counts offers missed while resting", () => {
    const career = playCareer({
      ...base,
      seed: 2,
      roleId: "solo",
      combat: "holdout",
      daysBetweenJobs: 2,
      horizon: 7,
    });
    expect(career.combatJobs).toMatchObject([
      {
        day: 2,
        outcome: "escaped",
        after: { hp: 12, sp: 3, loaded: 5 },
        recoveryDays: 5,
        armorCost: 20,
        ammoCost: 30,
      },
    ]);
    expect(career.offersMissedRecovering).toBe(2);
    expect(career.days.at(-1)?.jobs).toBe(1);
  });

  it("keeps worn armor and remaining rounds when the character cannot afford replacements", () => {
    const condition = { hp: 37, sp: 6, loaded: 7 };
    expect(recoverCareerCombat(condition, 4)).toEqual({
      recoveryDays: 1,
      armorCost: 0,
      ammoCost: 0,
      kit: { sp: 6, loaded: 7 },
    });
    expect(recoverCareerCombat(condition, 10)).toEqual({
      recoveryDays: 1,
      armorCost: 5,
      ammoCost: 0,
      kit: { sp: 7, loaded: 7 },
    });
  });

  it("ends the career on a failed Death Save without collecting a fee or restocking", () => {
    const career = playCareer({ ...base, seed: 88, roleId: "solo", combat: "holdout" });
    expect(career.deathDay).toBe(base.daysBetweenJobs);
    expect(career.days).toHaveLength(base.daysBetweenJobs);
    expect(career.combatJobs).toMatchObject([
      { outcome: "died", paid: 0, recoveryDays: null, armorCost: 0, ammoCost: 0 },
    ]);
    expect(career.receipts).toEqual([]);
  });
});

describe("what the climb is made of", () => {
  const pure = (over: Partial<Playstyle>): Playstyle => ({
    ...PLAYSTYLES[0]!,
    id: "test",
    ...over,
  });

  it("never gives a crew that always works clean a name, or better work than street", () => {
    // The trade the Reputation rules state: getting away without a trace is also
    // what keeps your name out of the story. Pinned so it stays a decision.
    const { careers } = sweep({
      ...base,
      playstyle: pure({ clean: 1 }),
      careers: 10,
      horizon: 120,
    });
    for (const c of careers) {
      expect(c.days[c.days.length - 1]!.reputation).toBe(0);
      expect(c.first.steady).toBeNull();
    }
  });

  it("lets a loud crew reach the best work the rules offer", () => {
    const { careers } = sweep({
      ...base,
      playstyle: PLAYSTYLES[2]!,
      careers: 10,
      horizon: 120,
      daysBetweenJobs: 5,
    });
    for (const c of careers) expect(c.first.serious, `${c.params.roleId}`).not.toBeNull();
    expect(JOB_TIERS).toHaveLength(3);
  });

  it("charges the Role Rank its printed price: the first Rank takes more I.P. than a Skill Level", () => {
    const saver = sweep({ ...base, careers: 10, spend: "rank" }).row;
    const spender = sweep({ ...base, careers: 10, spend: "skills" }).row;
    expect(saver.endSkillLevels).toBe(0);
    expect(spender.endRank).toBe(4);
    expect(saver.endRank).toBeGreaterThan(4);
  });

  it("does not let the rent catch a character who works", () => {
    const { row } = sweep({ ...base, careers: 20, daysBetweenJobs: 14, horizon: 100 });
    expect(row.everBehind).toBe(0);
  });
});

describe("the arithmetic around it", () => {
  it("takes a median the usual way", () => {
    expect(median([])).toBeNull();
    expect(median([3, 1, 2])).toBe(2);
    expect(median([4, 1, 3, 2])).toBe(2.5);
  });
});
