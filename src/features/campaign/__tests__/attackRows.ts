/**
 * `attack` and `death_save` rows in the shape a fight writes them, for tests of what reads
 * them back. The fields go through the ledger's own builders, as the game's do.
 */
import { attackEventData, deathSaveEventData } from "@/engine";
import type { CampaignEventInsert, Json } from "@/lib/backend";

type Roll = { formula: string; hit: boolean; margin: number; defense?: unknown };
type Applied = {
  damageThroughArmor: number;
  bonusDamage: number;
  hpAfter: number;
  totalHpLoss: number;
  spBefore: number;
  spAfter: number;
  ablated: boolean;
  criticalInjury: boolean;
};
export type AttackParts = {
  attack: Roll;
  damage?: { total: number } | null;
  applied?: Applied | null;
};

export type AttackLogContext = {
  playerAttack?: boolean;
  attackerName: string;
  targetName: string;
  targetWoundState?: string;
  weapon?: string;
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
    attacker: context.attackerName,
    ...(context.playerAttack !== undefined ? { playerAttack: context.playerAttack } : {}),
    target: context.targetName,
    hit: attack.hit,
    ...(attack.defense ? { attackStyle: "melee" } : {}),
    margin: attack.margin,
    ...(context.weapon !== undefined ? { weapon: context.weapon } : {}),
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
  };
}

export type DeathSaveLogContext = {
  combatantName: string;
  died: boolean;
};

/** Build the ledger row for a Death Save. */
export function deathSaveEvent(
  campaignId: string,
  result: {
    roll: number;
    penalty: number;
    effective: number;
    autoFail: boolean;
    survived: boolean;
    penaltyAfter: number;
  },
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
  };
}
