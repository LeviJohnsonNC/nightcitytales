/** What the campaign keeps of whoever else lives at home: one flag, a few facts and a count that
 * only goes up. Safe to write twice. What any of it means is the engine's
 * (`engine/homeRoom/pets.ts`), and nothing that happens elsewhere can take one away. */
import {
  petsIn,
  petsInWords,
  readPets,
  type HomeRoom,
  type KeptPets,
  type Pet,
} from "@/engine/homeRoom";
import { setCampaignFlag, type CampaignFlag, type Json } from "@/lib/backend";

export const HOME_PETS_FLAG = "home_pets";
export type AtHomePets = {
  kept: KeptPets;
  /** Whoever is in the room as it is furnished now. */
  here: readonly Pet[];
};
export function petsOf(
  {
    flags,
    campaign,
  }: {
    flags: readonly Pick<CampaignFlag, "flag" | "value">[];
    campaign: { id: string; day: number };
  },
  room: HomeRoom | undefined,
): AtHomePets {
  return petsNow(readPets(flags.find((f) => f.flag === HOME_PETS_FLAG)?.value), campaign, room);
}
export const petsNow = (
  kept: KeptPets,
  { id, day }: { id: string; day: number },
  room: HomeRoom | undefined,
): AtHomePets => ({ kept, here: room ? petsIn(kept, room, day, id) : [] });
export const keepPets = (campaignId: string, kept: KeptPets) =>
  setCampaignFlag(campaignId, HOME_PETS_FLAG, kept as unknown as Json);
/** For the Game Master, while they are standing in the room with them. */
export const petsLine = ({ here }: AtHomePets) =>
  here.length ? `. Living there with them: ${petsInWords(here)}` : "";
