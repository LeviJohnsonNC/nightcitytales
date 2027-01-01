import { saveJobAction, type JobAction, type CampaignEventInsert, type Json } from "@/lib/backend";
import { planTravel, travelTo, type Travel, type TravelResult } from "@/features/atlas/travel";
import type { LifeBundle } from "./lifeBundleOps";
import type { RolledOnJob } from "./lifeJobOps";

type JobState = Pick<LifeBundle, "campaign" | "vitals" | "events" | "clock" | "job" | "story">;

/** Never fall back to separate writes if the database isn't ready. */
export function commitJobAction(bundle: JobState, action: JobAction) {
  const { campaign, vitals, events } = bundle;
  const run = bundle.story ?? bundle.job;
  if (!run?.seq || campaign.phase !== "job" || campaign.current_mission_id !== run.mission.id)
    throw new Error("The job changed. Refresh to see where things stand.");
  return saveJobAction({
    campaign: campaign.id,
    mission: run.mission.id,
    place: campaign.location_key,
    ...bundle.clock,
    seq: action.kind === "trip" && action.fromScene ? action.fromScene.seq : run.seq,
    seen: events.reduce((latest, e) => Math.max(latest, e.seq), run.seq),
    expected_luck: vitals.luck_current,
    expected_cash: vitals.eurobucks,
    ...action,
  });
}

export type LifeTrip = Travel & JobState;

/** The trip, including its optional button press, is one effect. A typed
 * departure follows the scene this turn just saved, which can have moved
 * the job. A second tab cannot leave from the same decision. */
export async function travelInLife(
  trip: LifeTrip,
  options: { input?: string; fromScene?: { request: string; seq: number } } = {},
): Promise<TravelResult> {
  if (!trip.story && !trip.job) return travelTo(trip);
  const { key, known, clock, minutes, entry } = planTravel(trip);
  const saved = await commitJobAction(trip, {
    kind: "trip",
    request: options.fromScene?.request ?? crypto.randomUUID(),
    ...options,
    trip: entry,
    after: { ...clock, place: key },
    known,
  });
  if (!saved) throw new Error("That trip is already saved. Check your location.");
  return {
    campaign: { ...trip.campaign, ...clock, location_key: key, known_places: known },
    clock,
    minutes,
  };
}

/** The roll is the receipt for the exact miss that was waived. Keep what
 * the engine awarded so the GM can pick up a lost follow-up without rolling. */
export function recordCheckOnJob(
  bundle: LifeBundle,
  event: CampaignEventInsert,
  readied: boolean,
  result?: RolledOnJob | null,
  prompt?: CampaignEventInsert,
) {
  const { ready } = bundle.home;
  if (readied && !ready) throw new Error("That preparation is no longer available.");
  const check = {
    ...event,
    data: {
      ...(event.data as object),
      ...(result?.wiped && { wiped: true }),
      ...(readied && ready && { usedReady: ready.label }),
      ...(result && { jobResult: { also: result.also, got: result.got, kept: result.kept } }),
    } as Json,
  };
  return commitJobAction(bundle, {
    kind: "check",
    check,
    ...(prompt && { prompt }),
    ...(result?.move && { move: result.move }),
    ...(readied && ready && { ready: ready.id }),
  });
}

/** A correction retires only this prompt. Time, purchases and earlier
 * discoveries stay on the ledger. A competing roll wins once or not at all. */
export function retractJobCheck(bundle: LifeBundle, id: string) {
  return commitJobAction(bundle, { kind: "retract", retract: id });
}
