import { battlefieldFor, readSceneAttackIntent } from "@/engine";
/**
 * Pending attacks — the bridge between "the GM proposed a shot" and "the player
 * rolled it", mirroring checkPrompt.ts. Pure: it reads the ledger, the live
 * encounter and the sheet, and describes what is at stake. Every number comes
 * from the engine or the rules data; nothing here invents a DV or a damage die.
 */
import {
  shotObstacles,
  BRAWLING_WEAPON,
  weaponProfile,
  type OpposedSide,
  getSkill,
  luckModifier,
  performAttack,
  type RNG,
  previewAttack,
  type CapabilitySnapshot,
  weaponAttackDv,
  weaponAttackGap,
  hurting,
  type Combatant,
  type EncounterState,
  type WeaponProfile,
} from "@/engine";
import type {
  CampaignEvent,
  CampaignInventoryItem,
  CampaignVitals,
  FullCharacter,
} from "@/lib/backend";
import type { LiveEncounter } from "@/features/campaign/encounterState";
import { evasionFor, metresApart, weaponChoices } from "./encounterModel";
import { liveInventory } from "./liveInventory";
import { effectiveStatsRecord, statsRecord, type Fitted } from "./playModel";

export type PendingAttack = {
  eventId: string;
  /** Version measured when this roll preview was built. */
  encounterVersion?: number;
  beatId: string | null;
  intent: string;
  distance: number;
  attacker: Combatant;
  target: Combatant;
  defense?: OpposedSide;
  weaponId?: string;
  /** Weapons the character is carrying, as combat profiles. */
  weapons: WeaponProfile[];
  /** −2 / −4 for the attacker's wound state (CP:R pg. 186). */
  woundPenalty: number;
  /** Current REF/DEX after Humanity and worn armor, when live vitals were supplied. */
  effectiveStats?: Record<string, number>;
  /**
   * What is standing in the way, if anything is.
   *
   * A proposal against somebody behind cover is refused before it becomes a
   * prompt, so this is the narrow case where cover arrived AFTER the shot was
   * proposed — a hostile stepped behind a pillar, or the player moved. It is
   * one fact about the shot rather than a repeated gap on every weapon row.
   */
  blockedBy?: string;
};

/** What one weapon choice would mean for this attack. */
export type AttackOption = {
  weapon: WeaponProfile;
  statLabel: string;
  statValue: number;
  skillLabel: string;
  skillValue: number;
  dv: number | null;
  damageDice: number | null;
  defense?: OpposedSide;
  /** Why this weapon cannot be rolled right now, if it cannot. */
  gap: string | null;
};

export function attackOption(
  pending: PendingAttack,
  weapon: WeaponProfile,
  character: FullCharacter,
  /** What the character can actually do; a refusal becomes the option's gap. */
  capability?: CapabilitySnapshot | null,
): AttackOption {
  const stats = pending.effectiveStats ?? statsRecord(character);
  const preview = capability && previewAttack(capability, pending.target.id, weapon.itemId);
  return {
    weapon,
    ...weaponAttackFactors(weapon, stats, character.skills),
    dv: preview ? preview.dv : weaponAttackDv(weapon, pending.distance),
    damageDice: weapon.damageDice,
    ...(weapon.melee ? { defense: pending.defense ?? evasionFor(pending.target) } : {}),
    gap: preview ? preview.gap : weaponAttackGap(weapon, pending.distance),
  };
}

export function weaponAttackFactors(
  weapon: WeaponProfile,
  stats: Record<string, number>,
  skills: FullCharacter["skills"],
) {
  const statKey = weapon.statKey ?? "ref";
  return {
    statLabel: statKey.toUpperCase(),
    statValue: stats[statKey] ?? 0,
    skillLabel: weapon.skillId ? getSkill(weapon.skillId).name : weapon.skillName,
    skillValue: skills.find((s) => s.skill_id === weapon.skillId)?.level ?? 0,
  };
}

/** Roll the same weapon the card and board priced. The resolver owns wounds and Role effects. */
export function rollPlayerShot(
  state: EncounterState,
  pending: PendingAttack,
  option: AttackOption,
  dv: number | null,
  luck: number,
  rng?: RNG,
) {
  const spend = luckModifier(luck);
  if (dv === null && !option.defense) throw new Error("No attack is available.");
  const against = option.defense
    ? { melee: { defense: option.defense, halfArmor: option.weapon.itemId !== BRAWLING_WEAPON } }
    : { dv: dv! };
  return performAttack(
    state,
    {
      attackerId: pending.attacker.id,
      targetId: pending.target.id,
      statLabel: option.statLabel,
      statValue: option.statValue,
      skillLabel: option.skillLabel,
      skillValue: option.skillValue,
      ...against,
      damageDice: option.damageDice ?? 0,
      ...(spend ? { modifiers: [spend] } : {}),
    },
    rng,
  );
}

type PromptData = { targetId?: unknown; distance?: unknown; intent?: unknown; weaponId?: unknown };

/**
 * Metres from the player to a combatant, measured off their positions.
 *
 * The single place the Range DV comes from on the player's side. It used to be
 * whatever number the model put in its response.
 */
export function distanceToTarget(live: LiveEncounter, targetId: string): number {
  const player = Object.values(live.state.combatants).find((c) => c.isPlayer);
  const from = player ? live.data[player.id] : null;
  const to = live.data[targetId];
  if (!from || !to) return 0;
  return metresApart(from, to);
}

/** Resolve the GM's target key (or a combatant id, or a name) to a combatant. */
export function findTarget(live: LiveEncounter, targetKey: string): Combatant | null {
  const state: EncounterState = live.state;
  const direct = state.combatants[targetKey];
  if (direct) return direct;
  const needle = targetKey.trim().toLowerCase();
  for (const [id, data] of Object.entries(live.data)) {
    if (data.key.trim().toLowerCase() === needle) return state.combatants[id] ?? null;
  }
  return (
    Object.values(state.combatants).find((c) => c.name.trim().toLowerCase() === needle) ?? null
  );
}

/** Pending only until the first Action/turn is spent, or the player cancels it. */
export function openingAttackIntentFrom(events: CampaignEvent[], live: LiveEncounter | null) {
  if (!live || live.state.status !== "active" || live.state.round !== 1) return null;
  const player = Object.values(live.state.combatants).find((c) => c.isPlayer);
  if (!player || player.defeated || live.data[player.id]?.turn?.actionUsed) return null;
  const intent = readSceneAttackIntent(live.origin);
  if (!intent) return null;
  for (let i = events.length - 1; i >= 0; i--) {
    const event = events[i]!;
    if (
      event.type === "encounter_started" &&
      (event.data as { encounterId?: string })?.encounterId === live.id
    )
      break;
    if (event.type === "attack_cancelled") return null;
    if (
      event.type === "turn_ended" &&
      (event.data as { encounterId?: string })?.encounterId === live.id
    )
      return null;
  }
  return intent;
}

/**
 * The attack awaiting the player's dice: the most recent attack_prompt with no
 * attack event resolving it afterwards.
 */
export function pendingAttackFrom(
  events: CampaignEvent[],
  character: FullCharacter,
  live: LiveEncounter | null,
  /** The campaign's kit, so a gun bought mid-campaign can be fired. */
  inventory: CampaignInventoryItem[] = [],
  vitals?: CampaignVitals,
  cyberware: Fitted[] = [],
): PendingAttack | null {
  if (!live || live.state.status !== "active") return null;
  const attacker = Object.values(live.state.combatants).find((c) => c.isPlayer);
  if (!attacker || attacker.defeated) return null;
  // A saved entry may still be on an NPC turn after an interrupted response.
  // Keep Continue combat available; the origin queues the shot until our turn.
  if (live.origin && live.state.order[live.state.activeIndex] !== attacker.id) return null;

  const opening = openingAttackIntentFrom(events, live);
  // Scope scene prompts to this encounter. Opening NPC attacks do not cancel a
  // request whose player's first Action is still unspent.
  let start = -1;
  for (let i = events.length - 1; i >= 0; i--) {
    if (
      events[i]!.type === "encounter_started" &&
      (events[i]!.data as { encounterId?: string })?.encounterId === live.id
    ) {
      start = i;
      break;
    }
  }
  const scoped = live.origin ? events.slice(start + 1) : events;
  const prompts: Pick<CampaignEvent, "id" | "type" | "beat_id" | "data">[] = opening?.targetKey
    ? [
        {
          id: events[start]?.id ?? live.id,
          type: "attack_prompt",
          beat_id: null,
          data: { targetId: opening.targetKey, intent: opening.input },
        },
        ...scoped,
      ]
    : scoped;
  const cancelled = new Set<string>();
  for (let i = prompts.length - 1; i >= 0; i -= 1) {
    const event = prompts[i];
    if (!event) continue;
    if (event.type === "turn_ended" || (event.type === "attack" && !opening)) return null;
    if (event.type === "attack_cancelled") {
      const promptId = (event.data as { promptId?: unknown } | null)?.promptId;
      if (typeof promptId === "string") cancelled.add(promptId);
      continue;
    }
    if (event.type !== "attack_prompt") continue;
    if (cancelled.has(event.id)) return null;

    const data = (event.data ?? {}) as PromptData;
    const targetKey = typeof data.targetId === "string" ? data.targetId : null;
    if (!targetKey) return null;
    const target = findTarget(live, targetKey);
    if (!target || target.defeated) return null;

    // Re-measured now, like the distance: cover the shot has to go through is
    // whatever stands there when the trigger is pulled, not when the GM spoke.
    const player = live.data[attacker.id];
    const targetData = live.data[target.id];
    const blocking =
      player && targetData
        ? shotObstacles(battlefieldFor(live), player.position, targetData.position, live.cover)
        : [];

    return {
      eventId: event.id,
      encounterVersion: live.version,
      beatId: event.beat_id ?? null,
      intent: opening?.input ?? (typeof data.intent === "string" ? data.intent : ""),
      // Measured now, not read back off the prompt event: the player may have
      // moved, or a hostile may have closed, since the GM proposed the shot.
      distance: distanceToTarget(live, target.id),
      attacker,
      target,
      defense: evasionFor(target, targetData),
      ...(typeof data.weaponId === "string" ? { weaponId: data.weaponId } : {}),
      weapons: [
        ...weaponChoices(liveInventory(inventory, character)),
        weaponProfile(BRAWLING_WEAPON, attacker.body),
      ].filter((weapon) => !opening?.weapon || weapon.rangeType === opening.weapon),
      woundPenalty: hurting(attacker),
      ...(blocking[0] ? { blockedBy: blocking[0].label } : {}),
      ...(vitals
        ? { effectiveStats: effectiveStatsRecord(character, { vitals, inventory, cyberware }) }
        : {}),
    };
  }
  return null;
}
