import { composeRetrievalScene } from "@/engine/retrievalScene";
import {
  adventureIdentity,
  bindEvidence,
  composeJobFight,
  openingNow,
  type JobFight,
  type Standoff,
  composeEvacuation,
  lastCallSite,
  composeAdventureScene,
  composeGarageHoldout,
  GARAGE_HOLDOUT,
  findMission,
  forceFor,
  type Mission,
  type Beat,
  isSiteCombatClimax,
  WAREHOUSE_MANIFEST,
  composeWarehouseManifest,
  readPersistentScene,
  type SceneFacts,
} from "@/engine";
import { beginEncounter } from "@/features/play/combatFlow";
import { loadLiveEncounter } from "@/features/campaign/encounterState";
import { theNewWay } from "@/features/skirmish/newFights";
import { getCampaign, stageAdventureScene } from "@/lib/backend";
import { loadCurrentScene } from "./sceneOps";
import type { GmProposedAction } from "@/features/gm/gmResponse";

/** Preflight and guarded entry must agree. A named civilian cannot be recast
 * as a hostile or duplicated when the narrator supplies a different roster. */
export function adventureOpening(
  mission: Mission,
  beat: Beat,
  action: Extract<GmProposedAction, { kind: "start_encounter" }>,
) {
  const force = beat.scene && beat.encounter ? mission.force : undefined;
  return {
    name: action.name,
    arena: action.arena,
    sceneFacts: beat.scene ?? action.scene,
    enemies: force
      ? force.members.map(({ key, name, profile }) => ({ key, name, profile: profile.key }))
      : action.enemies,
    goal: force ? forceFor(force.forceKey).goal : action.goal,
  };
}

type Input = Parameters<typeof beginEncounter>[0] & {
  locationKey: string;
  missionId: string;
  garageSeed?: number;
  sceneFacts?: SceneFacts | undefined;
  /** One the player had a chance to talk their way out of: who is left, what is broken and who
   * goes first (`features/play/jobStandoffOps.ts`). */
  standoff?: { held: JobFight; now: Standoff };
};
/** Stage once, then enter from the committed snapshot. Model retries never replace saved facts. */
export async function beginAdventureEncounter({
  standoff,
  ...asked
}: Input): ReturnType<typeof beginEncounter> {
  const edge = standoff?.now.edge;
  const jump = edge === "first" || edge === "late" ? edge : undefined;
  const input = {
    ...asked,
    ...(standoff && openingNow(standoff.held, standoff.now)),
    ...(jump && { jump }),
  };
  const identity = adventureIdentity(input.campaignId, input.missionId, input.beatId);
  const anchor = `adventure-v1:${identity}`;
  const current = await loadCurrentScene(input.campaignId);
  let saved =
    current?.scene.anchor === anchor && current.scene.locationKey === input.locationKey
      ? current
      : null;
  if (!saved) {
    const mission = findMission(input.missionId);
    if (mission?.extraction && isSiteCombatClimax(mission, input.beatId))
      throw new Error("Choose a meeting point before entering the site.");
    const evac = lastCallSite(input.missionId);
    const scene = evac
      ? composeEvacuation(identity, input.locationKey, evac)
      : input.missionId === WAREHOUSE_MANIFEST.id
        ? composeWarehouseManifest(identity, input.locationKey)
        : input.missionId === GARAGE_HOLDOUT.id
          ? composeGarageHoldout(identity, input.locationKey, input.garageSeed)
          : mission && isSiteCombatClimax(mission, input.beatId)
            ? composeRetrievalScene(mission, identity, input.locationKey)
            : standoff
              ? composeJobFight(standoff.held, standoff.now, {
                  identity,
                  locationKey: input.locationKey,
                })
              : composeAdventureScene({
                  identity,
                  locationKey: input.locationKey,
                  name: input.name,
                  arena: input.arena,
                  facts: input.sceneFacts,
                  enemies: input.enemies,
                });
    if (!scene) return beginEncounter(input);
    if (scene.context && mission?.investigation && input.beatId === "climax")
      scene.context.evidence = bindEvidence(scene.layout.arena, scene.context);
    if (scene.context && input.goal) scene.context.goal = input.goal;
    saved = readPersistentScene(
      await stageAdventureScene(input.campaignId, scene, {
        missionId: input.missionId,
        beatId: input.beatId,
        location: input.locationKey,
      }),
    );
  }
  if (saved.status === "resolved")
    throw new Error(
      "This scene's fight is already finished. Continue the adventure; it cannot respawn.",
    );
  if (saved.status === "combat") {
    const live = await loadLiveEncounter(input.campaignId);
    if (!live || live.id !== saved.encounterId)
      throw new Error("The scene changed. Reload the campaign.");
    return { live, lines: [] };
  }
  const full = await getCampaign(input.campaignId);
  return beginEncounter({
    ...input,
    ...(full ? theNewWay(saved.scene, full, input.character, jump) : {}),
    ...(saved.scene.context?.goal ? { goal: saved.scene.context.goal } : {}),
    name: saved.scene.layout.arena.label,
    enemies: [],
    scene: saved.scene,
    sceneRef: { id: saved.id, revision: saved.revision },
  });
}
