/** The last look at the player's own room, for the story to show while they are in it. It is
 * kept in this browser: anywhere else shows the building until they have been in. */
import { keep, remembered } from "@/features/skirmish/SkirmishFight";

const key = (campaignId: string) => `home-picture/${campaignId}`;
export function keepPicture(campaignId: string, picture: string | null) {
  if (picture) keep(key(campaignId), picture);
}
export function pictureOf(campaignId: string): string | null {
  const kept = remembered(key(campaignId));
  return kept?.startsWith("data:image/") ? kept : null;
}
