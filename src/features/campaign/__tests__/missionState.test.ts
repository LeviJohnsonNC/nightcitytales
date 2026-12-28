/** Where a job stands, off its saved row: a story and one the game put together alike. */
import { describe, expect, it } from "vitest";
import { getMission, PLOTS, startMission, STORIES, storyMission, taleId } from "@/engine";
import type { MissionProgress } from "@/lib/backend";
import { progressToRuntime, runtimeToUpsert } from "../missionState";

const row = (over: Partial<MissionProgress> = {}): MissionProgress =>
  ({
    id: "mp-1",
    campaign_id: "camp-1",
    status: "active",
    completed_beats: [],
    branch_choices: {},
    objectives: [],
    created_at: "2026-08-23T00:00:00.000Z",
    updated_at: "2026-08-23T00:00:00.000Z",
    ...over,
  }) as MissionProgress;

describe("a job's saved row", () => {
  it.each([
    storyMission(STORIES[0]!),
    getMission(taleId({ plot: PLOTS[0]!.id, seed: 7, tier: 0 })),
  ])("brings $title back exactly as it was", (mission) => {
    const runtime = startMission(mission);
    const saved = runtimeToUpsert("camp-1", runtime);
    expect(saved).toMatchObject({
      campaign_id: "camp-1",
      mission_id: mission.id,
      current_beat_id: mission.startBeatId,
      status: "active",
    });
    expect(progressToRuntime(mission, row(saved as Partial<MissionProgress>))).toEqual(runtime);
  });

  it("starts at the beginning when the row has no page in it", () => {
    const mission = storyMission(STORIES[0]!);
    expect(progressToRuntime(mission, row({ current_beat_id: null })).currentBeatId).toBe(
      mission.startBeatId,
    );
  });

  it("takes an objective's words from the job and what became of it from the row", () => {
    const mission = storyMission(STORIES[0]!);
    const [first] = startMission(mission).objectives;
    const objectives = [
      { ...first!, text: "a typo nobody fixed", status: "failed" as const },
      { id: "cut_from_the_script", text: "Something deleted", status: "active" as const },
    ];
    expect(
      progressToRuntime(mission, row({ current_beat_id: null, objectives })).objectives,
    ).toEqual([{ ...first!, status: "failed" }]);
  });
});
