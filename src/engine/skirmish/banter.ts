/** Somebody the player knows, talking while it goes on. `people-fight-talk.json` has the words.
 *
 * It is worked out from what has already happened, never from a die, so nothing in a fight goes
 * any differently for it. */
import talk from "@/data/rules/people-fight-talk.json";
import type { FriendRole } from "./rules";
import type { Skirmish, SkirmishEvent, Voice } from "./types";
import { youIn } from "./who";

type Lines = Record<string, Record<string, readonly string[]>>;
const LINES = talk.lines as Lines;
const ABOUT = talk.about as Record<string, readonly string[]>;
/** Under this share of their Hit Points somebody says something about it. */
const POORLY = 0.35;

const hashed = (text: string) =>
  [...text].reduce((n, c) => Math.imul(n ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);
/** One of these that has not been said yet. */
function pick(lines: readonly string[], said: readonly string[], seed: string): string | null {
  const left = lines.filter((l) => !said.includes(l));
  return left.length ? left[hashed(seed) % left.length]! : null;
}
export const linesOf = (as: FriendRole) => LINES[as] ?? {};

type Cue = { at: number; voice: Voice; lines: readonly string[]; loud: boolean };
/** Everything just now that somebody would say something about, whatever matters most first. */
function* cues(before: Skirmish, state: Skirmish, events: SkirmishEvent[]): Generator<Cue> {
  const voices = (state.voices ?? []).filter((v) => state.fighters[v.id] && LINES[v.as]);
  const up = voices.filter((v) => !state.fighters[v.id]!.down);
  const cue = (at: number, voice: Voice | undefined, what: string, loud = false): Cue[] =>
    voice ? [{ at, voice, lines: LINES[voice.as]![what] ?? [], loud }] : [];
  const find = (test: (e: SkirmishEvent) => boolean) => events.findIndex(test);
  for (const v of voices) {
    const down = find((e) => e.type === "down" && e.id === v.id);
    if (down >= 0 && !state.fighters[v.id]!.beyond) yield* cue(down, v, "down", true);
    const last = find((e) => e.type === "bleed" && e.id === v.id && e.left === 1);
    if (last >= 0) yield* cue(last, v, "last", true);
    const raised = find((e) => e.type === "raise" && e.targetId === v.id);
    if (raised >= 0) yield* cue(raised, v, "up", true);
    const pair = find((e) => e.type === "pair" && e.withId === v.id);
    if (pair >= 0) yield* cue(pair, v, "pair", true);
  }
  const other = find(
    (e) =>
      e.type === "down" &&
      e.id !== "you" &&
      state.fighters[e.id]?.side === "you" &&
      state.fighters[e.id]?.role !== "turret",
  );
  if (other >= 0) yield* cue(other, up[0], "other", true);
  const goal = find((e) => e.type === "goal" && e.now === "met");
  if (goal >= 0 && state.goal?.kind !== "all") yield* cue(goal, up[0], "goal", true);
  if (state.outcome === "won") yield* cue(events.length - 2, up[0], "won", true);
  if (!state.said?.length && state.round === 1) yield* cue(-1, up[0], "start", true);
  if (state.outcome) return;
  const [was, now] = [youIn(before), youIn(state)];
  if (now.hp <= now.hpMax * POORLY && was.hp > was.hpMax * POORLY)
    yield* cue(events.length - 1, up[0], "youHurt");
  const more = find((e) => e.type === "warning" || e.type === "arrive");
  if (more >= 0) yield* cue(more, up[0], "more");
  // What the two of them have been through is for when there is a breath to say it in.
  const breath = find((e) => e.type === "turn" && e.side === "you" && e.round >= 2);
  if (breath >= 0)
    for (const v of up) {
      const all = v.knows.flatMap((k) => ABOUT[k] ?? []);
      if (all.length && !all.some((l) => state.said?.includes(l)))
        yield { at: breath, voice: v, lines: all, loud: false };
    }
  const down = events.flatMap((e, at) =>
    e.type === "down" && state.fighters[e.id]?.side === "them" ? [{ at, by: e.by }] : [],
  );
  for (const { at, by } of down)
    yield* cue(
      at,
      by === "you" ? up[0] : up.find((v) => v.id === by),
      by === "you" ? "yours" : "theirs",
    );
}

/** What has just happened, with anything anybody has to say about it put where they say it.
 * One of them at a time, and never the same thing twice. */
export function spoken(
  before: Skirmish,
  done: { state: Skirmish; events: SkirmishEvent[] },
): { state: Skirmish; events: SkirmishEvent[] } {
  const { state, events } = done;
  if (!state.voices?.length || !events.length) return done;
  const said = state.said ?? [];
  for (const { at, voice, lines, loud } of cues(before, state, events)) {
    if (!loud && state.spoke === state.round) continue;
    const line = pick(lines, said, `${voice.id}:${state.round}:${said.length}`);
    if (!line) continue;
    const next = events.slice();
    next.splice(Math.max(0, at + 1), 0, { type: "word", id: voice.id, line });
    return { state: { ...state, said: [...said, line], spoke: state.round }, events: next };
  }
  return done;
}
