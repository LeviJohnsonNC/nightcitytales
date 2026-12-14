import { centreOf, type Tile, type ReachField } from "./grid";
import rules from "../data/rules/dispatch.json";
import { rangeMetres, type Arena, type Point } from "./battlefield";
import { shotObstacles, type CoverDamage } from "./cover";
import { evidencePosition, type EvidenceLayout } from "./evidenceObjective";

export const DISPATCH_WAIT_ROUND = rules.waitRound;
export const DISPATCH_DESK_ROUND = rules.deskRound;
export const DISPATCH_SIGNAL_ROUND = rules.deskRound + rules.signalRounds;
export const DISPATCH_OPENINGS = [
  "alibi",
  "rift",
  "lead",
  "report",
  "talk",
  "scatter",
  "inspect",
  "doubt",
  "reinforcements",
  "signal",
] as const;
export const DISPATCH_MOVES = [
  "sign",
  "pocket",
  "chime",
  "handoff",
  "bluff",
  "intercom",
  "blackout",
  "conceal",
  "verify",
  "read",
  "noise",
  ...DISPATCH_OPENINGS,
] as const;
export type DispatchMove = (typeof DISPATCH_MOVES)[number];
export type DispatchExit = "reception" | "staff";
export type DispatchPlan = { move: DispatchMove; exit?: DispatchExit; guard?: string };
export type DispatchAttempt = {
  round: number;
  success: boolean;
  exit?: DispatchExit;
  observers: string[];
  at: Point;
};
export type DispatchState = Partial<Record<DispatchMove, DispatchAttempt>> & {
  escaped?: { round: number; exit: DispatchExit };
};

export function isDispatchMove(value: unknown): value is DispatchMove {
  return DISPATCH_MOVES.some((m) => m === value);
}
export function isDispatchExit(value: unknown): value is DispatchExit {
  return value === "reception" || value === "staff";
}
export function needsDispatchExit(move: DispatchMove) {
  return (
    move === "lead" ||
    move === "handoff" ||
    move === "bluff" ||
    move === "intercom" ||
    move === "reinforcements"
  );
}
export function dispatchExitLabel(exit: DispatchExit) {
  return exit === "reception" ? "Reception" : "Staff entrance";
}
const roundNumber = (n: unknown): n is number =>
  typeof n === "number" && Number.isSafeInteger(n) && n > 0;
export function readDispatch(value: unknown): DispatchState | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return;
  const raw = value as Partial<DispatchState>;
  const result: DispatchState = {};
  for (const move of DISPATCH_MOVES) {
    const attempt = raw[move];
    if (
      !attempt ||
      !roundNumber(attempt.round) ||
      typeof attempt.success !== "boolean" ||
      (needsDispatchExit(move) ? !isDispatchExit(attempt.exit) : attempt.exit !== undefined) ||
      !Array.isArray(attempt.observers) ||
      !attempt.observers.every((id) => typeof id === "string" && id.length > 0) ||
      !Number.isFinite(attempt.at?.x) ||
      !Number.isFinite(attempt.at?.y)
    )
      continue;
    result[move] = {
      round: attempt.round,
      success: attempt.success,
      at: { x: attempt.at.x, y: attempt.at.y },
      observers: [...new Set(attempt.observers)],
      ...(attempt.exit ? { exit: attempt.exit } : {}),
    };
  }
  const escaped = raw.escaped;
  if (
    result.handoff?.success &&
    escaped &&
    roundNumber(escaped.round) &&
    escaped.round >= result.handoff.round &&
    isDispatchExit(escaped.exit)
  )
    result.escaped = { round: escaped.round, exit: escaped.exit };
  return Object.keys(result).length ? result : undefined;
}
export function dispatchCheck(move: DispatchMove) {
  return rules.checks[move];
}

export type DispatchActor = { id: string; name: string; position: Point };
export type DispatchSituation = {
  round: number;
  arena: Arena;
  cover: CoverDamage;
  layout: EvidenceLayout;
  at: Point;
  taken: boolean;
  state: DispatchState;
  guards: DispatchActor[];
  witness: DispatchActor | null;
  canAct: boolean;
  actionReady: boolean;
};
export function paperworkHidden(state: DispatchState) {
  return !!(state.conceal?.success || state.blackout?.success || state.pocket?.success);
}

export function dispatchDeadline(state: DispatchState | undefined, atDesk: boolean) {
  if (state?.signal?.success) return DISPATCH_SIGNAL_ROUND;
  return atDesk ? DISPATCH_DESK_ROUND : DISPATCH_WAIT_ROUND;
}

export function dispatchOpening(state: DispatchState | undefined, round: number) {
  for (const move of ["talk", "scatter", "report"] as const) {
    const attempt = state?.[move];
    if (!attempt?.success) continue;
    const through = attempt.round + rules.attentionRounds;
    if (round >= attempt.round && round <= through)
      return { move, through, guards: attempt.observers };
  }
  return null;
}

export const asksWithdrawal = (move: DispatchMove) => move === "verify" || move === "inspect";

export const isDiversion = (move: DispatchMove) =>
  move === "lead" ||
  move === "bluff" ||
  move === "intercom" ||
  move === "noise" ||
  move === "reinforcements";

export const personalStories = ["alibi", "rift", "lead"] as const;
export function isStory(move: DispatchMove) {
  return personalStories.some((story) => story === move);
}
export function addressesGuard(move: DispatchMove) {
  return move === "report" || move === "talk" || move === "doubt" || isStory(move);
}
export function needsListener(move: DispatchMove) {
  return move === "rift" || move === "lead";
}

/** One guard catching a lie doesn't inform the others. No extra mutable
 * trust track. Both the next preview and the handoff read saved attempts. */
export function caughtStory(state: DispatchState, id: string) {
  return personalStories.find((move) => {
    const attempt = state[move];
    return attempt && !attempt.success && attempt.observers.includes(id);
  });
}

export function alibiThrough(state: DispatchState | undefined, round: number, id: string) {
  const attempt = state?.alibi;
  if (!attempt?.success || !attempt.observers.includes(id)) return;
  const through = attempt.round + rules.attentionRounds;
  return round >= attempt.round && round <= through ? through : undefined;
}

export function knowsCarrier(state: DispatchState | undefined, id: string) {
  return !!(
    state?.sign?.success ||
    (state?.handoff?.success && state.handoff.observers.includes(id))
  );
}

/** Eligibility and its explanation come from the same position and memory.
 * Check physical barriers first. A blocked sightline discloses no knowledge. */
export function diversionBarrier(s: DispatchSituation, move: DispatchMove, guard: DispatchActor) {
  const { arena, cover, at, state } = s;
  if (
    isStory(move) &&
    !evidencePosition(s.layout, at).atDesk &&
    rangeMetres(at, guard.position) > rules.voiceMetres
  )
    return "voice";
  if (move === "bluff" && shotObstacles(arena, guard.position, at, cover).length) return "sight";
  if (
    move === "reinforcements" &&
    !evidencePosition(s.layout, at).atDesk &&
    (rangeMetres(at, guard.position) > rules.voiceMetres ||
      shotObstacles(arena, guard.position, at, cover).length)
  )
    return "voice";
  if (knowsCarrier(state, guard.id)) return "witness";
  if (isStory(move) && caughtStory(state, guard.id)) return "skeptical";
  return null;
}

/** Freeze what each guard could see when the player committed. Knowledge of
 * the real exchange survives a later blackout or an audible diversion. */
export function dispatchAudience(s: DispatchSituation, move: DispatchMove, guard?: string) {
  const { guards, state, witness, arena, cover, at } = s;
  if (
    move === "chime" ||
    move === "pocket" ||
    move === "signal" ||
    (move === "handoff" && (paperworkHidden(state) || !witness))
  )
    return [];

  const busy = dispatchOpening(state, s.round)?.guards;
  const { atDesk } = evidencePosition(s.layout, at);
  const audience = guards.filter((g) => {
    if (guard && g.name.toLowerCase() !== guard.toLowerCase()) return false;
    const sees = (point: Point) => shotObstacles(arena, g.position, point, cover).length === 0;
    if (move === "handoff")
      return (
        !busy?.includes(g.id) && !alibiThrough(state, s.round, g.id) && sees(witness!.position)
      );
    if (move === "sign") return true;
    if (move === "inspect") return sees(at);
    if (move === "verify" || move === "read" || move === "conceal" || move === "blackout")
      return true;
    if (isDiversion(move) || isStory(move)) return !diversionBarrier(s, move, g);
    if (move !== "doubt" && knowsCarrier(state, g.id)) return false;
    if (move === "report") return rangeMetres(at, g.position) <= rules.voiceMetres && sees(at);
    if (move === "talk" || move === "doubt")
      return atDesk || (rangeMetres(at, g.position) <= rules.voiceMetres && sees(at));
    if (move === "scatter")
      return (
        sees(at) ||
        (!!witness && evidencePosition(s.layout, witness.position).atDesk && sees(witness.position))
      );
    return false;
  });
  return asksWithdrawal(move) || move === "doubt"
    ? audience.sort((a, b) => rangeMetres(at, a.position) - rangeMetres(at, b.position)).slice(0, 1)
    : audience;
}
export function dispatchRefusal(s: DispatchSituation, plan: DispatchPlan): string | null {
  const { move, exit } = plan;
  const { atDesk, atDoor } = evidencePosition(s.layout, s.at);
  if (!s.canAct) return "Wait until you can act.";
  if (!isDispatchMove(move)) return "Choose a tactic.";
  if (s.state[move]) return "Already tried this fight.";
  if (move === "rift" && s.guards.length < 2) return "There’s no partner left to question.";
  if (move === "alibi" && !s.witness) return "The dispatcher is no longer in the office.";
  if (isStory(move)) {
    const candidates = dispatchAudience(s, move, plan.guard);
    if (!candidates.length) {
      const listener = s.guards.find((g) => g.name === plan.guard);
      if (plan.guard && !listener) return "That listener is no longer here. Choose another guard.";
      if (listener && caughtStory(s.state, listener.id))
        return listener.name + " caught your last lie. Try a different approach.";
      if (listener && knowsCarrier(s.state, listener.id))
        return listener.name + " already knows who has the file.";
      if (
        s.guards.some(
          (g) => (!listener || g === listener) && diversionBarrier(s, move, g) === "voice",
        )
      )
        return "Move within earshot or speak from the transfer desk.";
      return "Nobody here will buy that story.";
    }
    if (needsListener(move) && !plan.guard) return "Choose one guard to address.";
  }
  if (plan.guard && (!addressesGuard(move) || dispatchAudience(s, move, plan.guard).length !== 1))
    return "That guard can’t be reached with this tactic. Choose who to address.";
  if (asksWithdrawal(move) && (s.state.inspect?.success || s.state.verify?.success))
    return "One guard already agreed to stand down. The others won’t take your word for it.";
  if (
    (move === "talk" || move === "report" || move === "scatter") &&
    (s.state.talk?.success || s.state.report?.success || s.state.scatter?.success)
  )
    return "You already caught their attention once. Try a different approach.";
  if (move === "signal" && s.state.handoff) return "The dispatcher has already decided.";
  if (move === "chime" && !atDoor) return "Reach the security door controls to set the chime.";
  if (move === "report" && !dispatchAudience(s, move, plan.guard).length)
    return "Get within speaking distance and in view of a guard who hasn’t seen the exchange.";
  if ((move === "pocket" || move === "sign") && s.state.handoff)
    return "The dispatcher has already decided. Check who has the original.";
  const fileTaken = s.taken || s.state.handoff?.success;
  if (
    (move === "sign" ||
      move === "pocket" ||
      move === "handoff" ||
      move === "verify" ||
      move === "signal" ||
      move === "conceal") &&
    fileTaken
  )
    return "The original has left the desk.";
  if (
    (move === "sign" ||
      move === "pocket" ||
      move === "handoff" ||
      move === "verify" ||
      move === "signal") &&
    (!s.witness || !evidencePosition(s.layout, s.witness.position).atDesk)
  )
    return "The dispatcher is gone. You can still take the original.";
  if (move === "sign" && paperworkHidden(s.state))
    return "The paperwork is hidden. You can still secure it without signing.";
  if (move === "blackout" && !atDoor && !atDesk) return "Reach the desk or door controls.";
  if (move === "verify" && !s.guards.length) return "No guard remains to challenge.";
  if (
    (move === "sign" ||
      move === "pocket" ||
      move === "handoff" ||
      move === "verify" ||
      move === "conceal" ||
      move === "intercom" ||
      move === "scatter" ||
      move === "signal") &&
    !atDesk
  )
    return "Reach the transfer desk.";
  if ((move === "conceal" || move === "blackout") && paperworkHidden(s.state))
    return "The paperwork is already hidden.";
  if (move === "blackout" && fileTaken) return "Too late to hide the exchange.";
  if (move === "inspect" && !dispatchAudience(s, move).length)
    return "Get into view of a guard to sell the disguise.";
  if (move === "scatter" && !dispatchAudience(s, move).length)
    return "Nobody who can see the desk will fall for it.";
  if (
    (move === "talk" || move === "reinforcements" || move === "doubt") &&
    !dispatchAudience(s, move).length
  )
    return atDesk
      ? "No guard will listen."
      : "Get within speaking distance of a guard or use the desk intercom.";
  if (move === "bluff" && s.taken) return "You're carrying the real file.";
  if (
    (move === "bluff" || move === "noise" || move === "intercom") &&
    !dispatchAudience(s, move).length
  ) {
    return move === "bluff"
      ? "No guard here can see the folder and still be fooled."
      : "The remaining guards already know who has the file.";
  }
  if (needsDispatchExit(move) ? !isDispatchExit(exit) : exit !== undefined)
    return move === "handoff" ? "Choose a way out." : "Choose where the guards should look.";
  if (!s.actionReady) return "Action spent. Try on your next turn.";
  return null;
}

/** A pinned pitch can help choose a square. Search only this turn's actual
 * movement field, never a hypothetical walk through another actor. Prefer
 * reaching the full audience, then the shortest walk and less exposure.
 * Nothing in this forecast grants an Action or schedules a roll. */
export function pitchPosition(room: DispatchSituation, plan: DispatchPlan, field: ReachField) {
  if (
    !addressesGuard(plan.move) ||
    !room.actionReady ||
    !room.canAct ||
    (needsListener(plan.move) && !plan.guard) ||
    (needsDispatchExit(plan.move) && !plan.exit)
  )
    return null;
  const current = dispatchAudience(room, plan.move, plan.guard).length;
  if ((plan.guard && current) || current === room.guards.length) return null;
  let best: { tile: Tile; cost: number; exposure: number; names: string[] } | null = null;
  for (const { tile, cost } of field.values()) {
    if (!cost) continue;
    const at = centreOf(tile);
    const candidate = { ...room, at };
    const listeners = dispatchAudience(candidate, plan.move, plan.guard);
    if (listeners.length <= current || dispatchRefusal(candidate, plan)) continue;
    const exposure = room.guards.filter(
      (g) => !shotObstacles(room.arena, g.position, at, room.cover).length,
    ).length;
    if (
      !best ||
      listeners.length > best.names.length ||
      (listeners.length === best.names.length &&
        (cost < best.cost || (cost === best.cost && exposure < best.exposure)))
    )
      best = { tile, cost, exposure, names: listeners.map((g) => g.name) };
  }
  return best;
}
