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
  blastArea,
  finishable,
  groundOf,
  inTheWay,
  gunIn,
  gunOf,
  moveCost,
  plans,
  plansFrom,
  reachOf,
  refusal,
  shieldsAt,
  shotOdds,
  sightLine,
  SKIRMISH,
  damageRange,
  standing,
  youIn,
  type Fighter,
  type Odds,
  type Plan,
  type Skirmish,
} from "@/engine/skirmish";
import type { LiveEncounter } from "@/features/campaign/encounterState";
import { thingAt } from "./skirmishWords";
import type { PlanView } from "./stage/planning";

/** The club off the atlas whose finish the test floor wears. */
const CLUB = "d4";
/** The board draws a saved fight. This is the room of one, with nobody in it. */
export const roomOf = (arena: Arena, cover: CoverDamage): LiveEncounter =>
  ({
    id: "skirmish",
    arena: arena.key,
    layout: snapshotBattlefield(arena),
    origin: { version: 1, source: { manifest: { scene: { locationKey: CLUB } } } },
    version: 0,
    cover,
    state: { round: 1, activeIndex: 0, status: "active", order: [], combatants: {} },
    data: {},
  }) as unknown as LiveEncounter;

export type Mode = "move" | "aim" | "throw";
export type Pointing = {
  mode: Mode;
  /** The square under the pointer, or picked with the keys. */
  tile: Tile | null;
  /** Whoever is aimed at, or being looked at. */
  person: string | null;
};
export type Shot = {
  foe: Fighter;
  odds: Odds | null;
  damage: readonly [number, number];
  /** What it would do on a good one, for the bar over their head. */
  kills: boolean;
};

/** Everybody standing, and the chance of hitting each from here with what is in hand. */
export function shots(state: Skirmish): Shot[] {
  const you = youIn(state);
  const gun = gunOf(gunIn(you));
  return standing(state, "them")
    .map((foe) => {
      const each = damageRange(gun.damage, foe.armor);
      const damage = [each[0] * gun.rounds, each[1] * gun.rounds] as const;
      return { foe, odds: shotOdds(state, you, foe), damage, kills: damage[0] >= foe.hp };
    })
    .sort((a, b) => (b.odds?.tenths ?? 0) - (a.odds?.tenths ?? 0));
}

/** What clicking on somebody would do, and what would come of it. */
export type Offer = {
  id: string;
  does: "finish" | "shoot" | null;
  odds: Odds | null;
  damage: readonly [number, number];
  why: string | null;
};
export function offerOn(state: Skirmish, id: string): Offer | null {
  const shot = shots(state).find((s) => s.foe.id === id);
  if (!shot) return null;
  const { odds, damage } = shot;
  const you = youIn(state);
  if (!refusal(state, { kind: "takedown", targetId: id }))
    return { id, does: "finish", odds, damage, why: null };
  const ground = groundOf(state.arena, state.cover);
  const why = !odds
    ? thingAt(state, inTheWay(ground, you.tile, shot.foe.tile))
    : refusal(state, { kind: "shoot", targetId: id });
  return { id, does: why ? null : "shoot", odds, damage, why };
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
  } | null;
};
export function lookAt(state: Skirmish, at: Pointing): Look {
  const you = youIn(state);
  const ground = groundOf(state.arena, state.cover);
  const field = reachOf(state, you, state.actions);
  const reached = [...field.values()].filter((r) => r.cost > 0);
  const near = reached.filter((r) => r.cost <= you.move).map((r) => r.tile);
  const far = reached.filter((r) => r.cost > you.move).map((r) => r.tile);
  const cost = at.mode === "move" && at.tile ? moveCost(state, at.tile) : null;
  const to = cost === null ? null : at.tile!;
  const next = to ? plansFrom(state, to) : plans(state);
  const shields = to ? shieldsAt(ground, to) : [];
  const target = at.mode === "aim" && at.person ? state.fighters[at.person] : null;
  const odds = target ? shotOdds(state, you, target) : null;
  const over = at.person && at.mode !== "throw" ? offerOn(state, at.person) : null;
  const seen = over?.odds ? state.fighters[over.id] : null;
  return {
    over,
    plans: next,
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
            .filter((foe) =>
              finishable(
                { ...state, fighters: { ...state.fighters, you: { ...you, tile: to } } },
                foe,
              ),
            )
            .map((foe) => foe.id),
        }
      : null,
    view: {
      near,
      far,
      quiet: at.mode !== "move",
      going: to
        ? {
            path: pathTo(field, to) ?? [you.tile, to],
            actions: cost!,
            shields,
            open: next
              .filter((p) => p.odds?.shield === "none" && p.kind !== "strike")
              .map((p) => p.id),
          }
        : null,
      plans: next,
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
        at.mode === "throw" && at.tile
          ? {
              at: at.tile,
              radius: SKIRMISH.grenade.radius,
              ok: !refusal(state, { kind: "throw", at: at.tile }),
            }
          : null,
    },
  };
}
/** Who a grenade there would catch, for the words beside it. */
export const caught = (state: Skirmish, at: Tile) => blastArea(state, at).people;
export const sameTile = (a: Tile | null, b: Tile | null) =>
  a === b || (!!a && !!b && tileKey(a) === tileKey(b));
