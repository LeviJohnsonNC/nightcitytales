/** Starting one of the game's fights: the player's own body and pockets, everybody the scene
 * put there, and the ground it is on, written down as one encounter. */
import {
  readBattlefieldSnapshot,
  startEncounter as orderOf,
  type AuthoredScene,
  type Combatant,
  type CombatantRoleEffects,
  type CombatGoal,
  type PlanNow,
} from "@/engine";
import { createLiveEncounter, type LiveEncounter } from "@/features/campaign/encounterState";
import { cardsOf } from "@/features/campaign/climbing";
import { readLoads } from "@/features/campaign/gunLoads";
import { readyToFight } from "@/features/campaign/homeReady";
import { readInjury } from "@/features/campaign/injury";
import {
  playerCombatant,
  sceneCombatants,
  type CombatantData,
} from "@/features/play/encounterModel";
import type { FullCampaign, FullCharacter, Json } from "@/lib/backend";
import { openFight, type KnownBeside, type Taught } from "./fightState";

export async function beginFight(input: {
  full: FullCampaign;
  character: FullCharacter;
  scene: AuthoredScene;
  /** The scene as it was staged, so that one place cannot start two fights. */
  sceneRef: { id: string; revision: number };
  /** What the other side came for. */
  goal: CombatGoal;
  roleEffects?: CombatantRoleEffects | null;
  /** Who got the jump on whom, when somebody did. */
  jump?: "first" | "late" | undefined;
  /** What a story's own fight is about, and who does as the player says in it. */
  about?:
    | {
        plan?: PlanNow | null;
        mate?: string;
        known?: readonly KnownBeside[];
        learned?: Taught | null;
        kick?: { from: string } | null;
      }
    | undefined;
}): Promise<LiveEncounter> {
  const { full, character, scene, goal, roleEffects, jump, about } = input;
  const { vitals, inventory, cyberware, flags } = full;
  if (!vitals) throw new Error("Campaign vitals not found.");
  const { layout, actors } = scene;
  const { arena } = layout;
  readBattlefieldSnapshot({
    ...layout,
    arena: { ...arena, hostileSlots: actors.map((a) => a.position) },
  });
  const player = playerCombatant(
    character,
    vitals,
    crypto.randomUUID(),
    inventory,
    arena,
    cyberware,
  );
  if (roleEffects) player.combatant.roleEffects = roleEffects;
  const data: Record<string, CombatantData> = { [player.combatant.id]: player.data };
  const combatants: Combatant[] = [player.combatant];
  for (const them of sceneCombatants(scene)) {
    combatants.push(them.combatant);
    data[them.combatant.id] = them.data;
  }
  const state = orderOf(combatants);
  const ready = readyToFight(full, character);
  const cards = await cardsOf(full.campaign.id);
  player.data.skirmish = openFight({
    character,
    vitals,
    inventory,
    cyberware,
    arena,
    state,
    data,
    roleEffects: roleEffects ?? null,
    injury: readInjury(flags)?.part ?? null,
    loads: readLoads(flags),
    ready,
    ...(jump && { jump }),
    ...(about?.plan && { plan: about.plan }),
    ...(about?.mate && { mate: about.mate }),
    ...(about?.known && { known: about.known }),
    ...(about?.learned && { learned: about.learned }),
    ...(about?.kick && { kick: about.kick }),
    ...(cards.length && { cards }),
    profiles: new Map(actors.flatMap((a) => (a.profile ? [[a.id, a.profile] as const] : []))),
    toKill: goal === "kill",
  }) as unknown as Json;
  return createLiveEncounter({
    campaign: full.campaign,
    name: arena.label,
    state,
    data,
    layout,
    sceneRef: input.sceneRef,
    sceneSource: {
      template: scene.template,
      templateVersion: scene.templateVersion,
      anchor: scene.anchor,
      actors,
    } as unknown as Json,
  });
}
