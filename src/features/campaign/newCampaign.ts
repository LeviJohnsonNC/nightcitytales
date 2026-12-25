/**
 * Starting a campaign from a saved character. The heavy lifting (vitals,
 * inventory, ledger) happens transactionally in the start_campaign RPC; this
 * module supplies a sensible default name, calls the adapter, and then puts the
 * character where they live.
 *
 * That last part is done here rather than in the RPC on purpose. `location_key`
 * was added to `campaigns` in a later migration than `start_campaign`, so the
 * function has never set it and every campaign fell back to the atlas default —
 * a character who chose the Combat Zone in creation woke up in Little Europe.
 * Fixing it as a follow-up write keeps a large SQL function untouched, and a
 * campaign whose home write fails is still a playable campaign at the default
 * start rather than a failed creation.
 */
import {
  getCampaign,
  setInventoryQuantity,
  startCampaign,
  updateCampaign,
  updateCampaignVitals,
  upsertCampaignPlace,
  type Character,
  type PlaceUpsert,
} from "@/lib/backend";
import { getPlace, recordVisit, roundsInBoxes, startingState } from "@/engine";

/** "<handle or name> in Night City". */
export function defaultCampaignName(character: Pick<Character, "name" | "handle">): string {
  const who = character.handle?.trim() || character.name.trim();
  return `${who} in Night City`;
}

export type StartCampaignOptions = {
  /** Override the auto-generated campaign name. */
  name?: string;
  /** Optional starting mission id (content key). */
  missionId?: string | null;
  /**
   * Where this character lives, from their sheet. The campaign opens here and
   * the character starts knowing the building. Omitted or unknown to the atlas,
   * the campaign keeps the default start.
   */
  homePlaceKey?: string | null;
};

/**
 * How well a character knows their own home on day one.
 *
 * `placeIntel` opens its rungs on visits, and the top one costs six. Somebody
 * who lives in a building knows what it is, who claims the street, who comes
 * when it goes loud, and what has happened there — so they start with the whole
 * ladder rather than earning it by walking through their own front door six
 * times. It is not a rules bonus: every rung is information the engine already
 * holds and would have handed over eventually.
 */
const KNOWS_IT_LIKE_HOME = 6;

/** The engine's starting condition and the visits a resident starts with. */
export function startingHome(placeKey: string | null): PlaceUpsert | null {
  if (!placeKey || !getPlace(placeKey)) return null;
  let state = startingState(placeKey);
  for (let i = 0; i < KNOWS_IT_LIKE_HOME; i += 1) state = recordVisit(state, 1);
  return {
    placeKey: state.placeKey,
    dials: state.dials,
    flags: state.flags,
    visits: state.visits,
    firstVisitDay: state.firstVisitDay,
    lastVisitDay: state.lastVisitDay,
  };
}

/** A failed home write still leaves an ordinary new campaign playable. */
async function moveIn(campaignId: string, homePlaceKey: string): Promise<void> {
  const plan = startingHome(homePlaceKey);
  if (!plan) return;
  await updateCampaign(campaignId, {
    location_key: plan.placeKey,
    known_places: [plan.placeKey],
  });
  await upsertCampaignPlace(campaignId, plan);
}

/** A character saved a while ago brings boxes of rounds, counted as boxes, and the Hit Points
 * they would have without the muscle they paid for. */
async function unpack(campaignId: string): Promise<void> {
  try {
    const { inventory, vitals } = (await getCampaign(campaignId)) ?? {};
    if (vitals && vitals.hp_current < vitals.hp_max)
      await updateCampaignVitals(campaignId, {
        hp_current: vitals.hp_max,
        hp_max: vitals.hp_max,
        seriously_wounded_threshold: vitals.seriously_wounded_threshold,
      });
    for (const row of inventory ?? []) {
      const rounds = roundsInBoxes(row);
      if (rounds) await setInventoryQuantity(row.id, rounds);
    }
  } catch {
    // Short of bullets is not a reason to have no campaign.
  }
}

/** Begin a playthrough for a saved character. Returns the new campaign id. */
export async function startCampaignForCharacter(
  character: Pick<Character, "id" | "name" | "handle">,
  options: StartCampaignOptions = {},
): Promise<string> {
  const name = options.name?.trim() || defaultCampaignName(character);
  const campaignId = await startCampaign({
    character_id: character.id,
    name,
    ...(options.missionId ? { mission_id: options.missionId } : {}),
  });
  await unpack(campaignId);
  if (options.homePlaceKey) {
    try {
      await moveIn(campaignId, options.homePlaceKey);
    } catch {
      // A campaign at the default start beats no campaign at all.
    }
  }
  return campaignId;
}
