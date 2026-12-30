/** Somebody who came with the player and does as they are told.
 *
 * They can do most of what the player can, by the same rules, because while they are doing it
 * the fight is held the other way round: `lend` puts them where the player stands, with what
 * they have of their own, and `giveBack` puts everything back where it was. Nothing outside
 * this file has to know whose turn it is to be `you`. */
import { SKIRMISH } from "./rules";
import type { Turn } from "./turn";
import type { Fighter, Mate, MateAction, Skirmish, SkirmishAction, SkirmishEvent } from "./types";
import { beside } from "./odds";
import { flies, youIn } from "./who";

const M = SKIRMISH.mates;
/** Everything on a fight that is the player's and nobody else's. */
const OWN = [
  ...(["who", "actions", "shots", "rushed", "boosted", "moved", "fitted", "chrome"] as const),
  ...(["special", "aware", "spare", "items", "traits", "handy", "care", "coat", "popped"] as const),
  ...(["launcher", "quick", "locked", "hidden", "glimpsed", "luck", "quiet", "talk"] as const),
  ...(["rank", "injury", "numb", "stood", "ward", "extra", "sure", "arms", "grenades"] as const),
  ...(["cards", "threw", "warned", "done", "covered", "pointed", "vest"] as const),
  ...(["scope", "stash", "exit", "tally", "pair", "learned", "kick"] as const),
  ...(["tip", "shy", "paid"] as const),
];
export type Own = Partial<Pick<Skirmish, (typeof OWN)[number]>>;
/** The parts of a fight with somebody's name in them. */
const NAMED = ["fighters", "order", "fires", "fuses", "lobs", "omens", "goal"] as const;

export const mateIn = (state: Pick<Skirmish, "mate" | "fighters">): Fighter | null =>
  state.mate ? (state.fighters[state.mate.id] ?? null) : null;
/** Whether they have anything left to do this turn. */
export const mateReady = (state: Skirmish) => {
  const mate = mateIn(state);
  return !!mate && !mate.down && state.mate!.actions > 0;
};
export const newMate = (id: string): Mate => ({
  id,
  actions: M.actions,
  shots: 0,
  rushed: false,
  moved: false,
  uses: M.uses,
});

/** Words that only look like somebody's name. */
const KEPT = new Set(["side", "role", "as", "name", "kind"]);
/** One name for the other, everywhere. */
function swapped<T>(value: T, mate: string, key = ""): T {
  if (typeof value === "string") {
    if (KEPT.has(key)) return value;
    return (value === "you" ? mate : value === mate ? "you" : value) as T;
  }
  if (Array.isArray(value)) return value.map((v) => swapped(v, mate)) as T;
  if (!value || typeof value !== "object") return value;
  return Object.fromEntries(
    Object.entries(value).map(([k, v]) => [
      k === "you" ? mate : k === mate ? "you" : k,
      swapped(v, mate, k),
    ]),
  ) as T;
}
const renamed = (state: Skirmish, mate: string): Skirmish => ({
  ...state,
  ...(Object.fromEntries(
    NAMED.flatMap((k) => (state[k] === undefined ? [] : [[k, swapped(state[k], mate)]])),
  ) as Partial<Skirmish>),
});
/** Take these off a fight, and leave no trace of the ones that were never there. */
function without(state: Skirmish): Skirmish {
  const next: Partial<Skirmish> = { ...state };
  for (const key of OWN) delete next[key];
  return next as Skirmish;
}
const own = (state: Skirmish): Own =>
  Object.fromEntries(OWN.flatMap((k) => (state[k] === undefined ? [] : [[k, state[k]]])));

/** The fight with them where the player was. */
export function lend(state: Skirmish): Skirmish {
  if (state.lent || !state.mate) return state;
  const { mate } = state;
  const { blade, skill } = state.fighters[mate.id]!;
  return {
    ...without(renamed(state, mate.id)),
    who: "solo",
    actions: mate.actions,
    shots: mate.shots,
    rushed: mate.rushed,
    moved: mate.moved,
    boosted: false,
    fitted: [],
    chrome: {},
    special: 0,
    aware: null,
    spare: null,
    locked: false,
    injury: null,
    stash: null,
    grenades: {},
    exit: state.exit && { ...state.exit, yours: false },
    arms: blade ? [{ blade, hand: skill }] : [],
    tally: { ...state.tally },
    lent: { id: mate.id, own: own(state) },
  };
}
/** And back the way it was, with what they have done done. */
export function giveBack(state: Skirmish): Skirmish {
  if (!state.lent) return state;
  const { id, own } = state.lent;
  const { actions, shots, rushed, moved, tally } = state;
  const { lent: _, ...rest } = renamed(without(state), id);
  return {
    ...rest,
    ...own,
    tally: { ...own.tally!, broken: tally.broken },
    mate: { ...state.mate!, actions, shots, rushed, moved },
  } as Skirmish;
}
/** What happened, told of whoever it happened to. */
export const toldOf = (events: SkirmishEvent[], id: string) => swapped(events, id);
/** The same person, whoever is standing where the player does. */
export const trueId = (state: Skirmish, id: string) =>
  state.lent ? (id === "you" ? state.lent.id : id === state.lent.id ? "you" : id) : id;
export const swapIds = <T>(value: T, id: string) => swapped(value, id);

/** What they can be told to do. The rest is the player's own. */
const CAN: readonly SkirmishAction["kind"][] = [
  ...(["move", "shoot", "strike", "takedown", "hunker", "watch", "reload", "swap"] as const),
  ...(["wreck", "topple", "douse", "return", "work", "help"] as const),
];
export function mateRefusal(state: Skirmish, does: MateAction): string | null {
  const mate = mateIn(state);
  if (!mate || state.lent) return "There is nobody with you.";
  if (mate.down) return "They are down.";
  return CAN.includes(does.kind) ? null : "That is for you to do.";
}

const B = SKIRMISH.bleeding;
/** Whether going down could be the end of them, if nobody gets there. Everybody else has
 * whatever happens to them happen there and then. */
export const bleeds = (f: Fighter) =>
  f.side === "you" && f.role !== "you" && f.role !== "turret" && f.role !== "officer" && !flies(f);
/** Down, and how long they have. Somebody who has only been put to sleep has all day. */
export function fallen(f: Fighter, spares: boolean) {
  // In a fight saved before anybody could bleed, that they had been up once was put like this.
  if (f.beyond) f.raised = true;
  f.beyond = false;
  if (!spares) f.bleeding = f.raised ? B.again : B.first;
}
/** A turn goes by. */
export function bleedOut(turn: Turn) {
  for (const f of Object.values(turn.state.fighters)) {
    if (!f.down || !f.bleeding) continue;
    f.bleeding--;
    if (f.bleeding) turn.say({ type: "bleed", id: f.id, left: f.bleeding });
    else lost(turn, f);
  }
}
function lost(turn: Turn, f: Fighter, left?: true) {
  delete f.bleeding;
  f.beyond = true;
  turn.say({ type: "lost", id: f.id, ...(left && { left }) });
}
/** Whoever still needs somebody to get to them. */
export const bleeding = (state: Pick<Skirmish, "fighters" | "order">) =>
  state.order.map((id) => state.fighters[id]!).filter((f) => f.down && !!f.bleeding);
/** The player is out of the door, and nobody is coming for whoever is on the floor. */
export function leftBehind(turn: Turn) {
  for (const f of bleeding(turn.state)) lost(turn, f, true);
}
/** What seeing to somebody takes: getting them up is most people's whole turn. */
export const helpCost = (state: Skirmish, them: Fighter) =>
  them.down &&
  !them.raised &&
  youIn(state).role !== "sawbones" &&
  (state.lent || state.who !== "medtech")
    ? M.cost
    : 1;

/** Whether somebody could be seen to by whoever's turn it is, and what that would come to. */
export function helpRefusal(state: Skirmish, id: string): string | null {
  const you = youIn(state);
  const them = state.fighters[id];
  if (!them || them.side !== "you" || them.id === "you" || them.role === "turret")
    return "Not them.";
  if (!beside(you.tile, them.tile)) return "Get right beside them first.";
  if (them.down) {
    if (them.beyond) return "They are gone.";
    if (them.raised && !them.bleeding) return "They will live. They are not getting up again.";
    return state.actions < helpCost(state, them) ? "That takes your whole turn." : null;
  }
  if (you.role !== "sawbones") return "They are on their feet.";
  if (!state.mate?.uses) return "They have nothing left in the bag.";
  return them.hp < them.hpMax ? null : "They're not hurt.";
}
export function doHelp(turn: Turn, id: string) {
  const { state, you } = turn;
  const them = state.fighters[id]!;
  turn.spend(helpCost(state, them));
  if (them.down && them.raised) {
    delete them.bleeding;
    return turn.say({ type: "staunch", id: you.id, targetId: id });
  }
  if (them.down) {
    turn.getUp(them, M.raises);
    them.raised = true;
    // On their feet, and not much more, until the next turn.
    them.staggered = false;
    if (state.mate?.id === id) state.mate = { ...state.mate, actions: 0 };
    return turn.say({ type: "raise", id: you.id, targetId: id, at: them.tile, hp: them.hp });
  }
  state.mate = { ...state.mate!, uses: state.mate!.uses - 1 };
  const healed = Math.min(M.heals, them.hpMax - them.hp);
  them.hp += healed;
  turn.say({ type: "mend", id: you.id, targetId: id, healed, hp: them.hp });
}
