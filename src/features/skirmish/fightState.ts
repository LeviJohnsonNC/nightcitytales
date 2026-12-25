/** One of the new fights, kept on the same rows an old one is.
 *
 * Everybody's Hit Points, where they are standing and whether they are still in it go on
 * their own rows, so Life, a job and the record read either kind the same way. What those
 * rows have no place for rides on the player's (`CombatantData.skirmish`). Nothing here
 * writes anything: `fightOps.ts` does. */
import {
  ammoFormFor,
  ammoFormOf,
  battlefieldFor,
  coverDamageFrom,
  getWeapon,
  isAmmoStack,
  isNumb,
  lifeFightId,
  platingSp,
  woundStateFor,
  type Arena,
  type Combatant,
  type CombatantRoleEffects,
  type CoverPiece,
  type EncounterState,
  type ThreatProfile,
} from "@/engine";
import { centreOf, tileOf } from "@/engine/grid";
import {
  bagged,
  grenadeOf,
  enlist,
  exitsOf,
  SKIRMISH,
  startFight,
  theOthers,
  unload,
  type Bag,
  type GrenadeId,
  type Injury,
  type Skirmish,
} from "@/engine/skirmish";
import { weaponProfile } from "@/engine/weaponProfile";
import type { LiveEncounter } from "@/features/campaign/encounterState";
import { weaponAttackFactors } from "@/features/play/attackPrompt";
import { armorLoadout, type CombatantData } from "@/features/play/encounterModel";
import { liveInventory } from "@/features/play/liveInventory";
import { effectiveStatsRecord } from "@/features/play/playModel";
import type {
  CampaignCyberware,
  CampaignInventoryItem,
  CampaignVitals,
  FullCharacter,
  Json,
} from "@/lib/backend";

type Loose = "fires" | "fuses" | "clouds";
type Stock = { id: string; n: number };
/** What the player walked in with, by the row it is on. Everything a fight uses up is worked
 * out from this, so writing it down twice is the same as writing it down once. */
type Pockets = {
  sp: number;
  guns: { id: string; name: string; loaded: number | null; magazine: number; per: number }[];
  /** What each gun held when it started, as this fight counts it. */
  was: number[];
  rounds: Stock[];
  /** Loose ones, then the ones in a launcher. One written down before there was more than one
   * kind says nothing about which it is. */
  grenades: (Stock & { kind?: GrenadeId; launcher?: true })[];
  /** The shield they brought, when it is one they could leave behind in pieces. */
  ward?: Stock;
  injury: Injury | null;
};
export type SavedFight = {
  v: 1;
  /** One from before anything in a room could burn, or hang in the air, says nothing about it,
   * and one from before there was more than one kind of grenade only says how many. */
  state: Omit<Skirmish, "arena" | "grenades" | Loose> &
    Partial<Pick<Skirmish, Loose>> & { grenades: Bag | number };
  /** What has been put on the map since: a car, once somebody drives one in. */
  built: CoverPiece[];
  from: Pockets;
};

const K = SKIRMISH.kit;
const known = (list: readonly string[], id: string) => list.includes(id);
const KINDS = K.grenades as Record<string, GrenadeId | undefined>;

/** Everything of the player's that comes into it, off the same rows the old fights read. */
export function pocketsOf(input: {
  character: FullCharacter;
  vitals: CampaignVitals;
  inventory: CampaignInventoryItem[];
  cyberware: Pick<CampaignCyberware, "item_id">[];
  /** What they are wearing over the body. */
  sp: number;
  injury: Injury | null;
  /** What a Solo's Role Ability is set to, as the old fights read it. */
  roleEffects?: CombatantRoleEffects | null;
}) {
  const { character, vitals, cyberware, injury } = input;
  const inventory = liveInventory(input.inventory, character);
  const stats = effectiveStatsRecord(character, {
    vitals,
    inventory: input.inventory,
    cyberware: input.cyberware,
  });
  const total = (itemId: string) => {
    const { statValue, skillValue } = weaponAttackFactors(
      weaponProfile(itemId),
      stats,
      character.skills,
    );
    return statValue + skillValue;
  };
  const weapons = inventory.filter((row) => {
    if (row.slot !== "weapon" || row.condition === "broken") return false;
    try {
      return !!getWeapon(row.item_id);
    } catch {
      return false;
    }
  });
  const fitted = cyberware.map((c) => c.item_id);
  const level = (id: string) =>
    Math.max(0, ...character.skills.filter((s) => s.skill_id === id).map((s) => s.level));
  const blades = [
    ...weapons.map((row) => row.item_id).filter((id) => id in K.blades),
    ...fitted.filter((id) => id in K.blades),
  ].map((itemId) => ({
    itemId,
    total: (stats["dex"] ?? 0) + level(itemId === "battleglove" ? "brawling" : "melee_weapon"),
  }));
  const loose = inventory.filter((row) => isAmmoStack(row) && row.quantity > 0);
  const launchers = weapons.filter((row) => known(K.launchers, row.item_id));
  /** What a loose one would do, thrown, or put in whatever they have to fire it from. */
  const kindOf = (row: CampaignInventoryItem): GrenadeId | undefined => {
    const form = ammoFormOf(row);
    if (form === "grenade") return KINDS[row.item_id];
    const fired = launchers.some((l) => ammoFormFor(l.item_id) === form);
    return form === "rocket" && fired ? "frag" : undefined;
  };
  const grenades: Pockets["grenades"] = [
    ...loose.flatMap((row) => {
      const kind = kindOf(row);
      return kind ? [{ id: row.id, n: row.quantity, kind }] : [];
    }),
    ...launchers.map((row) => ({
      id: row.id,
      kind: "frag" as const,
      n: row.ammo_loaded ?? weaponProfile(row.item_id).magazine ?? 0,
      launcher: true as const,
    })),
  ];
  const rounds = loose
    .filter((row) => ammoFormOf(row) === "rounds")
    .map((row) => ({ id: row.id, n: row.quantity }));
  const guns = weapons.filter((row) => row.item_id in K.guns);
  const ward = inventory.find(
    (row) => known(K.ward.carried, row.item_id) && row.quantity > 0 && row.condition !== "broken",
  );
  const sum = (list: Stock[]) => list.reduce((n, s) => n + s.n, 0);
  return {
    guns,
    sheet: {
      role: character.character.role,
      name: character.character.name,
      hp: vitals.hp_current,
      hpMax: vitals.hp_max,
      sp: input.sp,
      under: Math.min(platingSp(fitted), armorLoadout(inventory).body),
      body: stats["body"] ?? 0,
      move: stats["move"] ?? 0,
      guns: guns.map((row) => ({
        id: row.id,
        itemId: row.item_id,
        loaded: row.ammo_loaded,
        total: total(row.item_id),
      })),
      blades,
      brawl: (stats["dex"] ?? 0) + Math.max(level("brawling"), level("martial_arts")),
      chrome: fitted,
      spare: sum(rounds),
      grenades: bagOf(grenades),
      injury,
      numb: isNumb(fitted),
      ward: !!ward || fitted.some((id) => known(K.ward.fitted, id)),
      awareness: input.roleEffects
        ? {
            attack: input.roleEffects.attack ?? 0,
            spot: input.roleEffects.spotWeakness ?? 0,
            deflect: input.roleEffects.damageDeflection ?? 0,
          }
        : null,
    },
    rounds,
    grenades,
    // One of those would be the one they put up first, and is still there afterwards.
    ...(ward &&
      !fitted.some((id) => known(K.ward.fitted, id)) && {
        ward: { id: ward.id, n: ward.quantity },
      }),
  };
}

/** So many of each. */
const bagOf = (list: Pockets["grenades"]): Bag => {
  const bag: Bag = {};
  for (const { n, kind = "frag" } of list) if (n > 0) bag[kind] = (bag[kind] ?? 0) + n;
  return bag;
};

/** The start of one, on the map of the place, with whoever was there. */
export function openFight(input: {
  character: FullCharacter;
  vitals: CampaignVitals;
  inventory: CampaignInventoryItem[];
  cyberware: Pick<CampaignCyberware, "item_id">[];
  injury: Injury | null;
  roleEffects?: CombatantRoleEffects | null;
  arena: Arena;
  state: EncounterState;
  data: Record<string, CombatantData>;
  /** What everybody is, by the key they have in their scene. */
  profiles: ReadonlyMap<string, ThreatProfile>;
  /** Whether whoever started it means to finish it. */
  toKill: boolean;
}): SavedFight {
  const { arena, data, injury } = input;
  const actors = Object.values(input.state.combatants);
  const player = actors.find((c) => c.isPlayer)!;
  const on = (c: Combatant) => tileOf(arena, data[c.id]!.position);
  const { guns: rows, sheet, rounds, grenades, ward } = pocketsOf({ ...input, sp: player.spBody });
  const { self, guns } = enlist({ ...sheet, tile: on(player) });
  const state = startFight({
    arena,
    you: self,
    others: theOthers(
      actors
        .filter((c) => !c.isPlayer)
        .map((c) => ({
          id: c.id,
          name: c.name,
          side: c.side === "hostile" ? "them" : c.side === "friendly" ? "you" : "nobody",
          tile: on(c),
          hp: c.hp,
          hpMax: c.hpMax,
          sp: c.spBody,
          profile: c.side === "neutral" ? null : (input.profiles.get(data[c.id]!.key) ?? null),
        })),
    ),
    exit: { ...exitsOf(arena), yours: true },
    deadly: input.toKill ? player.body : null,
  });
  return savedOf(state, arena, {
    sp: player.spBody,
    guns: guns.map(({ id, per }) => {
      const row = rows.find((r) => r.id === id)!;
      const { name, magazine } = weaponProfile(row.item_id);
      return { id, name, loaded: row.ammo_loaded, magazine: magazine ?? 0, per };
    }),
    was: self.guns.map((g) => g.loaded),
    rounds,
    grenades,
    ...(ward && { ward }),
    injury,
  });
}

export function savedOf(state: Skirmish, ground: Arena, from: Pockets): SavedFight {
  const { arena, ...rest } = state;
  const there = new Set((ground.cover ?? []).map((c) => c.id));
  return { v: 1, state: rest, built: (arena.cover ?? []).filter((c) => !there.has(c.id)), from };
}

const playerOf = (live: LiveEncounter) =>
  Object.values(live.state.combatants).find((c) => c.isPlayer);

/** The new fight on these rows, or null for one on the old rules. */
export function savedFight(live: LiveEncounter): SavedFight | null {
  const player = playerOf(live);
  const raw = player && (live.data[player.id]?.skirmish as unknown as SavedFight | undefined);
  if (!raw) return null;
  if (raw.v !== 1) throw new Error("This fight was saved by a newer version. Refresh the game.");
  return raw;
}
/** The fight as it was left. */
export function resume(live: LiveEncounter, { state, built }: SavedFight): Skirmish {
  const ground = battlefieldFor(live);
  const { grenades, ...rest } = structuredClone(state);
  return {
    fires: [],
    fuses: [],
    clouds: [],
    ...rest,
    grenades: typeof grenades === "number" ? { frag: grenades } : grenades,
    arena: built.length ? { ...ground, cover: [...(ground.cover ?? []), ...built] } : ground,
  };
}

/** Whose row somebody in the fight is on. */
export const rowOf = (live: LiveEncounter, id: string) =>
  id === "you" ? playerOf(live)?.id : live.state.combatants[id] && id;

/** The rows, with where the fight has got to written on them. */
export function writtenOn(live: LiveEncounter, now: Skirmish, from: Pockets): LiveEncounter {
  const player = playerOf(live)!;
  const ground = battlefieldFor(live);
  const combatants = { ...live.state.combatants };
  const data = { ...live.data };
  for (const f of Object.values(now.fighters)) {
    const id = rowOf(live, f.id);
    // Whoever has no row was never here before it started, and is not here after it.
    if (!id) continue;
    const c = combatants[id]!;
    const hp = Math.max(0, f.hp);
    combatants[id] = {
      ...c,
      hp,
      woundState: woundStateFor(hp, c.hpMax, c.seriouslyWoundedThreshold),
      defeated: f.down,
    };
    data[id] = { ...data[id]!, position: centreOf(f.tile) };
    if (f.gone) Object.assign(data[id]!, { exitReason: "withdrawn", exitCause: "morale" });
    else if (id !== player.id && f.down && f.beyond) data[id]!.exitReason = "dead";
  }
  combatants[player.id] = {
    ...combatants[player.id]!,
    spBody: Math.max(0, from.sp - now.tally.struck),
  };
  if (now.died) data[player.id]!.exitReason = "dead";
  // Life says for itself what losing costs, and when they come round. On a job nothing else
  // would: whoever did it has gone, and they get up with one Hit Point and the job still to do.
  else if (now.outcome === "lost" && !lifeFightId(live.origin)) {
    const { hpMax, seriouslyWoundedThreshold } = combatants[player.id]!;
    Object.assign(combatants[player.id]!, {
      hp: 1,
      woundState: woundStateFor(1, hpMax, seriouslyWoundedThreshold),
    });
  }
  data[player.id]!.skirmish = savedOf(now, ground, from) as unknown as Json;
  return {
    ...live,
    cover: coverDamageFrom(ground, now.cover),
    data,
    state: {
      ...live.state,
      combatants,
      round: now.round,
      activeIndex: Math.max(0, live.state.order.indexOf(player.id)),
      status:
        now.outcome === null
          ? "active"
          : now.outcome === "won"
            ? "friendlies_won"
            : now.outcome === "lost"
              ? "friendlies_lost"
              : "resolved",
    },
  };
}

/** Take this many out of these, in the order they are in. */
const drawn = <T extends Stock>(list: readonly T[], used: number) => {
  let owed = used;
  return list.map((row) => {
    const took = Math.min(row.n, Math.max(0, owed));
    owed -= took;
    return { ...row, now: row.n - took };
  });
};
/** What is in the real gun, going by the one this fight has. */
export const roundsIn = (from: Pockets, now: Pick<Skirmish, "fighters">, i: number) => {
  const gun = from.guns[i]!;
  const before = gun.loaded ?? gun.magazine;
  return Math.min(
    gun.magazine,
    unload(before, now.fighters["you"]!.loaded[i]!, from.was[i]!, gun.per),
  );
};
/** The grenades that went, by name. */
export const thrown = (from: Pick<Pockets, "grenades">, now: Pick<Skirmish, "grenades">) =>
  bagged(bagOf(from.grenades)).flatMap(({ id, n }) => {
    const gone = n - (now.grenades[id] ?? 0);
    return gone > 0 ? [`${grenadeOf(id).name}${gone > 1 ? ` ×${gone}` : ""}`] : [];
  });
/** What there is less of, as what every row is left with. Only the rows that changed. */
export function usedUp(from: Pockets, now: Skirmish) {
  const sum = (list: Stock[]) => list.reduce((n, s) => n + s.n, 0);
  const rounds = sum(from.rounds) - Math.floor(now.spare?.rounds ?? sum(from.rounds));
  const grenades = bagged(bagOf(from.grenades)).flatMap(({ id, n }) =>
    drawn(
      from.grenades.filter((g) => (g.kind ?? "frag") === id),
      n - (now.grenades[id] ?? 0),
    ),
  );
  return {
    loaded: [
      ...from.guns.flatMap((g, i) => {
        const now_ = roundsIn(from, now, i);
        // Something nothing counts the rounds in has nothing to write down.
        return g.magazine && now_ !== (g.loaded ?? g.magazine) ? [{ id: g.id, now: now_ }] : [];
      }),
      ...grenades.filter((g) => g.launcher && g.now !== g.n).map(({ id, now }) => ({ id, now })),
    ],
    left: [
      ...drawn(from.rounds, rounds),
      ...grenades.filter((g) => !g.launcher),
      ...(from.ward ? drawn([from.ward], now.ward === 0 ? 1 : 0) : []),
    ]
      .filter((r) => r.now !== r.n)
      .map(({ id, now }) => ({ id, now })),
    injury: now.injury !== from.injury ? now.injury : null,
  };
}
