import { DEFAULT_START } from "@/engine";
import { jobCard } from "@/features/life/lifeJob";
import { storyCard } from "@/features/life/lifeStory";
import type { MapCampaign } from "./campaignAtlas";

type MapJob = { title: string; detail: string; site: string | null };

/** The same public file the player can open. Only the file knows when an
 * address is earned, finished or replaced by an arranged meeting. */
export function mapJobs({ campaign, job, story }: MapCampaign): MapJob[] {
  const run = job ?? story;
  if (
    campaign.phase !== "job" ||
    !campaign.current_mission_id ||
    !run ||
    run.mission.id !== campaign.current_mission_id ||
    run.runtime.missionId !== run.mission.id ||
    run.runtime.status !== "active"
  )
    return [];
  if (job) {
    const card = jobCard({ job, campaign });
    return !card || card.over
      ? []
      : [
          {
            title: card.title,
            detail: [card.goal, card.by].filter(Boolean).join(" "),
            site: card.site,
          },
        ];
  }
  if (!story || story.story.id !== run.mission.id) return [];
  const card = storyCard({ story, campaign });
  if (!card || card.over) return [];
  const note = (site: string | null, detail: string): MapJob => ({
    title: card.objective,
    detail: [detail, card.deadline].filter(Boolean).join(" · "),
    site,
  });
  const known = card.places.map((place) => note(place.placeKey, place.detail));
  if (card.here.length)
    known.push(note(campaign.location_key ?? DEFAULT_START, card.here.join(" ")));
  return known.length ? known : [note(null, card.goal)];
}
