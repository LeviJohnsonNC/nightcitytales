/**
 * The capability snapshot — a deterministic answer to "what can this character
 * actually do right now?".
 *
 * Pure TypeScript over plain shapes: no React, no backend rows. The play layer
 * (src/features/play/capabilityModel.ts) maps persisted state into this, the GM
 * context prints it so the model stops proposing the impossible, and
 * ./legality.ts judges proposed actions against it.
 *
 * Nothing here invents a rules value. Magazine sizes, ROF and range bands come
 * from src/data/rules/catalog.json via ./weaponProfile; anything the printed
 * rules data does not cover is reported as UNKNOWN rather than guessed at (see
 * ./legality.ts, which never refuses on an unknown).
 */
import type { WeaponRangeType } from "./combatTables";
import type { WoundStateCode } from "./campaign";

/** One weapon the character is carrying, as the legality layer sees it. */
export type WeaponCapability = {
  /** Catalog id, e.g. "heavy_pistol". */
  itemId: string;
  name: string;
  melee: boolean;
  /** Printed Rate of Fire — attacks per Turn with this weapon (catalog.json). */
  rof: number;
  /** Printed magazine size, or null for weapons the catalog gives none. */
  magazine: number | null;
  /** Rounds currently loaded, or null when the weapon takes no ammunition. */
  roundsLoaded: number | null;
  /** Spare rounds of any compatible ammunition in the kit. */
  spareRounds: number;
  /** Range DV table this weapon is rolled against, or null when it has none. */
  rangeType: WeaponRangeType | null;
  damageDice: number | null;
  /** A weapon that has been broken or rendered unusable in play. */
  broken: boolean;
};

/** Anything else in the kit, with what is left of it. */
export type ItemCapability = {
  itemId: string;
  name: string;
  kind: string;
  quantity: number;
};

export type CyberwareCapability = {
  itemId: string;
  name: string;
  /** The catalog's `requires` field, if this piece needs a foundation. */
  requires: string | null;
  /** True when the requirement is satisfied by something else installed. */
  prerequisiteMet: boolean;
};

export type RoleAbilityCapability = {
  abilityId: string;
  abilityName: string;
  rank: number;
};

export type CapabilitySnapshot = {
  hp: number;
  hpMax: number;
  woundState: WoundStateCode;
  /** Mortally Wounded and not yet stabilised: most actions are off the table. */
  incapacitated: boolean;
  eurobucks: number;
  luck: number;
  move: number;
  weapons: WeaponCapability[];
  items: ItemCapability[];
  cyberware: CyberwareCapability[];
  roleAbility: RoleAbilityCapability | null;
  /**
   * What they have out of the Family Motorpool, when they are a Nomad.
   *
   * In the capability block because the narrator cannot offer a getaway, a
   * stakeout from the cab of something, or a lift for a wounded friend without
   * knowing whether there is a machine parked outside — and must not offer any
   * of it when there is not.
   */
  vehicle: { name: string; kind: string; seats: number } | null;
};

function normalise(text: string): string {
  return text.trim().toLowerCase();
}

/** Find a carried weapon by catalog id or printed name. */
export function findWeapon(
  snapshot: CapabilitySnapshot,
  idOrName: string,
): WeaponCapability | null {
  const needle = normalise(idOrName);
  return (
    snapshot.weapons.find((w) => normalise(w.itemId) === needle) ??
    snapshot.weapons.find((w) => normalise(w.name) === needle) ??
    snapshot.weapons.find((w) => normalise(w.name).includes(needle)) ??
    null
  );
}

/** Find a possessed item by catalog id or printed name. */
export function findItem(snapshot: CapabilitySnapshot, idOrName: string): ItemCapability | null {
  const needle = normalise(idOrName);
  return (
    snapshot.items.find((i) => normalise(i.itemId) === needle) ??
    snapshot.items.find((i) => normalise(i.name) === needle) ??
    snapshot.items.find((i) => normalise(i.name).includes(needle)) ??
    null
  );
}

/** A one-line description of a weapon for the GM's context block. */
export function describeWeapon(weapon: WeaponCapability): string {
  const parts: string[] = [weapon.name];
  if (weapon.melee) parts.push("melee");
  if (weapon.roundsLoaded !== null) {
    parts.push(
      `${weapon.roundsLoaded}/${weapon.magazine ?? "?"} loaded` +
        (weapon.spareRounds > 0 ? `, ${weapon.spareRounds} spare` : ", no spare ammo"),
    );
  }
  parts.push(`ROF ${weapon.rof}`);
  if (weapon.broken) parts.push("BROKEN — unusable");
  else if (weapon.roundsLoaded === 0) parts.push("EMPTY — cannot be fired until reloaded");
  return parts.join(", ");
}
