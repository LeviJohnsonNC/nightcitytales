import { jobCard } from "@/features/life/lifeJob";
import type { MapCampaign } from "./campaignAtlas";

type MapJob = { title: string; detail: string; site: string | null };

/** The same public card the play screen shows. No inference from prose, from
 * anything not found out yet, or from a broker's usual haunt. */
export function mapJob({ campaign, job }: MapCampaign): MapJob | null {
  if (campaign.phase !== "job" || !campaign.current_mission_id) return null;
  if (
    !job ||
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
