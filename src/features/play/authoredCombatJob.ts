import {
  advance,
  GARAGE_HOLDOUT,
  lastCallSite,
  readRescueCombatEnd,
  GARAGE_PLAYTEST_LAYOUT,
  isAuthoredCombatJob,
  isSiteCombatClimax,
  getDV,
  readSkillCheckEventData,
  RETRIEVAL_BEAT,
  resolveSiteCombat,
  readExtractionCombatEnd,
  readGarageCombatEnd,
  readManifestCombatEnd,
} from "@/engine";
import {
  appendCampaignEvent,
  listCampaignFlags,
  listCurrentJobEvents,
  type CampaignEvent,
} from "@/lib/backend";
import { beginAdventureEncounter } from "@/features/scenes/adventureEncounter";
import { loadLiveEncounter } from "@/features/campaign/encounterState";
import { saveMissionRuntime } from "@/features/campaign/missionState";
import { combatRoleEffects } from "./roleAbilityModel";
import type { PlayBundle } from "./playBundleOps";
import { settleMission } from "./playSettleOps";

export function authoredCombatResult(
  events: CampaignEvent[],
  missionId: string,
  beatId: string | null,
) {
  for (let i = events.length - 1; i >= 0; i--) {
    const event = events[i]!;
    if (event.type === "mission_started") break;
    if (event.type !== "encounter_ended" || event.beat_id !== beatId) continue;
    const result = lastCallSite(missionId)
      ? readRescueCombatEnd(event.data)
      : missionId === GARAGE_HOLDOUT.id
        ? readGarageCombatEnd(event.data)
        : (readExtractionCombatEnd(event.data) ?? readManifestCombatEnd(event.data));
    if (result?.missionId === missionId) return result.outcome;
  }
  return null;
}

const quietIntent = "Slip past the guard and recover the item";

export function quietRetrieval(events: CampaignEvent[]) {
  let prompt: CampaignEvent | undefined;
  const start = events.map((event) => event.type).lastIndexOf("mission_started");
  for (const event of events.slice(start + 1)) {
    if (event.beat_id !== RETRIEVAL_BEAT) continue;
    const data = event.data as { retrievalQuiet?: unknown; prompt_event_id?: unknown } | null;
    if (event.type === "check_prompt" && data?.retrievalQuiet === true) prompt = event;
    if (prompt && event.type === "skill_check" && data?.prompt_event_id === prompt.id) {
      const check = readSkillCheckEventData(event.data);
      if (check?.skillId === "stealth" && check.success !== null)
        return check.success ? "recovered" : "spotted";
    }
  }
  return prompt ? "pending" : null;
}

export function isQuietRetrievalPrompt(events: CampaignEvent[], eventId: string) {
  return events.some(
    (event) =>
      event.id === eventId &&
      event.type === "check_prompt" &&
      event.beat_id === RETRIEVAL_BEAT &&
      (event.data as { retrievalQuiet?: unknown } | null)?.retrievalQuiet === true,
  );
}

export async function proceedAuthoredCombatJob(
  bundle: PlayBundle,
  command: "continue" | "quiet" = "continue",
) {
  const { campaign, mission, runtime, beat, character, vitals, inventory } = bundle;
  const siteCombat =
    (mission?.retrieval || mission?.extraction) &&
    (isSiteCombatClimax(mission, beat?.id) ||
      (runtime?.status === "completed" && runtime.completedBeats.includes(RETRIEVAL_BEAT)));
  if (
    campaign.phase !== "job" ||
    !mission ||
    (!isAuthoredCombatJob(mission.id) && !siteCombat) ||
    !runtime ||
    !beat ||
    campaign.status !== "active" ||
    bundle.encounter
  )
    throw new Error("This job has moved on.");
  const ledger = await listCurrentJobEvents(campaign.id);
  const encounterBeat = siteCombat ? RETRIEVAL_BEAT : mission.startBeatId;
  const combat = authoredCombatResult(ledger, mission.id, encounterBeat);
  const quiet = mission.retrieval ? quietRetrieval(ledger) : null;
  const outcome = combat ?? (quiet === "recovered" ? "delivered" : null);
  if (siteCombat && (await loadLiveEncounter(campaign.id)))
    throw new Error("Finish the current encounter first.");
  if (command === "quiet") {
    if (!mission.retrieval || outcome || quiet || runtime.status !== "active")
      throw new Error("The opportunity to slip past the guard has passed.");
    const dv = getDV("Difficult");
    await appendCampaignEvent({
      campaign_id: campaign.id,
      beat_id: encounterBeat,
      type: "check_prompt",
      summary: `Stealth check · DV ${dv}`,
      data: {
        retrievalQuiet: true,
        skillId: "stealth",
        skillName: "Stealth",
        dv,
        intent: quietIntent,
      },
    });
    return;
  }
  if (quiet === "pending" && !combat) throw new Error("Resolve the Stealth check first.");
  if (siteCombat && outcome) {
    const next =
      runtime.status === "completed"
        ? runtime
        : resolveSiteCombat(mission, runtime, outcome === "delivered" || outcome === "escaped");
    if (runtime.status !== "completed") await saveMissionRuntime(campaign.id, next);
    await settleMission(bundle, next, mission, outcome);
    return;
  }
  if (outcome) {
    const prefix = lastCallSite(mission.id)
      ? "evac"
      : mission.id === GARAGE_HOLDOUT.id
        ? "garage"
        : "manifest";
    const next =
      runtime.status === "completed"
        ? runtime
        : advance(
            mission,
            { ...runtime, flags: [...runtime.flags, `${prefix}_${outcome}`] },
            outcome,
          );
    if (runtime.status !== "completed") await saveMissionRuntime(campaign.id, next);
    await settleMission(bundle, next, mission, outcome);
    return;
  }
  if (beat.id !== encounterBeat || !campaign.location_key)
    throw new Error("The combat result could not be found.");
  const garageSeed =
    mission.id === GARAGE_HOLDOUT.id
      ? (await listCampaignFlags(campaign.id)).find((flag) => flag.flag === GARAGE_PLAYTEST_LAYOUT)
          ?.value
      : undefined;
  const roleEffects = combatRoleEffects(campaign, character, bundle.cyberware);
  await beginAdventureEncounter({
    campaignId: campaign.id,
    characterId: campaign.character_id,
    missionId: mission.id,
    beatId: beat.id,
    locationKey: campaign.location_key,
    name: mission.title,
    character,
    vitals,
    inventory,
    cyberware: bundle.cyberware,
    enemies: [],
    goal: "protect",
    ...(typeof garageSeed === "number" ? { garageSeed } : {}),
    ...(roleEffects ? { roleEffects } : {}),
  });
}
