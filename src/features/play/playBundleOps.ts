/**
 * What the older fight board and the wrap-up read: the campaign, the job that is over or on,
 * the fight in progress, the climb and the pressure. No React and no TanStack Query in here.
 */
import {
  LEDGER_EVENTS,
  currentBeat,
  getMission,
  reputationFromLedger,
  startMission,
  type Beat,
  type FactionStanding,
  type Mission,
  type MissionRuntime,
  type PlaceState,
  type ReputationStanding,
} from "@/engine";
import type { Ready } from "@/engine/homeRoom";
import { readNeighborhood, type Neighborhood } from "@/engine/neighborhood";
import type { LiveEncounter } from "@/features/campaign/encounterState";
import { readyFor } from "@/features/campaign/homeReady";
import { readInjury, type LastingInjury } from "@/features/campaign/injury";
import { favoritePlaces } from "@/features/campaign/mapRecord";
import { progressToRuntime } from "@/features/campaign/missionState";
import { loadPlaceStates } from "@/features/campaign/placeState";
import {
  notableFrom,
  pressureFrom,
  standingLines,
  type LivePressure,
} from "@/features/campaign/pressure";
import { tallyFrom, type CampaignTally } from "@/features/campaign/tally";
import { JOB_PAYOUT_FLAG } from "@/features/life/hookOffer";
import {
  listCampaignEventsOfTypes,
  listClocks,
  type Campaign,
  type CampaignCyberware,
  type CampaignEvent,
  type CampaignFlag,
  type CampaignInventoryItem,
  type CampaignNpc,
  type CampaignVitals,
  type FullCharacter,
} from "@/lib/backend";
import { loadCombat } from "./combatOps";

export type PlayBundle = {
  /** Map data already present in the campaign read. */
  favoritePlaces?: string[];
  mapEvents?: CampaignEvent[];
  neighborhood: Neighborhood;
  campaign: Campaign;
  vitals: CampaignVitals;
  /** What a fight did to them that a night's rest will not mend. */
  injury?: LastingInjury | null;
  /** What they got ready at home and have not used. */
  ready?: Ready | null;
  character: FullCharacter;
  mission: Mission | null;
  runtime: MissionRuntime | null;
  missionUpdatedAt?: string | null;
  beat: Beat | null;
  events: CampaignEvent[];
  npcs: CampaignNpc[];
  /** The campaign's live kit — what is carried, loaded, and left. */
  inventory: CampaignInventoryItem[];
  cyberware: CampaignCyberware[];
  /** The fight in progress, if the GM has started one. */
  encounter: LiveEncounter | null;
  /** Everything the campaign knows about the ground, keyed by place. */
  places: Record<string, PlaceState>;
  /**
   * Who has heard of the character, from every job the campaign has settled.
   * Read by a Facedown (COOL + Reputation) and by the recognition roll.
   */
  reputation: ReputationStanding;
  /** Every `job_settled` and `milestone` event, whole: what the climb is read from. */
  climbEvents: CampaignEvent[];
  /**
   * The fee agreed when this job was taken, when the player argued it up from
   * the printed reward. Null on a job nobody negotiated.
   */
  agreedPayout: number | null;
  /** Clocks the engine recognises, worst first. */
  pressure: LivePressure[];
  /** Organisations with an opinion, already worded. */
  standings: string[];
  /** The same opinions unworded, for the chronicle to rank and count. */
  factionStandings: FactionStanding[];
  /** Running totals that outlive a turn's ledger window. */
  tally: CampaignTally;
};

export async function loadPlay(campaignId: string): Promise<PlayBundle> {
  const full = await loadCombat(campaignId);
  const { character, events, encounter } = full;

  const missionId = full.campaign.current_mission_id;
  const progress = full.missions.find((row) => row.mission_id === missionId);
  const mission: Mission | null = missionId ? getMission(missionId) : null;
  const runtime: MissionRuntime | null =
    mission && (progress ? progressToRuntime(mission, progress) : startMission(mission));
  // A job of the old kind was finished on a step the stand-in for it does not have.
  const here = mission?.beats.some((beat) => beat.id === runtime?.currentBeatId);
  const beat = mission && runtime && here ? currentBeat(mission, runtime) : null;

  // Independent reads in this refresh. Keep the reputation ledger
  // (all settled jobs and milestones) distinct from the recent event log.
  const [places, climbEvents, clocks] = await Promise.all([
    loadPlaceStates(campaignId),
    listCampaignEventsOfTypes(campaignId, [LEDGER_EVENTS.jobSettled, LEDGER_EVENTS.milestone]),
    listClocks(campaignId),
  ]);
  const reputation = reputationFromLedger(climbEvents);
  return {
    favoritePlaces: favoritePlaces(full.flags),
    mapEvents: climbEvents,
    reputation,
    climbEvents,
    campaign: full.campaign,
    places,
    vitals: full.vitals,
    injury: readInjury(full.flags),
    ready: readyFor(full.flags, character),
    character,
    mission,
    runtime,
    missionUpdatedAt: progress?.updated_at ?? null,
    beat,
    events,
    npcs: full.npcs,
    inventory: full.inventory,
    cyberware: full.cyberware,
    encounter,
    neighborhood: readNeighborhood(full.flags),
    agreedPayout: agreedPayoutFrom(full.flags),
    pressure: pressureFrom(clocks),
    standings: standingLines(notableFrom(full.factions)),
    factionStandings: notableFrom(full.factions),
    tally: tallyFrom(full.flags),
  };
}

function agreedPayoutFrom(flags: CampaignFlag[]): number | null {
  const value = flags.find((f) => f.flag === JOB_PAYOUT_FLAG)?.value;
  return typeof value === "number" && Number.isFinite(value) ? Math.round(value) : null;
}
