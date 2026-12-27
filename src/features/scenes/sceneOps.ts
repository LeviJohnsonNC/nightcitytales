import {
  LIFE_FIGHT,
  readPersistentScene,
  sceneAttackRequest,
  resolveSceneAttack,
  type SceneAttackIntent,
  readSceneManifest,
  type AuthoredScene,
  type CombatGoal,
  type PersistentScene,
} from "@/engine";
import {
  getCampaign,
  getCharacter,
  readCampaignScene,
  stageAuthoredScene,
  type Json,
} from "@/lib/backend";
import { beginEncounter } from "@/features/play/combatFlow";
import { theNewWay } from "@/features/skirmish/newFights";
import { combatRoleEffects } from "@/features/play/roleAbilityModel";

export async function stageScene(
  campaignId: string,
  scene: AuthoredScene,
): Promise<PersistentScene> {
  return readPersistentScene(
    await stageAuthoredScene(campaignId, {
      version: 1,
      scene: readSceneManifest({ version: 1, scene }),
    } as unknown as Json),
  );
}
export async function loadCurrentScene(campaignId: string): Promise<PersistentScene | null> {
  const row = await readCampaignScene(campaignId);
  return row == null ? null : readPersistentScene(row);
}
export async function enterSceneCombat(
  campaignId: string,
  sceneId: string,
  revision: number,
  initiatingIntent?: SceneAttackIntent,
  goal?: CombatGoal,
  /** Who got the jump on whom, when somebody did. */
  jump?: "first" | "late",
  /** What a story's own fight is about, and who does as the player says in it. */
  about?: Parameters<typeof theNewWay>[4],
): Promise<void> {
  const row = await readCampaignScene(campaignId, sceneId);
  if (!row) throw new Error("You are no longer at this scene.");
  const saved = readPersistentScene(row);
  if (saved.status === "combat") return; // caller reloads the active encounter
  if (saved.status !== "ready" || saved.revision !== revision)
    throw new Error("The scene changed. Reload it before acting.");
  const full = await getCampaign(campaignId);
  if (!full?.vitals) throw new Error("Campaign vitals not found.");
  const adventure = saved.scene.template === "adventure-composition";
  const missionId = full.campaign.current_mission_id;
  const progress = adventure && full.missions.find((p) => p.mission_id === missionId);
  const beatId = progress ? progress.current_beat_id : null;
  if (
    adventure &&
    (!saved.scene.context ||
      !missionId ||
      !beatId ||
      full.campaign.phase !== "job" ||
      !progress ||
      progress.status !== "active" ||
      saved.scene.anchor !== `adventure-v1:${JSON.stringify([campaignId, missionId, beatId])}`)
  )
    throw new Error("The Job has moved on. Reload the campaign.");
  const character = await getCharacter(full.campaign.character_id);
  if (!character) throw new Error("Character not found.");
  const effects = combatRoleEffects(full.campaign, character, full.cyberware);
  await beginEncounter({
    campaignId,
    characterId: full.campaign.character_id,
    beatId,
    name: saved.scene.layout.arena.label,
    character,
    vitals: full.vitals,
    inventory: full.inventory,
    cyberware: full.cyberware,
    enemies: [],
    scene: saved.scene,
    sceneRef: { id: saved.id, revision: saved.revision },
    ...(initiatingIntent ? { initiatingIntent } : {}),
    ...(effects ? { roleEffects: effects } : {}),
    goal: goal ?? saved.scene.context?.goal ?? "repel",
    ...(jump && { jump }),
    ...theNewWay(saved.scene, full, character, jump, about),
  });
}

/** Intercept only explicit supported commands at an already saved scene. */
export async function trySceneAttack(campaignId: string, input: string): Promise<boolean> {
  const request = sceneAttackRequest(input);
  if (!request) return false;
  const saved = await loadCurrentScene(campaignId);
  if (!saved) return false;
  // Adventure scenes are scoped to their beat; the Job route resolves that identity.
  // The latest completed fight at a location must not block a later beat there.
  // Nor may one that broke out in Life: the GM can start another there tomorrow.
  if (["adventure-composition", LIFE_FIGHT].includes(saved.scene.template)) return false;
  if (saved.status === "resolved")
    throw new Error(
      "This scene’s fight is finished. Starting another fight here is not supported yet.",
    );
  if (saved.status === "combat") return true; // stale adventure tab: reload the existing fight
  const intent = resolveSceneAttack(request, saved.scene);
  await enterSceneCombat(campaignId, saved.id, saved.revision, intent);
  return true;
}
