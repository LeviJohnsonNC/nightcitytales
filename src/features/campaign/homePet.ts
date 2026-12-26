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

/** Writes them down a moment after they change, one write at a time and always the latest, and
 * goes on trying if it cannot. */
export class PetKeeper {
  private next: KeptPets | null = null;
  private going: Promise<boolean> | null = null;
  private later: ReturnType<typeof setTimeout> | undefined;
  constructor(
    private readonly save: (kept: KeptPets) => Promise<unknown>,
    private readonly wait = 500,
  ) {}
  change(kept: KeptPets) {
    this.next = kept;
    clearTimeout(this.later);
    this.later = setTimeout(() => void this.flush(), this.wait);
  }
  /** Everything so far, written down; or not, if it could not be. */
  async flush(): Promise<boolean> {
    clearTimeout(this.later);
    if (this.going) {
      await this.going;
      return this.next ? this.flush() : true;
    }
    const kept = this.next;
    if (!kept) return true;
    this.next = null;
    this.going = this.save(kept).then(
      () => true,
      () => {
        // Whatever has changed since is newer than this.
        this.next ??= kept;
        this.later = setTimeout(() => void this.flush(), this.wait * 8);
        return false;
      },
    );
    const done = await this.going;
    this.going = null;
    return done;
  }
}
