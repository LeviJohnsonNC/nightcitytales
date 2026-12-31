/** The new fight, one action at a time.
 *
 * `act` takes the fight as it stands and one thing the player does, and answers with the
 * fight afterwards and everything that happened on the way, in order, for whoever is
 * drawing it. It is the only way anything changes. */
import type { Arena, CoverPiece } from "../battlefield";
import { defaultRng, rollDie } from "../dice";
import { pathTo, tileKey, tilesFor, type Tile } from "../grid";
import type { RNG } from "../types";
import { crown } from "./bosses";
import { FLOORS } from "./floors";
import { doWork, goalOn, headStart, reckon, workRefusal } from "./goals";
import {
  doHelp,
  giveBack,
  helpRefusal,
  leftBehind,
  lend,
  mateRefusal,
  newMate,
  toldOf,
} from "./mate";
import { doLearned, learnedRefusal } from "./learned";
import { doPair, pairRefusal } from "./pairs";
import { spoken } from "./banter";
import { finishable } from "./foes";
import { dangerAt, dangersOf, firesIn, toppleFrom } from "./dangers";
import type { CardId } from "../climb";
import { byCard, CARDS, costOfHiding, firstTime, holds } from "./cards";
import { blast, costOfThrow, easily, rangeOf, thrown } from "./grenades";
import { belts, returnRefusal, sendBack } from "./lobs";
import { inGun, load, nextRound, refill, wastedOn } from "./rounds";
import { groundOf, lobs, sees, seesThing, shieldFrom, SIDES, step, straight } from "./ground";
import { doItem, itemRefusal } from "./items";
import { chromeRefusal, doChrome, doRole, lungeTo, pieceOf, roleRefusal } from "./kit";
import { isOut } from "./nerve";
import { behindShield, hitsAt, metresOf, shotOdds, waysAt } from "./odds";
import { fallout, singe, topple, wreck } from "./room";
import { hideRefusal } from "./stealth";
import { talkDown, talkRefusal } from "./talk";
import {
  bladeOf,
  characterOf,
  chromeOf,
  GRENADES,
  grenadeOf,
  gunOf,
  plainWay,
  roleMoveOf,
  roleOf,
  roundOf,
  ROUNDS,
  setupOf,
  SKIRMISH,
  specOf,
  takesOf,
  waysOf,
  type BladeId,
  type CharacterId,
  type ChromeId,
  type FoeRole,
  type FriendRole,
  type GunId,
  type Injury,
  type ItemId,
  type PersonId,
  type RoundId,
  type SetupId,
  type TraitId,
  type Way,
} from "./rules";
import { away, faceTo, fresh, gunIn, person, Turn } from "./turn";
import type {
  Arm,
  Aware,
  Bag,
  Fighter,
  Goal,
  Rounds,
  Skirmish,
  SkirmishAction,
  SkirmishEvent,
  Sure,
  Tally,
  Voice,
  Wave,
} from "./types";
import { flies, reachOf, standing, walkTo, youIn } from "./who";

export const TOO_FAR = "Too far for this.";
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
/** What nobody hears. */
const QUIETLY: readonly ItemId[] = ["hypo", "bag", "poison", "biotoxin", "grapple", "dart"];
/** A fight nothing has happened in yet. */
function opened(
  state: Pick<Skirmish, "arena" | "who" | "fitted" | "door" | "street"> &
    Partial<Skirmish> & { people: Fighter[] },
): Skirmish {
  const { people, ...rest } = state;
  belts(people);
  return {
    setup: null,
    cover: {},
    fires: [],
    fuses: [],
    clouds: [],
    round: 1,
    actions: SKIRMISH.actions,
    shots: 0,
    rushed: false,
    boosted: false,
    moved: false,
    chrome: Object.fromEntries(state.fitted.map((id) => [id, chromeOf(id).uses])),
    special: roleMoveOf(state.who, state.rank).uses,
    aware: null,
    spare: null,
    locked: false,
    lit: 0,
    stash: null,
    injury: null,
    grenades: {},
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

/** One of the test fights. With something off the shelf it comes with a magazine of everything
 * that goes in it, something in the eye to steer the clever ones, and one of every grenade. */
export function startSkirmish(
  setup: SetupId = "club",
  rng: RNG = defaultRng,
  who: CharacterId = "solo",
  shelf: GunId | null = null,
): Skirmish {
  const own = characterOf(who);
  const spec = shelf
    ? { ...own, guns: [shelf, ...own.guns.filter((g) => g !== shelf)].slice(0, 2) }
    : own;
  const floor = FLOORS[setupOf(setup).floor]();
  const you: Fighter = {
    ...fresh("you", "you", "you", floor.start, spec),
    guns: spec.guns,
    loaded: spec.guns.map((g) => gunOf(g).magazine),
    blade: null,
  };
  const taken = new Set([tileKey(floor.start)]);
  const about = setupOf(setup);
  const every = Object.values(floor.posts).flat();
  const foes = about.foes.map((as, i) => {
    const free = (posts: readonly Tile[]) => posts.filter((t) => !taken.has(tileKey(t)));
    const own = free(floor.posts[roleOf(as) as FoeRole] ?? []);
    const open = own.length ? own : free(every);
    const tile = open[rollDie(open.length, rng) - 1]!;
    taken.add(tileKey(tile));
    const foe = person(as, `foe_${i + 1}`, tile);
    faceTo(foe, floor.start);
    return foe;
  });
  const beside = (as: PersonId | undefined, id: string): Fighter[] => {
    if (!as) return [];
    const [tile] = tilesFor(floor.arena)
      .filter((t) => !taken.has(tileKey(t)) && !groundOf(floor.arena, {}).blocked.has(tileKey(t)))
      .sort((a, b) => metresOf(a, floor.start) - metresOf(b, floor.start));
    taken.add(tileKey(tile!));
    return [person(as, id, tile!, "you")];
  };
  const others = [...beside(about.mate, "mate"), ...beside(about.guard, "guard")];
  const state = opened({
    arena: floor.arena,
    setup,
    waves: about.waves.map((w) => ({
      ...w,
      foes: w.foes.map((as) => ({ as, role: roleOf(as) as FoeRole })),
    })),
    who,
    fitted: [spec.chrome],
    grenades: shelf
      ? Object.fromEntries(GRENADES.flatMap((id) => (id === "tank" ? [] : [[id, 1]])))
      : { frag: SKIRMISH.grenade.carried },
    ...(shelf && {
      scope: true as const,
      spare: {
        rounds: Object.fromEntries(
          ROUNDS.map((id) => [id, gunOf(shelf).magazine * (id === "basic" ? 9 : 2)]),
        ),
        per: spec.guns.map(() => 1),
      },
    }),
    ...SKIRMISH.knows.test,
    people: [you, ...others, ...foes],
    door: floor.door,
    street: floor.start,
    ...(about.mate && { mate: newMate("mate") }),
    ...(about.goal && { exit: { label: "The far door", tiles: [floor.door], yours: false } }),
  });
  if (about.goal) {
    const { kind, rounds, need, breaks, who: whom } = about.goal;
    setGoal(state, {
      kind,
      ...(rounds && { rounds }),
      ...(whom && { who: `foe_${about.foes.indexOf(whom) + 1}` }),
      ...(about.guard && { guard: "guard" }),
      ...(kind === "work" && { work: { need: need!, breaks: !!breaks } }),
    });
  }
  if (who === "fixer") state.stash = hidden(state, rng);
  return state;
}

/** What a fight is to be about, before anybody knows what is standing where. */
export type Asked = Pick<Goal, "kind" | "rounds" | "who" | "guard" | "says" | "box" | "until"> & {
  /** `name`: what it is they have to see to. `near`: what it looks like, best first. */
  work?: { need: number; name?: string; breaks?: boolean; near?: string[] };
};
/** Make it about that, if there is any way it could be. */
function setGoal(state: Skirmish, { work, ...asked }: Asked, strong = 0) {
  const goal: Goal = { ...asked, now: "on" };
  if (asked.kind === "work") {
    const thing = work && workThing(state, work.near);
    if (!thing) return;
    goal.work = {
      coverId: thing.id,
      name: work.name ?? thing.label,
      need: work.need,
      done: 0,
      ...(work.breaks && { breaks: true }),
    };
  }
  const who = asked.who && state.fighters[asked.who];
  if (asked.kind === "catch") {
    if (!who || !state.exit) return;
    // Never so near it that they are gone before anybody can lift a hand.
    if (asked.until) {
      const { goals, bosses } = SKIRMISH;
      const tough = goals.tough[state.mate ? 1 : 0]!;
      who.hpMax = Math.round(who.hpMax * tough * (1 + bosses.stronger * Math.max(0, strong)));
      who.hp = who.hpMax;
    }
    if (!asked.until) who.runs = 1 + Math.max(0, SKIRMISH.goals.start - headStart(state, who));
  }
  if (asked.kind === "out") {
    if (!state.exit) return;
    const near = state.exit.tiles.filter((t) => metresOf(t, state.door) < 5);
    state.exit = { ...state.exit, tiles: near.length ? near : [state.door], yours: true };
  }
  state.goal = goal;
}
/** Something standing well across the room that somebody could get beside. */
function workThing(state: Skirmish, like: string[] = []): CoverPiece | null {
  const ground = groundOf(state.arena, state.cover);
  const walk = walkTo(state, youIn(state).tile);
  const all = [...ground.shields].flatMap(([key, { coverId }]) => {
    if (!coverId) return [];
    const [col, row] = key.split(",").map(Number) as [number, number];
    const near = SIDES.flatMap((s) => walk.get(tileKey(step({ col, row }, s)))?.cost ?? []);
    const art = state.arena.environment?.props.find((p) => p.coverId === coverId)?.art;
    if (!near.length || dangersOf(state.arena).get(coverId)?.kind === "cooks") return [];
    const cost = Math.min(...near);
    // A turn and a half off, and on something that looks as if it would take a plug.
    const wired = like.includes(art ?? "")
      ? 30 - like.indexOf(art!) * 6
      : (SKIRMISH.goals.wired as string[]).includes(art ?? "")
        ? 6
        : 0;
    // Never so near that it is done before anybody has got up.
    const close = cost < youIn(state).move ? 40 : 0;
    return [{ id: coverId, score: wired - close - Math.abs(cost - youIn(state).move * 2.4) }];
  });
  const best = all.sort((a, b) => b.score - a.score || a.id.localeCompare(b.id))[0];
  return state.arena.cover?.find((c) => c.id === best?.id) ?? null;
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
  guns: {
    id: GunId;
    loaded: number;
    aim: number;
    burst?: number;
    keen?: number;
    keenBurst?: number;
    per: number;
    holds?: RoundId;
  }[];
  /** What they hit people with, and how well. */
  blade: BladeId;
  hand: number;
  /** Loose rounds in their pockets. */
  spare: Rounds;
  /** Something in the eye a smart round can be steered by. */
  scope?: boolean;
  chrome: ChromeId[];
  grenades: Bag;
  /** Something to fire those out of. */
  launcher?: { twice?: true };
  items?: Partial<Record<ItemId, number>>;
  traits?: TraitId[];
  handy?: number;
  care?: number;
  injury: Injury | null;
  numb?: true;
  ward?: number;
  extra?: number;
  sure?: Sure;
  arms: Arm[];
  aware: Aware | null;
  /** What their Skills, their Luck and their Rank are worth here. */
  evade?: number;
  quiet?: number;
  talk?: number;
  luck?: number;
  rank?: number;
};
/** Anybody else there. */
export type Other = {
  id: string;
  name: string;
  side: Fighter["side"];
  /** Nothing for somebody with no part in it. */
  role: FoeRole | FriendRole | null;
  tile: Tile;
  hp: number;
  hpMax: number;
  armor: number;
  skill: number;
  move: number;
  loyal?: boolean;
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
    /** The player caught them cold, or was caught. */
    jump?: "first" | "late";
    /** What it is about, who else is coming, and which of `others` does as they are told. */
    goal?: Asked;
    waves?: Wave[];
    mate?: string;
    /** Which of `others` they have really come for. */
    after?: string;
    /** Which of `others` would bleed for the player, and who has something to say. */
    pair?: string;
    /** What somebody showed the player how to do, and who. */
    learned?: { as: FriendRole; from: string };
    /** Whose work is in their chest, if anybody's. */
    kick?: { from: string };
    /** What they picked as they got better. */
    cards?: readonly CardId[];
    voices?: Voice[];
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
    holds: self.guns.map((g) => g.holds ?? takesOf(g.id)[0]!),
    aims: self.guns.map((g) => g.aim),
    bursts: self.guns.map((g) => g.burst ?? g.aim),
    keens: self.guns.map((g) => g.keen ?? 0),
    keenBursts: self.guns.map((g) => g.keenBurst ?? g.keen ?? 0),
    keenHand: self.arms.find((a) => a.blade === self.blade)?.keen ?? 0,
    evade: self.evade ?? 0,
    hand: self.hand,
    blade: self.blade,
    // Nobody pulls a gun on a drunk without deciding to.
    gun: self.guns.length && armed ? 0 : -1,
  };
  if (self.injury === "leg" && !self.numb) you.move -= SKIRMISH.injury.leg.move;
  const others = input.others.map((o): Fighter => {
    const spec = o.role && specOf(o.role);
    const one: Fighter = {
      ...fresh(o.id, o.side, o.role ?? "bystander", o.tile, { ...o, hp: o.hpMax }),
      name: o.name,
      hp: o.hp,
      guns: spec?.gun ? [spec.gun] : [],
      loaded: spec?.gun ? [gunOf(spec.gun).magazine] : [],
      blade: spec?.blade ?? null,
      ...(o.loyal && { loyal: true as const }),
    };
    const strong = (self.rank ?? SKIRMISH.knows.rank) - SKIRMISH.knows.rank;
    const all = crown(one, strong);
    faceTo(all, self.tile);
    return all;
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
    quiet: self.quiet ?? 0,
    talk: self.talk ?? SKIRMISH.talk.at,
    luck: self.luck ?? 0,
    rank: self.rank ?? SKIRMISH.knows.rank,
    door: far ?? self.tile,
    street: nearest(self.tile),
    ...(input.waves?.length && { waves: input.waves }),
    ...(input.mate && { mate: newMate(input.mate) }),
    ...(input.pair && { pair: { id: input.pair } }),
    ...(input.learned && { learned: input.learned }),
    ...(input.kick && { kick: input.kick }),
    ...(input.cards?.length && { cards: [...input.cards] }),
    ...(input.voices?.length && { voices: input.voices }),
  });
  const after = input.after && state.fighters[input.after];
  if (after) after.wanted = true;
  if (input.goal)
    setGoal(state, input.goal, (self.rank ?? SKIRMISH.knows.rank) - SKIRMISH.knows.rank);
  // One more thing done before anybody can answer it, or nothing until they all have.
  if (input.jump) state.actions = input.jump === "first" ? SKIRMISH.actions + 1 : 0;
  if (self.numb) state.numb = true;
  if (self.ward) state.ward = self.ward;
  if (self.extra) state.extra = self.extra;
  if (self.sure) state.sure = { ...self.sure };
  if (self.scope) state.scope = true;
  if (self.launcher) state.launcher = self.launcher;
  if (self.items && Object.keys(self.items).length) state.items = self.items;
  if (self.traits?.length) state.traits = self.traits;
  if (self.handy) state.handy = self.handy;
  if (self.care) state.care = self.care;
  state.arms = self.arms;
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
  // One walk off instead of two, so that it can be opened in the first turn.
  if (holds(state, "within_reach")) {
    const near = beside.filter((b) => b.cost > you.move / 2 && b.cost <= you.move);
    const close = near.length ? near : beside.filter((b) => b.cost <= you.move);
    if (close.length) return close[rollDie(close.length, rng) - 1]!.tile;
  }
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
/** The actions a reload takes. */
export const loadCost = (state: Skirmish): number => {
  const gun = gunIn(youIn(state));
  return gun && gunOf(gun).slow ? 2 : 1;
};
/** Whatever is in the player's other hand, or on their back: the next one round. */
export function nextGun(f: Fighter): number {
  const hands = f.blade ? -1 : 0;
  return f.gun + 1 < f.guns.length ? f.gun + 1 : hands;
}

const tooLucky = (state: Skirmish, luck = 0) =>
  luck > (state.luck ?? 0) ? "Your Luck has run out." : null;
/** Why something cannot be done, in words for the player, or null when it can. */
export function refusal(state: Skirmish, action: SkirmishAction): string | null {
  if (state.outcome) return "It's over.";
  const you = youIn(state);
  const gun = gunIn(you);
  switch (action.kind) {
    case "end":
      return null;
    case "swap":
      if (action.to) {
        if (action.to === you.blade) return "That is what you have.";
        return state.arms?.some((a) => a.blade === action.to)
          ? null
          : "You have nothing like that.";
      }
      return nextGun(you) === you.gun ? "This is all you have." : null;
    case "chrome":
      return chromeRefusal(state, action);
    case "leave": {
      if (!state.exit?.yours) return "There is no way out of this one.";
      const by = leaveBy(state);
      if (!by) return "Too far to get out from here.";
      const ward = goalOn(state)?.guard && state.fighters[state.goal!.guard!]!;
      return ward && !ward.down && metresOf(ward.tile, by.path.at(-1)!) > SKIRMISH.goals.near
        ? "They are too far behind you."
        : null;
    }
    case "mate":
      return mateRefusal(state, action.does) ?? refusal(lend(state), action.does);
    case "throw":
      return throwRefusal(state, action);
    case "item":
      return itemRefusal(state, action) ?? tooLucky(state, action.luck);
  }
  if (action.kind === "role") return roleRefusal(state, action);
  if (state.actions < (action.kind === "hide" ? costOfHiding(state) : 1)) return "No actions left.";
  const unlucky = "luck" in action && tooLucky(state, action.luck);
  if (unlucky) return unlucky;
  switch (action.kind) {
    case "move":
      return moveCost(state, action.to) === null ? "Too far." : null;
    case "shoot": {
      const target = state.fighters[action.targetId];
      if (!target || target.down || target.side !== "them") return "Nobody there.";
      if (!gun) return you.guns.length ? "Get a gun out first." : "You have no gun.";
      const how = action.how ?? plainWay(gun);
      if (how !== "tank" && !waysOf(gun).includes(how)) return "Not with this.";
      const left = you.loaded[you.gun]!;
      if (left < 1) return "Empty. Reload first.";
      if (left < roundsOf(state, how)) return "Not enough rounds left for that.";
      if (flies(target) && !waysAt(gun, target, you.tile).includes(how))
        return "There's nothing like that on it to aim at.";
      const wasted = wastedOn(gun, inGun(you), target);
      if (wasted) return wasted;
      if (shotOdds(state, you, target, { how })) return null;
      if (!hitsAt(gun, you.tile, target.tile)) return TOO_FAR;
      if (how === "tank") return "Get round behind them for that.";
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
      return whips(state, you.blade, target) || lungeTo(state, target, SKIRMISH.strike.squares)
        ? null
        : "Too far to reach them.";
    }
    case "takedown": {
      const target = state.fighters[action.targetId];
      return target && finishable(state, target) ? null : "Not close enough, or not hurt enough.";
    }
    case "return":
      return returnRefusal(state, action.lob);
    case "wreck": {
      const danger = dangerAt(state, action.coverId);
      if (!danger?.kind) return "Shooting that would do nothing.";
      if (!gun) return you.guns.length ? "Get a gun out first." : "You have no gun.";
      if (gunOf(gun).does) return "That does nothing to a thing.";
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
    case "reload": {
      if (!gun) return "There is nothing to reload.";
      const now = inGun(you);
      const kind = action.with ?? nextRound(state);
      const full = you.loaded[you.gun]! >= gunOf(gun).magazine;
      if (full && (!action.with || action.with === now)) return "Already full.";
      if (!kind) return "You have no more rounds.";
      if (!takesOf(gun).includes(kind)) return "Those don't go in this.";
      if (roundOf(kind).finds && !state.scope) return "You need a Targeting Scope to steer those.";
      if (refill(state, kind) < 1) return "You have no more of those.";
      return state.actions < loadCost(state) ? "Loading that takes your whole turn." : null;
    }
    case "watch":
      if (!gun) return "Get a gun out first.";
      return you.loaded[you.gun]! < 1 ? "Empty. Reload first." : null;
    case "hunker":
      return null;
    case "hide":
      return hideRefusal(state);
    case "talk":
      return talkRefusal(state, action.targetId);
    case "work":
      return workRefusal(state);
    case "help":
      return helpRefusal(state, action.targetId);
    case "pair":
      return pairRefusal(state, action.targetId);
    case "learned":
      return learnedRefusal(state, action.targetId);
  }
}
/** Nothing left that they could do with this turn. */
export const spent = (state: Skirmish): boolean =>
  state.actions < 1 && refusal(state, { kind: "hide" }) !== null;
/** Over to somebody, and at them with whatever they hit people with. */
export function goFor(turn: Turn, target: Fighter, luck = 0) {
  const { state, you } = turn;
  const path = whips(state, you.blade!, target)
    ? [you.tile]
    : lungeTo(state, target, SKIRMISH.strike.squares)!;
  if (path.length > 1) state.moved = true;
  turn.say({ type: "charge", id: you.id, targetId: target.id, path });
  singe(turn, you, path.slice(1));
  you.tile = path.at(-1)!;
  turn.strike(you, target, you.blade!, luck);
}
/** Whether what they are striking with gets there without them. */
export const whips = (state: Skirmish, blade: BladeId, target: Fighter): boolean => {
  const { tile } = youIn(state);
  return (
    metresOf(tile, target.tile) <= (bladeOf(blade).reach ?? 0) * 2 + 0.5 &&
    straight(groundOf(state.arena, state.cover), tile, target.tile)
  );
};
/** Whether that is something nobody could miss. */
function loud(state: Skirmish, action: SkirmishAction): boolean {
  switch (action.kind) {
    case "shoot":
    case "strike":
    case "throw":
    case "return":
    case "wreck":
    case "topple":
    case "talk":
    case "work":
    case "pair":
      return true;
    case "learned":
      return state.learned?.as !== "sawbones";
    case "chrome":
      return pieceOf(state, action) === "wolvers" || pieceOf(state, action) === "cyberarm";
    case "item":
      return !QUIETLY.includes(action.what);
    case "role":
      return action.how !== "patch";
    default:
      return false;
  }
}

function throwRefusal(
  state: Skirmish,
  action: Extract<SkirmishAction, { kind: "throw" }>,
): string | null {
  const you = youIn(state);
  const what = thrown(state, action.what);
  const cost = what ? costOfThrow(state, what) : 1;
  if (!state.actions && cost) return "No actions left.";
  if (!what || !state.grenades[what]) return "None left.";
  if (state.actions < cost) return "That takes your whole turn.";
  const { flat, radius } = grenadeOf(what);
  const metres = metresOf(you.tile, action.at);
  if (metres > rangeOf(state, what)) return flat ? "Too far." : "Too far to throw.";
  const ground = groundOf(state.arena, state.cover);
  if (!flat) return lobs(ground, you.tile, action.at) ? null : "There's a wall in the way.";
  if (metres <= radius && !holds(state, "stand_clear"))
    return "That close, it would take you with it.";
  return sees(ground, you.tile, action.at) || seesThing(ground, you.tile, action.at)
    ? null
    : "It goes in a straight line, and there isn't one.";
}

/** Do one thing. Throws on something that cannot be done: ask `refusal` first. */
export function act(
  before: Skirmish,
  action: SkirmishAction,
  rng: RNG = defaultRng,
): { state: Skirmish; events: SkirmishEvent[] } {
  const done = does(before, action, rng);
  return before.lent ? done : spoken(before, done);
}
function does(
  before: Skirmish,
  action: SkirmishAction,
  rng: RNG,
): { state: Skirmish; events: SkirmishEvent[] } {
  const no = refusal(before, action);
  if (no) throw new Error(no);
  if (action.kind === "mate") {
    const view = lend(before);
    const { state, events } = does(view, action.does, rng);
    return { state: giveBack(state), events: toldOf(events, view.lent!.id) };
  }
  const turn = new Turn(before, rng);
  const { state, you } = turn;
  // Getting up and doing something ends whatever waiting they were doing.
  if (action.kind !== "end" && action.kind !== "swap") you.hunkered = false;
  const luck = ("luck" in action && action.luck) || 0;
  if (luck) state.luck = state.luck! - luck;
  switch (action.kind) {
    case "move": {
      const field = reachOf(state, you, state.actions);
      turn.spend(moveCost(state, action.to)!);
      state.moved = true;
      turn.walk(you, pathTo(field, action.to)!);
      break;
    }
    case "shoot": {
      turn.spend(1);
      const [aimed, had] = [state.fighters[action.targetId]!, state.fighters[action.targetId]!.hp];
      turn.fire(you, aimed, {
        ...(action.how && { how: action.how }),
        ...(luck && { luck }),
      });
      state.shots++;
      if (aimed.hp === had) turn.pointed(aimed);
      break;
    }
    case "strike": {
      const target = state.fighters[action.targetId]!;
      turn.spend(1);
      goFor(turn, target, luck);
      break;
    }
    case "takedown": {
      const target = state.fighters[action.targetId]!;
      turn.spend(1);
      state.tally.takedowns++;
      // From hiding it is done by hand, whatever else they are holding.
      const quiet = !!state.hidden;
      const path = quiet ? lungeTo(state, target, SKIRMISH.strike.squares)! : [you.tile];
      if (path.length > 1) {
        state.moved = true;
        turn.say({ type: "move", id: you.id, path });
        singe(turn, you, path.slice(1));
        you.tile = path.at(-1)!;
      }
      // Bare hands put somebody out. Anything else is the end of them.
      const spares = (quiet || !gunIn(you)) && bladeOf(you.blade ?? "fists").spares === true;
      turn.say({
        type: "takedown",
        id: you.id,
        targetId: target.id,
        ...(spares && { spares }),
        ...(quiet && { quiet }),
      });
      state.tally.dealt += target.hp;
      target.hp = 0;
      turn.settleDown(target, you, { whole: spares, byHand: true });
      if (spares) target.dozing = true;
      break;
    }
    case "leave": {
      const { path, actions } = leaveBy(state)!;
      turn.spend(actions);
      if (path.length > 1 && !turn.walk(you, path)) break;
      state.outcome = "left";
      if (goalOn(state)?.kind === "out") {
        const ward = state.goal!.guard && state.fighters[state.goal!.guard]!;
        if (ward && !ward.down) turn.walkOut(ward);
        state.goal = { ...state.goal!, now: "met" };
        state.outcome = "won";
        turn.say({ type: "goal", now: "met" });
      }
      leftBehind(turn);
      reckon(turn);
      turn.say({ type: "leave", id: you.id });
      break;
    }
    case "throw": {
      const what = thrown(state, action.what)!;
      const cost = costOfThrow(state, what);
      const easy = !cost && easily(state);
      turn.spend(cost);
      if (easy) byCard(turn, "easy_throw");
      else if (!cost) state.quick = true;
      state.threw = true;
      state.grenades = { ...state.grenades, [what]: state.grenades[what]! - 1 };
      const tube = state.launcher || grenadeOf(what).flat;
      blast(turn, action.at, tube ? "tube" : "hand", what);
      break;
    }
    case "return":
      turn.spend(1);
      sendBack(turn, action.lob);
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
    case "hide":
      turn.spend(costOfHiding(state));
      if (!costOfHiding(state)) byCard(turn, "slip_away");
      // They go by where one of them last saw anybody, which is not always here.
      state.hidden = { at: state.glimpsed ?? you.tile };
      turn.say({ type: "hide", id: you.id });
      for (const f of standing(state, "them")) if (f.marks === "you") turn.rattle(f);
      break;
    case "talk":
      turn.spend(1);
      talkDown(turn, state.fighters[action.targetId]!, luck);
      break;
    case "work":
      turn.spend(1);
      doWork(turn);
      break;
    case "pair":
      doPair(turn, action.targetId);
      break;
    case "learned":
      doLearned(turn, action.targetId);
      break;
    case "help":
      doHelp(turn, action.targetId);
      break;
    case "watch": {
      const more = holds(state, "still_looking") ? CARDS.still_looking.shots : 0;
      const kept = Math.min(state.actions, you.loaded[you.gun]!);
      you.watching = Math.min(state.actions + more, you.loaded[you.gun]!);
      state.actions = 0;
      if (you.watching > kept) byCard(turn, "still_looking");
      turn.say({ type: "watch", id: you.id, shots: you.watching });
      break;
    }
    case "reload": {
      const kind = action.with ?? nextRound(state)!;
      turn.spend(loadCost(state));
      load(state, kind);
      turn.say({ type: "reload", id: you.id, ...(kind !== "basic" && { round: kind }) });
      break;
    }
    case "swap": {
      const arm = action.to && state.arms!.find((a) => a.blade === action.to)!;
      if (arm) Object.assign(you, { blade: arm.blade, hand: arm.hand, keenHand: arm.keen ?? 0 });
      else you.gun = nextGun(you);
      turn.say({ type: "swap", id: you.id, gun: gunIn(you), ...(arm && { blade: arm.blade }) });
      break;
    }
    case "chrome":
      doChrome(turn, action);
      break;
    case "item":
      doItem(turn, action, luck);
      break;
    case "role":
      if (state.who === "fixer") {
        turn.spend(1);
        blast(turn, action.at!, "launcher", "frag");
        if (holds(state, "and_a_vest") && !state.done?.includes("and_a_vest")) {
          firstTime(turn, "and_a_vest");
          state.vest = CARDS.and_a_vest.takes;
        }
        state.special--;
        if (!state.special) state.stash = null;
      } else doRole(turn, action);
      break;
    case "end":
      // Whatever was wrong with their eyes has had its turn.
      you.dazed = null;
      turn.everybodyElse();
      turn.newRound();
      break;
  }
  if (loud(before, action)) {
    const quietly =
      action.kind === "shoot" &&
      holds(state, "who_was_that") &&
      !state.done?.includes("who_was_that");
    if (state.hidden && quietly) firstTime(turn, "who_was_that");
    else turn.seen(null);
  }
  fallout(turn);
  if (action.kind !== "end" && action.kind !== "swap") turn.spy();
  turn.glimpse();
  reckon(turn);
  if (state.outcome) turn.say({ type: "over", won: state.outcome !== "lost" });
  return { state, events: turn.events };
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
