/** Somebody still on a job the game no longer has gets their life back the moment they look. */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { BATTLEFIELD_PLAYTEST, generateJob, getMission, STORIES } from "@/engine";
import type { CampaignScreenRow } from "@/lib/backend";

const calls = vi.hoisted(() => [] as unknown[][]);
vi.mock("@/lib/backend", () =>
  Object.fromEntries(
    ["appendCampaignEvent", "setCampaignPhase", "updateCampaign", "updateEncounter"].map((name) => [
      name,
      async (...args: unknown[]) => void calls.push([name, ...args]),
    ]),
  ),
);
const { FELL_THROUGH, letGoOfOldJob, onOldJob } = await import("../oldJob");

const row = (mission: string | null, over: Partial<CampaignScreenRow> = {}, beat = "climax") =>
  ({
    id: "c",
    phase: "job",
    status: "active",
    current_mission_id: mission,
    location_key: "s4",
    encounters: [],
    mission_progress: mission
      ? [{ mission_id: mission, status: "active", current_beat_id: beat, completed_beats: [] }]
      : [],
    ...over,
  }) as unknown as CampaignScreenRow;
const ids = Array.from({ length: 300 }, (_, i) => generateJob(i));
const old = ids.find((m) => m.retired)!.id;

beforeEach(() => void calls.splice(0));

describe("a job the game no longer has", () => {
  it.each([old, "night-at-the-opera", "warehouse_manifest", "nobody-knows-this-one"])(
    "is let go of: %s",
    async (id) => {
      const fight = { id: "f" } as CampaignScreenRow["encounters"][number];
      const after = await letGoOfOldJob("c", row(id, { encounters: [fight] }));
      expect(after).toMatchObject({ phase: "life", current_mission_id: null, encounters: [] });
      expect(calls.map(([name]) => name)).toEqual([
        "updateEncounter",
        "appendCampaignEvent",
        "updateCampaign",
        "setCampaignPhase",
      ]);
      expect(calls[1]![1]).toMatchObject({ summary: FELL_THROUGH, data: { at: "s4" } });
    },
  );

  it("costs nobody anything they already have, and nothing twice", async () => {
    const after = await letGoOfOldJob("c", row(old));
    calls.splice(0);
    expect(await letGoOfOldJob("c", after)).toBe(after);
    expect(calls).toEqual([]);
  });

  it("is never one that is still played, one being paid for, or a run that is over", () => {
    for (const id of [ids.find((m) => !m.retired)!.id, STORIES[0]!.id])
      expect(onOldJob(row(id, {}, "open")), id).toBe(false);
    expect(onOldJob(row(old, { phase: "life" }))).toBe(false);
    expect(onOldJob(row(old, { phase: "aftermath" }))).toBe(false);
    expect(onOldJob(row(old, { status: "lost" }))).toBe(false);
  });

  it("leaves the test fight alone until it is over, and says nothing about it", async () => {
    const { id } = BATTLEFIELD_PLAYTEST;
    const fight = { id: "f" } as CampaignScreenRow["encounters"][number];
    expect(onOldJob(row(id, { encounters: [fight] }))).toBe(false);
    await letGoOfOldJob("c", row(id));
    expect(calls.map(([name]) => name)).toEqual(["updateCampaign", "setCampaignPhase"]);
  });

  it("still has a name, for the record of what they have done", () => {
    for (const id of [old, "night-at-the-opera", "warehouse_manifest"]) {
      const mission = getMission(id);
      expect(mission.retired, id).toBe(true);
      expect(mission.title.trim(), id).not.toBe("");
    }
  });
});
