import { battlefieldFor } from "@/engine";
/**
 * A Lawman calling it in.
 *
 * Backup is armed, armored, and played by the GM — here, by the engine. A call
 * that lands names a tier and a number of Rounds; when that Round comes around
 * the group joins the fight as friendly combatants and starts shooting the
 * people who are shooting you.
 *
 * The tier's printed Combat Number is a combined STAT+Skill base that a d10 is
 * added to, which is not how a player's attack is built (STAT and Skill
 * separately). It is carried as the whole of their attack, with the Skill half
 * zero, so the arithmetic matches the book exactly.
 */
import {
  BACKUP_TIERS,
  clampToArena,
  freeTileNear,
  tileKey,
  tileOf,
  type TileKey,
  joinEncounter,
  type BackupCall,
  type BackupTier,
  type Combatant,
  type Point,
} from "@/engine";
import {
  recordBackupArrival,
  type BackupArrivalCommand,
  type CampaignEventInsert,
  type Json,
} from "@/lib/backend";
import {
  encounterSavePayload,
  EncounterChangedError,
  type LiveEncounter,
} from "@/features/campaign/encounterState";
import type { CombatantData } from "./encounterModel";

/** What a landed call is waiting on, stored until the Round comes round. */
export type PendingBackup = {
  tierName: string;
  arrivesOnRound: number;
  groups: number;
  callId?: string;
};

/** The state a call leaves behind for the encounter to honour. */
export function pendingBackupFrom(call: BackupCall, currentRound: number): PendingBackup | null {
  if (!call.responded || !call.tier || call.roundsUntilArrival === null) return null;
  return {
    tierName: call.tier.name,
    arrivesOnRound: currentRound + call.roundsUntilArrival,
    groups: call.groups,
  };
}

/** One member of a Backup group, as a combatant. */
function backupCombatant(
  tier: BackupTier,
  index: number,
  id: string,
  position: Point,
): {
  combatant: Combatant;
  data: CombatantData;
} {
  const combatant: Combatant = {
    id,
    name: tier.count > 1 ? `${tier.name} ${index + 1}` : tier.name,
    side: "friendly",
    isPlayer: false,
    // The Combat Number is the whole of their attack base; Initiative is rolled
    // off it too, since the tier prints no separate REF.
    ref: tier.combat,
    body: tier.body,
    hpMax: tier.hp,
    hp: tier.hp,
    seriouslyWoundedThreshold: Math.ceil(tier.hp / 2),
    woundState: "none",
    deathSavePenalty: 0,
    spHead: tier.sp,
    spBody: tier.sp,
    defeated: false,
    initiative: null,
  };
  const data: CombatantData = {
    key: `backup-${tier.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${index + 1}`,
    weaponName: "Backup sidearm",
    damageDice: 3,
    rangeType: "pistol",
    position,
    // The tier's own printed MOVE. Backup has carried this number since the
    // Lawman ability shipped and nothing had ever read it, because until
    // positions existed nobody could walk anywhere.
    move: tier.move,
    // The Combat Number already carries their Skill; adding it again would
    // count the same training twice.
    attackSkill: 0,
  };
  return { combatant, data };
}

/** Place Backup and commit its arrival with the exchange that brought it due. */
export async function arriveBackup(input: {
  beatId: string | null;
  live: LiveEncounter;
  pending: PendingBackup;
  ammo?: { inventoryId: string; loaded: number } | null;
  events: CampaignEventInsert[];
  handoverRound?: number;
}): Promise<{ live: LiveEncounter; line: string }> {
  const tier = BACKUP_TIERS.find((t) => t.name === input.pending.tierName);
  if (!tier) throw new Error("Unknown Backup tier.");
  let state = input.live.state;
  const data = { ...input.live.data };
  const members = tier.count * Math.max(1, input.pending.groups);
  const recruits: BackupArrivalCommand["recruits"] = [];

  // Backup turns up where the character is, spread along the line they came in
  // on. Nobody picks a distance: they arrive beside you and close from there
  // like anyone else.
  const arena = battlefieldFor(input.live);
  const player = Object.values(input.live.state.combatants).find((c) => c.isPlayer);
  const rally = (player ? data[player.id]?.position : null) ?? arena.playerStart;

  // Squares already stood on, by anyone still in the fight. Each arrival takes
  // the free square nearest where they would have stood, so nobody lands on
  // somebody, on cover, or between squares: a scene-backed fight refuses to
  // load a position like that, and the fight could not be reopened.
  const taken = new Set<TileKey>();
  for (const [id, c] of Object.entries(input.live.state.combatants)) {
    const at = data[id]?.position;
    if (!c.defeated && at) taken.add(tileKey(tileOf(arena, at)));
  }

  for (let index = 0; index < members; index += 1) {
    const id = crypto.randomUUID();
    const wish = clampToArena(arena, {
      x: rally.x + (index % 2 === 0 ? 1 : -1) * (Math.floor(index / 2) + 1) * 2,
      y: rally.y,
    });
    const spot = freeTileNear(arena, input.live.cover, wish, taken);
    // A board with no free square left has no room for them: they do not come.
    if (!spot) break;
    taken.add(tileKey(tileOf(arena, spot)));
    const built = backupCombatant(tier, index, id, spot);
    state = joinEncounter(state, built.combatant);
    data[id] = built.data;
    recruits.push({
      id,
      name: built.combatant.name,
      side: built.combatant.side,
      is_player: false,
      ref: built.combatant.ref,
      body: built.combatant.body,
      hp_max: built.combatant.hpMax,
      hp_current: built.combatant.hp,
      seriously_wounded_threshold: built.combatant.seriouslyWoundedThreshold,
      wound_state: built.combatant.woundState,
      sp_head: built.combatant.spHead,
      sp_body: built.combatant.spBody,
      initiative: state.combatants[id]?.initiative ?? null,
      data: built.data as unknown as Json,
    });
  }

  const live = { ...input.live, state, data };
  const line = recruits.length
    ? `${tier.name} arrives — ${recruits.length} of them, Combat ${tier.combat}, SP ${tier.sp}, HP ${tier.hp}. ${tier.note}`
    : `${tier.name} has no room to deploy.`;
  const outcome = await recordBackupArrival({
    ...encounterSavePayload(live, input.ammo, input.events),
    arrival: {
      commandId: crypto.randomUUID(),
      pending: input.pending,
      recruits,
      summary: line,
      ...(input.handoverRound === undefined ? {} : { handoverRound: input.handoverRound }),
      ...(input.beatId ? { beatId: input.beatId } : {}),
    },
  });
  if (!outcome?.current) throw new EncounterChangedError();
  return { live: { ...live, version: live.version + 1 }, line: outcome.summary };
}
