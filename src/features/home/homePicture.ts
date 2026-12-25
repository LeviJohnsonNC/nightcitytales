/** The last look at the player's own room, for the story to show while they are in it. It is
 * kept in this browser: anywhere else shows the building until they have been in. */
import { keep, remembered } from "@/features/skirmish/SkirmishFight";

const key = (campaignId: string) => `home-picture/${campaignId}`;
/** One picture to a campaign, with the address it is of, so that it is never the last place's. */
export function keepPicture(campaignId: string, at: string, picture: string | null) {
  if (picture) keep(key(campaignId), `${at}|${picture}`);
}
export function pictureOf(campaignId: string, at: string): string | null {
  const kept = remembered(key(campaignId));
  return kept?.startsWith(`${at}|data:image/`) ? kept.slice(at.length + 1) : null;
}
