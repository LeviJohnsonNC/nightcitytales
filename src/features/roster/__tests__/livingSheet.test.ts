import { describe, expect, it, vi } from "vitest";
import { humanityNow, skillLineKey } from "@/engine";
import { effectiveStatsRecord } from "@/features/play/playModel";
import {
  getActiveCampaignForCharacter,
  getCampaign,
  listLatestCampaignEventsOfTypes,
  type CampaignEvent,
  type FullCharacter,
  type FullCampaign,
} from "@/lib/backend";
import { savedSheet } from "../sheet/saved";
import { livingSheet, type Adventure } from "../sheet/living";
import { readAdventure, readHistory } from "../sheet/readAdventure";

vi.mock("@/lib/backend", () => ({
  getActiveCampaignForCharacter: vi.fn(),
  getCampaign: vi.fn(),
  listLatestCampaignEventsOfTypes: vi.fn(),
}));

function record(seq: number, type = "job_settled", data: unknown = {}) {
  return { id: "event-" + seq, seq, type, data, campaign_id: "run" } as CampaignEvent;
}
function fixture() {
  const armor = {
    id: "coat",
    item_id: "light_armorjack",
    slot: "body",
    equipped: true,
    quantity: 1,
    current_sp: 11,
    notes: null,
  };
  const character = {
    character: { id: "zero", name: "Zero", role: "netrunner", creation_method: "complete_package" },
    roleAbility: { ability_id: "interface", rank: 4, metadata: { name: "Interface" } },
    stats: {
      int: 6,
      ref: 6,
      dex: 7,
      tech: 7,
      cool: 6,
      will: 4,
      luck: 7,
      move: 6,
      body: 7,
      emp: 6,
      emp_max: 6,
      hp_current: 40,
      hp_max: 40,
      humanity_current: 60,
      humanity_max: 60,
    },
    gear: [armor],
    cyberware: [],
    lifepath: null,
    finance: {
      eurobucks: 370,
      improvement_points: 0,
      housing: "Rented Cargo Container, Overcrowded Suburbs",
      lifestyle: "Kibble",
      rent: 1000,
    },
    skills: [
      { skill_id: "conversation", level: 4, specialization: null },
      { skill_id: "stealth", level: 6, specialization: null },
    ],
  } as unknown as FullCharacter;
  const run = {
    campaign: { id: "run", character_id: "zero", status: "active", day: 17 },
    inventory: [
      { ...armor, kind: "armor", current_sp: 0, campaign_id: "run" },
      {
        id: "gun",
        item_id: "heavy_pistol",
        slot: "weapon",
        kind: "weapon",
        quantity: 1,
        equipped: true,
        ammo_loaded: 0,
      },
      { id: "rounds", item_id: "basic_ammo", slot: "ammunition", kind: "ammunition", quantity: 0 },
    ],
    vitals: {
      hp_current: 0,
      hp_max: 40,
      seriously_wounded_threshold: 20,
      humanity_current: 36,
      humanity_max: 60,
      eurobucks: 0,
      luck_current: 0,
    },
    cyberware: [
      {
        id: "scope",
        item_id: "targeting_scope",
        foundational_for: "eye",
        humanity_loss_rolled: 3,
        installed_day: 15,
      },
      {
        id: "eye",
        item_id: "cybereye",
        foundational_for: null,
        humanity_loss_rolled: 7,
        installed_day: 11,
      },
    ],
    injury: { day: 16, part: "leg" },
    events: [
      record(2),
      record(4, "skill_raised", {
        skill_id: "stealth",
        specialization: null,
        from_level: 5,
        to_level: 6,
        cost: 120,
      }),
      record(8),
    ],
    npcs: [],
    standings: [],
    tally: { jobsFinished: 0, jobsTaken: 2, bodies: 0, jobsDeclined: 0 },
  } as unknown as Adventure;
  return { saved: savedSheet(character), run };
}

describe("a sheet during play", () => {
  it("preserves empty magazines, torn armor, zero health and an empty wallet without touching the save", () => {
    const { saved, run } = fixture();
    const before = structuredClone(run);
    const savedBefore = structuredClone(saved.data);
    const file = livingSheet(saved, run);
    expect(file.vitals).toMatchObject({ hp: 0, humanity: 36, emp: 3, lost: 24 });
    expect(file.cash).toBe(0);
    expect(file.live.luck).toBe(0);
    expect(file.gear.map((g) => [g.id, g.currentSp, g.loaded])).toEqual([
      ["light_armorjack", 0, undefined],
      ["heavy_pistol", null, 0],
    ]);
    expect(file.live.injury?.part).toBe("leg");
    expect(file.live.tally.jobsFinished).toBe(2);
    expect(file.live.raised.has(skillLineKey("stealth", null))).toBe(true);
    expect(file.live.raised.size).toBe(1);
    expect(file.implants.find((i) => i.id === "scope")?.foundational_for).toBe("eye");
    expect(file.live.source.campaign?.day).toBe(17);
    expect(saved.cash).toBe(370);
    expect(saved.gear[0]?.currentSp).toBe(11);
    expect(saved.implants).toHaveLength(0);
    expect(saved.data).toEqual(savedBefore);
    expect(run).toEqual(before);
  });
  it("reprojects a move, a heavy jacket, repaired gear, healing and restored Humanity from fresh rows", () => {
    const { saved, run } = fixture();
    Object.assign(run.campaign, {
      housing_id: "studio_apartment",
      home_place_key: "j2",
      lifestyle_id: "kibble",
    });
    const coat = run.inventory[0]!;
    coat.item_id = "heavy_armorjack";
    const worn = livingSheet(saved, run);
    expect(worn.home.place).toBe("Dock 14 Studio Apartments");
    expect(worn.live.firstHome).toEqual(saved.home);
    expect(worn.sheet.stats).toEqual(effectiveStatsRecord(saved.data, run));
    expect(worn.sheet.stats["dex"]).toBeLessThan(saved.sheet.stats["dex"]!);
    expect(worn.skills.find((s) => s.skillId === "conversation")?.base).toBe(7);
    Object.assign(coat, { item_id: "light_armorjack", current_sp: 11 });
    Object.assign(run.vitals, { humanity_current: 54, hp_current: 40 });
    run.injury = null;
    const after = livingSheet(saved, run);
    expect(after.gear[0]?.currentSp).toBe(11);
    expect(after.vitals).toMatchObject({ emp: 5, humanity: 54, lost: 6, hp: 40 });
    expect(after.skills.find((s) => s.skillId === "conversation")?.base).toBe(9);
    expect(after.live.injury).toBeNull();
    expect(after.skills.find((s) => s.skillId === "stealth")?.base).toBe(13);
    expect(humanityNow(60, -2)).toMatchObject({ humanityCurrent: -2, humanitySheet: 0, emp: 0 });
  });
  it("uses the original gear only for a legacy run and never mixes characters", () => {
    const { saved, run } = fixture();
    run.inventory = [run.inventory[2]!];
    expect(livingSheet(saved, run).gear).toEqual([]);
    run.inventory = [];
    expect(livingSheet(saved, run).gear[0]?.id).toBe("light_armorjack");
    run.campaign.character_id = "somebody-else";
    expect(() => livingSheet(saved, run)).toThrow("another character");
  });
});

describe("reading a character without entering play", () => {
  it("does not load a campaign for a character without an active run", async () => {
    vi.mocked(getActiveCampaignForCharacter).mockResolvedValueOnce(null);
    expect(await readAdventure("zero")).toBeNull();
    expect(getCampaign).not.toHaveBeenCalled();
  });
  it("orders receipts across short pages and stops at the first sequence", async () => {
    const list = vi.mocked(listLatestCampaignEventsOfTypes);
    list
      .mockResolvedValueOnce([record(991), record(1207)])
      .mockResolvedValueOnce([record(271)])
      .mockResolvedValueOnce([record(1)]);
    const rows = await readHistory("run");
    expect(rows.map((e) => e.seq)).toEqual([1, 271, 991, 1207]);
    expect(list.mock.calls.map((call) => call[3])).toEqual([null, 991, 271]);
    expect(list.mock.calls[0]?.[1]).toEqual(
      expect.arrayContaining(["skill_raised", "job_settled", "moved_house"]),
    );
  });
  it("prevents a stalled cursor from looping and hides runs that close while loading", async () => {
    vi.mocked(listLatestCampaignEventsOfTypes)
      .mockResolvedValueOnce([record(7)])
      .mockResolvedValueOnce([record(7)])
      .mockResolvedValueOnce([]);
    await expect(readHistory("run")).rejects.toThrow("earlier history");
    const { run } = fixture();
    vi.mocked(getActiveCampaignForCharacter).mockResolvedValueOnce(run.campaign);
    vi.mocked(getCampaign).mockResolvedValueOnce({
      ...run,
      campaign: { ...run.campaign, status: "lost" },
    } as unknown as FullCampaign);
    expect(await readAdventure("zero")).toBeNull();
  });
});
