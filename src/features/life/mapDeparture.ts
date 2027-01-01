import { DEFAULT_START } from "@/engine/geography";
import { confirmedLeg, type TripRequest } from "@/engine/mapTravel";
import { travelInLife } from "./jobAction";
import { liveVehicleRule } from "@/features/play/roleAbilityModel";
import { getCampaign, listCampaignEvents } from "@/lib/backend";
import type { LifeBundle } from "./lifeBundleOps";
import { onTheJob, jobMeeting } from "./lifeJob";
import { goToTheJob } from "./lifeOps";
import { leadsTo } from "./lifeStory";

/**
 * Map and existing one-tap trips share the same arrival path. The map makes a
 * specific promise about a particular leg. Re-check it and the turn that made
 * it before spending anything. There is deliberately no "travel all stops".
 */
export async function departInLife(
  bundle: Pick<LifeBundle, "campaign" | "character" | "events" | "job" | "story" | "vitals">,
  choice: string | TripRequest,
): Promise<void> {
  const before = bundle.campaign;
  const [live, latest] = await Promise.all([
    getCampaign(before.id),
    typeof choice === "string" && !bundle.job && !bundle.story
      ? undefined
      : listCampaignEvents(before.id, 1),
  ]);
  if (!live) throw new Error("Campaign unavailable. Try again.");
  const { campaign } = live;
  const vehicle = liveVehicleRule(campaign, bundle.character);
  const clock = { day: campaign.day, minute: campaign.minute };
  const leg =
    typeof choice === "string"
      ? { to: choice, ...(vehicle ? { mode: vehicle } : {}) }
      : confirmedLeg(choice, { from: campaign.location_key ?? DEFAULT_START, clock, vehicle });
  if (
    !leg ||
    (latest &&
      (latest.at(-1)?.id !== bundle.events.at(-1)?.id ||
        campaign.phase !== before.phase ||
        campaign.location_key !== before.location_key ||
        campaign.day !== before.day ||
        campaign.minute !== before.minute ||
        campaign.status !== before.status ||
        campaign.current_mission_id !== before.current_mission_id))
  ) {
    throw new Error("The trip changed. Check your route and departure time again.");
  }
  const trip = { ...bundle, campaign, clock, ...leg, source: "button" as const };
  const job = onTheJob({ job: bundle.job, campaign });
  if (job && !job.here && !job.now.inHand && trip.to === bundle.job?.file.placeKey) {
    return goToTheJob(trip);
  }
  if (
    job?.now.inHand &&
    bundle.job &&
    trip.to === jobMeeting(bundle.job.file.placeKey).key &&
    trip.to !== campaign.location_key
  )
    return goToTheJob(trip);
  if (leadsTo({ story: bundle.story, campaign }, trip.to)) return goToTheJob(trip);
  await travelInLife(trip);
}
