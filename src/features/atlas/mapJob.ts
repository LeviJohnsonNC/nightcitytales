import { getDistrict, getPlace } from "@/engine/geography";
import {
  NIGHT_AT_THE_OPERA,
  isOperaInvestigationScene,
  operaFirstLead,
} from "@/engine/missions/nightAtTheOpera";
import { jobCard } from "@/features/life/lifeJob";
import type { MapCampaign } from "./campaignAtlas";

type MapJob = { title: string; detail: string; site: string | null };

/** The same public card and active objectives as the two play screens. No
 * inference from prose, future beats, GM briefs or a broker's usual haunt. */
export function mapJob({ campaign, job, mission, runtime, beat }: MapCampaign): MapJob | null {
  if (campaign.phase !== "job" || !campaign.current_mission_id) return null;
  if (job) {
    if (
      job.mission.id !== campaign.current_mission_id ||
      job.runtime.missionId !== job.mission.id ||
      job.runtime.status !== "active"
    )
      return null;
    const card = jobCard({ job, campaign });
    return !card || card.over
      ? null
      : {
          title: card.title,
          detail: [card.goal, card.by].filter(Boolean).join(" "),
          site: card.site,
        };
  }
  if (
    !mission ||
    !runtime ||
    mission.id !== campaign.current_mission_id ||
    runtime.missionId !== mission.id ||
    runtime.status !== "active"
  )
    return null;

  const active = runtime.objectives.filter((o) => o.status === "active");
  const detail = active.map((o) => o.text).join(" · ");
  const current = beat?.id === runtime.currentBeatId ? beat : undefined;
  let site: string | null = null;
  if (mission.id === NIGHT_AT_THE_OPERA.id) {
    // JobScene shows the handbill only after a first lead. The later
    // conversation is off-site and does not put a pin on the hall.
    if (current && isOperaInvestigationScene(mission, current)) {
      if (current.id === "empty_office_hours") site = "f4";
      else if (
        current.id === "night_at_opera" ||
        current.id === "getting_tickets" ||
        operaFirstLead(runtime)
      )
        site = "f3";
    }
  } else {
    const offer = mission.offer;
    site =
      (offer?.placeName && offer.placeKey ? getPlace(offer.placeKey)?.key : undefined) ??
      (offer?.districtKey ? getDistrict(offer.districtKey)?.key : undefined) ??
      null;
  }
  return { title: mission.title, detail: detail || current?.title || "Job in progress", site };
}
