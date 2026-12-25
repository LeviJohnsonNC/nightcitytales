/** The new fight, one action at a time.
 *
 * `act` takes the fight as it stands and one thing the player does, and answers with the
 * fight afterwards and everything that happened on the way, in order, for whoever is
 * drawing it. It is the only way anything changes. */
import type { Arena } from "../battlefield";
import { coverMaxHp } from "../cover";
import { defaultRng, rollDie } from "../dice";
import { centreOf, pathTo, tileKey, type Tile } from "../grid";
import type { RNG } from "../types";
import { FLOORS } from "./floors";
import { finishable } from "./foes";
import { dangerAt, dangersOf, firesIn, toppleFrom } from "./dangers";
import { groundOf, lobs, sees, seesThing, shieldFrom } from "./ground";
import { chromeRefusal, doChrome, doRole, lungeTo, roleRefusal } from "./kit";
import { isOut } from "./nerve";
import { behindShield, hitsAt, metresOf, shotOdds, soak, waysAt } from "./odds";
import { fallout, singe, topple, wreck } from "./room";
import {
  bladeOf,
  characterOf,
  chromeOf,
  gunOf,
  roleMoveOf,
  roleOf,
  setupOf,
  SKIRMISH,
  specOf,
  waysOf,
  type BladeId,
  type CharacterId,
  type ChromeId,
  type FoeRole,
  type GunId,
  type Injury,
  type SetupId,
  type Way,
} from "./rules";
import { away, faceTo, fresh, gunIn, person, Turn } from "./turn";
import type { Aware, Fighter, Skirmish, SkirmishAction, SkirmishEvent, Tally } from "./types";
import { flies, reachOf, standing, youIn } from "./who";

const NOTHING: Tally = {
  fired: 0,
  hits: 0,
  dealt: 0,
  taken: 0,
  best: 0,
  broken: 0,
  exposed: 0,
  takedowns: 0,
  struck: 0,
};
/** A fight nothing has happened in yet. */
function opened(
  state: Pick<Skirmish, "arena" | "who" | "fitted" | "door" | "street"> &
    Partial<Skirmish> & { people: Fighter[] },
): Skirmish {
  const { people, ...rest } = state;
  return {
    setup: null,
    cover: {},
    fires: [],
    fuses: [],
    round: 1,
    actions: SKIRMISH.actions,
    shots: 0,
    rushed: false,
    boosted: false,
    moved: false,
    chrome: Object.fromEntries(state.fitted.map((id) => [id, chromeOf(id).uses])),
    special: roleMoveOf(state.who).uses,
    aware: null,
    spare: null,
    locked: false,
    lit: 0,
    stash: null,
    injury: null,
    grenades: 0,
    outcome: null,
    exit: null,
    deadly: null,
    died: false,
    tally: { ...NOTHING },
    ...rest,
    fighters: Object.fromEntries(people.map((f) => [f.id, f])),
    order: people.map((f) => f.id),
  };
}

/** One of the test fights. */
export function startSkirmish(
  setup: SetupId = "club",
  rng: RNG = defaultRng,
  who: CharacterId = "solo",
): Skirmish {
  const spec = characterOf(who);
  const floor = FLOORS[setupOf(setup).floor]();
  const you: Fighter = {
    ...fresh("you", "you", "you", floor.start, spec),
    guns: spec.guns,
    loaded: spec.guns.map((g) => gunOf(g).magazine),
    blade: null,
  };
  const taken = new Set([tileKey(floor.start)]);
  const foes = setupOf(setup).foes.map((as, i) => {
    const posts = floor.posts[roleOf(as) as FoeRole] ?? [];
    const open = posts.filter((t) => !taken.has(tileKey(t)));
    const tile = open[rollDie(open.length, rng) - 1]!;
    taken.add(tileKey(tile));
    const foe = person(as, `foe_${i + 1}`, tile);
    faceTo(foe, floor.start);
    return foe;
  });
  const state = opened({
    arena: floor.arena,
    setup,
    who,
    fitted: [spec.chrome],
    grenades: SKIRMISH.grenade.carried,
    people: [you, ...foes],
    door: floor.door,
    street: floor.start,
  });
  if (who === "fixer") state.stash = hidden(state, rng);
  return state;
}

/** Whoever the player is, and what they walked in with. */
export type Self = {
  who: CharacterId;
  name: string;
  tile: Tile;
  hp: number;
  hpMax: number;
  armor: number;
  move: number;
  guns: { id: GunId; loaded: number; aim: number; per: number }[];
  /** What they hit people with, and how well. */
  blade: BladeId;
  hand: number;
  /** Loose rounds in their pockets. */
  spare: number;
  chrome: ChromeId[];
  grenades: number;
  injury: Injury | null;
  aware: Aware | null;
};
/** Anybody else there. */
export type Other = {
  id: string;
  name: string;
  side: Fighter["side"];
  /** Nothing for somebody with no part in it. */
  role: FoeRole | null;
  tile: Tile;
  hp: number;
  hpMax: number;
  armor: number;
  skill: number;
  move: number;
};
/** A fight anywhere, between anybody. */
export function startFight(
  input: {
    arena: Arena;
    you: Self;
    others: Other[];
    exit: { label: string; tiles: Tile[]; yours: boolean };
    /** BODY, when going down could kill them. */
    deadly: number | null;
  },
  rng: RNG = defaultRng,
): Skirmish {
  const { arena, you: self, exit } = input;
  const crowd = input.others.filter((o) => o.side === "them");
  const armed = crowd.some((o) => o.role && specOf(o.role).gun);
  const you: Fighter = {
    ...fresh("you", "you", "you", self.tile, { ...self, hp: self.hpMax, skill: self.hand }),
    name: self.name,
    hp: self.hp,
    guns: self.guns.map((g) => g.id),
    loaded: self.guns.map((g) => g.loaded),
    aims: self.guns.map((g) => g.aim),
    hand: self.hand,
    blade: self.blade,
    // Nobody pulls a gun on a drunk without deciding to.
    gun: self.guns.length && armed ? 0 : -1,
  };
  if (self.injury === "leg") you.move -= SKIRMISH.injury.leg.move;
  const others = input.others.map((o): Fighter => {
    const spec = o.role && specOf(o.role);
    const one: Fighter = {
      ...fresh(o.id, o.side, o.role ?? "bystander", o.tile, { ...o, hp: o.hpMax }),
      name: o.name,
      hp: o.hp,
      guns: spec?.gun ? [spec.gun] : [],
      loaded: spec?.gun ? [gunOf(spec.gun).magazine] : [],
      blade: spec?.blade ?? null,
    };
    faceTo(one, self.tile);
    return one;
  });
  const nearest = (to: Tile) =>
    [...exit.tiles].sort((a, b) => metresOf(a, to) - metresOf(b, to))[0] ?? self.tile;
  const far = [...exit.tiles].sort((a, b) => metresOf(b, self.tile) - metresOf(a, self.tile))[0];
  const state = opened({
    arena,
    who: self.who,
    fitted: self.chrome,
    grenades: self.grenades,
    injury: self.injury,
    aware: self.aware,
    spare: { rounds: self.spare, per: self.guns.map((g) => g.per) },
    people: [you, ...others],
    exit: exit.tiles.length ? exit : null,
    deadly: input.deadly,
    door: far ?? self.tile,
    street: nearest(self.tile),
  });
  if (self.who === "fixer") state.stash = hidden(state, rng);
  return state;
}
/** Behind something in the middle of the room, a turn's walk away. */
function hidden(state: Skirmish, rng: RNG): Tile {
  const you = youIn(state);
  const ground = groundOf(state.arena, state.cover);
  const field = reachOf(state, you, 3);
  const beside = [...ground.shields.entries()]
    .filter(([, s]) => s.coverId)
    .map(([key]) => {
      const [col, row] = key.split(",").map(Number) as [number, number];
      const cost = Math.min(
        ...[-1, 0, 1].flatMap((x) =>
          [-1, 0, 1].map((y) => field.get(tileKey({ col: col + x, row: row + y }))?.cost ?? 99),
        ),
      );
      return { tile: { col, row }, cost };
    });
  const good = beside.filter((b) => b.cost >= you.move && b.cost <= you.move * 2);
  const from = good.length ? good : beside.filter((b) => b.cost < 99);
  // Nowhere to have hidden anything is a room with nothing in it.
  return from.length ? from[rollDie(from.length, rng) - 1]!.tile : you.tile;
}

/** What walking somewhere costs, or null when it is too far. */
export function moveCost(state: Skirmish, to: Tile): number | null {
  const you = youIn(state);
  const reached = reachOf(state, you, state.actions).get(tileKey(to));
  return reached && reached.cost > 0 ? Math.max(1, Math.ceil(reached.cost / you.move)) : null;
}
/** Rounds one shot takes, fired that way. */
export const roundsOf = (state: Skirmish, how: Way) => {
  const gun = gunIn(youIn(state));
  return gun && (how === "burst" || how === "pin") ? (gunOf(gun).burst ?? 1) : 1;
};
/** The way out the player could get to with what they have left, and what it costs. */
export function leaveBy(state: Skirmish): { path: Tile[]; actions: number } | null {
  if (!state.exit?.yours) return null;
  const you = youIn(state);
  if (isOut(state, you.tile)) return { path: [you.tile], actions: 0 };
  const field = reachOf(state, you, state.actions);
  const best = state.exit.tiles
    .flatMap((t) => field.get(tileKey(t)) ?? [])
    .sort((a, b) => a.cost - b.cost)[0];
  if (!best) return null;
  const actions = Math.max(1, Math.ceil(best.cost / you.move));
  return { path: pathTo(field, best.tile)!, actions };
}
/** Rounds a reload would put in the gun in hand, out of what is left to put in it. */
export function refill(state: Skirmish): number {
  const you = youIn(state);
  const gun = gunIn(you);
  if (!gun) return 0;
  const want = gunOf(gun).magazine - you.loaded[you.gun]!;
  const per = state.spare?.per[you.gun];
  // Nothing counts what some of them take.
  return per ? Math.min(want, Math.max(0, Math.ceil(state.spare!.rounds / per - 1e-6))) : want;
}
/** Whatever is in the player's other hand, or on their back: the next one round. */
export function nextGun(f: Fighter): number {
  const hands = f.blade ? -1 : 0;
  return f.gun + 1 < f.guns.length ? f.gun + 1 : hands;
}

/** Why something cannot be done, in words for the player, or null when it can. */
export function refusal(state: Skirmish, action: SkirmishAction): string | null {
  if (state.outcome) return "It's over.";
  const you = youIn(state);
  const gun = gunIn(you);
  switch (action.kind) {
    case "end":
      return null;
    case "swap":
      return nextGun(you) === you.gun ? "This is all you have." : null;
    case "chrome":
      return chromeRefusal(state, action);
    case "leave":
      if (!state.exit?.yours) return "There is no way out of this one.";
      return leaveBy(state) ? null : "Too far to get out from here.";
  }
  if (state.actions < 1) return "No actions left.";
  switch (action.kind) {
    case "role":
      return roleRefusal(state, action);
    case "move":
      return moveCost(state, action.to) === null ? "Too far." : null;
    case "shoot": {
      const target = state.fighters[action.targetId];
      if (!target || target.down || target.side !== "them") return "Nobody there.";
      const how = action.how ?? "body";
      if (!gun) return you.guns.length ? "Get a gun out first." : "You have no gun.";
      if (!waysOf(gun).includes(how)) return "Not with this.";
      const left = you.loaded[you.gun]!;
      if (left < 1) return "Empty. Reload first.";
      if (left < roundsOf(state, how)) return "Not enough rounds left for that.";
      if (flies(target) && !waysAt(gun, target, you.tile).includes(how))
        return "There's nothing like that on it to aim at.";
      if (shotOdds(state, you, target, { how })) return null;
      if (!behindShield(target, you.tile) || !shotOdds(state, you, target, { how: "leg" }))
        return "No line to them from here.";
      return waysOf(gun).includes("leg")
        ? "Their shield stops it. Get round them, or go for the legs."
        : "Their shield stops it. Get round them.";
    }
    case "strike": {
      const target = state.fighters[action.targetId];
      if (!you.blade) return "Not with your hands.";
      if (!target || target.down || target.side !== "them") return "Nobody there.";
      if (flies(target)) return "It is over your head.";
      return lungeTo(state, target, SKIRMISH.strike.squares) ? null : "Too far to reach them.";
    }
    case "takedown": {
      const target = state.fighters[action.targetId];
      return target && finishable(state, target) ? null : "Not close enough, or not hurt enough.";
    }
    case "throw":
      if (state.grenades < 1) return "None left.";
      if (metresOf(you.tile, action.at) > SKIRMISH.grenade.range) return "Too far to throw.";
      return lobs(groundOf(state.arena, state.cover), you.tile, action.at)
        ? null
        : "There's a wall in the way.";
    case "wreck": {
      const danger = dangerAt(state, action.coverId);
      if (!danger?.kind) return "Shooting that would do nothing.";
      if (!gun) return you.guns.length ? "Get a gun out first." : "You have no gun.";
      if (you.loaded[you.gun]! < 1) return "Empty. Reload first.";
      const { tile } = danger.pieces.find((p) => p.id === danger.id)!;
      if (!seesThing(groundOf(state.arena, state.cover), you.tile, tile))
        return "No line to it from here.";
      return hitsAt(gun, you.tile, tile) ? null : "Too far for this gun.";
    }
    case "topple": {
      if (!dangerAt(state, action.coverId)?.tips) return "That is not going anywhere.";
      const [thing] = dangersOf(state.arena).get(action.coverId)!.pieces;
      if (metresOf(you.tile, thing!.tile) > 2) return "Get right beside it first.";
      return toppleFrom(state, you.tile, action.coverId)
        ? null
        : "There is no room for it to fall.";
    }
    case "douse":
      if (!you.burning) return "You are not on fire.";
      return firesIn(state).has(tileKey(you.tile))
        ? "You are standing in it. Get out first."
        : null;
    case "reload":
      if (!gun) return "There is nothing to reload.";
      if (you.loaded[you.gun]! >= gunOf(gun).magazine) return "Already full.";
      return refill(state) > 0 ? null : "You have no more rounds.";
    case "watch":
      if (!gun) return "Get a gun out first.";
      return you.loaded[you.gun]! < 1 ? "Empty. Reload first." : null;
    case "hunker":
      return null;
  }
}

/** Do one thing. Throws on something that cannot be done: ask `refusal` first. */
export function act(
  before: Skirmish,
  action: SkirmishAction,
  rng: RNG = defaultRng,
): { state: Skirmish; events: SkirmishEvent[] } {
  const no = refusal(before, action);
  if (no) throw new Error(no);
  const turn = new Turn(before, rng);
  const { state, you } = turn;
  // Getting up and doing something ends whatever waiting they were doing.
  if (action.kind !== "end" && action.kind !== "swap") you.hunkered = false;
  switch (action.kind) {
    case "move": {
      const field = reachOf(state, you, state.actions);
      turn.spend(moveCost(state, action.to)!);
      state.moved = true;
      turn.walk(you, pathTo(field, action.to)!);
      break;
    }
    case "shoot":
      turn.spend(1);
      turn.fire(you, state.fighters[action.targetId]!, { how: action.how ?? "body" });
      state.shots++;
      break;
    case "strike": {
      const target = state.fighters[action.targetId]!;
      turn.spend(1);
      const path = lungeTo(state, target, SKIRMISH.strike.squares)!;
      if (path.length > 1) state.moved = true;
      turn.say({ type: "charge", id: you.id, targetId: target.id, path });
      singe(turn, you, path.slice(1));
      you.tile = path.at(-1)!;
      turn.strike(you, target);
      break;
    }
    case "takedown": {
      const target = state.fighters[action.targetId]!;
      turn.spend(1);
      state.tally.takedowns++;
      // Bare hands put somebody out. Anything else is the end of them.
      const spares = !gunIn(you) && !!you.blade && !!bladeOf(you.blade).spares;
      turn.say({ type: "takedown", id: you.id, targetId: target.id, ...(spares && { spares }) });
      state.tally.dealt += target.hp;
      target.hp = 0;
      turn.settleDown(target, you, { whole: spares });
      if (spares) target.dozing = true;
      break;
    }
    case "leave": {
      const { path, actions } = leaveBy(state)!;
      turn.spend(actions);
      if (path.length > 1 && !turn.walk(you, path)) break;
      state.outcome = "left";
      turn.say({ type: "leave", id: you.id });
      break;
    }
    case "throw":
      turn.spend(1);
      state.grenades--;
      blast(turn, action.at, "hand");
      break;
    case "wreck":
      turn.spend(1);
      you.loaded[you.gun]!--;
      state.shots++;
      wreck(turn, you, action.coverId);
      break;
    case "topple":
      turn.spend(1);
      topple(turn, you, action.coverId);
      break;
    case "douse":
      turn.spend(1);
      you.burning = null;
      turn.say({ type: "douse", id: you.id });
      break;
    case "hunker":
      state.actions = 0;
      you.hunkered = true;
      turn.say({ type: "hunker", id: you.id });
      break;
    case "watch":
      you.watching = Math.min(state.actions, you.loaded[you.gun]!);
      state.actions = 0;
      turn.say({ type: "watch", id: you.id, shots: you.watching });
      break;
    case "reload":
      turn.spend(1);
      reload(state, you);
      turn.say({ type: "reload", id: you.id });
      break;
    case "swap":
      you.gun = nextGun(you);
      turn.say({ type: "swap", id: you.id, gun: gunIn(you) });
      break;
    case "chrome":
      doChrome(turn, action);
      break;
    case "role":
      if (state.who === "fixer") {
        turn.spend(1);
        state.special--;
        state.stash = null;
        blast(turn, action.at!, "launcher");
      } else doRole(turn, action);
      break;
    case "end":
      turn.everybodyElse();
      turn.newRound();
      break;
  }
  fallout(turn);
  if (state.outcome) turn.say({ type: "over", won: state.outcome !== "lost" });
  return { state, events: turn.events };
}
function reload(state: Skirmish, you: Fighter) {
  const got = refill(state);
  you.loaded[you.gun]! += got;
  if (state.spare) {
    const rounds = Math.max(0, state.spare.rounds - got * state.spare.per[you.gun]!);
    state.spare = { ...state.spare, rounds };
  }
}

/** Everybody and everything something going off there would catch. */
export function blastArea(state: Skirmish, at: Tile, radius: number = SKIRMISH.grenade.radius) {
  const ground = groundOf(state.arena, state.cover);
  const middle = centreOf(at);
  return {
    people: state.order.filter((id) => {
      const f = state.fighters[id]!;
      return !f.down && metresOf(f.tile, at) <= radius && lobs(ground, at, f.tile);
    }),
    cover: (state.arena.cover ?? []).filter((piece) => {
      const { rect, id } = piece;
      const dx = Math.max(rect.x - middle.x, 0, middle.x - rect.x - rect.width);
      const dy = Math.max(rect.y - middle.y, 0, middle.y - rect.y - rect.height);
      return Math.hypot(dx, dy) < radius - 0.6 && (state.cover[id] ?? 0) < coverMaxHp(piece);
    }),
  };
}
function blast(turn: Turn, at: Tile, by: "hand" | "launcher") {
  const { state, you } = turn;
  const { grenade, roleMoves } = SKIRMISH;
  const { damage, radius } = by === "hand" ? grenade : roleMoves.fixer;
  const caught = blastArea(state, at, radius);
  const hurt = caught.people.map((id) => {
    const f = state.fighters[id]!;
    const rolled = turn.between(damage);
    const far = metresOf(f.tile, at) > 2.1;
    const done = soak(Math.max(1, Math.round(rolled * (far ? grenade.edge : 1))), f.armor);
    turn.hurt(f, done, you);
    return { id, damage: done, hp: f.hp };
  });
  const broken = caught.cover.flatMap((c) => turn.breakCover(c.id, grenade.cover, you) ?? []);
  turn.say({ type: "blast", id: you.id, from: you.tile, at, hurt, cover: broken, by });
  for (const { id, damage: done } of hurt) {
    const f = state.fighters[id]!;
    turn.settleDown(f, you);
    if (f.side === "them" && done >= f.hpMax * SKIRMISH.stagger.share)
      turn.stagger(f, at, tileKey(f.tile) !== tileKey(at));
  }
}

/** What standing somewhere is worth: who could shoot the player there, and past what. */
export function shelterAt(state: Skirmish, tile: Tile) {
  const ground = groundOf(state.arena, state.cover);
  return standing(state, "them").map((foe) => ({
    id: foe.id,
    seen: sees(ground, tile, foe.tile),
    shield: shieldFrom(ground, tile, foe.tile).level,
  }));
}
