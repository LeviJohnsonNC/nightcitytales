/** What the player's chrome does, and the one thing only somebody of their Role can. */
import type { CoverPiece } from "../battlefield";
import { centreOf, pathTo, tileKey, tilesFor, type Tile } from "../grid";
import { isPuppet } from "./bosses";
import { CARDS, firstTime, byCard, holds } from "./cards";
import { goFor, whips } from "./fight";
import { groundOf, lobs, sees, shieldFrom } from "./ground";
import { load, nextRound, refill } from "./rounds";
import { beside, metresOf, shotOdds, soak } from "./odds";
import { singe } from "./room";
import { chromeOf, gunOf, SKIRMISH, type ChromeId } from "./rules";
import { away, gunIn, made, person, type Turn } from "./turn";
import type { Fighter, Skirmish, SkirmishAction } from "./types";
import { costNow, flies, ownMove, reachOf, standing, walkTo, youIn } from "./who";

type Chrome = Extract<SkirmishAction, { kind: "chrome" }>;
type Role = Extract<SkirmishAction, { kind: "role" }>;
const { chrome: C } = SKIRMISH;
const SPENT = "It needs time to cool down.";
export const LOCKED = "They've locked you out of it this turn.";

export const foeAt = (state: Skirmish, id: string | undefined): Fighter | null => {
  const f = id ? state.fighters[id] : undefined;
  return f && !f.down && f.side === "them" ? f : null;
};
const inView = (state: Skirmish, f: Fighter) =>
  sees(groundOf(state.arena, state.cover), youIn(state).tile, f.tile);
export const foesInView = (state: Skirmish) =>
  standing(state, "them").filter((f) => inView(state, f));
export const heardBy = (state: Skirmish) =>
  standing(state, "them").filter(
    (f) => metresOf(youIn(state).tile, f.tile) <= ownMove(state, "rockerboy").metres,
  );

/** Every square beside somebody that so many squares of running would reach, and the way
 * there. */
export function lungeTo(
  state: Skirmish,
  foe: Fighter,
  squares: number = C.wolvers.squares,
): Tile[] | null {
  const you = youIn(state);
  if (beside(you.tile, foe.tile)) return [you.tile];
  const field = reachOf(state, { ...you, move: squares }, 1);
  const at = [...field.values()]
    .filter((r) => beside(r.tile, foe.tile))
    .sort((a, b) => a.cost - b.cost)[0];
  return at ? pathTo(field, at.tile) : null;
}
/** Whether somebody could come down there: anywhere open with no wall in the way. */
export const landsOn = (state: Skirmish, at: Tile, metres: number) => {
  const ground = groundOf(state.arena, state.cover);
  const you = youIn(state);
  return (
    metresOf(you.tile, at) <= metres &&
    !ground.blocked.has(tileKey(at)) &&
    !state.order.some((id) => {
      const f = state.fighters[id]!;
      return !f.down && tileKey(f.tile) === tileKey(at);
    }) &&
    at.col >= 0 &&
    at.row >= 0 &&
    at.col < state.arena.extent.width / 2 &&
    at.row < state.arena.extent.height / 2 &&
    lobs(ground, you.tile, at)
  );
};
const leaps = (state: Skirmish, at: Tile) => landsOn(state, at, C.boosters.metres);
export const leapSpots = (state: Skirmish) => tilesFor(state.arena).filter((t) => leaps(state, t));
/** Where a turret can be set down. */
export const turretSpots = (state: Skirmish) => {
  const you = youIn(state);
  return [...reachOf(state, { ...you, move: ownMove(state, "tech").squares }, 1).values()]
    .filter((r) => r.cost > 0)
    .map((r) => r.tile);
};

/** Which piece it is: the one asked for, or the first of what they have. */
export const pieceOf = (state: Skirmish, action: Chrome): ChromeId | null =>
  state.fitted.find((id) => id === (action.piece ?? state.fitted[0])) ?? null;
export function chromeRefusal(state: Skirmish, action: Chrome): string | null {
  const chrome = pieceOf(state, action);
  if (!chrome) return "You have nothing like that in you.";
  if (!state.chrome[chrome]) return SPENT;
  if (state.locked) return LOCKED;
  if (state.actions < chromeOf(chrome).cost) return "No actions left.";
  const foe = foeAt(state, action.targetId);
  switch (chrome) {
    case "sandevistan":
      return null;
    case "reflex":
      return youIn(state).dodging ? "Already moving." : null;
    case "wolvers":
      if (!foe) return "Pick somebody.";
      return lungeTo(state, foe) ? null : "Too far to reach them.";
    case "cyberarm":
      if (!foe) return "Pick somebody.";
      return beside(youIn(state).tile, foe.tile) ? null : "You have to be beside them.";
    case "boosters":
      if (!action.at) return "Pick a square.";
      return leaps(state, action.at) ? null : "You can't come down there.";
  }
}
export function doChrome(turn: Turn, action: Chrome) {
  const { state, you } = turn;
  const chrome = pieceOf(state, action)!;
  turn.spend(chromeOf(chrome).cost);
  state.chrome = { ...state.chrome, [chrome]: state.chrome[chrome]! - 1 };
  const foe = foeAt(state, action.targetId)!;
  switch (chrome) {
    case "sandevistan":
      state.boosted = true;
      state.actions += C.sandevistan.actions;
      if (you.pinnedBy) turn.free(you.pinnedBy);
      turn.say({ type: "boost", id: you.id });
      break;
    case "reflex":
      you.dodging = true;
      if (you.pinnedBy) turn.free(you.pinnedBy);
      turn.say({ type: "dodge", id: you.id });
      break;
    case "wolvers": {
      const path = lungeTo(state, foe)!;
      you.tile = path.at(-1)!;
      if (path.length > 1) state.moved = true;
      turn.say({ type: "lunge", id: you.id, targetId: foe.id, path });
      singe(turn, you, path.slice(1));
      turn.strike(you, foe, "wolvers");
      turn.seen(null);
      break;
    }
    case "boosters": {
      const [from, to] = [you.tile, action.at!];
      you.tile = to;
      state.moved = true;
      if (you.pinnedBy) turn.free(you.pinnedBy);
      turn.say({ type: "leap", id: you.id, from, to });
      const under = standing(state, "them").find((f) => beside(f.tile, to));
      if (under) turn.stagger(under, to, false);
      break;
    }
    case "cyberarm":
      hurl(turn, foe);
  }
}
/** Straight away from the player, until something stops them. */
function hurl(turn: Turn, foe: Fighter) {
  const { state, you } = turn;
  const { cyberarm } = C;
  const [dx, dy] = away(you.tile, foe.tile);
  const path = [foe.tile];
  const cover: { id: string; destroyed: boolean }[] = [];
  let into: "wall" | "cover" | "person" | null = null;
  let hit: Fighter | null = null;
  for (let i = 0; i < cyberarm.squares && !into; i++) {
    const last = path.at(-1)!;
    const next = { col: last.col + dx, row: last.row + dy };
    hit = turn.at(next);
    if (hit) into = "person";
    else if (turn.floor(next)) path.push(next);
    else {
      const piece = turn.piece(next);
      const broken = piece && turn.breakCover(piece.id, SKIRMISH.grenade.cover, you);
      into = broken ? "cover" : "wall";
      if (broken) cover.push(broken);
      // Through it, and down on the far side of where it was.
      if (broken?.destroyed && turn.open(next)) path.push(next);
    }
  }
  foe.tile = path.at(-1)!;
  const hard = turn.between(cyberarm.damage) + (into ? cyberarm.into : 0);
  const damage = soak(hard, foe.armor);
  turn.hurt(foe, damage, you);
  let other = null;
  if (hit) {
    const felt = soak(turn.between(cyberarm.damage), hit.armor);
    turn.hurt(hit, felt, you);
    other = { id: hit.id, damage: felt, hp: hit.hp };
  }
  turn.say({
    type: "hurl",
    id: you.id,
    targetId: foe.id,
    path,
    into,
    cover,
    damage,
    hp: foe.hp,
    other,
  });
  for (const f of [foe, ...(hit ? [hit] : [])]) {
    turn.settleDown(f, you);
    turn.stagger(f, you.tile, false);
  }
}

export function roleRefusal(state: Skirmish, action: Role): string | null {
  if (state.special < 1)
    return ownMove(state, state.who).uses > 1
      ? "You have nothing left for that."
      : "You only get to do that once.";
  if (state.locked) return LOCKED;
  const cost = action.how === "patch" && holds(state, "no_hands") ? 0 : costNow(state);
  if (state.actions < cost) return cost > 1 ? "That takes your whole turn." : "No actions left.";
  const you = youIn(state);
  const foe = foeAt(state, action.targetId);
  switch (state.who) {
    case "solo":
      if (byHandNow(state)) return nextByHand(state, []) ? null : "Too far to reach any of them.";
      if (!gunIn(you)) return "Get a gun out first.";
      if (gunOf(gunIn(you)!).stream || gunOf(gunIn(you)!).does) return "Not with this.";
      if (you.loaded[you.gun]! < 1) return "Empty. Reload first.";
      return foesInView(state).some((f) => shotOdds(state, you, f)) ? null : "Nobody in sight.";
    case "netrunner": {
      if (!foe) return "Pick somebody.";
      const how = action.how;
      if (how !== "jam" && how !== "blind" && how !== "turn") return "Pick what to do to them.";
      if (how === "jam" && !foe.guns.length) return "They have no gun to jam.";
      const hack = ownMove(state, "netrunner");
      if (how === "turn" && foe.boss) return "There is no getting hold of this one.";
      if (state.special < hack[how].uses) return "Not enough left for that.";
      if (metresOf(you.tile, foe.tile) > hack.metres) return "Too far to reach them.";
      if (!inView(state, foe)) return "You have to see them.";
      return how === "turn" && standing(state, "them").length < 2
        ? "There is nobody left for them to turn on."
        : null;
    }
    case "tech":
      if (!action.at) return "Pick a square.";
      return turretSpots(state).some((t) => tileKey(t) === tileKey(action.at!))
        ? null
        : "Too far to set it down.";
    case "medtech":
      if (action.how === "dose") {
        if (!foe) return "Pick somebody.";
        if (flies(foe)) return "There's no vein in it.";
        if (beside(you.tile, foe.tile)) return null;
        if (!holds(state, "from_over_here")) return "You have to be beside them.";
        if (metresOf(you.tile, foe.tile) > CARDS.from_over_here.metres) return "Too far for that.";
        return inView(state, foe) ? null : "You have to see them.";
      }
      return you.hp < you.hpMax ? null : "You're not hurt.";
    case "rockerboy":
      // Walls and furniture do not stop it. That is the point of it.
      return heardBy(state).length ? null : "Nobody near enough to hear it.";
    case "media":
      return state.lit ? "You're already live." : null;
    case "lawman":
      return null;
    case "exec":
      if (!foe) return "Pick somebody.";
      if (flies(foe)) return "It has no bank account.";
      if (foe.boss || isPuppet(foe)) return "This one is not for sale.";
      if (foe.loyal) return "This one laughs. There isn't enough money.";
      if (foe.hp < foe.hpMax && !ownMove(state, "exec").hurt)
        return "You've hurt them. It's personal now.";
      return inView(state, foe) ? null : "They have to see you.";
    case "fixer":
      if (!state.stash || !beside(you.tile, state.stash)) return "It's hidden across the room.";
      if (!action.at) return "Pick where it lands.";
      if (metresOf(you.tile, action.at) > ownMove(state, "fixer").range) return "Too far.";
      return lobs(groundOf(state.arena, state.cover), you.tile, action.at)
        ? null
        : "There's a wall in the way.";
    case "nomad":
      if (!action.at) return "Pick where it stops.";
      if (upstairs(state)) return "Not up here.";
      return ridePath(state, action.at)
        ? inItsWay(state, action.at) && !getsOut(state, action.at)
          ? "You're standing in the way."
          : null
        : "It can't get there.";
  }
}
/** Whether the player is standing where it comes through. */
export const inItsWay = (state: Skirmish, at: Tile): boolean =>
  !!ridePath(state, at)?.some((t) => tileKey(t) === tileKey(youIn(state).tile));
/** Whether it goes right by them, near enough to get in. */
export const inReach = (state: Skirmish, at: Tile): boolean =>
  !!ridePath(state, at)?.some(
    (t) => tileKey(t) === tileKey(youIn(state).tile) || beside(t, youIn(state).tile),
  );
/** Where somebody who got into it gets out: right beside where it stops, on the side the fewest
 * of them have a clear shot at. Nobody else can. */
export function getsOut(state: Skirmish, at: Tile): Tile | null {
  if (!holds(state, "get_in")) return null;
  const ground = groundOf(state.arena, state.cover);
  const crossed = new Set(ridePath(state, at)?.map(tileKey));
  const taken = new Set(
    state.order.flatMap((id) => {
      const f = state.fighters[id]!;
      return f.down || f.id === "you" ? [] : [tileKey(f.tile)];
    }),
  );
  const { width, height } = state.arena.extent;
  // The two squares it is left standing on are between the player and whoever is past them.
  const car = [at, { col: at.col + 1, row: at.row }];
  const open = (t: Tile) =>
    standing(state, "them").filter(
      (f) =>
        sees(ground, t, f.tile) &&
        shieldFrom(ground, t, f.tile).level === "none" &&
        Math.sign(f.tile.row - at.row) !== Math.sign(at.row - t.row),
    ).length;
  return (
    [-1, 1]
      .flatMap((side) => car.map((c) => ({ col: c.col, row: c.row + side })))
      .filter(
        (t) =>
          t.row >= 0 &&
          t.row < height / 2 &&
          t.col < width / 2 &&
          !crossed.has(tileKey(t)) &&
          !taken.has(tileKey(t)) &&
          !ground.blocked.has(tileKey(t)),
      )
      .sort((a, b) => open(a) - open(b))[0] ?? null
  );
}
/** Somewhere no car is getting to. */
const upstairs = (state: Skirmish) => state.arena.environment?.outdoors?.ground === "rooftop";
/** Everything it drives over: in through the near wall, along one row, to where it stops. */
export function ridePath(state: Skirmish, at: Tile): Tile[] | null {
  const wide = state.arena.extent.width / 2;
  // It needs room behind it, and somewhere to come from.
  if (at.col < 1 || at.col > wide - 4 || at.row < 1 || at.row > state.arena.extent.height / 2 - 2)
    return null;
  const { blocked, shields } = groundOf(state.arena, state.cover);
  const path = Array.from({ length: wide - 1 - at.col }, (_, i) => ({
    col: wide - 2 - i,
    row: at.row,
  }));
  // Furniture gives way. A wall does not.
  return path.some((t) => blocked.has(tileKey(t)) && !shields.get(tileKey(t))?.coverId)
    ? null
    : path;
}

export function doRole(turn: Turn, action: Role) {
  const { state, you } = turn;
  const handsFree = action.how === "patch" && holds(state, "no_hands");
  if (handsFree) byCard(turn, "no_hands");
  else turn.spend(costNow(state));
  const foe = foeAt(state, action.targetId)!;
  const spend = (n = 1) => (state.special -= n);
  switch (state.who) {
    case "solo": {
      if (byHandNow(state)) {
        oneAfterAnother(turn);
        spend();
        break;
      }
      const all = foesInView(state)
        .map((f) => ({ f, odds: shotOdds(state, you, f) }))
        .filter((x) => x.odds)
        .sort((a, b) => b.odds!.tenths - a.odds!.tenths)
        .slice(0, you.loaded[you.gun]!);
      turn.say({ type: "volley", id: you.id, targets: all.map(({ f }) => f.id) });
      for (const { f } of all) if (!f.down) turn.fire(you, f, { volley: true });
      state.shots++;
      const kind = all.some(({ f }) => f.down) && holds(state, "never_empty") && nextRound(state);
      if (kind && !state.outcome && refill(state, kind) > 0) {
        byCard(turn, "never_empty");
        load(state, kind);
        turn.say({ type: "reload", id: you.id, ...(kind !== "basic" && { round: kind }) });
      }
      spend();
      break;
    }
    case "netrunner": {
      const how = action.how as "jam" | "blind" | "turn";
      spend(ownMove(state, "netrunner")[how].uses);
      turn.say({ type: "hack", id: you.id, targetId: foe.id, how });
      const also = how === "turn" ? null : catchesIt(state, foe, how);
      const shot =
        how === "jam" && holds(state, "in_their_hands") && !state.done?.includes("in_their_hands");
      if (shot) firstTime(turn, "in_their_hands", foe.id);
      if (shot) goesOff(turn, foe);
      turn.trouble(foe, how === "jam" ? "jammed" : how === "turn" ? "turned" : "blind");
      if (also) {
        firstTime(turn, "it_spreads", also.id);
        turn.trouble(also, how === "jam" ? "jammed" : "blind");
      }
      break;
    }
    case "tech": {
      const nth = state.order.filter((id) => state.fighters[id]!.role === "turret").length;
      const turret = made("turret", nth ? `turret_${nth + 1}` : "turret", action.at!, "you");
      const { hp, armor, skill } = ownMove(state, "tech").turret;
      turn.join({ ...turret, hp, hpMax: hp, armor, skill });
      turn.say({ type: "deploy", id: you.id, made: turret.id, at: action.at! });
      spend();
      if (holds(state, "ugly_thing")) {
        state.loud = state.round;
        byCard(turn, "ugly_thing", turret.id);
      }
      break;
    }
    case "medtech":
      spend();
      if (action.how === "dose") {
        const far = !beside(you.tile, foe.tile);
        const { share } = CARDS.from_over_here;
        const damage = Math.round(ownMove(state, "medtech").dose.damage * (far ? share : 1));
        if (far) byCard(turn, "from_over_here");
        turn.hurt(foe, damage, you);
        turn.say({
          type: "dose",
          ...{ id: you.id, targetId: foe.id, damage, hp: foe.hp },
          ...(far && { far: true as const }),
        });
        turn.settleDown(foe, you);
        turn.stagger(foe, you.tile, false);
      } else {
        const more = state.traits?.includes("heals") ? SKIRMISH.traits.heals : 1;
        const { heals } = ownMove(state, "medtech").patch;
        const healed = Math.min(Math.round(heals * more), you.hpMax - you.hp);
        you.hp += healed;
        turn.say({ type: "patch", id: you.id, healed, hp: you.hp });
      }
      break;
    case "rockerboy":
      noise(turn);
      spend();
      break;
    case "media":
      spend();
      state.lit = ownMove(state, "media").rounds;
      turn.say({ type: "live", id: you.id });
      if (holds(state, "not_on_camera") && !state.done?.includes("not_on_camera")) state.shy = true;
      break;
    case "lawman": {
      spend();
      const { officers: many, officer } = ownMove(state, "lawman");
      const { hp, armor, skill } = officer;
      const been = state.order.filter((id) => state.fighters[id]!.role === "officer").length;
      const back = !!behind(turn);
      const officers = Array.from({ length: many }, (_, i) => {
        const at = behind(turn) ?? turn.near(state.street)[0]!;
        const one = person(i % 2 ? "reyes" : "boyd", `officer_${been + i + 1}`, at, "you");
        turn.join({ ...one, hp, hpMax: hp, armor, skill });
        return { id: one.id, at };
      });
      if (back) byCard(turn, "round_the_back");
      turn.say({ type: "backup", id: you.id, officers, ...(back && { back: true as const }) });
      break;
    }
    case "exec": {
      spend();
      state.paid = state.round;
      const field = walkTo(state, foe.tile);
      const path = pathTo(field, state.door) ?? [foe.tile];
      const earned = holds(state, "notice_period") && onTheWayOut(turn, foe);
      foe.down = foe.gone = true;
      turn.say({ type: "paid", id: you.id, targetId: foe.id, path, ...(earned && { earned }) });
      turn.free(foe.id);
      if (holds(state, "they_talk")) {
        state.tip = { label: "They told you where", tenths: 10, left: 1 };
        firstTime(turn, "they_talk", foe.id);
      }
      turn.check();
      break;
    }
    case "nomad":
      spend();
      ride(turn, action.at!);
  }
}
/** The round that was in it, where they were holding it. */
function goesOff(turn: Turn, foe: Fighter) {
  const [least, most] = CARDS.in_their_hands.damage as [number, number];
  const damage = soak(turn.between([least, most]), foe.armor);
  turn.hurt(foe, damage, turn.you);
  turn.say({ type: "burst", id: foe.id, damage, hp: foe.hp });
  turn.settleDown(foe, turn.you);
}
/** Whoever is near enough to somebody to get what is done to them as well. */
export function catchesIt(state: Skirmish, foe: Fighter, how: "jam" | "blind"): Fighter | null {
  if (!holds(state, "it_spreads") || state.done?.includes("it_spreads")) return null;
  const off = (f: Fighter) => metresOf(f.tile, foe.tile);
  return (
    standing(state, "them")
      .filter((f) => f !== foe && off(f) <= CARDS.it_spreads.metres)
      .filter((f) => (how === "jam" ? f.guns.length > 0 && !f.trouble : !f.dazed))
      .sort((a, b) => off(a) - off(b))[0] ?? null
  );
}
/** Somewhere open on the far side of whoever is furthest off, for a Lawman whose people know the
 * way round. */
function behind(turn: Turn): Tile | null {
  const { state, you } = turn;
  if (!holds(state, "round_the_back")) return null;
  const [last] = standing(state, "them").sort(
    (a, b) => metresOf(b.tile, you.tile) - metresOf(a.tile, you.tile),
  );
  if (!last) return null;
  const far = metresOf(last.tile, you.tile);
  const walk = walkTo(state, last.tile);
  const clear = (t: Tile) => Math.min(...standing(state, "them").map((f) => metresOf(t, f.tile)));
  // Not on top of anybody, where there is the room not to be.
  return (
    turn
      .near(last.tile)
      .filter((t) => metresOf(t, you.tile) > far && walk.has(tileKey(t)))
      .sort((a, b) => Math.abs(clear(a) - BACK) - Math.abs(clear(b) - BACK))[0] ?? null
  );
}
/** How many metres off they would like to be from the nearest of them. */
const BACK = 5;
/** One at whichever of the others is nearest to them. They have been paid. */
function onTheWayOut(turn: Turn, foe: Fighter): boolean {
  const { state } = turn;
  const gun = foe.trouble ? null : gunIn(foe);
  if (!gun || gunOf(gun).stream) return false;
  const next = standing(state, "them")
    .filter((f) => f !== foe)
    .filter((f) => shotOdds(state, foe, f, { reaction: true }))
    .sort((a, b) => metresOf(a.tile, foe.tile) - metresOf(b.tile, foe.tile))[0];
  if (!next) return false;
  turn.say({ type: "offer", id: turn.you.id, targetId: foe.id });
  byCard(turn, "notice_period", foe.id);
  turn.fire(foe, next, { reaction: true });
  return true;
}
/** Whether a Solo would be doing it with what is in their other hand. */
export const byHandNow = (state: Skirmish): boolean =>
  state.who === "solo" &&
  holds(state, "one_after_another") &&
  !gunIn(youIn(state)) &&
  !!youIn(state).blade;
/** Whoever is nearest of the ones they have not been to yet, if they could get there. */
function nextByHand(state: Skirmish, been: readonly string[]): Fighter | null {
  const you = youIn(state);
  return (
    standing(state, "them")
      .filter((f) => !been.includes(f.id) && !flies(f))
      .sort((a, b) => metresOf(a.tile, you.tile) - metresOf(b.tile, you.tile))
      .find((f) => whips(state, you.blade!, f) || lungeTo(state, f, SKIRMISH.strike.squares)) ??
    null
  );
}
function oneAfterAnother(turn: Turn) {
  const { state, you } = turn;
  firstTime(turn, "one_after_another");
  const been: string[] = [];
  for (let f = nextByHand(state, been); f; f = nextByHand(state, been)) {
    been.push(f.id);
    goFor(turn, f);
    if (you.down || you.staggered || state.outcome) return;
  }
}
/** Everybody near enough is shoved to where there is nothing between them and the player. */
function noise(turn: Turn) {
  const { state, you } = turn;
  const { squares, damage } = ownMove(state, "rockerboy");
  const row = holds(state, "front_row") ? frontRow(state).map((f) => f.id) : [];
  const hit = heardBy(state).map((f) => {
    const ground = groundOf(state.arena, state.cover);
    const from = f.tile;
    const to = tilesFor(state.arena)
      .filter(
        (t) =>
          turn.open(t) &&
          Math.max(Math.abs(t.col - from.col), Math.abs(t.row - from.row)) <= squares &&
          metresOf(you.tile, t) >= metresOf(you.tile, from) - 0.5 &&
          sees(ground, you.tile, t) &&
          shieldFrom(ground, t, you.tile).level === "none",
      )
      .sort((a, b) => metresOf(a, from) - metresOf(b, from))[0];
    const already = shieldFrom(ground, from, you.tile).level === "none";
    if (to && !already) f.tile = to;
    const done = soak(turn.between(damage), f.armor);
    turn.hurt(f, done, you);
    return { id: f.id, damage: done, hp: f.hp, to: to && !already ? to : null };
  });
  turn.say({ type: "noise", id: you.id, hit });
  for (const { id } of hit) {
    const f = state.fighters[id]!;
    turn.settleDown(f, you);
    // A machine has nothing to deafen. It is thrown off all the same.
    if (flies(f)) turn.stagger(f, you.tile, false);
    else turn.trouble(f, "deaf");
    if (!row.includes(id) || f.down) continue;
    firstTime(turn, "front_row", id);
    turn.stagger(f, you.tile, false);
  }
  aFan(turn);
}
/** Whoever got the worst of it was at the show once, and has seen enough. */
function aFan(turn: Turn) {
  const { state } = turn;
  if (!holds(state, "always_a_fan") || state.done?.includes("always_a_fan") || !state.exit) return;
  const [fan] = standing(state, "them")
    .filter((f) => !f.boss && !f.loyal && !flies(f) && !isPuppet(f) && !f.broken)
    .filter((f) => f.hp < f.hpMax * CARDS.always_a_fan.share)
    .sort((a, b) => a.hp - b.hp);
  if (!fan) return;
  firstTime(turn, "always_a_fan", fan.id);
  fan.broken = true;
}
/** Whoever is near enough to a wall of noise to be put on their knees by it. */
export const frontRow = (state: Skirmish): Fighter[] =>
  heardBy(state).filter(
    (f) => !flies(f) && metresOf(youIn(state).tile, f.tile) <= CARDS.front_row.metres,
  );
/** It comes through the wall, goes over whatever is there, and stays where it stops. */
function ride(turn: Turn, at: Tile) {
  const { state, you } = turn;
  const path = ridePath(state, at)!;
  const out = inReach(state, at) ? getsOut(state, at) : null;
  const from = you.tile;
  if (out) {
    byCard(turn, "get_in");
    // Off the floor for as long as it takes, so that it goes over everybody but them.
    you.tile = out;
    if (you.pinnedBy) turn.free(you.pinnedBy);
  }
  const cover = path.flatMap((t) => {
    const piece = turn.piece(t);
    return (piece && turn.breakCover(piece.id, 999, you)) ?? [];
  });
  const under = path.flatMap((t) => {
    const f = turn.at(t);
    return f && f.id !== "you" ? [f] : [];
  });
  const hit = under.map((f) => {
    const damage = soak(turn.between(ownMove(state, "nomad").damage), f.armor);
    turn.hurt(f, damage, you);
    // Off to one side of it, whichever is clear.
    const side = [1, -1]
      .map((s) => ({ col: f.tile.col, row: f.tile.row + s }))
      .find((t) => turn.open(t));
    const to = side ?? turn.near(f.tile).find((t) => t.row !== at.row) ?? f.tile;
    f.tile = to;
    return { id: f.id, damage, hp: f.hp, to };
  });
  turn.say({ type: "ride", id: you.id, path, hit, cover, ...(out && { got: { from, to: out } }) });
  // What is left of it is something to hide behind.
  const piece = (i: number): CoverPiece => {
    const c = centreOf({ col: at.col + i, row: at.row });
    return {
      id: `ride_${i}`,
      label: "Your car",
      material: "steel",
      thickness: "thick",
      rect: { x: c.x - 1, y: c.y - 1, width: 2, height: 2 },
    };
  };
  state.arena = { ...state.arena, cover: [...(state.arena.cover ?? []), piece(0), piece(1)] };
  for (const { id } of hit) {
    const f = state.fighters[id]!;
    turn.settleDown(f, you);
    turn.stagger(f, you.tile, false);
  }
  if (!holds(state, "high_beams")) return;
  const lit = standing(state, "them").filter(
    (f) => !flies(f) && metresOf(f.tile, at) <= CARDS.high_beams.metres,
  );
  if (lit.length) byCard(turn, "high_beams");
  for (const f of lit) turn.trouble(f, "blind");
}
/** Whether the gun in hand could be fired at all. */
export const armed = (state: Skirmish) => {
  const you = youIn(state);
  return !!gunIn(you) && you.loaded[you.gun]! > 0;
};
