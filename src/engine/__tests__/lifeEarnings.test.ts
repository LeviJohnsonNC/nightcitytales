import { describe, expect, it } from "vitest";
import rules from "@/data/rules/life-gm.json";
import {
  LIFE_INCOME_LIMIT,
  generateJob,
  getSkill,
  itemCost,
  jobPayment,
  jobTierFor,
  localNeeds,
  missionFitsTier,
  missionPayout,
  placeProfile,
  pricePitch,
  shiftNear,
  type WorkHere,
  type WorkPitch,
} from "@/engine";

const { work } = rules;
const tonight: WorkHere = {
  from: "g6",
  clock: { day: 3, minute: 1080 },
  today: { day: 3, earned: 0, used: [] },
  places: {},
  barred: () => false,
};
const pitch: WorkPitch = {
  payer: "house",
  skill: "acting",
  needs: "none",
  contact: "",
  fits: true,
};
const bare = { friends: [], kit: [] };

describe("local customers", () => {
  it("does not invent a shift, equipment or a Skill outside the catalog", () => {
    for (const at of Object.keys(work.shifts)) {
      expect(placeProfile(at)?.tags).toContain("factory");
      expect(shiftNear({ ...tonight, from: at }, at)).toMatchObject({
        walk: 0,
        fee: 50,
        minutes: 240,
      });
    }
    for (const skill of Object.values(work.skills).flat()) expect(getSkill(skill).id).toBe(skill);
    for (const id of Object.values(work.kit).flat())
      expect(itemCost("gear", id)).toBeGreaterThan(0);
    expect(shiftNear({ ...tonight, barred: () => true })).toBeUndefined();
  });

  it("a club needs customers, including after midnight, and never pays for the private room", () => {
    const customers = (minute: number) =>
      localNeeds({ ...tonight, clock: { day: 3, minute } }).map((n) => n.source);
    expect(customers(1019)).toEqual([]);
    expect(customers(1020)).toEqual(["house", "crowd"]);
    expect(customers(119)).toEqual(["house", "crowd"]);
    expect(customers(120)).toEqual([]);
    expect(localNeeds({ ...tonight, privateRoom: true })).toEqual([]);
    expect(localNeeds({ ...tonight, barred: () => true })).toEqual([]);
  });

  it("requires a valid Skill and checks the item even if the GM forgot it", () => {
    for (const skill of ["act", "handgun", "not a skill"])
      expect(pricePitch(tonight, { ...pitch, skill }, bare)).toHaveProperty("refused");
    for (const skill of ["basic_tech", "photography_film", "play_instrument"])
      expect(pricePitch(tonight, { ...pitch, skill }, bare)).toHaveProperty("refused");
    expect(
      pricePitch(
        tonight,
        { ...pitch, skill: "play_instrument", needs: "borrow", contact: "ghost" },
        bare,
      ),
    ).toHaveProperty("refused");
  });

  it("refuses an underfunded wage instead of clipping the quote", () => {
    const offer = (earned: number) =>
      pricePitch({ ...tonight, today: { ...tonight.today, earned } }, pitch, bare);
    expect(offer(50)).toMatchObject({ need: { fee: 100 }, dv: 13 });
    expect(offer(51)).toHaveProperty("refused");
  });

  it("one fully paid street Job still buys at least four days of maximum Life earnings", () => {
    const entry = generateJob(3339870714);
    const { tier } = jobTierFor({ reputation: 0, jobsFinished: 0, fixerDisposition: null });
    expect(entry.retired).toBeFalsy();
    expect(missionFitsTier(entry, tier)).toBe(true);
    const { paid } = jobPayment({
      agreed: missionPayout(entry)!.total,
      met: true,
      closing: { summary: null, payment: null, brokerStanding: 0 },
    });
    expect(paid).toBe(600);
    expect(paid).toBeGreaterThanOrEqual(4 * LIFE_INCOME_LIMIT);
  });
});
