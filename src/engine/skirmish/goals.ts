/** What a fight is about, when it is about more than who is left standing.
 * `skirmish.json`'s `goals` has the numbers.
 *
 * Doing it ends the fight there and then. Failing at it never does: they are told, and it
 * goes on as an ordinary fight, with the way out open. */
import { coverDestroyed } from "../cover";
import { pathTo, tileOf, type Tile } from "../grid";
import { groundOf, sees, seesThing, shieldFrom } from "./ground";
import { metresOf } from "./odds";
import { SKIRMISH } from "./rules";
import type { Turn } from "./turn";
import type { Fighter, Goal, Plan, Skirmish } from "./types";
import { reachOf, standing, walkTo, youIn } from "./who";

const G = SKIRMISH.goals;
type Has = Pick<Skirmish, "goal">;

export const goalOn = ({ goal }: Has) => (goal?.now === "on" ? goal : null);
/** Rounds left of whatever is being counted, this one included. */
export const goalRounds = ({ goal, round }: Pick<Skirmish, "goal" | "round">): number | null =>
  goal?.now === "on" && goal.rounds ? Math.max(0, goal.rounds - round + 1) : null;
/** What it all came to, for whoever wants to know afterwards. */
export const goalMissed = ({ goal }: Has) => !!goal && (goal.now === "missed" || !!goal.lost);

/** The thing that has to be seen to, and where it stands. */
export function workAt(state: Pick<Skirmish, "arena" | "goal">): Tile | null {
  const piece = state.arena.cover?.find((c) => c.id === state.goal?.work?.coverId);
  if (!piece) return null;
  const { x, y, width, height } = piece.rect;
  return tileOf(state.arena, { x: x + width / 2, y: y + height / 2 });
}
const gone = (state: Pick<Skirmish, "arena" | "cover">, id: string) => {
  const piece = state.arena.cover?.find((c) => c.id === id);
  return !piece || coverDestroyed(piece, state.cover);
};
/** Whoever knows what they are looking at gets more done. */
export const workRate = (state: Skirmish) =>
  youIn(state).role === "wirehead" ||
  (!state.lent && (state.who === "tech" || state.who === "netrunner"))
    ? G.quick
    : 1;
export function workRefusal(state: Skirmish): string | null {
  const goal = goalOn(state);
  const at = workAt(state);
  if (!goal?.work || !at) return "There is nothing here to do that to.";
  const you = youIn(state);
  const metres = metresOf(you.tile, at);
  if (metres < 2.9) return null;
  if (state.lent || state.who !== "netrunner") return "Get right beside it first.";
  if (metres > G.metres) return "Too far to reach it from here.";
  return seesThing(groundOf(state.arena, state.cover), you.tile, at) ? null : "You have to see it.";
}
export function doWork(turn: Turn) {
  const { state, you } = turn;
  const goal = state.goal!;
  const work = goal.work!;
  const done = Math.min(work.need, work.done + workRate(state));
  state.goal = { ...goal, work: { ...work, done } };
  turn.say({ type: "work", id: you.id, coverId: work.coverId, done, need: work.need });
}

function verdict(state: Skirmish, goal: Goal): "met" | "missed" | null {
  const over = !!goal.rounds && state.round > goal.rounds;
  const who = goal.who ? state.fighters[goal.who] : undefined;
  switch (goal.kind) {
    case "work": {
      const { work } = goal;
      if (!work) return null;
      if (work.done >= work.need) return "met";
      if (gone(state, work.coverId)) return work.breaks ? "met" : "missed";
      if (over) return "missed";
      break;
    }
    case "hold":
      if (over) return "met";
      break;
    case "catch":
      if (who?.gone) return "missed";
      if (who?.down) return "met";
      break;
    case "boss":
      if (who?.down || (goal.box && who?.boss?.box === 0)) return "met";
  }
  // With nobody left to stop them, there is all the time in the world.
  return !standing(state, "them").length && !state.waves?.length ? "met" : null;
}
/** Whether that has settled it. Asked after everything anybody does. */
export function reckon(turn: Turn) {
  const { state } = turn;
  const { goal } = state;
  if (!goal || state.outcome === "lost") return;
  const ward = goal.guard ? state.fighters[goal.guard] : undefined;
  if (ward?.down && !ward.gone && !goal.lost) {
    state.goal = { ...goal, lost: true };
    turn.say({ type: "goal", now: "lost" });
  }
  // Somebody got to them in time.
  if (ward && !ward.down && goal.lost) {
    const { lost: _, ...rest } = goal;
    state.goal = rest;
  }
  if (state.goal!.now !== "on") return;
  // They have seen enough, and are off as soon as they have got their breath back.
  const off = goal.until && goal.who ? state.fighters[goal.who] : undefined;
  if (off && !off.runs && !off.down && !off.turned) {
    const alone = !standing(state, "them").some((f) => f.id !== off.id) && !state.waves?.length;
    if (off.hp <= off.hpMax * goal.until! || (alone && state.round > 1)) off.runs = state.round + 1;
  }
  const now = verdict(state, goal);
  if (!now) return;
  state.goal = {
    ...state.goal!,
    now,
    ...(goal.work && gone(state, goal.work.coverId) && { work: { ...goal.work, broken: true } }),
  };
  turn.say({ type: "goal", now });
  if (now === "met") state.outcome = "won";
  else turn.check();
}

/** The square they are making for: the far door. */
export function dash(state: Skirmish, who: Fighter): Plan | null {
  if (!who.runs || who.turned || state.round < who.runs) return null;
  const field = reachOf(state, who, 40);
  const left = walkTo(state, state.door);
  const out = pathTo(field, state.door);
  // Somebody standing in the doorway does not stop them getting as near as they can.
  const near = [...field.values()].sort(
    (a, b) =>
      (left.get(`${a.tile.col},${a.tile.row}`)?.cost ?? 99) -
        (left.get(`${b.tile.col},${b.tile.row}`)?.cost ?? 99) || a.cost - b.cost,
  )[0];
  const whole = out ?? (near && pathTo(field, near.tile)) ?? [who.tile];
  const path = whole.filter((t) => (field.get(`${t.col},${t.row}`)?.cost ?? 0) <= who.move);
  return { id: who.id, targetId: "you", kind: "flee", path, odds: null, damage: null };
}
/** Turns of running they have between them and it. */
export const headStart = (state: Skirmish, who: Fighter) =>
  Math.ceil(
    (walkTo(state, who.tile).get(`${state.door.col},${state.door.row}`)?.cost ?? 0) / who.move,
  );

const OPEN = { none: 1.6, half: 0.8, full: 0.3 };
/** Whoever is being looked after: as near the player as is safe. */
export function keepClose(state: Skirmish, who: Fighter): Plan {
  const you = youIn(state);
  const foes = standing(state, "them");
  const field = reachOf(state, who, 2);
  const left = walkTo(state, you.tile);
  const ground = groundOf(state.arena, state.cover);
  let best = { tile: who.tile, score: Infinity };
  for (const { tile, cost } of field.values()) {
    const off = left.get(`${tile.col},${tile.row}`)?.cost ?? 99;
    const open = foes.reduce(
      (n, f) => n + (sees(ground, tile, f.tile) ? OPEN[shieldFrom(ground, tile, f.tile).level] : 0),
      0,
    );
    const near = foes.filter((f) => metresOf(tile, f.tile) < 5).length;
    const score = Math.max(0, off - 2) * 1.5 + open * 2 + near * 4 + cost * 0.05;
    if (score < best.score - 1e-9) best = { tile, score };
  }
  return {
    id: who.id,
    targetId: "you",
    kind: "wait",
    path: pathTo(field, best.tile) ?? [who.tile],
    odds: null,
    damage: null,
  };
}
