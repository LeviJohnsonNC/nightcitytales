/** What a fight is about, in as few words as it takes: for the corner of the screen, for the
 * moment it is settled, and for the record afterwards. */
import {
  goalRounds,
  mateIn,
  workRate,
  type Fighter,
  type Goal,
  type Skirmish,
} from "@/engine/skirmish";
import { nameOf } from "./skirmishCast";

const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;
const whoIs = (state: Skirmish, id: string | undefined, or = "them") =>
  id && state.fighters[id] ? named(state.fighters[id]) : or;
/** Their name in the middle of a sentence. */
const named = (f: Fighter) => nameOf(f).replace(/^The /, "the ");

/** What has to be seen to, in the middle of a sentence. */
export const thing = ({ goal }: Pick<Skirmish, "goal">) => {
  const name = goal?.work?.name ?? "";
  return name === name.toUpperCase() ? name : name.charAt(0).toLowerCase() + name.slice(1);
};

export type GoalLine = {
  /** What there is to do. */
  says: string;
  /** What about it matters this turn. */
  more: string;
  /** How far along, out of how much, where there is any such thing. */
  done?: number;
  need?: number;
  /** It is nearly too late. */
  urgent: boolean;
  /** It is too late. */
  missed: boolean;
};
export function goalLine(state: Skirmish): GoalLine | null {
  const { goal } = state;
  if (!goal || goal.kind === "all") {
    const theirs = Object.values(state.fighters).find((f) => f.wanted);
    if (!theirs || theirs.gone) return null;
    const { down } = theirs;
    const more = down ? `${nameOf(theirs)} is down` : `They came for ${nameOf(theirs)}`;
    return { says: `Keep ${nameOf(theirs)} alive`, more, urgent: !!down, missed: false };
  }
  const left = goalRounds(state);
  const guard = goal.guard ? state.fighters[goal.guard] : undefined;
  const line = (says: string, more = "", rest: Partial<GoalLine> = {}): GoalLine => ({
    says: goal.says ?? says,
    more: guard?.down && !guard.gone ? `${nameOf(guard)} is down` : more,
    urgent: false,
    missed: false,
    ...rest,
  });
  if (goal.now === "missed")
    return {
      ...line("", ""),
      says: goalSaid(state, "missed"),
      more: "Get out, or finish it",
      missed: true,
    };
  switch (goal.kind) {
    case "hold":
      return line(
        "Hold out",
        left === 1 ? "Last round" : `${plural(left ?? 0, "round")} to go`,
        goal.rounds ? { done: goal.rounds - (left ?? 0), need: goal.rounds } : {},
      );
    case "work": {
      const { done, need } = goal.work!;
      return line(
        `Get to the ${thing(state)}`,
        left === null ? "" : left === 1 ? "Last round" : `${plural(left, "round")} left`,
        { done, need, urgent: left !== null && left <= 2 },
      );
    }
    case "catch": {
      const who = state.fighters[goal.who!]!;
      if (goal.until && !who.runs)
        return line(`Stop ${named(who)}`, "Runs for it when it goes badly");
      const waits = Math.max(0, (who.runs ?? 0) - state.round);
      return line(
        `Stop ${named(who)}`,
        waits ? `Runs for it in ${plural(waits, "round")}` : "Running for the way out",
        { urgent: !waits },
      );
    }
    case "out":
      return line(guard ? `Get ${nameOf(guard)} out` : "Get out", "Both of you, to the way out");
    case "boss": {
      const who = state.fighters[goal.who!]!;
      return line(`Take ${named(who)} down`);
    }
  }
}
/** The moment it is settled, one way or another. */
export function goalSaid(state: Skirmish, now: Goal["now"] | "lost"): string {
  const { goal } = state;
  const guard = whoIs(state, goal?.guard);
  if (now === "lost") return `${guard} is down`;
  if (now === "missed")
    return goal?.kind === "catch"
      ? `${whoIs(state, goal.who)} got away`
      : goal?.kind === "work" && goal.work?.broken
        ? "Not like that"
        : "Too late";
  switch (goal?.kind) {
    case "hold":
      return "You held";
    case "work":
      return goal.work?.broken ? "In pieces. That will do" : "Done";
    case "catch":
      return "Not going anywhere";
    case "out":
      return "Out";
    default:
      return "Done";
  }
}
/** The button for it, and what pressing it would come to. */
export function workWords(state: Skirmish): { label: string; tip: string; next: string } | null {
  const work = state.goal?.now === "on" ? state.goal.work : undefined;
  if (!work) return null;
  const n = Math.min(workRate(state), work.need - work.done);
  return {
    label: "Work on it",
    tip: `Hands on the ${thing(state)}: ${work.done + n} of ${work.need} after this.${work.breaks ? " Or shoot it to pieces." : ""}`,
    next: work.done + n >= work.need ? "That would finish it." : "",
  };
}
/** Whoever could be seen to from here, the worst off of them first. */
export function helpable(state: Skirmish, refuse: (id: string) => string | null): Fighter | null {
  const all = Object.values(state.fighters).filter((f) => f.side === "you" && !refuse(f.id));
  return (
    all.sort(
      (a, b) =>
        +b.down - +a.down ||
        (a.bleeding ?? 9) - (b.bleeding ?? 9) ||
        a.hp / a.hpMax - b.hp / b.hpMax,
    )[0] ?? null
  );
}
/** Whoever is at the end of the bar across the top: the one worth a fight to themselves. */
export const bossIn = (state: Skirmish): Fighter | null =>
  Object.values(state.fighters).find((f) => f.boss && !f.down) ?? null;
export const mateName = (state: Skirmish) => {
  const mate = mateIn(state);
  return mate && nameOf(mate);
};
