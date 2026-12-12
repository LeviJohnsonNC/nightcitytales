import rules from "../data/rules/dispatch.json";
import { rangeMetres, type Arena, type Point } from "./battlefield";
import { shotObstacles, type CoverDamage } from "./cover";
import { evidencePosition, type EvidenceLayout } from "./evidenceObjective";

export const DISPATCH_WAIT_ROUND = rules.waitRound;
export const DISPATCH_DESK_ROUND = rules.deskRound;
export const DISPATCH_MOVES = [
  "handoff",
  "bluff",
  "intercom",
  "blackout",
  "conceal",
  "verify",
  "read",
  "noise",
] as const;
export type DispatchMove = (typeof DISPATCH_MOVES)[number];
export type DispatchExit = "reception" | "staff";
export type DispatchPlan = { move: DispatchMove; exit?: DispatchExit };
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
  return move === "handoff" || move === "bluff" || move === "intercom";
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
  return !!(state.conceal?.success || state.blackout?.success);
}

/** Freeze what each guard could see when the player committed. Knowledge of
 * the real exchange survives a later blackout or an audible diversion. */
export function dispatchAudience(s: DispatchSituation, move: DispatchMove) {
  const { guards, state, witness, arena, cover, at } = s;
  if (move === "verify")
    return [...guards]
      .sort((a, b) => rangeMetres(at, a.position) - rangeMetres(at, b.position))
      .slice(0, 1);
  if (move === "handoff" && (paperworkHidden(state) || !witness)) return [];
  const informed = state.handoff?.success ? state.handoff.observers : [];
  return guards.filter((g) => {
    if (move === "handoff")
      return shotObstacles(arena, g.position, witness!.position, cover).length === 0;
    if (move === "read" || move === "conceal" || move === "blackout") return true;
    if (informed.includes(g.id)) return false;
    return move !== "bluff" || shotObstacles(arena, g.position, at, cover).length === 0;
  });
}
export function dispatchRefusal(s: DispatchSituation, plan: DispatchPlan): string | null {
  const { move, exit } = plan;
  const { atDesk, atDoor } = evidencePosition(s.layout, s.at);
  if (!s.canAct) return "Wait until you can act.";
  if (!isDispatchMove(move)) return "Choose a tactic.";
  if (s.state[move]) return "Already tried this fight.";
  const fileTaken = s.taken || s.state.handoff?.success;
  if ((move === "handoff" || move === "verify" || move === "conceal") && fileTaken)
    return "The original has left the desk.";
  if (
    (move === "handoff" || move === "verify") &&
    (!s.witness || !evidencePosition(s.layout, s.witness.position).atDesk)
  )
    return "The dispatcher is gone. You can still take the original.";
  if (move === "blackout" && !atDoor && !atDesk) return "Reach the desk or door controls.";
  if (move === "verify" && !s.guards.length) return "No guard remains to challenge.";
  if (
    (move === "handoff" || move === "verify" || move === "conceal" || move === "intercom") &&
    !atDesk
  )
    return "Reach the transfer desk.";
  if ((move === "conceal" || move === "blackout") && paperworkHidden(s.state))
    return "The paperwork is already hidden.";
  if (move === "blackout" && fileTaken) return "Too late to hide the exchange.";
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
    return "Choose a way out.";
  if (!s.actionReady) return "Action spent. Try on your next turn.";
  return null;
}
