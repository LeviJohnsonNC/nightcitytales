/** The room itself: read with the campaign, and written as it is done up.
 *
 * It is one flag, `home_room`, with its bill in it (`engine/homeRoom/kept.ts`). Only a kind of
 * housing somebody has drawn has one; for the rest there is nothing here yet. */
import {
  moveIn,
  planFor,
  planOf,
  readKept,
  settled,
  writeKept,
  type HomeRoom,
  type KeptHome,
  type Writing,
} from "@/engine/homeRoom";
import {
  appendCampaignEvent,
  getCampaign,
  setCampaignFlag,
  updateCampaignVitals,
  type CampaignFlag,
  type FullCampaign,
  type Json,
} from "@/lib/backend";

export const HOME_ROOM_FLAG = "home_room";
/** Where they live, as a room: what is in it now, and which writing of it that is. */
export type LivedIn = { room: HomeRoom; rev: number };

function keptIn(flags: readonly Pick<CampaignFlag, "flag" | "value">[]): KeptHome | null {
  const raw = flags.find((f) => f.flag === HOME_ROOM_FLAG)?.value;
  if (raw === undefined || raw === null) return null;
  const kept = readKept(raw);
  // Never taken for an empty room, or the next thing bought would be written over all of it.
  if (!kept) throw new Error("Your home could not be read. Nothing in it has been changed.");
  return kept;
}
const keep = (campaignId: string, kept: KeptHome) =>
  setCampaignFlag(campaignId, HOME_ROOM_FLAG, kept as unknown as Json);

/** The room they live in, or null where nobody has drawn one. */
export function livedIn(
  flags: readonly Pick<CampaignFlag, "flag" | "value">[],
  housingId: string,
  eurobucks: number,
): LivedIn | null {
  const plan = planFor(housingId);
  if (!plan) return null;
  const kept = keptIn(flags);
  const room = kept && kept.room.plan === plan ? kept.room : moveIn(plan);
  return { room: { ...room, eurobucks }, rev: kept?.rev ?? 0 };
}

/** Writings this page has not heard back about. Their bills are not left over. */
let writing = 0;
/** A bill left over from a connection that dropped, paid. Hands back the campaign as it then is. */
export async function settleHomeBill<T extends FullCampaign>(full: T): Promise<T> {
  if (writing || !full.vitals || !full.flags.some((f) => f.flag === HOME_ROOM_FLAG)) return full;
  const kept = keptIn(full.flags);
  if (!kept?.bill) return full;
  const eurobucks = settled(kept, full.vitals.eurobucks);
  const id = full.campaign.id;
  if (eurobucks !== full.vitals.eurobucks) await updateCampaignVitals(id, { eurobucks });
  await keep(id, { ...kept, bill: null });
  return { ...full, vitals: { ...full.vitals, eurobucks } };
}

export type Saved = { ok: true; kept: KeptHome } | { ok: false; reason: "behind" | "short" };
/** Write the room down and settle up for it, against what there is at this moment. Sending the
 * same thing again after a dropped connection is safe, and is what to do. */
export async function saveHome(campaignId: string, now: Writing): Promise<Saved> {
  writing++;
  try {
    const full = await getCampaign(campaignId);
    if (!full?.vitals) throw new Error("Campaign not found.");
    const out = writeKept(keptIn(full.flags), full.vitals.eurobucks, now);
    if (!out.ok) return out;
    const { kept } = out;
    await keep(campaignId, kept);
    if (!kept.bill) return out;
    await updateCampaignVitals(campaignId, { eurobucks: kept.bill.to });
    const paid = { ...kept, bill: null };
    await keep(campaignId, paid);
    return { ok: true, kept: paid };
  } finally {
    writing--;
  }
}

/** One line in the record for a stretch of doing the place up, however many things it was. */
export async function noteHome(
  campaignId: string,
  day: number,
  kept: KeptHome,
  things: string[],
): Promise<KeptHome> {
  const { tab } = kept;
  const next = { ...kept, tab: 0 };
  await keep(campaignId, next);
  const bought = things.length ? `Did up the place: ${things.join(", ")}.` : "Did up the place.";
  const sum = tab > 0 ? ` ${tab}eb.` : ` Sold more than was bought: ${-tab}eb back.`;
  await appendCampaignEvent({
    campaign_id: campaignId,
    type: "home_furnished",
    summary: bought + sum,
    data: { day, spent: tab, things, plan: planOf(kept.room.plan).name } as unknown as Json,
  });
  return next;
}
