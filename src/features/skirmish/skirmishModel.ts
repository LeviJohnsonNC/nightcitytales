/** What the screen works out from the fight: what is offered, what it would cost, and what
 * to draw on the floor about it. No arithmetic of its own: every figure is the engine's. */
import {
  snapshotBattlefield,
  pathTo,
  tileKey,
  type Arena,
  type CoverDamage,
  type Tile,
} from "@/engine";
import {
  learnedOdds,
  aboutToGo,
  dangerAt,
  behindShield,
  behindThem,
  bite,
  choices,
  inGun,
  spotting,
  bladeOf,
  blastArea,
  caughtBy,
  finishable,
  hideRefusal,
  movedTo,
  noticing,
  roleMoveOf,
  talkOdds,
  firesIn,
  groundOf,
  inTheWay,
  itemOdds,
  itemsIn,
  gunIn,
  metal,
  grenadeOf,
  gunOf,
  metresOf,
  lobArea,
  moveCost,
  nextRound,
  plans,
  plansFrom,
  reachOf,
  refusal,
  returnRefusal,
  ridePath,
  roundOf,
  shieldsAt,
  shotOdds,
  sightLine,
  SKIRMISH,
  soak,
  sprayOf,
  strikeOdds,
  damageRange,
  thrown,
  standing,
  TOO_FAR,
  wayOf,
  waysAt,
  waysOf,
  beside,
  youIn,
  type BladeId,
  type Fighter,
  type GunId,
  type GrenadeId,
  type ItemId,
  type Odds,
  type Plan,
  type RoleWay,
  type RoundId,
  type Skirmish,
  type SkirmishAction,
  type Way,
  costOfHiding,
} from "@/engine/skirmish";
import type { LiveEncounter } from "@/features/campaign/encounterState";
import {
  askFor,
  gearRadius,
  partDose,
  type Gear,
  type GearAction,
  type GearId,
} from "./skirmishGear";
import { burningDown, rigsAt, type Rig, type RigWay } from "./roomModel";
import { FLOORS, PLACES } from "./skirmishPlaces";
import { thingAt } from "./skirmishWords";
import type { PlanView } from "./stage/planning";

const lookOf = (arena: Arena) =>
  FLOORS.map((floor) => ({ floor, look: PLACES[floor].look })).find(
    ({ floor }) => arena.key === `skirmish:${floor}`,
  )?.look;
/** The board draws a saved fight. This is the room of one, with nobody in it. */
export const roomOf = (arena: Arena, cover: CoverDamage): LiveEncounter =>
  ({
    id: "skirmish",
    arena: arena.key,
    layout: snapshotBattlefield(arena),
    origin: { version: 1, source: { manifest: { scene: { locationKey: lookOf(arena) } } } },
    version: 0,
    cover,
    state: { round: 1, activeIndex: 0, status: "active", order: [], combatants: {} },
    data: {},
  }) as unknown as LiveEncounter;

/** What the pointer is for: walking, a gun, a grenade, or something only this one has. */
export type Mode = "move" | "aim" | "throw" | "thing" | "load" | GearId;
export type Pointing = {
  mode: Mode;
  /** Where on them a shot is meant to go, or which of the things a Role can do. */
  way: Way;
  how: RoleWay | null;
  /** The square under the pointer, or picked with the keys. */
  tile: Tile | null;
  /** Whoever is aimed at, or being looked at. */
  person: string | null;
  /** Something standing about, and what would be done with it. */
  thing: string | null;
  rig: RigWay | null;
  /** Which of their grenades. */
  what: GrenadeId | null;
  /** Which of the things in their pockets. */
  item: ItemId | null;
  /** Which of their rounds. */
  round: RoundId | null;
  /** How much of their Luck goes on it. */
  luck: number;
};
/** Every kind there is to put in what they have out, and why not where not. */
export const loads = (state: Skirmish) =>
  choices(state).map((c) => ({ ...c, why: refusal(state, { kind: "reload", with: c.id }) }));
/** The one a reload would be of. */
export function inLoad(state: Skirmish, at: Pick<Pointing, "round">): RoundId | null {
  const can = loads(state).filter((c) => !c.why);
  const usual = nextRound(state);
  return (
    (can.find((c) => c.id === at.round) ?? can.find((c) => c.id === usual) ?? can[0])?.id ?? null
  );
}
/** Whatever is under the Items button that is of any use just now. */
export const handy = (state: Skirmish, items: readonly Gear[]) =>
  itemsIn(state).flatMap(({ id }) => items.find((g) => g.what === id && !g.why) ?? []);
/** One of theirs, near enough to do something about. */
export const underfoot = (state: Skirmish) =>
  state.lobs?.find((l) => !returnRefusal(state, l.id)) ?? null;
/** The one a throw would be of. */
export const inThrow = (state: Skirmish, at: Pick<Pointing, "what">): GrenadeId =>
  (at.what && state.grenades[at.what] ? at.what : thrown(state)) ?? "frag";
/** Throwing it there. */
export const throwAt = (state: Skirmish, at: Pick<Pointing, "what">, tile: Tile) =>
  ({ kind: "throw", at: tile, what: inThrow(state, at) }) as const;
export type Shot = {
  foe: Fighter;
  how: Way;
  odds: Odds | null;
  /** What each round of it does, and how many there are. */
  each: readonly [number, number];
  rounds: number;
  damage: readonly [number, number];
  /** What it would do on a good one, for the bar over their head. */
  kills: boolean;
  /** What it does to them besides hurting them, or instead of it. */
  besides: string | null;
  /** Everybody else who would have some of it. */
  also: string[];
};
/** What some of them do besides, in a word or two. */
function besidesThat(state: Skirmish, foe: Fighter, how: Way): string | null {
  const you = youIn(state);
  const { does } = gunOf(gunIn(you)!);
  const { sleeps } = roundOf(inGun(you));
  if (how === "tank") return foe.boss ? "Cracks it" : "Blows up";
  if (does === "acid") return "Eats armor";
  if (does === "scream") return "Deafens";
  if (does === "fry") return metal(foe) ? "Stops it" : gunIn(foe) ? "Jams it" : null;
  return sleeps ? (foe.hp <= foe.hpMax * sleeps ? "Sleeps" : "Reels") : null;
}

/** The way a gun is fired when nobody has said otherwise. */
export const usualWay = (state: Skirmish): Way => {
  const gun = gunIn(youIn(state));
  return gun ? waysOf(gun)[0]! : "body";
};
/** The way somebody in particular would be shot at: as asked, unless there is nothing like that
 * to hit. A shield leaves only the legs, and a machine has none. */
export function wayOn(state: Skirmish, foe: Fighter, how: Way): Way {
  const you = youIn(state);
  const gun = gunIn(you);
  const ways = gun ? waysAt(gun, foe, you.tile) : [];
  return ways.includes(how) ? how : (ways[0] ?? how);
}
/** Every way there is to go for somebody, whether or not it can be done from here, and what they
 * have on their back where it shows. A machine is only offered what there is of it. */
export function waysToTry(state: Skirmish, foe: Fighter): readonly Way[] {
  const you = youIn(state);
  const gun = gunIn(you);
  if (!gun) return [];
  const from = waysAt(gun, foe, you.tile);
  if (metal(foe)) return from;
  return [...waysOf(gun), ...(from.includes("tank") ? (["tank"] as const) : [])];
}
/** Whether it is only their shield that stops it. */
export function shielded(state: Skirmish, foe: Fighter): boolean {
  const you = youIn(state);
  return behindShield(foe, you.tile) && !!shotOdds(state, you, foe, { how: "leg" });
}
/** Shooting at one of them, one way. Null with no gun out. */
export function shotAt(state: Skirmish, foe: Fighter, how: Way, luck = 0): Shot | null {
  const you = youIn(state);
  const id = gunIn(you);
  if (!id) return null;
  const gun = gunOf(id);
  const { times } = wayOf(how);
  const { range, armor } = bite(id, inGun(you), foe, state.hidden ? SKIRMISH.hide.times : 1);
  const none = how === "tank" || !range[1];
  const [least, most] = damageRange(range, armor);
  const each = none
    ? ([0, 0] as const)
    : ([Math.max(1, Math.round(least * times)), Math.max(1, Math.round(most * times))] as const);
  const usual = how === "burst" || how === "pin" ? (gun.burst ?? gun.rounds) : gun.rounds;
  // The last few of a magazine are all there is of a burst.
  const rounds = Math.max(1, Math.min(usual, you.loaded[you.gun]! || usual));
  const more = none ? 0 : spotting(state);
  const damage = [each[0] * rounds + more, each[1] * rounds + more] as const;
  return {
    foe,
    how,
    odds: shotOdds(state, you, foe, { how, luck }),
    each,
    rounds,
    damage,
    kills: how === "tank" ? !foe.boss : damage[0] >= foe.hp,
    besides: besidesThat(state, foe, how),
    also: gun.stream
      ? sprayOf(state, you.tile, foe.tile, id).people.filter((p) => p !== foe.id && p !== "you")
      : gun.rails
        ? behindThem(state, you, foe).map((f) => f.id)
        : [],
  };
}
/** Everybody standing, and the chance of hitting each from here with what is in hand. */
export const shots = (state: Skirmish, how: Way): Shot[] =>
  standing(state, "them")
    .flatMap((foe) => shotAt(state, foe, wayOn(state, foe, how)) ?? [])
    .sort((a, b) => (b.odds?.tenths ?? 0) - (a.odds?.tenths ?? 0));

/** Going for one of them by hand, with whatever they have ready or with something else. */
export function blowAt(
  state: Skirmish,
  foe: Fighter,
  blade: BladeId | null = youIn(state).blade,
  luck = 0,
) {
  if (!blade) return null;
  const arm = state.arms?.find((a) => a.blade === blade);
  const sly = !!state.hidden;
  const odds = strikeOdds({ ...youIn(state), blade, ...arm }, foe, {
    luck,
    sly,
    sure: state.sure,
  })!;
  const [least, most] = bladeOf(blade).damage.map((n) =>
    Math.round(n * (sly ? SKIRMISH.hide.times : 1)),
  ) as [number, number];
  const more = spotting(state);
  return { odds, damage: [soak(least, foe.armor) + more, soak(most, foe.armor) + more] as const };
}
/** Whoever is near enough gone to be finished from here. */
export const nearlyGone = (state: Skirmish): Fighter | null =>
  standing(state, "them").find((f) => !refusal(state, { kind: "takedown", targetId: f.id })) ??
  null;

/** Who else, in a few words, for a shot that does not stop at one of them. */
export function alsoIn(state: Skirmish, ids: readonly string[] = []): string {
  const them = ids.filter((id) => state.fighters[id]!.side === "them").length;
  const others = ids.length - them;
  return [
    them ? `${them} more of them` : "",
    others ? `${others} who ${others > 1 ? "aren’t" : "isn’t"} fighting you` : "",
  ]
    .filter(Boolean)
    .join(" and ");
}
/** What clicking on somebody would do, and what would come of it. */
export type Offer = {
  id: string;
  does: "finish" | "shoot" | "strike" | null;
  odds: Odds | null;
  damage: readonly [number, number];
  why: string | null;
  besides?: string | null;
  also?: string[];
};
export function offerOn(state: Skirmish, id: string, as: Way = usualWay(state)): Offer | null {
  const foe = standing(state, "them").find((f) => f.id === id);
  if (!foe) return null;
  const how = wayOn(state, foe, as);
  const shot = shotAt(state, foe, how);
  const blow = shot ? null : blowAt(state, foe);
  const { odds, damage } = shot ?? blow ?? { odds: null, damage: [0, 0] as const };
  const you = youIn(state);
  if (!refusal(state, { kind: "takedown", targetId: id }))
    return { id, does: "finish", odds, damage, why: null };
  if (!shot) {
    const why = refusal(state, { kind: "strike", targetId: id });
    return { id, does: why ? null : "strike", odds, damage, why };
  }
  const ground = groundOf(state.arena, state.cover);
  const told = refusal(state, { kind: "shoot", targetId: id, how });
  const why =
    !odds && told !== TOO_FAR && !shielded(state, foe)
      ? thingAt(state, inTheWay(ground, you.tile, shot.foe.tile))
      : told;
  const { besides, also } = shot;
  return { id, does: why ? null : "shoot", odds, damage, why, besides, also };
}

/** What pressing the button, or the square, or the person, would do as things are pointed. */
export function gearAction(gear: Gear, at: Pointing): GearAction | null {
  return (
    gear.can.find((a) =>
      gear.needs === "nothing"
        ? true
        : gear.needs === "square"
          ? sameTile(("at" in a && a.at) || null, at.tile)
          : (a.kind !== "role" || !gear.ways.length || a.how === at.how) &&
            (a.targetId === undefined || a.targetId === at.person),
    ) ?? null
  );
}
/** What a piece of kit used on somebody would come to: the chance, and what it would do. */
export function gearShot(
  state: Skirmish,
  foe: Fighter,
  gear: Gear,
  how: RoleWay | null,
  luck = 0,
): {
  tenths: number;
  damage: readonly [number, number] | null;
  odds?: Odds;
  /** It goes on doing that. */
  lasts?: boolean;
} | null {
  const { cyberarm } = SKIRMISH.chrome,
    { dose } = roleMoveOf("medtech", state.rank);
  const range = (r: readonly number[], more = 0): readonly [number, number] => [
    soak(r[0]!, foe.armor),
    soak(r[1]! + more, foe.armor),
  ];
  if (gear.id === "learned" && gear.needs === "person") {
    const as = state.learned?.as;
    if (as === "trigger") {
      const odds = learnedOdds(state, foe.id);
      return (
        odds && { tenths: odds.tenths, damage: shotAt(state, foe, "body")?.damage ?? null, odds }
      );
    }
    if (as === "bruiser") {
      const { odds, damage } = blowAt(state, foe, undefined, 0)!;
      return { tenths: odds.tenths, damage, odds };
    }
    return null;
  }
  if (gear.id === "talk") {
    const odds = talkOdds(state, foe, luck);
    return { tenths: odds.tenths, damage: null, odds };
  }
  if (gear.id === "wolvers" || gear.id === "strike") {
    const { odds, damage } = blowAt(
      state,
      foe,
      gear.id === "wolvers" ? "wolvers" : undefined,
      luck,
    )!;
    return { tenths: odds.tenths, damage, odds };
  }
  if (gear.what === "popgun" || gear.what === "dart") {
    const odds = itemOdds(state, gear.what, foe, luck);
    if (!odds) return null;
    const { gun } = SKIRMISH.items[gear.what];
    const round = gear.what === "dart" ? "poison" : "basic";
    const { range, armor } = bite(gun as GunId, round, foe, state.hidden ? SKIRMISH.hide.times : 1);
    const more = round === "poison" ? 0 : spotting(state);
    const [least, most] = damageRange(range, armor);
    return {
      tenths: odds.tenths,
      damage: [least + more, most + more],
      odds,
      lasts: round === "poison",
    };
  }
  if (gear.id === "cyberarm") return { tenths: 10, damage: range(cyberarm.damage, cyberarm.into) };
  if (how === "dose") {
    const n = beside(youIn(state).tile, foe.tile) ? dose.damage : partDose(state);
    return { tenths: 10, damage: [n, n] as const };
  }
  return null;
}

const WATCHED = new WeakMap<Skirmish, Tile[]>();
/** Everywhere they could walk to that somebody would notice them on. */
function watched(state: Skirmish, reached: readonly { tile: Tile }[]): Tile[] {
  let tiles = WATCHED.get(state);
  if (!tiles) {
    tiles = reached.map((r) => r.tile).filter((t) => noticing(state, t));
    WATCHED.set(state, tiles);
  }
  return tiles;
}

/** Whatever a die is rolled for. */
export const takesLuck = ({ id, what }: Pick<Gear, "id" | "what">) =>
  id === "strike" || id === "talk" || what === "popgun" || what === "dart";
/** What is being pointed at somebody that Luck could go on, and how much of it would help. */
export function luckOn(state: Skirmish, at: Pointing, gear: Gear | null) {
  const foe = at.person ? state.fighters[at.person] : null;
  if (!foe || foe.down) return null;
  const with_ = (luck: number) =>
    at.mode === "aim"
      ? (shotAt(state, foe, wayOn(state, foe, at.way), luck)?.odds?.tenths ?? null)
      : gear && takesLuck(gear)
        ? (gearShot(state, foe, gear, null, luck)?.tenths ?? null)
        : null;
  const plain = with_(0);
  if (plain === null) return null;
  let most = 0;
  while (most < (state.luck ?? 0) && with_(most + 1)! > with_(most)!) most++;
  return { left: state.luck ?? 0, most, adds: (with_(at.luck) ?? plain) - plain };
}

export type Look = {
  /** Whoever is under the pointer. */
  over: Offer | null;
  view: PlanView;
  /** What everybody means to do, given where the player is pointing. */
  plans: Plan[];
  going: {
    tile: Tile;
    actions: number;
    cover: "none" | "half" | "full";
    finishes: string[];
    /** They would be on fire by the time they got there. */
    burns: boolean;
    /** Something is about to go up there. */
    doomed: boolean;
    /** Nobody would see them there, or somebody would. */
    hides: boolean;
    given: boolean;
  } | null;
  /** What would come of the thing under the pointer, and both of what could be done with it. */
  rig: Rig | null;
  rigs: Rig[];
};
export function lookAt(state: Skirmish, at: Pointing, gear: Gear | null = null): Look {
  const you = youIn(state);
  const ground = groundOf(state.arena, state.cover);
  const field = reachOf(state, you, state.actions);
  const there = at.mode === "move" && at.tile ? movedTo(state, at.tile) : state;
  const reached = [...field.values()].filter((r) => r.cost > 0);
  const near = reached.filter((r) => r.cost <= you.move).map((r) => r.tile);
  const far = reached.filter((r) => r.cost > you.move).map((r) => r.tile);
  const cost = at.mode === "move" && at.tile ? moveCost(state, at.tile) : null;
  const to = cost === null ? null : at.tile!;
  const next = to ? plansFrom(state, to) : plans(state);
  const shields = to ? shieldsAt(ground, to) : [];
  const target = at.mode === "aim" && at.person ? state.fighters[at.person] : null;
  const odds = target ? shotAt(state, target, wayOn(state, target, at.way))?.odds : null;
  const shooting = at.mode === "move" || at.mode === "aim";
  const over = at.person && shooting ? offerOn(state, at.person, at.way) : null;
  const square = gear?.needs === "square";
  const wide =
    at.mode === "throw"
      ? grenadeOf(inThrow(state, at)).radius
      : square
        ? gearRadius(state, gear)
        : null;
  const picked = square && gear && at.tile ? gearAction(gear, at) : null;
  const rigs =
    at.thing && (at.mode === "move" || at.mode === "thing") ? rigsAt(state, at.thing) : [];
  const rig = rigs.find((r) => r.how === at.rig) ?? rigs.find((r) => !r.why) ?? rigs[0] ?? null;
  const path = to ? (pathTo(field, to) ?? [you.tile, to]) : [];
  const seen = over?.odds && over.does !== "strike" ? state.fighters[over.id] : null;
  const held = gunIn(you);
  const on = target ?? seen;
  // Fire goes over a piece of the floor, and that is what there is to see about it.
  const spray =
    held && gunOf(held).stream && on && (target ? odds : over?.does === "shoot")
      ? sprayOf(state, you.tile, on.tile, held).tiles
      : [];
  return {
    over,
    plans: next,
    rig,
    rigs,
    going: to
      ? {
          tile: to,
          actions: cost!,
          cover: shields.some((s) => s.level === "full")
            ? "full"
            : shields.length
              ? "half"
              : "none",
          finishes: standing(state, "them")
            .filter((foe) => finishable(there, foe))
            .map((foe) => foe.id),
          burns: path.slice(1).some((t) => firesIn(state).has(tileKey(t))),
          doomed: aboutToGo(state).has(tileKey(to)),
          hides:
            !state.hidden && state.actions - cost! >= costOfHiding(state) && !hideRefusal(there),
          given: !!state.hidden && !there.hidden,
        }
      : null,
    view: {
      by: "you",
      near,
      far,
      quiet: at.mode !== "move",
      stash: state.stash,
      ghost: state.hidden?.at ?? null,
      eyes: state.hidden ? watched(state, reached) : [],
      rig: rig && {
        tiles: rig.tiles,
        pieces: rig.pieces,
        people: rig.people,
        ok: !rig.why,
        from: rig.how === "wreck" ? you.tile : null,
        dir: rig.how === "topple",
      },
      fuses: [
        ...burningDown(state),
        ...(state.lobs ?? []).map((l) => ({
          id: l.id,
          pieces: [],
          tiles: [...lobArea(state, l).values()],
          now: true,
        })),
      ],
      spray,
      caught:
        (target
          ? shotAt(state, target, wayOn(state, target, at.way))?.also
          : seen && over?.does === "shoot" && over.also) || [],
      // Where it could go: everywhere a throw could reach is most of the room, so not that.
      spots: square && !wide ? gear!.can.flatMap((a) => ("at" in a && a.at) || []) : [],
      lane:
        picked && state.who === "nomad" && at.mode === "role" ? ridePath(state, at.tile!) : null,
      spot: square && !wide ? at.tile : null,
      going: to
        ? {
            path,
            actions: cost!,
            shields,
            open: next
              .filter((p) => p.odds?.shield === "none" && p.kind !== "strike")
              .map((p) => p.id),
          }
        : null,
      plans: next,
      powered: (state.arena.environment?.props ?? []).flatMap((p) =>
        p.art === "server" && dangerAt(state, p.coverId)?.kind === "sparks" ? [p.coverId] : [],
      ),
      line: seen
        ? { ...sightLine(ground, you.tile, seen.tile), clear: over?.odds?.shield === "none" }
        : null,
      focus: at.person,
      target: target
        ? {
            id: target.id,
            clear: odds?.shield === "none",
            // Only what is really between the two of them.
            shields:
              odds && odds.shield !== "none"
                ? shieldsAt(ground, target.tile).filter((s) => s.coverId === odds.coverId)
                : [],
          }
        : null,
      blast:
        wide && at.tile
          ? {
              at: at.tile,
              radius: wide,
              ok: at.mode === "throw" ? !refusal(state, throwAt(state, at, at.tile)) : !!picked,
            }
          : null,
    },
  };
}
/** What going off there, landing there or driving through there would do, in a few words. */
export function wouldDo(state: Skirmish, at: Pointing, gear: Gear | null): string[] | null {
  const { tile, mode } = at;
  if (!tile) return null;
  const wide = gear && gearRadius(state, gear);
  if (mode === "throw" || wide) {
    const action = mode === "throw" ? throwAt(state, at, tile) : askFor(gear!, { tile });
    const why = refusal(state, action);
    if (why) return [why];
    const ids = wide
      ? blastArea(state, tile, wide).people
      : caughtBy(state, tile, inThrow(state, at));
    const on = (side: Fighter["side"]) =>
      ids.filter((id) => id !== "you" && state.fighters[id]!.side === side).length;
    const [them, others] = [on("them"), on("nobody") + on("you")];
    if (gear?.what === "flare")
      return [
        ids.includes("you") ? "Lights you up too" : "",
        them ? `Lights up ${them}` : "Lights up nobody",
      ].filter(Boolean);
    return [
      ids.includes("you") ? "Catches you too" : them ? `Catches ${them}` : "",
      others ? `Catches ${others} who ${others > 1 ? "aren’t" : "isn’t"} fighting you` : "",
    ]
      .filter(Boolean)
      .concat(ids.length ? [] : "Catches nobody");
  }
  if (gear?.needs !== "square") return null;
  const action = gearAction(gear, at);
  if (!action) return [refusal(state, askFor(gear, { tile })) ?? "Not there."];
  const near = standing(state, "them").filter((f) => metresOf(f.tile, tile) < 3).length;
  if (gear.what === "panel")
    return [refusal(state, askFor(gear, { tile })) ?? "Brace Last Stop here"];
  if (gear.what === "grapple") return ["Come down here"];
  if (mode === "boosters") return [near ? "Knocks one of them back" : "Come down here"];
  if (state.who === "tech") return ["Set it down here"];
  const lane = ridePath(state, tile) ?? [];
  const hit = lane.filter((t) =>
    standing(state, "them").some((f) => tileKey(f.tile) === tileKey(t)),
  ).length;
  return [hit ? `Goes over ${hit}` : "Goes over nobody"];
}
export const sameTile = (a: Tile | null, b: Tile | null) =>
  a === b || (!!a && !!b && tileKey(a) === tileKey(b));
