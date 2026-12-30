import { it, expect } from "vitest";
import { generateJob, JOB_TIERS, seededRng, jobFile, type JobMove } from "@/engine";
import { perform } from "@/engine/netrun/turn";
import { readerAt } from "@/engine/netrun/live";
import { netReader, netWriter } from "../netReader";
import { openJobFrom, type HeldRun } from "../lifeJob";
import { pickJobSeed } from "../hookOffer";
import type { LifeBundle } from "../lifeBundleOps";
import type { CampaignEvent, Json } from "@/lib/backend";

it("prefers a real reader on the first Netrunner offer without rewriting missions", () => {
  const rng = seededRng(711);
  let found = 0;
  for (let i = 0; i < 10; i++) {
    const seed = pickJobSeed(new Set(), rng, {
      reader: true,
      tier: JOB_TIERS[0]!,
      hostile: new Set(),
    });
    const f = jobFile(generateJob(seed))!;
    if (readerAt(f, [], 1, f.placeKey)) found++;
  }
  expect(found).toBeGreaterThanOrEqual(7);
});

it("reopens the same reader through Life's actual job rows and only emits fresh deltas", async () => {
  const id = generateJob(51).id;
  const full = {
    campaign: {
      id: "camp",
      location_key: "c3",
      phase: "job",
      current_mission_id: id,
      day: 2,
      minute: 45,
    },
    missions: [{ mission_id: id, current_beat_id: "open" }],
  } as HeldRun;
  const events: CampaignEvent[] = [];
  function add(type: string, data: Json) {
    events.push({ type, data, seq: events.length + 1 } as CampaignEvent);
  }
  add("mission_started", { missionId: id });
  const bundle = () =>
    ({
      ...full,
      job: openJobFrom(full, events),
      character: { character: { role: "netrunner" }, roleAbility: { rank: 4 } },
      inventory: ["cyberdeck", "virtuality_goggles", "Program: Sword"].map((item_id) => ({
        item_id,
        quantity: 1,
      })),
      cyberware: [{ item_id: "interface_plugs" }],
      vitals: { hp_current: 31 },
    }) as unknown as LifeBundle;
  const save = netWriter(bundle(), async (payload) => {
    const { seq, moves, data } = payload as { seq: number; moves: Json[]; data: Json };
    expect(seq).toEqual(events.length);
    for (const move of moves) add("job_moved", move);
    add("net_action", data);
    return events.length;
  });
  let run = netReader(bundle())!.run;
  for (const a of ["jack", "backdoor", "backdoor", "control", "open", "out"] as const) {
    const next = perform(run, a);
    expect(await save(run, next, "request")).toBe(true);
    run = netReader(bundle())!.run;
    expect(run).toEqual(next);
  }
  expect(run.exit).toBe("safe");
  expect(bundle().job!.moves.map((m: JobMove) => m.past)).toEqual([["way"]]);
});
