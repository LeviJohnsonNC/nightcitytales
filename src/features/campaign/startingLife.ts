/**
 * Putting what somebody said about themselves into the campaign that starts from it.
 *
 * `engine/startingLife.ts` decides what that is. This reads it off the saved character and
 * writes it down, and it runs inside `ensureCast`, before the flag that says a campaign has
 * its people. Everything here is a value rather than a change, so a dropped connection or a
 * second tab does it again without doing it twice.
 */
import {
  getFaction,
  hasFlag,
  lookFromWords,
  readPersonLook,
  REGULAR_VISITS,
  startingLife,
  startingState,
  type Acquaintance,
  type CastMember,
  type CastPlan,
  type FactionId,
  type StartingContact,
  type StartingLife,
} from "@/engine";
import { LEDGER_EVENTS, peopleRememberEventData } from "@/engine/ledger";
import {
  fileStartingCash,
  fileStartingEvent,
  fileStartingItems,
  fileStartingNpcs,
  fileStartingStandings,
  getCampaign,
  listCampaignPlaces,
  updateCampaign,
  upsertCampaignPlace,
  type FullCharacter,
  type Json,
  type StartingNpc,
} from "@/lib/backend";
import { placeStateFromRow } from "./placeState";
import { theirPeople, youFrom } from "./you";

/** What this character's answers come to in this campaign. */
export function startingLifeFor(input: {
  character: Pick<FullCharacter, "lifepath">;
  plan: CastPlan | null;
  cast: readonly CastMember[];
  campaignId: string;
  day: number;
}): StartingLife {
  const { character, plan } = input;
  const said = { you: youFrom(character), people: theirPeople(character) };
  return startingLife({ ...input, ...said, seed: plan?.seed ?? 0 });
}

/** Somebody they knew before any of this, as the phone keeps everybody. */
export function contactRow(contact: StartingContact, day: number): StartingNpc {
  const { key, name, is, at, who, feels, sex, face, calls } = contact;
  const gender = sex === "nonbinary" ? undefined : sex;
  const look = readPersonLook({
    ...lookFromWords(`${name}, ${is}`),
    ...(gender && { gender }),
  });
  const met: Acquaintance = { is, was: { who, at }, day, before: true, ...(look && { look }) };
  return {
    key,
    name,
    disposition: feels,
    data: {
      lastSeenDay: day,
      met,
      ...(face && { portraitFace: face }),
      ...(calls && { calls }),
    } as unknown as Json,
  };
}

/** Everything but the people, who go in with the cast. */
export async function writeStartingLife(
  campaignId: string,
  start: StartingLife,
  character: Pick<FullCharacter, "finance">,
  day: number,
): Promise<void> {
  const { contacts, memories, standings, regular, items, cash, knows } = start;
  await fileStartingNpcs(
    campaignId,
    contacts.map((c) => contactRow(c, day)),
  );
  await fileStartingStandings(
    campaignId,
    Object.entries(standings).map(([factionId, standing]) => ({
      factionId,
      name: getFaction(factionId as FactionId)?.name ?? factionId,
      standing,
    })),
  );
  if (memories.length)
    await fileStartingEvent(campaignId, "starting-people", {
      type: LEDGER_EVENTS.peopleRemember,
      summary: [...new Set(memories.map((m) => m.name))].join(", "),
      data: peopleRememberEventData({ memories, changes: [], warmer: [] }) as unknown as Json,
    });
  if (regular) await openBackRoom(campaignId, regular, day);
  await fileStartingItems(campaignId, items);
  const had = character.finance?.eurobucks ?? 0;
  if (cash) await fileStartingCash(campaignId, had, had + cash);
  if (knows.length) {
    const campaign = (await getCampaign(campaignId))?.campaign;
    const known = Array.isArray(campaign?.known_places) ? campaign.known_places : [];
    const all = [...new Set([...known, ...knows])];
    if (all.length > known.length) await updateCampaign(campaignId, { known_places: all });
  }
}

/** Their supplier's place is one they have been in and out of for years. */
async function openBackRoom(campaignId: string, placeKey: string, day: number): Promise<void> {
  const row = (await listCampaignPlaces(campaignId)).find((p) => p.place_key === placeKey);
  const state = row ? placeStateFromRow(row) : startingState(placeKey);
  if (row && hasFlag(state, "welcome")) return;
  await upsertCampaignPlace(campaignId, {
    placeKey,
    dials: state.dials,
    flags: [...state.flags.filter((f) => f !== "unwelcome"), "welcome"],
    visits: Math.max(state.visits, REGULAR_VISITS),
    firstVisitDay: state.firstVisitDay ?? day,
    lastVisitDay: state.lastVisitDay ?? day,
  });
}
