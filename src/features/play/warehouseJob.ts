import { advance, readManifestCombatEnd, WAREHOUSE_MANIFEST, WAREHOUSE_BEAT } from "@/engine";
import { listCurrentJobEvents, type CampaignEvent } from "@/lib/backend";
import { beginAdventureEncounter } from "@/features/scenes/adventureEncounter";
import { saveMissionRuntime } from "@/features/campaign/missionState";
import { combatRoleEffects } from "./roleAbilityModel";
import type { PlayBundle } from "./playBundleOps";
import { settleMission } from "./playSettleOps";

export function warehouseResult(events: CampaignEvent[]) {
  for (let i = events.length - 1; i >= 0; i--) {
    const event = events[i]!;
    if (event.type === "mission_started") break;
    if (event.type !== "encounter_ended" || event.beat_id !== WAREHOUSE_BEAT) continue;
    const result = readManifestCombatEnd(event.data);
    if (result?.missionId === WAREHOUSE_MANIFEST.id) return result.outcome;
  }
  return null;
}

export async function proceedWarehouseJob(bundle: PlayBundle) {
  const { campaign, mission, runtime, beat, character, vitals, inventory } = bundle;
  if (
    campaign.phase !== "job" ||
    mission?.id !== WAREHOUSE_MANIFEST.id ||
    !runtime ||
    !beat ||
    campaign.status !== "active" ||
    bundle.encounter
  )
    throw new Error("The warehouse job has moved on.");
  const ledger = await listCurrentJobEvents(campaign.id);
  const outcome = warehouseResult(ledger);
  if (outcome) {
    const next =
      runtime.status === "completed"
        ? runtime
        : advance(
            mission,
            {
              ...runtime,
              flags: [...runtime.flags, `manifest_${outcome}`],
            },
            outcome,
          );
    if (runtime.status !== "completed") await saveMissionRuntime(campaign.id, next);
    await settleMission(bundle, next, mission, outcome);
    return;
  }
  if (beat.id !== WAREHOUSE_BEAT || !campaign.location_key)
    throw new Error("The warehouse result could not be found.");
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
    warehouseManifest: true,
    ...(roleEffects ? { roleEffects } : {}),
  });
}
