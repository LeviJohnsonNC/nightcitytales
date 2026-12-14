import {
  dispatchAudience,
  dispatchExitLabel,
  dispatchRefusal,
  isDiversion,
  needsDispatchExit,
  type DispatchExit,
  type DispatchPlan,
  type DispatchSituation,
} from "./dispatch";

// A goal is weaker than a match. It can open a choice of previews, never
// select one, validate a prop, reveal a witness or become a command.
export const DISPATCH_GOALS = [
  "divert",
  "decoy",
  "delay",
  "smuggle",
  "deliver",
  "challenge",
  "hide",
  "bargain",
  "authority",
] as const;
export type DispatchGoal = (typeof DISPATCH_GOALS)[number];
export type Alternative = { first: DispatchPlan; later?: DispatchPlan[] };
export type DispatchGap = { goal: DispatchGoal; destination?: DispatchExit; clarification: string };

export function gap(goal: DispatchGoal, destination?: DispatchExit): DispatchGap {
  const clarification = {
    decoy:
      "There’s no projection equipment here. You can make an empty folder look like the original. Which exit should the guards see you heading toward?",
    divert: destination
      ? "You want their attention on " +
        dispatchExitLabel(destination) +
        ". That method isn’t available here. You can try a false page from the desk or make noise where you stand."
      : "I can’t place a sound or a decoy there. You can draw attention where you stand, or use the desk intercom to send guards toward an exit.",
    delay:
      "You can buy time with questions or make a guard doubt the job. You can’t force a particular answer or an argument.",
    smuggle:
      "The desk has a plain sleeve. You can hide the original in it yourself, then ask the dispatcher to carry it. Each step needs its own check.",
    deliver:
      "The signed original has to leave in person. There’s no collection or delivery service here. Take it yourself or ask the dispatcher to carry it.",
    hide: "There’s a plain sleeve at the desk. Hide the original there? It stays on the desk until someone takes it.",
    bargain:
      "The crew won’t trade safe passage for copies. The signed original has to leave in person. Carry it yourself or ask the dispatcher to take it. You can challenge the transfer or stall the guards first.",
    authority: "Do you want to pose as an inspector or keep the guards busy with questions?",
    challenge:
      "You can challenge the order or try to shake a guard’s loyalty. You can’t impose new terms on the transfer.",
  }[goal];
  return { goal, ...(destination ? { destination } : {}), clarification };
}

export function dispatchAlternatives(
  room: DispatchSituation,
  goal: DispatchGoal,
  destination?: DispatchExit,
  blocked?: DispatchPlan,
): Alternative[] {
  const candidates: Alternative[] = [];
  function add(first: DispatchPlan, later?: DispatchPlan[]) {
    if (first.move === blocked?.move || room.state[first.move]) return;
    const option = later ? { first, later } : { first };
    // A plan can be pinned until we reach the desk. A substitute for a
    // blocked tactic, in contrast, must actually work from this square.
    if (blocked && dispatchRefusal(room, first)) return;
    candidates.push(option);
  }
  const exits = destination ? [destination] : (["reception", "staff"] as const);
  if (goal === "decoy") {
    for (const exit of exits) add({ move: "bluff", exit });
  } else if (goal === "hide") {
    if (!room.taken && !room.state.handoff?.success) add({ move: "conceal" });
  } else if (goal === "bargain" || goal === "authority") {
    add({ move: goal === "authority" ? "inspect" : "verify" });
    add({ move: "talk" });
  } else if (goal === "smuggle" || goal === "deliver") {
    if (!room.witness || room.state.handoff || room.taken) return [];
    for (const exit of exits) {
      const handoff = { move: "handoff", exit } as const;
      if (goal === "smuggle" && !room.state.conceal && !room.state.blackout?.success)
        add({ move: "conceal" }, [handoff]);
      else add(handoff);
    }
  } else if (goal === "divert") {
    if (destination) add({ move: "intercom", exit: destination });
    if (destination && blocked) add({ move: "reinforcements", exit: destination });
    if (!blocked || !destination) add({ move: "noise" });
    if (!destination) for (const exit of exits) add({ move: "intercom", exit });
    if (blocked && !candidates.length) {
      add({ move: "doubt" });
      add({ move: "read" });
    }
  } else {
    add({ move: goal === "delay" ? "talk" : "verify" });
    add({ move: "doubt" });
  }
  return candidates;
}

/** Suggest an opening only if it would actually help against a current
 * observer. The preview reports today's sightlines, never a future result. */
export function protectHandoff(
  room: DispatchSituation,
  first: DispatchPlan,
  remaining: DispatchPlan[],
): Alternative[] {
  if (first.move !== "handoff" || !first.exit || dispatchRefusal(room, first)) return [];
  const watching = dispatchAudience(room, "handoff");
  if (!watching.length) return [];
  const openings: DispatchPlan[] = [{ move: "talk" }, { move: "scatter" }, { move: "conceal" }];
  return openings
    .filter(
      (plan) =>
        !dispatchRefusal(room, plan) &&
        !remaining.some((step) => step.move === plan.move) &&
        dispatchAudience(room, plan.move).some((g) => watching.some((w) => w.id === g.id)),
    )
    .map((plan) => ({ first: plan, later: [first, ...remaining] }));
}

export function rethinkDispatch(room: DispatchSituation, plan: DispatchPlan): Alternative[] {
  if (!dispatchRefusal(room, plan) || (needsDispatchExit(plan.move) && !plan.exit)) return [];
  if (
    plan.move === "lead" ||
    plan.move === "rift" ||
    plan.move === "alibi" ||
    (plan.move === "talk" && plan.guard)
  )
    return [];
  if (isDiversion(plan.move)) return dispatchAlternatives(room, "divert", plan.exit, plan);
  if (plan.move === "report") {
    const talk: DispatchPlan = { move: "talk", ...(plan.guard ? { guard: plan.guard } : {}) };
    if (!dispatchRefusal(room, talk)) return [{ first: talk }];
    if (plan.guard) return [];
    return dispatchAlternatives(room, "delay", undefined, plan);
  }
  if (plan.move === "scatter" || plan.move === "talk") {
    const other = { move: plan.move === "talk" ? "scatter" : "talk" } as const;
    return dispatchRefusal(room, other)
      ? dispatchAlternatives(room, "delay", undefined, plan)
      : [{ first: other }];
  }
  if (plan.move === "inspect" || plan.move === "verify")
    return dispatchAlternatives(room, "challenge", undefined, plan);
  return [];
}

/** Lead with a preview that works now. A position-dependent suggestion
 * stays available with its actual obstacle. Never replace it with another
 * audience, spend a second attempt or imply the file is still on the desk. */
export function rankOfficeChoices(room: DispatchSituation, choices: DispatchPlan[]): Alternative[] {
  const possible = choices.filter(({ move }) => {
    if (room.state[move]) return false;
    if (move === "rift" && room.guards.length < 2) return false;
    if (move === "alibi" && !room.witness) return false;
    if (move === "conceal" && (room.taken || room.state.handoff?.success)) return false;
    if (move === "handoff" || move === "pocket" || move === "sign")
      return !room.taken && !room.state.handoff && !!room.witness;
    return true;
  });
  const blocked = (plan: DispatchPlan) => Number(!!dispatchRefusal(room, plan));
  return possible.sort((a, b) => blocked(a) - blocked(b)).map((first) => ({ first }));
}
