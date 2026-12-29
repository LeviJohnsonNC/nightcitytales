/** What the campaign keeps of whoever comes round: one flag, and a line in the record when
 * somebody does. Who may come and what makes a good evening are the engine's
 * (`engine/homeRoom/guests.ts`); what they feel is their disposition, as it is everywhere. */
import {
  guestsInWords,
  readGuests,
  stillHere,
  warmerBy,
  type Caller,
  type Guest,
  type KeptGuests,
} from "@/engine/homeRoom";
import type { PersonLook } from "@/engine";
import {
  appendCampaignEvent,
  findCampaignNpc,
  setCampaignFlag,
  setNpcDisposition,
  type CampaignFlag,
  type CampaignNpc,
  type Json,
} from "@/lib/backend";
import { castMemberFrom, markDealtWith } from "./castSeeding";
import { upAndAbout } from "./friendState";
import { acquaintanceOf, keyOf } from "./people";

export const HOME_GUESTS_FLAG = "home_guests";
export const HOME_VISIT = "home_visit";
export type AtHomeGuests = {
  kept: KeptGuests;
  /** Whoever is there now, which is nobody unless the player is. */
  here: readonly Guest[];
};
/** Anybody alive who knows the player by name, and what they are to them. */
export function callersOf(
  npcs: readonly CampaignNpc[],
): (Omit<Caller, "who"> & { look?: PersonLook | undefined })[] {
  const seen = new Set<string>();
  return npcs.flatMap((npc) => {
    const key = keyOf(npc);
    const met = acquaintanceOf(npc);
    const role = castMemberFrom(npc)?.role ?? (met ? "met" : null);
    if (npc.status === "dead" || !role || seen.has(key)) return [];
    seen.add(key);
    return [{ key, name: npc.name, role, disposition: npc.disposition, look: met?.look }];
  });
}
export const guestsNow = (
  kept: KeptGuests,
  home: { here: boolean; visit: number },
  clock: { day: number; minute: number },
  npcs: readonly CampaignNpc[],
): AtHomeGuests => {
  const alive = new Set(callersOf(upAndAbout(npcs, clock.day)).map((c) => c.key));
  return {
    kept,
    here: home.here
      ? stillHere(kept, { ...clock, visit: home.visit }).here.filter((g) => alive.has(g.key))
      : [],
  };
};
export const guestsIn = (flags: readonly Pick<CampaignFlag, "flag" | "value">[]) =>
  readGuests(flags.find((f) => f.flag === HOME_GUESTS_FLAG)?.value);
export const keepGuests = (campaignId: string, kept: KeptGuests) =>
  setCampaignFlag(campaignId, HOME_GUESTS_FLAG, kept as unknown as Json);
/** For the Game Master, while they are there. */
export const guestsLine = ({ here }: AtHomeGuests) =>
  here.length ? `. Visiting them there now, asked in: ${guestsInWords(here)}` : "";

/** Somebody came in, or is having a good evening of it. Reads them as they are now: a turn may
 * have changed what they think since the page was drawn. */
export async function noteVisit(
  campaignId: string,
  day: number,
  key: string,
  what: "came" | "good" | "warmer",
): Promise<void> {
  const npc = await findCampaignNpc(campaignId, key);
  if (!npc) return;
  if (what === "came") await markDealtWith(campaignId, npc, day);
  const next = warmerBy(npc.disposition);
  const warmer = what === "warmer" && next !== npc.disposition;
  if (warmer) await setNpcDisposition(npc.id, next);
  await appendCampaignEvent({
    campaign_id: campaignId,
    type: HOME_VISIT,
    summary:
      what === "came"
        ? `${npc.name} came over.`
        : `A good time at home with ${npc.name}${warmer ? ", who thinks better of you for it" : ""}.`,
    data: { day, npcKey: key, what, ...(warmer && { disposition: next }) } as unknown as Json,
  });
}
