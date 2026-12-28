import { isAuthoredCombatJob, isRunOpen, isSiteCombatBriefing, isSiteCombatClimax } from "@/engine";
/**
 * Loading a Job's bundle: the campaign, the mission and its beat, the fight in
 * progress, what has been found out, the climb and the pressure. Split out of
 * playOps.ts, which re-exports it. No React and no TanStack Query in here.
 */

import { readNeighborhood, type Neighborhood } from "@/engine/neighborhood";
import { isOperaAuthoredScene, jobSceneExits } from "@/engine/missions/nightAtTheOpera";
import { loadExtractionBriefing } from "./extractionRendezvous";
import { loadCurrentScene } from "@/features/scenes/sceneOps";
import { loadCombat } from "./combatOps";
import { loadPlaceStates } from "@/features/campaign/placeState";
import {
  BATTLEFIELD_PLAYTEST,
  armorDebrief,
  eventsForThisJob,
  LEDGER_EVENTS,
  currentBeat,
  evidenceEnding,
  getMission,
  startMission,
  reputationFromLedger,
  type Beat,
  type BeatExit,
  type FactionStanding,
  type Mission,
  type MissionRuntime,
  type PlaceState,
  type ReputationStanding,
} from "@/engine";
import { readKept } from "@/engine/homeRoom/kept";
import { HOME_ROOM_FLAG } from "@/features/campaign/homeRoom";
import { favoritePlaces } from "@/features/campaign/mapRecord";
import type { LiveEncounter } from "@/features/campaign/encounterState";
import { progressToRuntime } from "@/features/campaign/missionState";
import type { Ready } from "@/engine/homeRoom";
import { readyFor } from "@/features/campaign/homeReady";
import { readInjury, type LastingInjury } from "@/features/campaign/injury";
import { secretComplicationFor, type ComplicationMemory } from "@/features/campaign/oracles";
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
  listCampaignTruths,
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

export type PlayBundle = {
  /** Map data already present in the campaign read. */
  favoritePlaces?: string[];
  wardrobe?: import("@/engine/homeRoom").Wardrobe | undefined;
  mapEvents?: CampaignEvent[];
  extractionBriefing?: Awaited<ReturnType<typeof loadExtractionBriefing>>;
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
  availableExits: BeatExit[];
  events: CampaignEvent[];
  npcs: CampaignNpc[];
  /** The campaign's live kit — what is carried, loaded, and left. */
  inventory: CampaignInventoryItem[];
  cyberware: CampaignCyberware[];
  /** The fight in progress, if the GM has started one. */
  encounter: LiveEncounter | null;
  /** Everything the campaign knows about the ground, keyed by place. */
  places: Record<string, PlaceState>;
  /** Truth keys this campaign has discovered, places and beats alike. */
  discoveredTruths: string[];
  /** The day each of those was discovered on, for evidence that is dated. */
  truthDays: (number | null)[];
  /** False until `campaign_truths` is migrated; the feature is then inert. */
  truthsAvailable: boolean;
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
  /**
   * What this job's brief left out, rolled in secret when the player took the
   * work. Present only while it is still a secret; the GM builds the job around
   * it and the player meets it as a discovery.
   */
  complication: ComplicationMemory | null;
};

export async function loadPlay(campaignId: string): Promise<PlayBundle> {
  const full = await loadCombat(campaignId);
  const { character, events, encounter } = full;

  let mission: Mission | null = null;
  let runtime: MissionRuntime | null = null;
  let beat: Beat | null = null;
  let exits: BeatExit[] = [];
  const progress = full.missions.find((row) => row.mission_id === full.campaign.current_mission_id);
  if (full.campaign.current_mission_id) {
    mission = getMission(full.campaign.current_mission_id);
    runtime = progress ? progressToRuntime(mission, progress) : startMission(mission);
    beat = currentBeat(mission, runtime);
    exits = jobSceneExits(mission, runtime);
    // Pickup already cost an Action. The next choice opens the signed order
    // without collecting it again or deciding who receives it.
    if (
      !encounter &&
      full.campaign.phase === "job" &&
      mission.investigation &&
      beat.id === "climax"
    ) {
      const saved = await loadCurrentScene(campaignId);
      if (
        saved?.aftermath?.evidence?.takenRound &&
        saved.scene.anchor === `adventure-v1:${JSON.stringify([campaignId, mission.id, beat.id])}`
      )
        exits = exits.map((exit) =>
          exit.to === "evidence" ? { ...exit, label: "Read the signed file" } : exit,
        );
    }
  }

  // Independent reads in this refresh. Keep the reputation ledger
  // (all settled jobs and milestones) distinct from the recent event log.
  const [places, truths, climbEvents, clocks] = await Promise.all([
    loadPlaceStates(campaignId),
    listCampaignTruths(campaignId),
    listCampaignEventsOfTypes(campaignId, [LEDGER_EVENTS.jobSettled, LEDGER_EVENTS.milestone]),
    listClocks(campaignId),
  ]);
  const reputation = reputationFromLedger(climbEvents);
  return {
    ...(full.campaign.phase === "job" &&
    mission?.extraction &&
    isSiteCombatClimax(mission, beat?.id) &&
    !encounter
      ? { extractionBriefing: await loadExtractionBriefing(full.campaign, mission) }
      : {}),
    favoritePlaces: favoritePlaces(full.flags),
    wardrobe: readKept(full.flags.find((f) => f.flag === HOME_ROOM_FLAG)?.value)?.room.wardrobe,
    mapEvents: climbEvents,
    reputation,
    climbEvents,
    campaign: full.campaign,
    places,
    discoveredTruths: truths.rows.map((row) => row.truth_key),
    // The DAYS as well as the keys: a Media's evidence is what they have found
    // out since their last story, which needs the dates the truths carry.
    truthDays: truths.rows.map((row) => row.discovered_day),
    truthsAvailable: truths.available,
    vitals: full.vitals,
    injury: readInjury(full.flags),
    ready: readyFor(full.flags, character),
    character,
    mission,
    runtime,
    missionUpdatedAt: progress?.updated_at ?? null,
    beat,
    availableExits: exits,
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
    complication: secretComplicationFor(full.flags, full.campaign.current_mission_id),
  };
}

function agreedPayoutFrom(flags: CampaignFlag[]): number | null {
  const value = flags.find((f) => f.flag === JOB_PAYOUT_FLAG)?.value;
  return typeof value === "number" && Number.isFinite(value) ? Math.round(value) : null;
}

/** The same decision must be waiting on entry and after a refresh. */
export function hasAuthoredOpening(mission: Mission, beat: Beat): boolean {
  return Boolean(
    beat.evidenceDecision ||
    (mission.investigation && (beat.playerBrief || beat.scene)) ||
    isOperaAuthoredScene(mission, beat) ||
    isSiteCombatBriefing(mission, beat.id) ||
    isSiteCombatClimax(mission, beat.id),
  );
}

/** The standalone fight has no new story beat to invent after it ends.
 * Present the recorded result in both the Journal and the current turn. */
export function battlefieldDebrief(bundle: PlayBundle) {
  if (bundle.mission?.id !== BATTLEFIELD_PLAYTEST.id || bundle.encounter) return;
  const events = eventsForThisJob(bundle.events);
  const end = events
    .filter((e) => e.type === "encounter_ended" || e.type === "encounter_started")
    .at(-1);
  if (end?.type !== "encounter_ended" || !end.summary) return;
  return {
    ...end,
    summary: [end.summary, armorDebrief(events, end.data)].filter(Boolean).join(" "),
  };
}

/** True when the current beat still needs a narrated opening. */
export function needsOpeningScene(bundle: PlayBundle): boolean {
  if (bundle.campaign.phase !== "job" || bundle.encounter || bundle.campaign.status === "lost")
    return false;
  if (
    !bundle.mission ||
    battlefieldDebrief(bundle) ||
    isRunOpen(bundle.runtime?.currentBeatId, []) ||
    isAuthoredCombatJob(bundle.mission.id) ||
    !bundle.beat ||
    hasAuthoredOpening(bundle.mission, bundle.beat) ||
    (bundle.runtime && evidenceEnding(bundle.runtime))
  )
    return false;
  return !bundle.events.some((e) => e.type === "gm_narration" && e.beat_id === bundle.beat?.id);
}
