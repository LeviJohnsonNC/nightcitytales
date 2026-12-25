/** The new fight, one action at a time.
 *
 * `act` takes the fight as it stands and one thing the player does, and answers with the
 * fight afterwards and everything that happened on the way, in order, for whoever is
 * drawing it. It is the only way anything changes. */
import { coverMaxHp } from "../cover";
import { defaultRng, rollDie } from "../dice";
import { centreOf, pathTo, tileKey, type Tile } from "../grid";
import type { RNG } from "../types";
import { FLOORS } from "./floors";
import { finishable } from "./foes";
import { groundOf, lobs, sees, shieldFrom } from "./ground";
import { chromeRefusal, doChrome, doRole, roleRefusal } from "./kit";
import { behindShield, metresOf, shotOdds, soak, waysAt } from "./odds";
import {
  characterOf,
  chromeOf,
  gunOf,
  roleMoveOf,
  roleOf,
  setupOf,
  SKIRMISH,
  waysOf,
  type CharacterId,
  type FoeRole,
  type SetupId,
  type Way,
} from "./rules";
import { away, faceTo, fresh, gunIn, person, Turn } from "./turn";
import type { Fighter, Skirmish, SkirmishAction, SkirmishEvent } from "./types";
import { flies, reachOf, standing, youIn } from "./who";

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
  const state: Skirmish = {
    arena: floor.arena,
    setup,
    who,
    cover: {},
    round: 1,
    actions: SKIRMISH.actions,
    shots: 0,
    rushed: false,
    boosted: false,
    moved: false,
    chrome: chromeOf(spec.chrome).uses,
    special: roleMoveOf(who).uses,
    locked: false,
    lit: 0,
    stash: null,
    injury: null,
    grenades: SKIRMISH.grenade.carried,
    fighters: Object.fromEntries([you, ...foes].map((f) => [f.id, f])),
    order: ["you", ...foes.map((f) => f.id)],
    outcome: null,
    door: floor.door,
    street: floor.start,
    tally: {
      fired: 0,
      hits: 0,
      dealt: 0,
      taken: 0,
      best: 0,
      broken: 0,
      exposed: 0,
      takedowns: 0,
    },
  };
  if (who === "fixer") state.stash = hidden(state, rng);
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
  return from[rollDie(from.length, rng) - 1]!.tile;
}

/** What walking somewhere costs, or null when it is too far. */
export function moveCost(state: Skirmish, to: Tile): number | null {
  const you = youIn(state);
  const reached = reachOf(state, you, state.actions).get(tileKey(to));
  return reached && reached.cost > 0 ? Math.max(1, Math.ceil(reached.cost / you.move)) : null;
}
/** Rounds one shot takes, fired that way. */
export const roundsOf = (state: Skirmish, how: Way) =>
  how === "burst" || how === "pin" ? (gunOf(gunIn(youIn(state))).burst ?? 1) : 1;

/** Why something cannot be done, in words for the player, or null when it can. */
export function refusal(state: Skirmish, action: SkirmishAction): string | null {
  if (state.outcome) return "It's over.";
  const you = youIn(state);
  switch (action.kind) {
    case "end":
    case "swap":
      return null;
    case "chrome":
      return chromeRefusal(state, action);
  }
  if (state.actions < 1) return "No actions left.";
  switch (action.kind) {
    case "role":
      return roleRefusal(state, action);
    case "move":
      return moveCost(state, action.to) === null ? "Too far." : null;
    case "shoot": {
      const target = state.fighters[action.targetId];
      if (!target || target.down || target.side === "you") return "Nobody there.";
      const how = action.how ?? "body";
      if (!waysOf(gunIn(you)).includes(how)) return "Not with this.";
      const left = you.loaded[you.gun]!;
      if (left < 1) return "Empty. Reload first.";
      if (left < roundsOf(state, how)) return "Not enough rounds left for that.";
      if (flies(target) && !waysAt(gunIn(you), target, you.tile).includes(how))
        return "There's nothing like that on it to aim at.";
      if (shotOdds(state, you, target, { how })) return null;
      if (!behindShield(target, you.tile) || !shotOdds(state, you, target, { how: "leg" }))
        return "No line to them from here.";
      return waysOf(gunIn(you)).includes("leg")
        ? "Their shield stops it. Get round them, or go for the legs."
        : "Their shield stops it. Get round them.";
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
    case "reload":
      return you.loaded[you.gun]! < gunOf(gunIn(you)).magazine ? null : "Already full.";
    case "watch":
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
    case "takedown": {
      const target = state.fighters[action.targetId]!;
      turn.spend(1);
      state.tally.takedowns++;
      turn.say({ type: "takedown", id: you.id, targetId: target.id });
      state.tally.dealt += target.hp;
      target.hp = 0;
      turn.settleDown(target, you);
      break;
    }
    case "throw":
      turn.spend(1);
      state.grenades--;
      blast(turn, action.at, "hand");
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
      you.loaded[you.gun] = gunOf(gunIn(you)).magazine;
      turn.say({ type: "reload", id: you.id });
      break;
    case "swap":
      you.gun = (you.gun + 1) % you.guns.length;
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
  if (state.outcome) turn.say({ type: "over", won: state.outcome === "won" });
  return { state, events: turn.events };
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
  const broken = caught.cover.flatMap((c) => turn.breakCover(c.id, grenade.cover) ?? []);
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
