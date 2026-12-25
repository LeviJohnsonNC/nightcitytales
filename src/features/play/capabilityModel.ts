import { battlefieldFor, GARAGE_MECHANIC } from "@/engine";
/**
 * Building the capability snapshot the legality gate judges against.
 *
 * Pure mapping from persisted rows (the sheet, the campaign's kit, the live
 * fight, the event ledger) into the engine's CapabilitySnapshot. No dice, no
 * decisions, and no invented rules values: magazine sizes, ROF and range bands
 * come from the catalog through weaponProfile, and anything the rules data does
 * not print is left null for the gate to allow.
 */
import {
  TILE_METRES,
  movementBudget,
  ATTACK_COST,
  BRAWLING_WEAPON,
  metresBetween,
  currentCombatant,
  playerCombatant,
  turnDeathSaveOwed,
  EMPTY_TURN_ECONOMY,
  ammoFormFor,
  ammoFormOf,
  ammoName,
  spareRounds,
  effectiveSlot,
  shotObstacles,
  describeWeapon,
  getCyberware,
  itemName,
  luckRemaining,
  readGadget,
  type Gadget,
  roleAbilityOf,
  motorpoolFor,
  getVehicle,
  canDrive,
  weaponProfile,
  type CapabilitySnapshot,
  type Point,
  rangeMetres,
  type CyberwareCapability,
  type FailedAttempt,
  type ItemCapability,
  type TargetCapability,
  type TurnEconomy,
  type WeaponCapability,
  type WoundStateCode,
} from "@/engine";
import type { LiveEncounter } from "@/features/campaign/encounterState";
import { spendTurn, type CombatantTurnState } from "./encounterModel";
import type {
  CampaignEvent,
  CampaignCyberware,
  CampaignInventoryItem,
  CampaignVitals,
  FullCharacter,
} from "@/lib/backend";
import { liveInventory } from "./liveInventory";
import { effectiveStatsRecord } from "./playModel";
import { PACKET_BUDGET, withinBudget } from "@/features/narration/packetBudget";

/** The rows to read: live inventory, or the sheet for a campaign without any. */
const inventoryFor = liveInventory;

/** Every carried weapon, with what is loaded in it and what is spare. */
export function weaponCapabilities(rows: CampaignInventoryItem[]): WeaponCapability[] {
  const out: WeaponCapability[] = [];
  for (const row of rows) {
    if (row.slot !== "weapon" || row.quantity <= 0) continue;
    let profile;
    try {
      profile = weaponProfile(row.item_id);
    } catch {
      continue; // not a catalog weapon; the engine will not guess its numbers
    }
    // A weapon the catalog gives no magazine (melee, and the exotics printed
    // without one) has no ammunition to run out of.
    const roundsLoaded =
      profile.magazine === null
        ? null
        : row.ammo_loaded === null
          ? profile.magazine // pre-existing campaigns start the clock full
          : Math.max(0, row.ammo_loaded);
    out.push({
      itemId: profile.itemId,
      name: profile.name,
      melee: profile.melee,
      rof: profile.rof,
      magazine: profile.magazine,
      roundsLoaded,
      spareRounds: spareRounds(rows, ammoFormFor(row.item_id)),
      rangeType: profile.rangeType,
      damageDice: profile.damageDice,
      broken: row.condition === "broken",
    });
  }
  return out;
}

/** Everything else in the kit that still has something left of it. */
export function itemCapabilities(rows: CampaignInventoryItem[]): ItemCapability[] {
  const out: ItemCapability[] = [];
  for (const row of rows) {
    if (row.slot === "weapon" || row.kind === "cyberware") continue;
    if (row.quantity <= 0) continue;
    let name = row.item_id;
    for (const kind of ["gear", "ammunition", "armor", "fashion"] as const) {
      try {
        name =
          kind === "ammunition"
            ? ammoName(row.item_id, ammoFormOf(row))
            : itemName(kind, row.item_id);
        break;
      } catch {
        // try the next catalog section
      }
    }
    out.push({ itemId: row.item_id, name, kind: row.slot ?? row.kind, quantity: row.quantity });
  }
  return out;
}

/** Installed chrome, with whether each piece's printed requirement is met. */
export function cyberwareCapabilities(rows: CampaignCyberware[]): CyberwareCapability[] {
  const installed = new Set(rows.map((c) => c.item_id));
  return rows.map((row) => {
    let name = row.item_id;
    let requires: string | null = null;
    try {
      const def = getCyberware(row.item_id);
      name = def.name;
      requires = def.requires;
    } catch {
      // not in the catalog; report it as-is rather than dropping it
    }
    return {
      itemId: row.item_id,
      name,
      requires,
      prerequisiteMet: !requires || installed.has(requires),
    };
  });
}

/** Who the player can currently see and shoot at. */
export function targetCapabilities(
  live: LiveEncounter | null,
  previewPosition?: Point,
): TargetCapability[] {
  if (!live || live.state.status !== "active") return [];
  const player = Object.values(live.state.combatants).find((c) => c.isPlayer);
  const from = previewPosition ?? (player ? live.data[player.id]?.position : undefined);
  const arena = battlefieldFor(live);
  const out: TargetCapability[] = [];
  for (const combatant of Object.values(live.state.combatants)) {
    if (combatant.isPlayer) continue;
    const data = live.data[combatant.id];
    if (
      (live.sceneContext?.evacuation || live.sceneContext?.evidence) &&
      combatant.side === "neutral"
    )
      continue;
    if (arena.environment?.garageHoldout && data?.key === GARAGE_MECHANIC) continue;
    // Line of sight is MEASURED against the arena's cover, the same way the
    // range is measured against its positions. A piece already shot to bits
    // stops blocking, which is the whole point of it having HP.
    const blocking = from && data ? shotObstacles(arena, from, data.position, live.cover) : [];
    out.push({
      key: data?.key ?? combatant.id,
      id: combatant.id,
      name: combatant.name,
      // Measured, not remembered. The GM is TOLD how far away everyone is so it
      // can describe the scene; it no longer gets to decide.
      distance: from && data ? rangeMetres(from, data.position) : 0,
      ...(from && data ? { reachDistance: metresBetween(from, data.position) } : {}),
      defeated: combatant.defeated,
      perceivable: blocking.length === 0,
      ...(blocking[0] ? { coverLabel: blocking[0].label } : {}),
    });
  }
  return out;
}

/** What is left of the player's Turn, from the live fight's own bookkeeping. */
export function turnEconomy(live: LiveEncounter | null, move: number): TurnEconomy {
  if (!live || live.state.status !== "active") return { ...EMPTY_TURN_ECONOMY, move };
  const player = Object.values(live.state.combatants).find((c) => c.isPlayer);
  const raw: Partial<CombatantTurnState> = (player ? live.data[player.id]?.turn : undefined) ?? {};
  const sameRound = raw.round === live.state.round;
  return {
    inCombat: true,
    isPlayerTurn: currentCombatant(live.state)?.isPlayer === true,
    actionUsed: sameRound ? (raw.actionUsed ?? false) : false,
    shotsThisRound: sameRound ? (raw.shotsThisRound ?? 0) : 0,
    shotWeaponId: sameRound ? (raw.shotWeaponId ?? null) : null,
    metresMoved: sameRound ? (raw.metresMoved ?? 0) : 0,
    move,
  };
}

/**
 * Checks that already failed in this beat, so the same approach is not simply
 * re-rolled. Reads the ledger's resolved skill checks; a new beat wipes the
 * slate because the circumstances have changed by definition.
 */
export function failedAttempts(events: CampaignEvent[], beatId: string | null): FailedAttempt[] {
  const out: FailedAttempt[] = [];
  for (const event of events) {
    if (event.type !== "skill_check" && event.type !== "opposed_check") continue;
    if ((event.beat_id ?? null) !== beatId) continue;
    const data = (event.data ?? {}) as { skillId?: unknown; intent?: unknown; success?: unknown };
    const roll = (event.roll ?? {}) as { success?: unknown };
    const success = typeof data.success === "boolean" ? data.success : roll.success;
    if (success !== false) continue;
    if (typeof data.skillId !== "string") continue;
    out.push({ skillId: data.skillId, intent: typeof data.intent === "string" ? data.intent : "" });
  }
  return out;
}

export type SnapshotInput = {
  character: FullCharacter;
  /**
   * The campaign's Role state, for the parts of a capability that live there.
   *
   * Only a Nomad's vehicle reads it today. Optional so every existing caller —
   * and every Role that keeps nothing there — is unchanged.
   */
  roleState?: unknown;
  vitals: CampaignVitals;
  inventory: CampaignInventoryItem[];
  cyberware: CampaignCyberware[];
  encounter: LiveEncounter | null;
  events: CampaignEvent[];
  beatId: string | null;
};

/**
 * The Family Vehicle a Nomad has out, read the same way liveMotorpool reads it.
 *
 * Duplicated deliberately rather than imported: capabilityModel is reached from
 * both the Job and the Life loop and must not depend on the play feature's
 * campaign shape. The fallback is the same — a Nomad who has never chosen is
 * driving the first thing their Rank reaches.
 */
function vehicleOut(input: SnapshotInput): CapabilitySnapshot["vehicle"] {
  const ability = roleAbilityOf(input.character.character.role);
  if (ability?.abilityId !== "moto") return null;
  const rank = input.character.roleAbility?.rank ?? ability.startingRank;
  const state = (input.roleState ?? {}) as Record<string, unknown>;
  const moto = (state["moto"] ?? {}) as Record<string, unknown>;
  const stored = typeof moto["vehicleId"] === "string" ? moto["vehicleId"] : null;
  const vehicle =
    (stored && canDrive(rank, stored) ? getVehicle(stored) : null) ?? motorpoolFor(rank)[0] ?? null;
  return vehicle ? { name: vehicle.name, kind: vehicle.kind, seats: vehicle.seats } : null;
}

export function buildCapabilitySnapshot(input: SnapshotInput): CapabilitySnapshot {
  const stats = effectiveStatsRecord(input.character, {
    vitals: input.vitals,
    inventory: input.inventory,
    cyberware: input.cyberware,
  });
  const rows = inventoryFor(input.inventory, input.character);
  const move = stats["move"] ?? 0;
  const ability = roleAbilityOf(input.character.character.role);
  const luckStats = { luck: stats["luck"] ?? 0 };

  const fight = input.encounter?.state;
  const player = fight ? playerCombatant(fight) : null;
  const incapacitated =
    fight?.status === "active" && player
      ? player.defeated || turnDeathSaveOwed(fight)?.id === player.id
      : input.vitals.hp_current <= 0;

  const weapons = weaponCapabilities(rows);
  if (fight?.status === "active") {
    const brawling = weaponProfile(BRAWLING_WEAPON, stats["body"]);
    weapons.push({
      itemId: brawling.itemId,
      name: brawling.name,
      melee: true,
      rof: brawling.rof,
      magazine: null,
      rangeType: null,
      damageDice: brawling.damageDice,
      roundsLoaded: null,
      spareRounds: 0,
      broken: false,
    });
  }
  return {
    hp: input.vitals.hp_current,
    hpMax: input.vitals.hp_max,
    woundState: input.vitals.wound_state as WoundStateCode,
    incapacitated,
    eurobucks: input.vitals.eurobucks,
    luck: luckRemaining(input.vitals.luck_current, luckStats),
    move,
    weapons,
    items: itemCapabilities(rows),
    cyberware: cyberwareCapabilities(input.cyberware),
    roleAbility: ability
      ? {
          abilityId: ability.abilityId,
          abilityName: ability.abilityName,
          rank: input.character.roleAbility?.rank ?? ability.startingRank,
        }
      : null,
    vehicle: vehicleOut(input),
    targets: targetCapabilities(input.encounter),
    turn: turnEconomy(input.encounter, move),
    failedAttempts: failedAttempts(input.events, input.beatId),
  };
}

/** The context lines the GM sees: what they can do, and what they cannot. */
export function renderCapabilityLines(snapshot: CapabilitySnapshot): string[] {
  const lines: string[] = [];
  lines.push(
    snapshot.weapons.length
      ? `Weapons carried: ${snapshot.weapons.map(describeWeapon).join("; ")}`
      : "Weapons carried: none — they are unarmed.",
  );
  const items = snapshot.items.filter((i) => i.quantity > 0);
  lines.push(
    items.length
      ? `Kit on hand: ${items.map((i) => `${i.name}${i.quantity > 1 ? ` x${i.quantity}` : ""}`).join(", ")}`
      : "Kit on hand: nothing but what they are wearing.",
  );
  // A find's contract is the whole of what it does. The narrator is told it in
  // so many words, and that the engine applies it, because a model left to
  // imagine what a "sound puck" can do will have it do the plan's hard part.
  const finds = withinBudget(
    items.map((i) => readGadget(i.itemId)).filter((g): g is Gadget => g !== null),
    PACKET_BUDGET.gadgets,
  );
  if (finds.length) {
    lines.push(
      `Finds they carry, and all each one does — the engine applies it when they use it ` +
        `(propose use_item); it does nothing more than this, and whether the plan around it ` +
        `works is still a check: ${finds.map((g) => `${g.name}: ${g.contract}`).join(" | ")}`,
    );
  }
  lines.push(
    snapshot.cyberware.length
      ? `Cyberware installed: ${snapshot.cyberware.map((c) => c.name).join(", ")}`
      : "Cyberware installed: none.",
  );
  if (snapshot.roleAbility) {
    lines.push(
      `Role Ability: ${snapshot.roleAbility.abilityName} at Rank ${snapshot.roleAbility.rank} — nothing above that Rank.`,
    );
  }
  if (snapshot.vehicle) {
    const v = snapshot.vehicle;
    lines.push(
      `Vehicle: a ${v.name} (${v.kind}, ${v.seats} seat${v.seats === 1 ? "" : "s"}), theirs, ` +
        `parked wherever they left it. They can drive it; nobody else's is available.`,
    );
  }
  // MOVE is squares; the metres it buys are what the range table is read at.
  lines.push(
    `MOVE ${snapshot.move} (${snapshot.move} squares, ${snapshot.move * TILE_METRES} m per Move Action), ` +
      `Luck ${snapshot.luck} left, ${snapshot.eurobucks}eb.`,
  );
  if (snapshot.turn.inCombat) {
    const t = snapshot.turn;
    lines.push(
      `This Round: ${t.actionUsed ? "Action already spent" : "Action available"}, ` +
        `${t.shotsThisRound} attack(s) made, ${movementBudget(snapshot).movementSquares} squares of Move left.`,
    );
    if (snapshot.targets.length) {
      lines.push(
        `Targets in the fight: ${snapshot.targets
          .map(
            (t2) =>
              `${t2.name} [${t2.key}] at ${t2.distance} m${t2.defeated ? " (down)" : ""}` +
              // Withholding, not only refusing. A model told somebody is
              // standing there will keep proposing the shot the engine keeps
              // refusing, and the turn becomes a loop.
              (t2.perceivable
                ? ""
                : ` — NO SHOT: ${t2.coverLabel ?? "out of sight"} is in the way`),
          )
          .join(", ")}`,
      );
    }
  }
  if (snapshot.incapacitated) {
    lines.push("They are down and Mortally Wounded: they cannot act until stabilised.");
  }
  return lines;
}

/**
 * Record that the attacker spent an attack this Round, so the ROF cap and the
 * one-Action rule have something real to read. Returns the encounter's `data`
 * map with the attacker's turn counters advanced; the caller persists it.
 *
 * What an attack COSTS is the gate's (engine/legality.ts, ATTACK_COST); this
 * only charges it.
 */
export function withAttackSpent(
  live: LiveEncounter,
  attackerId: string,
  weaponItemId: string,
): Record<string, (typeof live.data)[string]> {
  const existing = live.data[attackerId];
  if (!existing) return live.data;
  return {
    ...live.data,
    [attackerId]: {
      ...existing,
      turn: spendTurn(existing.turn, live.state.round, ATTACK_COST, weaponItemId),
    },
  };
}

/**
 * One round out of the weapon that just fired. Weapons the catalog gives no
 * magazine have no ammunition to spend, and a row that has never been fired
 * starts from its printed magazine.
 */
export function ammoAfterShot(
  rows: CampaignInventoryItem[],
  weaponItemId: string,
): { inventoryId: string; ammoLoaded: number; expectedLoaded: number | null } | null {
  const row = rows.find(
    (row) => effectiveSlot(row) === "weapon" && row.item_id === weaponItemId && row.quantity > 0,
  );
  if (!row) return null;
  let magazine: number | null;
  try {
    magazine = weaponProfile(row.item_id).magazine;
  } catch {
    return null;
  }
  if (magazine === null) return null;
  const loaded = row.ammo_loaded === null ? magazine : row.ammo_loaded;
  return {
    inventoryId: row.id,
    ammoLoaded: Math.max(0, loaded - 1),
    expectedLoaded: row.ammo_loaded,
  };
}
