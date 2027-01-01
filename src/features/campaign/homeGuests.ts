/** What the campaign keeps of whoever comes round: one flag, and a line in the record when
 * somebody does. Who may come and what makes a good evening are the engine's
 * (`engine/homeRoom/guests.ts`); what they feel is their disposition, as it is everywhere. */
import {
  guestsInWords,
  readGuests,
  friendly,
  withHousehold,
  type Shared,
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
import { FlagKeeper } from "./flagKeeper";
import { castMemberFrom, markDealtWith } from "./castSeeding";
import { hasTurned, upAndAbout } from "./friendState";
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
  if (!home.here) return { kept, here: [] };
  const available = friendly(callersOf(upAndAbout(npcs, clock.day).filter((n) => !hasTurned(n))));
  const guests = withHousehold(kept, { ...clock, visit: home.visit }, available);
  return { kept, here: guests.here };
};

/** Both views write the same flag. In particular a retry from a room that's
 * just closed must never put the old guest list back over a Life reply.
 * Hold only unsaved changes, and only for their own campaign. */
const pending = new Map<string, { kept: KeptGuests; writer: FlagKeeper<KeptGuests> }>();
export function keepGuests(campaignId: string, kept: KeptGuests) {
  const writer =
    pending.get(campaignId)?.writer ??
    new FlagKeeper<KeptGuests>(
      (value) => setCampaignFlag(campaignId, HOME_GUESTS_FLAG, value as unknown as Json),
      undefined,
      () => pending.delete(campaignId),
    );
  pending.set(campaignId, { kept, writer });
  writer.change(kept);
}
export async function flushGuests(campaignId: string) {
  return pending.get(campaignId)?.writer.flush() ?? true;
}
/** A refresh while saving must not replace the player's newer choice. */
export const guestsIn = (
  campaignId: string,
  flags: readonly Pick<CampaignFlag, "flag" | "value">[],
) =>
  pending.get(campaignId)?.kept ??
  readGuests(flags.find((f) => f.flag === HOME_GUESTS_FLAG)?.value);

/** For the Game Master, while they are there. */
const TOGETHER: Record<Shared, string> = {
  coffee: "shared coffee",
  dinner: "shared a meal",
  sit: "sat together",
  watch: "watched TV together",
  dance: "danced together",
  talk: "sat down for a talk",
};
/** A shared gesture with someone in the story who wasn't invited.
 * The GM reads the ordinary action summary with the rest of this turn.
 * This grants no visit, relationship credit or access to the home. */
export const noteSharedScene = (campaignId: string, name: string, activity: Shared) =>
  appendCampaignEvent({
    campaign_id: campaignId,
    type: "life_action",
    summary: `You and ${name} ${TOGETHER[activity]} at home.`,
    data: {},
  });
export const housemateHere = ({ here, kept }: AtHomeGuests) =>
  kept.spare?.lives ? here.find((g) => g.key === kept.spare?.key)?.key : undefined;
export const guestsLine = ({ here, kept }: AtHomeGuests, day?: number) => {
  if (!here.length) return "";
  const details = here.map((g) => {
    const spare = kept.spare?.key === g.key && kept.spare;
    const status = [
      spare && (spare.lives ? "lives here" : "has a spare key"),
      g.until && !(spare && spare.lives) && "invited to stay through breakfast",
      // A resident may have been here since an earlier morning.
      g.shared &&
        (day === undefined || (kept.people[g.key]?.memories?.[g.shared]?.last ?? day) === day) &&
        "they " + TOGETHER[g.shared],
    ]
      .filter(Boolean)
      .join(", ");
    return { name: status ? g.name + " (" + status + ")" : g.name };
  });
  const inside = housemateHere({ here, kept })
    ? "With them at home"
    : "Visiting them there now, asked in";
  return `. ${inside}: ${guestsInWords(details)}`;
};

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
