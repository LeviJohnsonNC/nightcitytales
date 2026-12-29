/** The room itself: read with the campaign, and written as it is done up.
 *
 * It is one flag, `home_room`, with its bill in it (`engine/homeRoom/kept.ts`), and it says which
 * address it is the room at. Living anywhere else means having moved, and then their things are
 * in boxes there: nothing is written for it until something is unpacked. */
import { addressOf, readHousingText, type Home } from "@/engine";
import {
  delivered,
  firstHome,
  keepsakesOf,
  piecesFrom,
  planFor,
  planOf,
  readKept,
  rehouse,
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
  type FullCharacter,
  type Json,
} from "@/lib/backend";
import { campaignHome } from "./home";

export const HOME_ROOM_FLAG = "home_room";
/** Where they live, as a room: what is in it now, and which writing of it that is. */
export type LivedIn = { room: HomeRoom; rev: number; at: string };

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

/** What they would run back into a fire for, as their Lifepath has it. */
export function possessionOf(character: Pick<FullCharacter, "lifepath">): string | null {
  const general = character.lifepath?.general as
    { entries?: Record<string, { value?: unknown } | undefined> } | null | undefined;
  const value = general?.entries?.["most_valued_possession"]?.value;
  return typeof value === "string" ? value : null;
}
/** The room they live in, or null where nobody has drawn one. */
export function livedIn(
  full: Pick<FullCampaign, "campaign" | "flags" | "vitals">,
  character: FullCharacter,
): LivedIn | null {
  const home = campaignHome(full.campaign, character);
  const plan = planFor(home.housingId);
  if (!plan) return null;
  const at = addressOf(home);
  const kept = keptIn(full.flags);
  let room: HomeRoom;
  if (!kept)
    room = firstHome(
      plan,
      at,
      keepsakesOf(character.character.role ?? null, possessionOf(character)),
    );
  // One from before addresses were kept is the one they started in.
  else if (kept.room.plan === plan && (kept.at ?? at) === at) room = kept.room;
  else room = rehouse(kept.room, plan, at);
  return { room: { ...room, eurobucks: full.vitals?.eurobucks ?? 0 }, rev: kept?.rev ?? 0, at };
}

/** Which of a place's pieces they have at home. */
export function piecesKept(
  flags: readonly Pick<CampaignFlag, "flag" | "value">[],
  place: string,
): string[] {
  const kept = keptIn(flags);
  return kept ? piecesFrom(kept.room, place).map((g) => g.id) : [];
}
/** Bought somewhere in the city: paid for, and in a box by their door. */
export async function sendHome(
  full: FullCampaign,
  character: FullCharacter,
  good: string,
  cost: number,
): Promise<{ ok: true } | { ok: false; reason: string }> {
  const here = livedIn(full, character);
  if (!here) return { ok: false, reason: "You'd need a place of your own to put it in." };
  const { room, rev, at } = here;
  const saved = await saveHome(full.campaign.id, {
    room: delivered(room, good),
    spent: cost,
    rev,
    at,
    // Never this page again, so a second press is somebody else's and not the first one retried.
    by: crypto.randomUUID(),
    told: true,
  });
  if (saved.ok) return saved;
  return {
    ok: false,
    reason:
      saved.reason === "short"
        ? `That is ${cost}eb, and you don't have it any more.`
        : "Something at home changed while you were paying. Nothing was taken. Try again.",
  };
}

/** Before a move: what the home they own will fetch, written down where a dropped connection
 * cannot lose it. It is not owed to them until they have gone. */
export async function billForSale(
  full: FullCampaign,
  character: FullCharacter,
  change: number,
): Promise<void> {
  const kept = keptIn(full.flags);
  if (change <= 0 && !kept?.bill) return;
  const here = livedIn(full, character);
  if (!here) throw new Error("Nobody has drawn the home being sold.");
  const from = here.room.eurobucks;
  await keep(full.campaign.id, {
    ...(kept ?? { v: 1, rev: 0, by: "", charge: 0, tab: 0, room: here.room }),
    at: here.at,
    bill: change > 0 ? { from, to: from + change, sold: true } : null,
  });
}
/** Whether they have left the home this is the room of. Only a campaign that has moved can own. */
const gone = ({ campaign }: Pick<FullCampaign, "campaign">, at: string | undefined) =>
  !!campaign.housing_id &&
  addressOf({
    ...readHousingText(campaign.housing_id),
    lifestyleId: "",
    placeKey: campaign.home_place_key,
  } satisfies Home) !== at;

/** Writings this page has not heard back about. Their bills are not left over. */
let writing = 0;
/** A bill left over from a connection that dropped, paid. Hands back the campaign as it then is. */
export async function settleHomeBill<T extends FullCampaign>(full: T): Promise<T> {
  if (writing || !full.vitals || !full.flags.some((f) => f.flag === HOME_ROOM_FLAG)) return full;
  const kept = keptIn(full.flags);
  if (!kept?.bill) return full;
  const { from, to, sold } = kept.bill;
  if (sold && !gone(full, kept.at)) return full;
  const had = full.vitals.eurobucks;
  const eurobucks = sold ? (had === from ? to : had) : settled(kept, had);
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
