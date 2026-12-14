/**
 * Recording combat resolutions to the campaign event ledger. Attacks and Death
 * Saves carry their full roll trace, so every combat die stays inspectable.
 */
import {
  attackEventData,
  LEDGER_EVENTS,
  coverAttackerData,
  deathSaveEventData,
  describeMorale,
  type ApplyDamageResult,
  type AttackResult,
  type DamageRoll,
  type DeathSaveResult,
  type MoraleCheck,
} from "@/engine";
import { appendCampaignEvent, type CampaignEventInsert, type Json } from "@/lib/backend";

type CombatEventWriter = (event: CampaignEventInsert) => Promise<unknown>;

export type AttackParts = {
  attack: AttackResult;
  damage?: DamageRoll | null;
  applied?: ApplyDamageResult | null;
};

export type AttackLogContext = {
  encounterId?: string;
  playerTarget?: boolean;
  reaction?: { round: number; at: { x: number; y: number } };
  playerAttack?: boolean;
  attackerName: string;
  targetName: string;
  targetWoundState?: string;
  beatId?: string | null;
  weapon?: string;
  ammo?: { inventoryId: string; before: number; after: number };
  armorLocation?: "head" | "body";
};

/** Build the ledger row for a resolved attack. */
export function attackEvent(
  campaignId: string,
  parts: AttackParts,
  context: AttackLogContext,
): CampaignEventInsert {
  const { attack, damage, applied } = parts;
  // The field names belong to engine/ledger.ts, which settlement reads back
  // through the same module. Spelling them here is how the two sides drift.
  const data = attackEventData({
    encounterId: context.encounterId,
    playerTarget: context.playerTarget,
    reaction: context.reaction,
    attacker: context.attackerName,
    playerAttack: context.playerAttack,
    target: context.targetName,
    hit: attack.hit,
    ...(attack.defense ? { attackStyle: "melee" } : {}),
    margin: attack.margin,
    ...(context.weapon !== undefined ? { weapon: context.weapon } : {}),
    ...(context.ammo !== undefined ? { ammo: context.ammo } : {}),
    ...(context.targetWoundState !== undefined
      ? { targetWoundState: context.targetWoundState }
      : {}),
    ...(damage ? { damage: damage.total } : {}),
    ...(applied
      ? {
          applied: {
            damageThroughArmor: applied.damageThroughArmor,
            bonusDamage: applied.bonusDamage,
            hpAfter: applied.hpAfter,
            totalHpLoss: applied.totalHpLoss,
            spBefore: applied.spBefore,
            spAfter: applied.spAfter,
            ablated: applied.ablated,
            criticalInjury: applied.criticalInjury,
            armorLocation: context.armorLocation ?? "body",
          },
        }
      : {}),
  });

  return {
    campaign_id: campaignId,
    type: "attack",
    summary: attack.formula,
    roll: attack as unknown as Json,
    data: data as unknown as Json,
    ...(context.beatId ? { beat_id: context.beatId } : {}),
  };
}

export type DeathSaveLogContext = {
  combatantName: string;
  died: boolean;
  beatId?: string | null;
};

/** Build the ledger row for a Death Save. */
export function deathSaveEvent(
  campaignId: string,
  result: DeathSaveResult,
  context: DeathSaveLogContext,
): CampaignEventInsert {
  const verdict = context.died ? "DEAD" : "survives";
  return {
    campaign_id: campaignId,
    type: "death_save",
    summary: `${context.combatantName} Death Save: d10(${result.roll}) + penalty(${result.penalty}) = ${result.effective} vs BODY — ${verdict}`,
    roll: result as unknown as Json,
    data: deathSaveEventData({
      combatant: context.combatantName,
      died: context.died,
    }) as unknown as Json,
    ...(context.beatId ? { beat_id: context.beatId } : {}),
  };
}

export async function logAttack(
  campaignId: string,
  parts: AttackParts,
  context: AttackLogContext,
  emit: CombatEventWriter = appendCampaignEvent,
): Promise<unknown> {
  return emit(attackEvent(campaignId, parts, context));
}

export async function logDeathSave(
  campaignId: string,
  result: DeathSaveResult,
  context: DeathSaveLogContext,
  emit: CombatEventWriter = appendCampaignEvent,
): Promise<unknown> {
  return emit(deathSaveEvent(campaignId, result, context));
}

/**
 * The ledger type cover damage is written under.
 *
 * Deliberately NOT "attack". engine/settlement.ts replays the job's own ledger
 * and reads every `attack` event where the player hit something with damage
 * through armor as a PERSON wounded, and counts every `attack` toward
 * how loud the job was. Filing a shot-up vending machine as an attack would
 * quietly cost faction standing for wounding a snack dispenser.
 */
export const COVER_DAMAGE_EVENT = LEDGER_EVENTS.coverDamage;

export type CoverLogContext = {
  playerAttack?: boolean;
  attackerName: string;
  /** Who the shot was meant for, when it was meant for somebody. */
  targetName?: string;
  weapon?: string;
  beatId?: string | null;
};

export type CoverShot = {
  attack: AttackResult;
  /** Absent on a miss: nothing was done to it. */
  hit?: {
    pieceId: string;
    label: string;
    material: string;
    thickness: string;
    damage: number;
    applied: number;
    hpBefore: number;
    hpAfter: number;
    destroyed: boolean;
  } | null;
};

/**
 * Record a shot at cover.
 *
 * CP:R pg. 182 makes a section of cover something that "can be attacked just
 * like you can", so this carries the full To-Hit trace the way an attack on a
 * person does — a miss is a real outcome, not an absence.
 */
export async function logCoverDamage(
  campaignId: string,
  shot: CoverShot,
  context: CoverLogContext,
  emit: CombatEventWriter = appendCampaignEvent,
): Promise<unknown> {
  const hit = shot.hit ?? null;
  const label = hit?.label ?? "cover";
  const summary = !hit
    ? `${context.attackerName} shoots at ${label} and misses.`
    : hit.destroyed
      ? `${context.attackerName} shoots ${label} apart.`
      : `${context.attackerName} hits ${label} — ${hit.hpBefore} to ${hit.hpAfter}.`;
  return emit({
    campaign_id: campaignId,
    type: COVER_DAMAGE_EVENT,
    summary,
    data: {
      ...coverAttackerData(context.attackerName, context.playerAttack),
      ...(context.targetName ? { intended_target: context.targetName } : {}),
      ...(context.weapon ? { weapon: context.weapon } : {}),
      hit: shot.attack.hit,
      formula: shot.attack.formula,
      margin: shot.attack.margin,
      ...(hit
        ? {
            cover: hit.pieceId,
            label: hit.label,
            material: hit.material,
            thickness: hit.thickness,
            damage: hit.damage,
            // Excess past the last point of HP is lost (pg. 182).
            applied: hit.applied,
            hp_before: hit.hpBefore,
            hp_after: hit.hpAfter,
            destroyed: hit.destroyed,
          }
        : {}),
    } as unknown as Json,
    ...(context.beatId ? { beat_id: context.beatId } : {}),
  });
}

/**
 * The ledger type a Morale check is written under.
 *
 * Its own type, not "attack" and not "death_save": engine/settlement.ts replays
 * the job's ledger for injuries and gunfire. A Mook walking away does not
 * add to either count. An injury from an earlier attack still counts.
 */
export const MORALE_EVENT = "morale";

/**
 * Write a Morale check down with its die showing.
 *
 * The whole trace, like every other roll in this file: which stress point set
 * it off, which row of the printed table they were read on, what the d10 said
 * and what it had to beat. A fight that empties out has to be inspectable, or
 * it reads as the game quietly deciding to go easy on the player — which is
 * exactly what it is not doing.
 */
export async function logMorale(
  campaignId: string,
  combatantName: string,
  check: MoraleCheck,
  beatId?: string | null,
  emit: CombatEventWriter = appendCampaignEvent,
): Promise<unknown> {
  return emit({
    campaign_id: campaignId,
    type: MORALE_EVENT,
    summary: describeMorale(combatantName, check),
    data: {
      combatant: combatantName,
      trigger: check.trigger,
      mentality: check.mentality,
      roll: check.roll,
      end_fight_up_to: check.endFightUpTo,
      broke: check.broke,
    } as unknown as Json,
    ...(beatId ? { beat_id: beatId } : {}),
  });
}
