import { beforeEach, describe, expect, it, vi } from "vitest";
import { composeAdventureScene, getMission, readSceneFacts } from "@/engine";
const io = vi.hoisted(() => ({
  read: vi.fn(),
  stage: vi.fn(),
  begin: vi.fn(),
  live: vi.fn(),
  campaign: vi.fn(),
}));
vi.mock("../sceneOps", () => ({ loadCurrentScene: io.read }));
vi.mock("@/lib/backend", () => ({ stageAdventureScene: io.stage, getCampaign: io.campaign }));
vi.mock("@/features/play/combatFlow", () => ({ beginEncounter: io.begin }));
vi.mock("@/features/campaign/encounterState", () => ({ loadLiveEncounter: io.live }));
import { beginAdventureEncounter } from "../adventureEncounter";
const enemies = [{ key: "guard", name: "Mara", profile: "street_thug" }];
const input = {
  campaignId: "c",
  characterId: "p",
  beatId: "climax",
  missionId: "job",
  locationKey: "north_heywood",
  name: "Office fight",
  arena: "warehouse",
  enemies,
  character: {} as never,
  vitals: {} as never,
};
const scene = () =>
  composeAdventureScene({
    locationKey: input.locationKey,
    identity: JSON.stringify(["c", "job", "climax"]),
    name: input.name,
    arena: input.arena,
    enemies,
  })!;
beforeEach(() => {
  vi.clearAllMocks();
  io.read.mockResolvedValue(null);
  io.stage.mockImplementation(async (_id, scene) => ({
    id: "saved",
    campaign_id: "c",
    revision: 0,
    status: "ready",
    encounter_id: null,
    summary: null,
    manifest: { version: 1, scene },
  }));
  io.begin.mockResolvedValue({ live: { id: "fight" }, lines: [] });
});
it("stages at the expected beat and enters using the committed snapshot", async () => {
  await beginAdventureEncounter(input);
  expect(io.stage).toHaveBeenCalledWith(
    "c",
    expect.objectContaining({ template: "adventure-composition" }),
    { missionId: "job", beatId: "climax", location: "north_heywood" },
  );
  expect(io.begin).toHaveBeenCalledWith(
    expect.objectContaining({
      sceneRef: { id: "saved", revision: 0 },
      enemies: [],
      beatId: "climax",
      scene: expect.objectContaining({ actors: [expect.objectContaining({ name: "Mara" })] }),
    }),
  );
});
it("reuses saved facts even when the model changes its proposal", async () => {
  const saved = scene();
  saved.context!.goal = "capture";
  io.read.mockResolvedValue({ id: "saved", status: "ready", revision: 0, scene: saved });
  await beginAdventureEncounter({
    ...input,
    goal: "kill",
    sceneFacts: readSceneFacts({ locationType: "garage" }),
  });
  expect(io.stage).not.toHaveBeenCalled();
  expect(io.begin.mock.calls[0]![0].scene).toEqual(saved);
  expect(io.begin.mock.calls[0]![0].goal).toBe("capture");
});
it("does not respawn a resolved beat", async () => {
  io.read.mockResolvedValue({ status: "resolved", scene: scene() });
  await expect(beginAdventureEncounter(input)).rejects.toThrow("already finished");
  expect(io.begin).not.toHaveBeenCalled();
});
it("returns an already engaged encounter without rolling or acting again", async () => {
  io.read.mockResolvedValue({ status: "combat", encounterId: "fight", scene: scene() });
  io.live.mockResolvedValue({ id: "fight" });
  expect(await beginAdventureEncounter(input)).toEqual({ live: { id: "fight" }, lines: [] });
  expect(io.begin).not.toHaveBeenCalled();
});
it("does not enter when guarded staging rejects a stale location", async () => {
  io.stage.mockRejectedValue(new Error("adventure scene origin changed"));
  await expect(beginAdventureEncounter(input)).rejects.toThrow("origin changed");
  expect(io.begin).not.toHaveBeenCalled();
});
it("preserves unsupported authored fights", async () => {
  await beginAdventureEncounter({ ...input, arena: "night_shift_grid" });
  expect(io.stage).not.toHaveBeenCalled();
  expect(io.begin).toHaveBeenCalledWith({ ...input, arena: "night_shift_grid" });
});
it("waits for a saved rendezvous before starting a generated office extraction", async () => {
  await expect(beginAdventureEncounter({ ...input, missionId: "job-0000000f" })).rejects.toThrow(
    "Choose a meeting point",
  );
  expect(io.begin).not.toHaveBeenCalled();
  expect(io.stage).not.toHaveBeenCalled();
});

const office = getMission("job-00000004").beats.find((b) => b.id === "climax")!.scene!;
describe("which board it is fought on", () => {
  const campaign = (missionId: string) => ({
    campaign: { current_mission_id: missionId },
    cyberware: [{ item_id: "sandevistan" }],
    flags: [
      { flag: "lasting_injury", value: { part: "arm", day: 2 } },
      { flag: "gun_loads", value: { gun: "ap" } },
    ],
  });
  const begun = () => io.begin.mock.calls[0]![0].skirmish;
  it("fights an ordinary one the new way, with the player's chrome, what is wrong with them and what is in their guns", async () => {
    io.campaign.mockResolvedValue(campaign("job-00000001"));
    await beginAdventureEncounter({ ...input, missionId: "job-00000001" });
    expect(begun()).toEqual({
      cyberware: [{ item_id: "sandevistan" }],
      injury: "arm",
      loads: { gun: "ap" },
    });
  });
  it("draws a rooftop, and fights on it the same way", async () => {
    io.campaign.mockResolvedValue(campaign("job-00000001"));
    await beginAdventureEncounter({ ...input, missionId: "job-00000001", arena: "rooftop" });
    expect(begun()).toBeDefined();
  });
  it("leaves a job with something of its own on the map to the board that knows about it", async () => {
    io.campaign.mockResolvedValue(campaign("job-00000004"));
    await beginAdventureEncounter({ ...input, missionId: "job-00000004", sceneFacts: office });
    expect(begun()).toBeUndefined();
  });
  it("goes back to the old one when that is what the player asked for", async () => {
    vi.stubGlobal("window", {
      location: { search: "?fights=old" },
      localStorage: { setItem: vi.fn(), getItem: () => "old" },
    });
    io.campaign.mockResolvedValue(campaign("job-00000001"));
    await beginAdventureEncounter({ ...input, missionId: "job-00000001" });
    expect(begun()).toBeUndefined();
    vi.unstubAllGlobals();
  });
});
