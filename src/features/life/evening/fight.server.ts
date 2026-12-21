// The one place an evening becomes a battlefield, and the way back.
import {
  playerCombatant as playerIn,
  readBattlefieldRecap,
  startEncounter as rollInitiative,
  type Combatant,
} from "@/engine";
import type { EveningMemory } from "@/engine/evening";
import { tensionAt, type FightReport } from "@/engine/eveningTension";
import { eveningVenue } from "@/engine/eveningVenue";
import { composeLifeConfrontation } from "@/engine/lifeConfrontation";
import {
  playerCombatant,
  sceneCombatants,
  startEncounterPayload,
  type CombatantData,
} from "@/features/play/encounterModel";
import { combatRoleEffects } from "@/features/play/roleAbilityModel";
import { readFighter } from "@/lib/backend/evening.server";
import type { Json } from "@/lib/backend/types";

/** Roll initiative for the people who were actually there. Nothing is written
 * here, and no NPC acts. The player's next legal choice, or the opening NPC
 * turns before it, belong to the ordinary combat loop. */
export async function openFight(userId: string, campaignId: string, memory: EveningMemory) {
  const { campaign, vitals, inventory, character } = await readFighter(userId, campaignId);
  const location = campaign.location_key;
  const venue = location ? eveningVenue(location) : null;
  const def = venue && tensionAt(venue.location);
  if (!venue || !def) throw Error("There is no fight to be had here.");
  const { person, goal, threat } = def;
  const { objects, entrance, recipe, zone, label, narration } = def.scene;
  const absent = memory.tension?.absent ?? [];
  const scene = composeLifeConfrontation({
    identity: JSON.stringify([campaignId, def.id]),
    locationKey: venue.location,
    recipe,
    zone,
    label,
    narration,
    goal,
    objects,
    entrance,
    hostile: { id: person.id, name: person.name, threat },
    bystanders: venue.people
      .filter((p) => p.area === person.area && !absent.includes(p.id))
      .map(({ id, name }) => ({ id, name })),
  });
  const { layout } = scene;
  const player = playerCombatant(character, vitals, crypto.randomUUID(), inventory, layout.arena);
  const effects = combatRoleEffects(campaign, character);
  if (effects) player.combatant.roleEffects = effects;
  const roster = [player, ...sceneCombatants(scene, goal)];
  const combatants: Combatant[] = roster.map((r) => r.combatant);
  const data: Record<string, CombatantData> = Object.fromEntries(
    roster.map((r) => [r.combatant.id, r.data]),
  );
  const state = rollInitiative(combatants);
  if (!playerIn(state)) throw Error("The fight could not be opened.");
  return {
    manifest: { version: 1, scene } as unknown as Json,
    encounter: startEncounterPayload({
      campaignId,
      characterId: campaign.character_id,
      beatId: null,
      name: layout.arena.label,
      state,
      data,
      arena: layout.arena.key,
      layout,
    }) as unknown as Json,
  };
}

/** What the committed receipt says happened. A person counts as down only if
 * the receipt says so. Leaving through a door is the only "resolved" ending. */
export function fightReport(fight: { status: string; result: unknown }): FightReport {
  const recap = readBattlefieldRecap(fight.result);
  if (!recap) throw Error("The evening is unavailable. Refresh and try again.");
  const player = recap.actors.find((a) => a.isPlayer);
  return {
    ending:
      fight.status === "resolved"
        ? "left"
        : fight.status === "friendlies_lost" || !player || player.hp <= 0
          ? "lost"
          : "won",
    down: recap.actors
      .filter((a) => !a.isPlayer && (a.disposition !== "present" || a.hp <= 0))
      .map((a) => a.entityId),
    dead: recap.actors.filter((a) => a.disposition === "dead").map((a) => a.entityId),
  };
}
