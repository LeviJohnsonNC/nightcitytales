/** What they said they want, off the saved character, and the two things a campaign keeps
 * about it: the rungs they have reached and, for whoever wants in somewhere, whose door it is. */
import { INSIDE_JOB, isFactionId, wantOf, type FactionId, type Want } from "@/engine";
import { LEDGER_EVENTS, wantReachedEventData, type WantReached } from "@/engine/ledger";
import {
  fileStartingEvent,
  setCampaignFlag,
  type CampaignFlag,
  type FullCharacter,
  type Json,
} from "@/lib/backend";
import { youFrom } from "./you";

type Flags = readonly Pick<CampaignFlag, "flag" | "value">[];

export const wantOfTheirs = (character: Pick<FullCharacter, "lifepath">): Want | null =>
  wantOf(youFrom(character).want);

export const INSIDE_FLAG = "want_inside";
/** Whose door they picked, or null while they have not said. */
export function doorOf(flags: Flags): FactionId | null {
  const value = flags.find((f) => f.flag === INSIDE_FLAG)?.value;
  return isFactionId(value) ? value : null;
}
export const pickDoor = (campaignId: string, id: FactionId) =>
  setCampaignFlag(campaignId, INSIDE_FLAG, id);

/** Who thinks a little more of them for a job finished well, and by how much: whoever they
 * want in with, unless it was that door the job went through. Nobody at all for anybody who
 * wants something else. */
export function noticedInside(input: {
  character: Pick<FullCharacter, "lifepath">;
  flags: Flags;
  met: boolean;
  against: FactionId | null | undefined;
}): { factionId: FactionId; delta: number } | null {
  const { character, flags, met, against } = input;
  const door = met && wantOfTheirs(character)?.id === "inside" ? doorOf(flags) : null;
  return door && door !== against ? { factionId: door, delta: INSIDE_JOB } : null;
}

/** Write a rung down. Asked for twice, or by two tabs at once, it is one row. */
export async function noteRung(campaignId: string, reached: WantReached): Promise<void> {
  await fileStartingEvent(campaignId, `want:${reached.want}:${reached.rung}`, {
    type: LEDGER_EVENTS.wantReached,
    summary: reached.says ?? "",
    data: wantReachedEventData(reached) as unknown as Json,
  });
}
