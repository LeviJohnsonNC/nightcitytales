import { expect, it } from "vitest";
import { STORIES, taleId, PLOTS, jobIdForSeed } from "@/engine";
import { jobMix } from "../jobMix";

it("counts each stage per campaign and job without treating candidates, negotiation, or old unknowns as new offers", () => {
  const quick = jobIdForSeed(412);
  const written = STORIES[0]!.id;
  const story = taleId({ plot: PLOTS[0]!.id, seed: 4, tier: 1 });
  const event = (type: string, missionId: string, campaign_id = "a") => ({
    type,
    campaign_id,
    data: { missionId },
  });
  const counts = jobMix([
    event("flag_set", written),
    event("hook_offered", quick),
    event("hook_negotiated", quick),
    event("hook_offered", quick),
    event("mission_started", quick),
    event("job_settled", quick),
    event("hook_offered", quick, "b"),
    event("hook_declined", quick, "b"),
    event("hook_offered", story),
    event("hook_expired", story),
    event("hook_offered", written),
    event("job_settled", ""),
    { type: "hook_declined", data: {} },
    null,
    [],
    { type: "toString" },
  ]);
  expect(counts.retrieval).toEqual({
    offered: 2,
    accepted: 1,
    declined: 1,
    expired: 0,
    settled: 1,
  });
  expect(counts.generated).toEqual({
    offered: 1,
    accepted: 0,
    declined: 0,
    expired: 1,
    settled: 0,
  });
  expect(counts.written).toMatchObject({ offered: 1, settled: 0 });
  expect(counts.unknown).toMatchObject({ declined: 1, settled: 1 });
  expect(JSON.stringify(counts)).not.toContain(quick);
});
