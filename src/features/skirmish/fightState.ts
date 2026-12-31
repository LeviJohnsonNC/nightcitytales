/** One of the new fights, kept on the same rows an old one is.
 *
 * Everybody's Hit Points, where they are standing and whether they are still in it go on
 * their own rows, so Life, a job and the record read either kind the same way. What those
 * rows have no place for rides on the player's (`CombatantData.skirmish`). Nothing here
 * writes anything: `fightOps.ts` does. */
import { remainingBodySp } from "@/engine/skirmish/enlist";
import {
  ammoFormFor,
  ammoFormOf,
  battlefieldFor,
  coverDamageFrom,
  getWeapon,
  isAmmoStack,
  isNumb,
  luckRemaining,
  lifeFightId,
  platingSp,
  woundStateFor,
  type Arena,
  type CardId,
  type Combatant,
  type CombatantRoleEffects,
  type CoverPiece,
  type EncounterState,
  type PlannedGoal,
  type PlanNow,
  type ThreatProfile,
} from "@/engine";
import { centreOf, tileOf } from "@/engine/grid";
import {
  takeHome,
  bagged,
  enlist,
  exitsOf,
  grenadeOf,
  holds,
  inGun,
  itemOf,
  ITEMS as ITEM_IDS,
  roundsLeft,
  SKIRMISH,
  startFight,
  type FriendRole,
  takesOf,
  theOthers,
  unload,
  type Asked,
  type Bag,
  type GrenadeId,
  type Injury,
  type ItemId,
  type Other,
  type RoundId,
  type Rounds,
  type Skirmish,
  type Sure,
} from "@/engine/skirmish";
import { weaponProfile } from "@/engine/weaponProfile";
import type { ReadyId } from "@/engine/homeRoom";
import type { LiveEncounter } from "@/features/campaign/encounterState";
import { roundKindOf, type GunLoads } from "@/features/campaign/gunLoads";
import { weaponAttackFactors } from "@/features/play/attackFactors";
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
/** What they did at home before the job this fight is on, where it is any use in one. */
export type FightReady = { id: ReadyId; job: string; extra?: number; sure?: Sure };
/** What the player walked in with, by the row it is on. Everything a fight uses up is worked
 * out from this, so writing it down twice is the same as writing it down once. */
type Pockets = {
  sp: number;
  guns: {
    id: string;
    name: string;
    loaded: number | null;
    magazine: number;
    per: number;
    /** What was in it, where one written down since there was more than one kind says. */
    holds?: RoundId;
    /** How much of what was on the string was nobody's, for something with no magazine. */
    lent?: number;
  }[];
  /** What each gun held when it started, as this fight counts it. */
  was: number[];
  /** Every row of them, and an empty one is somewhere to put some back. */
  rounds: (Stock & { kind?: RoundId })[];
  /** Loose ones, then the ones in a launcher. One written down before there was more than one
   * kind says nothing about which it is. */
  grenades: (Stock & { kind?: GrenadeId; launcher?: true })[];
  /** What goes for good when it is used: flares, and what is in a vial. */
  items?: (Stock & { what: ItemId })[];
  /** The shield they brought, when it is one they could leave behind in pieces. */
  ward?: Stock;
  /** Points of Luck they had left. */
  luck?: number;
  ready?: FightReady;
  injury: Injury | null;
};
export type SavedFight = {
  /** Kept in the final snapshot so a receipt cannot describe a different panel. */
  salvage?: ReturnType<typeof takeHome>;
  v: 1;
  /** One from before anything in a room could burn, or hang in the air, says nothing about it,
   * and one from before there was more than one kind of grenade, or of round, only says how
   * many. */
  state: Omit<Skirmish, "arena" | "grenades" | "spare" | Loose> &
    Partial<Pick<Skirmish, Loose>> & {
      grenades: Bag | number;
      spare: { rounds: Rounds | number; per: number[] } | null;
    };
  /** What has been put on the map since: a car, once somebody drives one in. */
  built: CoverPiece[];
  from: Pockets;
};

const K = SKIRMISH.kit;
const known = (list: readonly string[], id: string) => list.includes(id);
const KINDS = K.grenades as Record<string, GrenadeId | undefined>;
const ITEMS = K.items as Record<string, ItemId | undefined>;
const LAUNCHERS = K.launchers as Record<
  string,
  { loads: GrenadeId; far?: true; twice?: true } | undefined
>;

/** Everything of the player's that comes into it, off their own rows. */
export function pocketsOf(input: {
  character: FullCharacter;
  vitals: CampaignVitals;
  inventory: CampaignInventoryItem[];
  cyberware: Pick<CampaignCyberware, "item_id">[];
  /** What they are wearing over the body. */
  sp: number;
  injury: Injury | null;
  /** What is in each of their guns, by the row it is on. */
  loads?: GunLoads;
  /** What a Solo's Role Ability is set to. */
  roleEffects?: CombatantRoleEffects | null;
}) {
  const { character, vitals, cyberware, injury, loads = {} } = input;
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
  const knows = (stat: string, ...skills: string[]) =>
    (stats[stat] ?? 0) + Math.max(...skills.map(level));
  const luck = luckRemaining(vitals.luck_current, stats);
  const blades = [
    ...weapons.map((row) => row.item_id).filter((id) => id in K.blades),
    ...fitted.filter((id) => id in K.blades),
  ].map((itemId) => ({
    itemId,
    total: (stats["dex"] ?? 0) + level(itemId === "battleglove" ? "brawling" : "melee_weapon"),
  }));
  const ammunition = inventory.filter(isAmmoStack);
  const loose = ammunition.filter((row) => row.quantity > 0);
  const launchers = weapons.flatMap((row) => {
    const does = LAUNCHERS[row.item_id];
    return does ? [{ row, does }] : [];
  });
  /** What a loose one would do, thrown, or put in whatever they have to fire it from. */
  const kindOf = (row: CampaignInventoryItem): GrenadeId | undefined => {
    const form = ammoFormOf(row);
    if (form === "grenade") return KINDS[row.item_id];
    return launchers.find((l) => ammoFormFor(l.row.item_id) === form)?.does.loads;
  };
  const grenades: Pockets["grenades"] = [
    ...loose.flatMap((row) => {
      const kind = kindOf(row);
      return kind ? [{ id: row.id, n: row.quantity, kind }] : [];
    }),
    ...launchers.map(({ row, does }) => ({
      id: row.id,
      kind: does.loads,
      n: row.ammo_loaded ?? weaponProfile(row.item_id).magazine ?? 0,
      launcher: true as const,
    })),
  ];
  const rounds = ammunition
    .filter((row) => ammoFormOf(row) === "rounds")
    .map((row) => ({ id: row.id, n: row.quantity, kind: roundKindOf(row.item_id) }));
  const tubes = launchers.filter(({ does }) => does.far);
  const guns = weapons.filter((row) => row.item_id in K.guns);
  const whole = inventory.filter((row) => row.quantity > 0 && row.condition !== "broken");
  const gear: Record<string, number> = {};
  for (const row of whole)
    if (row.item_id in K.items || row.item_id in K.traits)
      gear[row.item_id] = (gear[row.item_id] ?? 0) + row.quantity;
  const items = whole.flatMap((row) => {
    const what = ITEMS[row.item_id];
    return what && !itemOf(what).uses ? [{ id: row.id, n: row.quantity, what }] : [];
  });
  const ward = inventory.find(
    (row) => known(K.ward.carried, row.item_id) && row.quantity > 0 && row.condition !== "broken",
  );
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
        burst: knows("ref", "autofire"),
        ...(loads[row.id] && { holds: loads[row.id]! }),
      })),
      blades,
      brawl: knows("dex", "brawling", "martial_arts"),
      evasion: knows("dex", "evasion"),
      stealth: knows("dex", "stealth"),
      talk: knows("cool", "persuasion", "interrogation"),
      handgun: knows("ref", "handgun"),
      care: knows("tech", "first_aid", "paramedic"),
      gear,
      luck,
      ...(character.roleAbility && { rank: character.roleAbility.rank }),
      chrome: fitted,
      spare: roundsOf(rounds),
      grenades: bagOf(grenades),
      hasRocketTube: launchers.some(({ does }) => does.loads === "rocket"),
      ...(tubes.length && {
        launcher: tubes.some(({ does }) => does.twice) ? { twice: true as const } : {},
      }),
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
    items,
    luck,
    // One of those would be the one they put up first, and is still there afterwards.
    ...(ward &&
      !fitted.some((id) => known(K.ward.fitted, id)) && {
        ward: { id: ward.id, n: ward.quantity },
      }),
  };
}

/** So many of each kind, loose. */
const roundsOf = (list: Pockets["rounds"]): Rounds => {
  const all: Rounds = {};
  for (const { n, kind = "basic" } of list) if (n > 0) all[kind] = (all[kind] ?? 0) + n;
  return all;
};
/** So many of each. */
const bagOf = (list: Pockets["grenades"]): Bag => {
  const bag: Bag = {};
  for (const { n, kind = "frag" } of list) if (n > 0) bag[kind] = (bag[kind] ?? 0) + n;
  return bag;
};

/** The guns that came along, with what the real ones had in them. */
export const gunsOf = (
  rows: readonly Pick<CampaignInventoryItem, "id" | "item_id" | "ammo_loaded">[],
  { self, guns }: ReturnType<typeof enlist>,
): Pockets["guns"] =>
  guns.map((gun, i) => {
    const row = rows.find((r) => r.id === gun.id)!;
    const { name, magazine } = weaponProfile(row.item_id);
    const { holds } = self.guns[i]!;
    return {
      ...gun,
      name,
      loaded: row.ammo_loaded,
      magazine: magazine ?? 0,
      ...(holds && { holds }),
    };
  });

const foughtAs = (as: Other["role"] | undefined) => as && { as };
/** What it is about, with everybody in it by the row they have in this fight. Nothing, when it is
 * about somebody who is not here. */
function aboutThem(
  { met: _, missed: __, broke: ___, hurt: ____, who, guard, ...goal }: PlannedGoal,
  keyed: (key: string | undefined) => string | undefined,
): Asked | undefined {
  const [whom, ward] = [keyed(who), keyed(guard)];
  if (who && !whom) return undefined;
  return { ...goal, ...(whom && { who: whom }), ...(ward && { guard: ward }) };
}

/** Somebody on the player's side who is more than that to them: what they are good at, what
 * the two of them have been through, and whether they would do one thing together. */
export type KnownBeside = {
  key: string;
  as: FriendRole;
  knows: readonly string[];
  pair?: boolean;
};

/** What a friend showed the player how to do, and who that was. */
export type Taught = { as: FriendRole; from: string };

/** The start of one, on the map of the place, with whoever was there. */
export function openFight(input: {
  character: FullCharacter;
  vitals: CampaignVitals;
  inventory: CampaignInventoryItem[];
  cyberware: Pick<CampaignCyberware, "item_id">[];
  injury: Injury | null;
  loads?: GunLoads;
  roleEffects?: CombatantRoleEffects | null;
  arena: Arena;
  state: EncounterState;
  data: Record<string, CombatantData>;
  /** What everybody is, by the key they have in their scene. */
  profiles: ReadonlyMap<string, ThreatProfile>;
  /** Whether whoever started it means to finish it. */
  toKill: boolean;
  ready?: FightReady | null;
  /** Who got the jump on whom before it began, when somebody did. */
  jump?: "first" | "late";
  /** What a story says it is about, by the keys everybody has in their scene. */
  plan?: PlanNow | null;
  /** Which of the player's own side does as they say. */
  mate?: string;
  /** Whoever of the player's own side they know, by the key they have in the scene. */
  known?: readonly KnownBeside[];
  learned?: Taught | null;
  /** What they picked as they got better. */
  cards?: readonly CardId[];
  /** The ripperdoc whose work is in their chest. */
  kick?: { from: string } | null;
}): SavedFight {
  const { arena, data, injury, ready, jump, plan, known = [] } = input;
  const actors = Object.values(input.state.combatants);
  const keyed = (key: string | undefined) => actors.find((c) => data[c.id]!.key === key)?.id;
  const mate = keyed(input.mate);
  const goal = plan?.goal && aboutThem(plan.goal, keyed);
  const voices = known.flatMap(({ key, as, knows }) => {
    const id = keyed(key);
    return id ? [{ id, as, knows: [...knows] }] : [];
  });
  const close = known.find((k) => k.pair && keyed(k.key));
  const player = actors.find((c) => c.isPlayer)!;
  const on = (c: Combatant) => tileOf(arena, data[c.id]!.position);
  const {
    guns: rows,
    sheet,
    rounds,
    grenades,
    items,
    ward,
    luck,
  } = pocketsOf({ ...input, sp: player.spBody });
  const { self, guns } = enlist({
    ...sheet,
    tile: on(player),
    ...(ready?.extra && { extra: ready.extra }),
    ...(ready?.sure && { sure: ready.sure }),
  });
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
          ...(plan?.loyal?.includes(data[c.id]!.key) && { loyal: true }),
          ...foughtAs(
            plan?.as?.[data[c.id]!.key] ??
              (close?.key === data[c.id]!.key ? close.as : c.id === mate ? "trigger" : undefined),
          ),
        })),
    ),
    exit: { ...exitsOf(arena), yours: true },
    deadly: input.toKill ? player.body : null,
    ...(jump && { jump }),
    ...(goal && { goal }),
    ...(plan?.waves && { waves: plan.waves }),
    ...(mate && { mate }),
    ...(keyed(plan?.after) && { after: keyed(plan?.after)! }),
    ...(close && { pair: keyed(close.key)! }),
    ...(voices.length && { voices }),
    ...(input.learned && { learned: input.learned }),
    ...(input.kick && { kick: input.kick }),
    ...(input.cards && { cards: input.cards }),
  });
  return savedOf(state, arena, {
    sp: player.spBody,
    guns: gunsOf(rows, { self, guns }),
    was: self.guns.map((g) => g.loaded),
    rounds,
    grenades,
    ...(items.length && { items }),
    luck,
    ...(ward && { ward }),
    ...(ready && { ready }),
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
  const { grenades, spare, ...rest } = structuredClone(state);
  return {
    fires: [],
    fuses: [],
    clouds: [],
    ...rest,
    grenades: typeof grenades === "number" ? { frag: grenades } : grenades,
    spare: spare && {
      ...spare,
      rounds: typeof spare.rounds === "number" ? { basic: spare.rounds } : spare.rounds,
    },
    arena: built.length ? { ...ground, cover: [...(ground.cover ?? []), ...built] } : ground,
  };
}

/** Whose row somebody in the fight is on. */
export const rowOf = (live: LiveEncounter, id: string) =>
  id === "you" ? playerOf(live)?.id : live.state.combatants[id] && id;

/** The rows, with where the fight has got to written on them. */
export function writtenOn(
  live: LiveEncounter,
  now: Skirmish,
  from: Pockets,
  day?: number,
): LiveEncounter {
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
      // Somebody a story makes more of than what they carry would.
      hpMax: Math.max(c.hpMax, id === player.id ? 0 : f.hpMax),
      woundState: woundStateFor(hp, c.hpMax, c.seriouslyWoundedThreshold),
      defeated: f.down,
    };
    data[id] = { ...data[id]!, position: centreOf(f.tile) };
    if (f.gaveUp)
      Object.assign(data[id]!, {
        exitReason: "withdrawn",
        exitCause: "morale",
        contactOutcome: "surrendered",
      });
    else if (f.gone) Object.assign(data[id]!, { exitReason: "withdrawn", exitCause: "morale" });
    else if (id !== player.id && f.down && f.beyond) data[id]!.exitReason = "dead";
  }
  combatants[player.id] = {
    ...combatants[player.id]!,
    spBody: remainingBodySp(from.sp, now.tally.struck),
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
  const snapshot = savedOf(now, ground, from);
  const salvage = day && takeHome(now, live.id, day, live.layout.arena.label);
  if (salvage && salvage.length) snapshot.salvage = salvage;
  data[player.id]!.skirmish = snapshot as unknown as Json;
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

/** Take this many out of these, in the order they are in. Less than none is some put back. */
const drawn = <T extends Stock>(list: readonly T[], used: number) => {
  let owed = used;
  return list.map((row) => {
    const took = owed < 0 ? owed : Math.min(row.n, owed);
    owed -= took;
    return { ...row, now: row.n - took };
  });
};
/** What is in the real gun, going by the one this fight has. */
export const roundsIn = (from: Pockets, now: Pick<Skirmish, "fighters">, i: number) => {
  const gun = from.guns[i]!;
  const before = gun.loaded ?? gun.magazine;
  const you = now.fighters["you"]!;
  // The same number of something else is not what was there.
  const was = gun.holds && inGun(you, i) !== gun.holds ? -1 : from.was[i]!;
  return Math.min(gun.magazine, unload(before, you.loaded[i]!, was, gun.per));
};
/** What is loose now, of each kind. Nothing says what is on the string of a bow, so an arrow that
 * came out of a box is back in it, and one that was never theirs is not. */
function looseNow(from: Pockets, now: Pick<Skirmish, "spare" | "fighters">): Rounds {
  const has: Rounds = { ...(now.spare?.rounds ?? roundsOf(from.rounds)) };
  const you = now.fighters["you"]!;
  for (const [i, { magazine, per, lent, holds }] of from.guns.entries()) {
    if (magazine || !per) continue;
    const kind = inGun(you, i);
    // One written down before this was counted lent them everything it started with.
    if (lent !== undefined || kind !== takesOf(you.guns[i]!)[0])
      has[kind] = (has[kind] ?? 0) + you.loaded[i]! * per;
    if (lent && holds) has[holds] = Math.max(0, (has[holds] ?? 0) - lent);
  }
  return has;
}
/** How many of them there are, counting whole ones. */
export const looseIn = (from: Pockets, now: Pick<Skirmish, "spare" | "fighters">) =>
  Math.floor(roundsLeft(looseNow(from, now)));
/** The grenades that went, by name. */
export const thrown = (from: Pick<Pockets, "grenades">, now: Pick<Skirmish, "grenades">) =>
  bagged(bagOf(from.grenades)).flatMap(({ id, n }) => {
    const gone = n - (now.grenades[id] ?? 0);
    return gone > 0 ? [`${grenadeOf(id).name}${gone > 1 ? ` ×${gone}` : ""}`] : [];
  });
/** How many of one thing out of their pockets have gone, for whatever does not come back. */
const goneOf = (from: Pick<Pockets, "items">, now: Pick<Skirmish, "items">, what: ItemId) => {
  const had = (from.items ?? []).filter((i) => i.what === what);
  const n = had.reduce((sum, i) => sum + i.n, 0);
  return { had, gone: n ? n - (now.items?.[what] ?? n) : 0 };
};
/** What went the same way, by name. */
export const spent = (from: Pick<Pockets, "items">, now: Pick<Skirmish, "items">) =>
  ITEM_IDS.flatMap((what) => {
    const { gone } = goneOf(from, now, what);
    return gone > 0 ? [`${itemOf(what).name}${gone > 1 ? ` ×${gone}` : ""}`] : [];
  });
/** Whether what they did at home was any help. What nothing called for is still there next time. */
export const readyUsed = (
  { ready }: Pick<Pockets, "ready">,
  now: Pick<Skirmish, "extra" | "sure">,
): FightReady | null =>
  ready &&
  ((ready.extra && now.extra !== ready.extra) || (ready.sure && now.sure?.left !== ready.sure.left))
    ? ready
    : null;
/** What there is less of, as what every row is left with. Only the rows that changed. */
export function usedUp(from: Pockets, now: Skirmish) {
  const had = roundsOf(from.rounds);
  const has = looseNow(from, now);
  const rounds = [...new Set(from.rounds.map((r) => r.kind ?? "basic"))].flatMap((kind) =>
    drawn(
      from.rounds.filter((r) => (r.kind ?? "basic") === kind),
      (had[kind] ?? 0) - Math.floor((has[kind] ?? 0) + 1e-6),
    ),
  );
  const you = now.fighters["you"]!;
  const loads: GunLoads = {};
  // There was more of all of it in the car.
  const restocked = holds(now, "in_the_trunk");
  if (!restocked)
    for (const [i, { id, holds, magazine }] of from.guns.entries())
      if (magazine && holds && inGun(you, i) !== holds) loads[id] = inGun(you, i);
  const thrown = bagged(bagOf(from.grenades)).flatMap(({ id, n }) =>
    drawn(
      from.grenades.filter((g) => (g.kind ?? "frag") === id),
      n - (now.grenades[id] ?? 0),
    ),
  );
  const grenades = restocked ? [] : thrown;
  /** Only what is gone afterwards: the rest of it is as good as new. */
  const items = ITEM_IDS.flatMap((what) => {
    const { had, gone } = goneOf(from, now, what);
    return gone > 0 ? drawn(had, gone) : [];
  });
  return {
    loaded: restocked
      ? []
      : [
          ...from.guns.flatMap((g, i) => {
            const now_ = roundsIn(from, now, i);
            // Something nothing counts the rounds in has nothing to write down.
            return g.magazine && now_ !== (g.loaded ?? g.magazine) ? [{ id: g.id, now: now_ }] : [];
          }),
          ...grenades
            .filter((g) => g.launcher && g.now !== g.n)
            .map(({ id, now }) => ({ id, now })),
        ],
    left: [
      ...(restocked ? [] : rounds),
      ...grenades.filter((g) => !g.launcher),
      ...items,
      ...(from.ward ? drawn([from.ward], now.ward === 0 ? 1 : 0) : []),
    ]
      .filter((r) => r.now !== r.n)
      .map(({ id, now }) => ({ id, now })),
    injury: now.injury !== from.injury ? now.injury : null,
    /** What Luck there is, where that is not what there was. */
    luck: from.luck !== undefined && (now.luck ?? from.luck) !== from.luck ? now.luck! : null,
    /** What is in a gun now, where that is not what was. */
    loads,
  };
}
