import {
  advance,
  GARAGE_HOLDOUT,
  GARAGE_PLAYTEST_LAYOUT,
  isAuthoredCombatJob,
  readGarageCombatEnd,
  readManifestCombatEnd,
  WAREHOUSE_MANIFEST,
} from "@/engine";
import { listCampaignFlags, listCurrentJobEvents, type CampaignEvent } from "@/lib/backend";
import { beginAdventureEncounter } from "@/features/scenes/adventureEncounter";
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
    const result =
      missionId === WAREHOUSE_MANIFEST.id
        ? readManifestCombatEnd(event.data)
        : readGarageCombatEnd(event.data);
    if (result?.missionId === missionId) return result.outcome;
  }
  return null;
}

export async function proceedAuthoredCombatJob(bundle: PlayBundle) {
  const { campaign, mission, runtime, beat, character, vitals, inventory } = bundle;
  if (
    campaign.phase !== "job" ||
    !mission ||
    !isAuthoredCombatJob(mission.id) ||
    !runtime ||
    !beat ||
    campaign.status !== "active" ||
    bundle.encounter
  )
    throw new Error("This job has moved on.");
  const ledger = await listCurrentJobEvents(campaign.id);
  const outcome = authoredCombatResult(ledger, mission.id, mission.startBeatId);
  if (outcome) {
    const prefix = mission.id === WAREHOUSE_MANIFEST.id ? "manifest" : "garage";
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
  if (beat.id !== mission.startBeatId || !campaign.location_key)
    throw new Error("The combat result could not be found.");
  const garageSeed =
    mission.id === GARAGE_HOLDOUT.id
      ? (await listCampaignFlags(campaign.id)).find((flag) => flag.flag === GARAGE_PLAYTEST_LAYOUT)
          ?.value
      : undefined;
  const roleEffects = combatRoleEffects(campaign, character);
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
    enemies: [],
    goal: "protect",
    ...(typeof garageSeed === "number" ? { garageSeed } : {}),
    ...(roleEffects ? { roleEffects } : {}),
  });
}
