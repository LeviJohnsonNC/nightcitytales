/**
 * Moving through Night City. The engine prices the trip and decides whether the
 * destination exists; this module only persists the result and writes the
 * ledger entry.
 */
import {
  canTravel,
  interactionData,
  DEFAULT_START,
  describePosition,
  directionBetween,
  directionName,
  modeLabel,
  placeKeyOf,
  positionKey,
  resolvePosition,
  travelMinutes,
  type GameClock,
  type TravelMode,
} from "@/engine";
import { advanceClock } from "@/engine";
import { appendCampaignEvent, updateCampaign } from "@/lib/backend/campaigns";
import { setCampaignClock } from "@/lib/backend/life";
import type { Campaign } from "@/lib/backend/types";

export type TravelResult = {
  campaign: Campaign;
  clock: GameClock;
  minutes: number;
};

/**
 * "west " and "the west of Little Europe" in the same line is one direction too
 * many. When the place already says which way it lies, the heading is dropped.
 */
function ledgerPhrase(
  heading: ReturnType<typeof directionBetween>,
  what: string,
): { heading: string; what: string } {
  if (!heading) return { heading: "", what };
  const named = `the ${directionName(heading)} of `;
  if (what.toLowerCase().startsWith(named)) return { heading: "", what };
  return { heading: `${directionName(heading)} `, what };
}

export type Travel = {
  requestId?: string;
  source?: "button";
  campaign: Campaign;
  clock: GameClock;
  to: string;
  /** What the engine already priced the trip at, when it has. */
  minutes?: number;
  /**
   * How they got there, for the pricing and the ledger line. Either a mode the
   * atlas names, or the rule for a vehicle the character owns.
   */
  mode?: TravelMode;
};

/** Both ordinary travel and a job departure must use the same destination,
 * time, visited places and ledger wording, however the trip is saved. */
export function planTravel(args: Travel) {
  const { campaign, clock, to } = args;
  if (!canTravel(to)) throw new Error(`"${to}" is not a place on the Night City map.`);

  // Where a campaign with no recorded address stands, the same way every other
  // reader of location_key resolves it. Reading this as null instead priced the
  // first trip of every campaign off a missing origin and left its heading out
  // of the ledger.
  const from = campaign.location_key ?? DEFAULT_START;
  // The caller has usually already routed and priced the trip; re-pricing it
  // here would quietly disagree with what the player was told.
  const minutes = args.minutes ?? travelMinutes(from, to, args.mode);
  const destination = resolvePosition(to);
  // What gets stored: the exact spot when the trip landed on one, so the pin and
  // the next trip's distance both know where the character actually is.
  const key = destination?.point
    ? positionKey(destination.districtKey, destination.point)
    : (destination?.placeKey ??
      destination?.landmarkKey ??
      destination?.streetKey ??
      destination?.districtKey ??
      to);

  const known = new Set<string>(
    Array.isArray(campaign.known_places)
      ? (campaign.known_places as unknown[]).filter((v): v is string => typeof v === "string")
      : [],
  );
  // The visited list is a list of PLACES. A point is where you happened to be
  // standing, not somewhere to remember and go back to, so only the place half
  // is kept — otherwise every waterfront stroll leaves a new entry behind.
  known.add(placeKeyOf(key) ?? key);

  const nextClock = minutes > 0 ? advanceClock(clock, minutes) : clock;
  // "by cab", or "by roadbike" for a vehicle handed in whole. Read once so the
  // ledger's sentence and its payload cannot disagree about how they got there.
  const modeSaid =
    typeof args.mode === "string" ? modeLabel(args.mode) : (args.mode?.label ?? null);

  // The heading is recorded as fact, so the next narration cannot describe a
  // trip east as heading west.
  const heading = directionBetween(from, key);
  const where = ledgerPhrase(heading, describePosition(key));
  const entry = {
    campaign_id: campaign.id,
    type: "travelled",
    summary:
      `Travelled ${where.heading}to ${where.what}` +
      `${modeSaid ? ` ${modeSaid}` : ""}${minutes ? ` (${minutes} min)` : ""}.`,
    data: {
      ...interactionData({
        ...(args.requestId && { requestId: args.requestId }),
        ...(args.source && { source: args.source }),
        day: clock.day,
        minute: clock.minute,
      }),
      from,
      to: key,
      minutes,
      ...(modeSaid ? { mode: modeSaid } : {}),
      ...(heading ? { direction: heading } : {}),
    },
  };
  return { key, known: [...known], clock: nextClock, minutes, entry };
}

/** Move the campaign to a destination, spending the house-rule travel time. */
export async function travelTo(args: Travel): Promise<TravelResult> {
  const { key, known, clock, minutes, entry } = planTravel(args);
  if (minutes > 0) await setCampaignClock(args.campaign.id, clock);
  const campaign = await updateCampaign(args.campaign.id, {
    location_key: key,
    known_places: known,
  });
  await appendCampaignEvent(entry);
  return { campaign, clock, minutes };
}
