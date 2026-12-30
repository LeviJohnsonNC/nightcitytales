/** Somebody who plays a fight the way most people would: shoots at whoever they are likeliest to
 * hit, gets behind something, and goes back for whoever is on the floor. For measuring with. */
import { tilesFor } from "../../grid";
import type { RNG } from "../../types";
import {
  act,
  beside,
  bleeding,
  grenadeOf,
  gunIn,
  hideRefusal,
  movedTo,
  groundOf,
  lend,
  mateReady,
  metresOf,
  pairNeeds,
  pairWith,
  reachOf,
  refusal,
  shieldFrom,
  shotOdds,
  sees,
  talkOdds,
  standing,
  youIn,
  type MateAction,
  type Skirmish,
  type SkirmishAction,
  type SkirmishEvent,
} from "..";
import { roleMove } from "./roleBot";

/** `keeps`: how far off, in metres, they like whoever is nearest to be. `told`: they do what the
 * game says beats whoever is there, which is keeping off a flamethrower and going for the tank,
 * and getting up close to a long rifle, a shield or a machine. `role`: they use the move their
 * Role has. `plays`: they throw what they have, wait for people to come, or go at them with
 * whatever is in their hand, whenever it is a fair thing to do. */
export type Habits = {
  role?: boolean;
  plays?: "blast" | "far" | "close" | "unseen" | "talk";
  pairs?: boolean;
  saves?: boolean;
  keeps?: readonly [number, number];
  told?: boolean;
};
const TOLD: Record<string, readonly [number, number]> = {
  burner: [11, 40],
  sniper: [0, 5],
  shield: [0, 5],
  drone: [0, 9],
};
const OPEN = { none: 2.2, half: 0.9, full: 0.2 };

/** How far from where they would like to be that is. */
function amiss(s: Skirmish, tile: Skirmish["door"], { keeps, told }: Habits) {
  const past = ([least, most]: readonly [number, number], metres: number) =>
    Math.max(0, least - metres, metres - most) * 0.6;
  const all = standing(s, "them").map((f) => ({ at: TOLD[f.role], off: metresOf(f.tile, tile) }));
  return (
    (keeps && all.length ? past(keeps, Math.min(...all.map((f) => f.off))) : 0) +
    (told ? all.reduce((n, f) => n + (f.at ? past(f.at, f.off) : 0), 0) : 0)
  );
}
/** What standing somewhere is worth: a shot at somebody from it, and how few have one back. */
function worth(s: Skirmish, tile: Skirmish["door"], how: Habits) {
  const you = { ...youIn(s), tile };
  const ground = groundOf(s.arena, s.cover);
  const foes = standing(s, "them");
  const shot = Math.max(0, ...foes.map((f) => shotOdds(s, you, f)?.tenths ?? 0));
  const open = foes.reduce(
    (n, f) => n + (sees(ground, f.tile, tile) ? OPEN[shieldFrom(ground, tile, f.tile).level] : 0),
    0,
  );
  const near = Math.min(
    ...foes.map((f) => Math.hypot(f.tile.col - tile.col, f.tile.row - tile.row)),
  );
  const off = amiss(s, tile, how);
  return shot * 0.9 - open - (shot ? 0 : near * 0.35) - off;
}
export function sensible(
  s: Skirmish,
  { pairs = true, saves = true, ...how }: Habits = {},
): SkirmishAction {
  const can = (a: SkirmishAction) => !refusal(s, a);
  const you = youIn(s);
  const foes = standing(s, "them");
  const [hurt] = saves ? bleeding(s) : [];
  if (hurt) {
    const help = { kind: "help", targetId: hurt.id } as const;
    if (can(help)) return help;
    // Beside them already, and too late in the turn for it: stay there.
    if (!beside(you.tile, hurt.tile)) {
      const near = [...reachOf(s, you, 6).values()]
        .filter((r) => beside(r.tile, hurt.tile))
        .sort((a, b) => a.cost - b.cost)[0];
      const field = reachOf(s, you, s.actions);
      const on = [...field.values()]
        .filter((r) => r.cost)
        .sort(
          (a, b) =>
            Math.hypot(a.tile.col - hurt.tile.col, a.tile.row - hurt.tile.row) -
              Math.hypot(b.tile.col - hurt.tile.col, b.tile.row - hurt.tile.row) || a.cost - b.cost,
        )
        .find((r) => !near || beside(r.tile, hurt.tile) || r.cost <= you.move);
      if (near && on && can({ kind: "move", to: on.tile })) return { kind: "move", to: on.tile };
    }
  }
  for (const f of foes)
    if (can({ kind: "takedown", targetId: f.id })) return { kind: "takedown", targetId: f.id };
  const friend = pairs ? pairWith(s) : null;
  if (friend) {
    if (!pairNeeds(friend.role)) {
      const poorly = you.hp < you.hpMax * 0.6;
      if (poorly && can({ kind: "pair" })) return { kind: "pair" };
    } else {
      const best = foes
        .map((f) => ({ f, odds: shotOdds(s, you, f)?.tenths ?? 0 }))
        .filter(({ f, odds }) => odds >= 5 && f.hp > 8 && can({ kind: "pair", targetId: f.id }))
        .sort((a, b) => b.f.hp - a.f.hp)[0];
      if (best) return { kind: "pair", targetId: best.f.id };
    }
  }
  const own = how.role && !s.lent && roleMove(s);
  if (own) return own;
  const mine = how.plays && !s.lent && playing(s, how.plays, how);
  if (mine) return mine;
  if (s.learned) {
    const how = s.learned.as;
    if (how === "sawbones") {
      if (you.hp < you.hpMax * 0.6 && can({ kind: "learned" })) return { kind: "learned" };
    } else {
      const worth = foes
        .filter((f) => can({ kind: "learned", targetId: f.id }) && f.hp > 8)
        .filter((f) =>
          how === "bruiser"
            ? s.actions === 1
            : how !== "trigger" || (shotOdds(s, you, f)?.tenths ?? 0) <= 7,
        )
        .sort((a, b) => b.hp - a.hp)[0];
      if (worth) return { kind: "learned", targetId: worth.id };
    }
  }
  if (how.told)
    for (const f of foes) {
      const tank = { kind: "shoot", targetId: f.id, how: "tank" } as const;
      if (can(tank)) return tank;
    }
  const go = (least: number): SkirmishAction | null => {
    if (s.moved || s.actions < 1) return null;
    const here = worth(s, you.tile, how);
    const to = [...reachOf(s, you, 1).values()]
      .filter((r) => r.cost)
      .map((r) => ({ to: r.tile, score: worth(s, r.tile, how) - r.cost * 0.03 }))
      .sort((a, b) => b.score - a.score)[0];
    const move = to && ({ kind: "move", to: to.to } as const);
    return move && to.score > here + least && can(move) ? move : null;
  };
  // Where to be comes before what to do from there.
  const there = amiss(s, you.tile, how) > 1 && go(1);
  if (there) return there;
  const gun = gunIn(you);
  const shots = foes
    .flatMap((f) => {
      const a = { kind: "shoot", targetId: f.id } as const;
      const odds = gun && can(a) ? shotOdds(s, you, f) : null;
      return odds ? [{ a, score: odds.tenths + (f.hp < 12 ? 1.5 : 0), tenths: odds.tenths }] : [];
    })
    .sort((a, b) => b.score - a.score);
  if (shots[0] && shots[0].tenths >= (s.moved ? 2 : 5)) return shots[0].a;
  if (gun && !you.loaded[you.gun] && can({ kind: "reload" })) return { kind: "reload" };
  const better = go(0.3);
  if (better) return better;
  if (shots[0]) return shots[0].a;
  for (const f of foes)
    if (can({ kind: "strike", targetId: f.id })) return { kind: "strike", targetId: f.id };
  return s.actions > 0 && !you.hunkered && !s.lent ? { kind: "hunker" } : { kind: "end" };
}
/** What somebody who plays that way would do now, if now is the time for it. */
function playing(
  s: Skirmish,
  way: NonNullable<Habits["plays"]>,
  how: Habits,
): SkirmishAction | null {
  const [you, foes] = [youIn(s), standing(s, "them")];
  const can = (a: SkirmishAction) => !refusal(s, a);
  if (way === "talk") {
    const by = foes
      .filter((f) => can({ kind: "talk", targetId: f.id }) && talkOdds(s, f).tenths >= 5)
      .sort((a, b) => b.hp - a.hp)[0];
    return by ? { kind: "talk", targetId: by.id } : null;
  }
  if (way === "close") {
    // By hand from the start, for whoever clears a room that way.
    if (
      s.cards?.includes("one_after_another") &&
      s.special &&
      you.gun >= 0 &&
      can({ kind: "swap" })
    )
      return { kind: "swap" };
    const by = foes
      .filter((f) => can({ kind: "strike", targetId: f.id }))
      .sort((a, b) => a.hp - b.hp)[0];
    if (by) return { kind: "strike", targetId: by.id };
    const near = Math.min(...foes.map((f) => metresOf(f.tile, you.tile)));
    const to = [...reachOf(s, you, 1).values()]
      .filter((r) => r.cost)
      .map((r) => ({ tile: r.tile, off: Math.min(...foes.map((f) => metresOf(f.tile, r.tile))) }))
      .sort((a, b) => a.off - b.off || worth(s, b.tile, how) - worth(s, a.tile, how))[0];
    const move = to && ({ kind: "move", to: to.tile } as const);
    return move && near < 16 && to.off < near && can(move) ? move : null;
  }
  if (way === "unseen") {
    if (can({ kind: "hide" })) return { kind: "hide" };
    if (s.hidden || s.moved || s.actions > 1) return null;
    const to = [...reachOf(s, you, s.actions).values()]
      .filter((r) => r.cost && !hideRefusal(movedTo(s, r.tile)))
      .sort((a, b) => a.cost - b.cost)[0];
    return to && can({ kind: "move", to: to.tile }) ? { kind: "move", to: to.tile } : null;
  }
  if (way === "blast") {
    if (!s.grenades.frag) return null;
    const { radius } = grenadeOf("frag");
    const caught = (at: Skirmish["door"]) =>
      foes.filter((f) => metresOf(f.tile, at) <= radius).length;
    const spots = tilesFor(s.arena)
      .filter(
        (at) => (metresOf(at, you.tile) > radius || s.cards?.includes("stand_clear")) && caught(at),
      )
      .sort((a, b) => caught(b) - caught(a));
    const at = spots.find((to) => can({ kind: "throw", at: to, what: "frag" }));
    return at ? { kind: "throw", at, what: "frag" } : null;
  }
  // Nothing worth a shot from here, and somebody is going to come.
  const best = Math.max(0, ...foes.map((f) => shotOdds(s, you, f)?.tenths ?? 0));
  return best < 5 && can({ kind: "watch" }) ? { kind: "watch" } : null;
}
/** All of it, from here to the end, with everything that happened. */
export function playedOut(start: Skirmish, rng: RNG, habits: Habits = {}, rounds = 40) {
  let s = start;
  const all: SkirmishEvent[] = [];
  const step = (a: SkirmishAction) => {
    const { state, events } = act(s, a, rng);
    s = state;
    all.push(...events);
  };
  while (!s.outcome && s.round < rounds) {
    for (let n = 0; n < 9 && !s.outcome && s.actions > 0; n++) {
      const a = sensible(s, habits);
      if (a.kind === "end") break;
      step(a);
    }
    for (let n = 0; n < 5 && !s.outcome && mateReady(s); n++) {
      const does = sensible(lend(s), habits);
      if (does.kind === "end" || refusal(s, { kind: "mate", does: does as MateAction })) break;
      step({ kind: "mate", does: does as MateAction });
    }
    if (!s.outcome) step({ kind: "end" });
  }
  return { state: s, events: all };
}
