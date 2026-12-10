/**
 * The harness's only real logic. Everything else in seedEncounter.ts is
 * orchestration of calls the play loop already makes; these two are the places
 * it could be quietly wrong.
 */
import { describe, expect, it, vi } from "vitest";

// The module reaches the backend adapter at import time. Nothing here calls it.
vi.mock("@/lib/backend", () => ({
  appendCampaignEvent: vi.fn(),
  getActiveCampaignForCharacter: vi.fn(),
  getActiveEncounter: vi.fn(),
  getCampaign: vi.fn(),
  getCharacter: vi.fn(),
  setCampaignPhase: vi.fn(),
  setInventoryAmmo: vi.fn(),
  updateCampaign: vi.fn(),
  updateCampaignVitals: vi.fn(),
  updateEncounter: vi.fn(),
}));
vi.mock("@/features/campaign/missionState", () => ({ saveMissionRuntime: vi.fn() }));
vi.mock("@/features/campaign/newCampaign", () => ({ startCampaignForCharacter: vi.fn() }));
vi.mock("@/features/play/combatFlow", () => ({ beginEncounter: vi.fn() }));

const { enemiesFrom, hpForWound, previewForce } = await import("../seedEncounter");
const { BATTLEFIELD_PLAYTEST, getMission, woundStateFor } = await import("@/engine");

describe("hpForWound", () => {
  // A spread of real-ish sheets: RED thresholds are ceil(hpMax / 2).
  const sheets = [
    { hpMax: 25, threshold: 13 },
    { hpMax: 35, threshold: 18 },
    { hpMax: 40, threshold: 20 },
    { hpMax: 60, threshold: 30 },
  ];

  it("lands on the wound state it was asked for, on every sheet", () => {
    for (const { hpMax, threshold } of sheets) {
      for (const wound of ["none", "light", "serious", "mortal"] as const) {
        const hp = hpForWound(wound, hpMax, threshold);
        // Checked against the engine, not against a second copy of the rule:
        // this is the whole reason the helper asks rather than asserts.
        expect(woundStateFor(hp, hpMax, threshold)).toBe(wound);
      }
    }
  });

  it("starts an unhurt character at full HP", () => {
    expect(hpForWound("none", 40, 20)).toBe(40);
  });

  it("puts a Mortally Wounded character on 0, where the Death Save lives", () => {
    expect(hpForWound("mortal", 40, 20)).toBe(0);
  });

  it("puts a Seriously Wounded character below the threshold", () => {
    expect(hpForWound("serious", 40, 20)).toBeLessThan(20);
  });

  it("puts a Lightly Wounded character at or above it, but hurt", () => {
    const hp = hpForWound("light", 40, 20);
    expect(hp).toBeGreaterThanOrEqual(20);
    expect(hp).toBeLessThan(40);
  });

  it("throws rather than seeding a fight that disagrees with the rules", () => {
    // A degenerate sheet where "light" has nowhere to sit: hpMax equals the
    // threshold, so anything at or above it is unhurt. Better to fail loudly
    // here than to start a fight labelled one thing and playing as another.
    expect(() => hpForWound("light", 1, 1)).toThrow();
  });
});

describe("enemiesFrom", () => {
  it("hands beginEncounter the keys, names and profiles a GM would", () => {
    const members = previewForce("street_crew", "standard");
    const enemies = enemiesFrom(members);
    expect(enemies).toHaveLength(members.length);
    expect(enemies.length).toBeGreaterThan(0);
    for (const [i, enemy] of enemies.entries()) {
      expect(enemy.key).toBe(members[i]!.key);
      expect(enemy.name).toBe(members[i]!.name);
      // The PROFILE key, never stats: the engine owns what a profile is worth,
      // exactly as it does when the model casts a fight.
      expect(enemy.profile).toBe(members[i]!.profile.key);
      expect(Object.keys(enemy).sort()).toEqual(["key", "name", "profile"]);
    }
  });

  it("scales with the force size, so the picker's preview is the truth", () => {
    const small = previewForce("street_crew", "small").length;
    const heavy = previewForce("street_crew", "heavy").length;
    expect(heavy).toBeGreaterThan(small);
  });
});

describe("North Heywood phase preservation", () => {
  it.each(["life", "hook", "job"])("keeps a %s campaign in its original phase", async (phase) => {
    const backend = await import("@/lib/backend");
    const { beginEncounter } = await import("@/features/play/combatFlow");
    const { seedEncounter } = await import("../seedEncounter");
    const { northHeywoodScene } = await import("@/engine");
    vi.clearAllMocks();
    vi.mocked(backend.getActiveCampaignForCharacter).mockResolvedValue({ id: "c", phase } as never);
    vi.mocked(backend.getActiveEncounter).mockResolvedValue(null);
    vi.mocked(backend.getCampaign).mockResolvedValue({
      campaign: { id: "c", character_id: "p", phase },
      vitals: { hp_current: 30 },
      inventory: [],
    } as never);
    vi.mocked(backend.getCharacter).mockResolvedValue({ character: { name: "Player" } } as never);
    vi.mocked(beginEncounter).mockResolvedValue({ live: { id: "enc" }, lines: [] } as never);
    await seedEncounter({
      characterId: "p",
      characterName: "Player",
      characterHandle: null,
      arena: northHeywoodScene().layout.arena.key,
      force: { key: "street_crew", size: "standard" },
      wound: "none",
      emptyMagazines: false,
    });
    expect(backend.setCampaignPhase).not.toHaveBeenCalled();
    expect(backend.updateCampaign).toHaveBeenCalledWith("c", { location_key: "north_heywood" });
    expect(beginEncounter).toHaveBeenCalledWith(
      expect.objectContaining({ scene: northHeywoodScene(), beatId: null, goal: "repel" }),
    );
  });
});

it("starts an arena encounter on its standalone Job beat", async () => {
  const backend = await import("@/lib/backend");
  const { beginEncounter } = await import("@/features/play/combatFlow");
  const { saveMissionRuntime } = await import("@/features/campaign/missionState");
  const { seedEncounter } = await import("../seedEncounter");
  vi.clearAllMocks();
  vi.mocked(backend.getActiveCampaignForCharacter).mockResolvedValue({
    id: "c",
    phase: "life",
  } as never);
  vi.mocked(backend.getActiveEncounter).mockResolvedValue(null);
  vi.mocked(backend.getCampaign).mockResolvedValue({
    campaign: { id: "c", character_id: "p", phase: "job" },
    vitals: { hp_current: 40 },
    inventory: [],
  } as never);
  vi.mocked(backend.getCharacter).mockResolvedValue({ character: { name: "Player" } } as never);
  vi.mocked(beginEncounter).mockResolvedValue({ live: { id: "enc" }, lines: [] } as never);

  await seedEncounter({
    characterId: "p",
    characterName: "Player",
    characterHandle: null,
    arena: "alley",
    force: { key: "close_quarters", size: "small" },
    wound: "none",
    emptyMagazines: false,
  });

  expect(getMission(BATTLEFIELD_PLAYTEST.id)).toBe(BATTLEFIELD_PLAYTEST);
  expect(backend.updateCampaign).toHaveBeenCalledWith("c", {
    current_mission_id: BATTLEFIELD_PLAYTEST.id,
    status: "active",
  });
  expect(saveMissionRuntime).toHaveBeenCalledWith(
    "c",
    expect.objectContaining({
      missionId: BATTLEFIELD_PLAYTEST.id,
      currentBeatId: BATTLEFIELD_PLAYTEST.startBeatId,
    }),
  );
  expect(beginEncounter).toHaveBeenCalledWith(
    expect.objectContaining({
      arena: "alley",
      beatId: BATTLEFIELD_PLAYTEST.startBeatId,
      enemies: [expect.objectContaining({ name: "Close-quarters raider" })],
    }),
  );
});

it("resumes an existing fight before changing the scene, vitals or inventory", async () => {
  const backend = await import("@/lib/backend");
  const { seedEncounter } = await import("../seedEncounter");
  const { northHeywoodScene } = await import("@/engine");
  vi.clearAllMocks();
  vi.mocked(backend.getActiveCampaignForCharacter).mockResolvedValue({ id: "c" } as never);
  vi.mocked(backend.getActiveEncounter).mockResolvedValue({ id: "existing" } as never);
  expect(
    await seedEncounter({
      characterId: "p",
      characterName: "Red",
      characterHandle: null,
      arena: northHeywoodScene().layout.arena.key,
      wound: "none",
      emptyMagazines: false,
      force: { key: "street_crew", size: "standard" },
    }),
  ).toEqual({ campaignId: "c", encounterId: "existing" });
  expect(backend.updateEncounter).not.toHaveBeenCalled();
  expect(backend.updateCampaignVitals).not.toHaveBeenCalled();
  expect(backend.updateCampaign).not.toHaveBeenCalled();
});
