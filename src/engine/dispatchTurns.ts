import type { Point } from "./battlefield";
import { shotObstacles } from "./cover";
import {
  alibiThrough,
  dispatchDeadline,
  dispatchOpening,
  paperworkHidden,
  type DispatchExit,
  type DispatchMove,
  type DispatchState,
} from "./dispatch";
import {
  escapePath,
  evidenceGuardPlan,
  evidencePosition,
  type EvidenceLayout,
} from "./evidenceObjective";
import { samePoint } from "./grid";
import { makeRoomAtDesk } from "./dispatchLayout";
import { manifestGuardMove } from "./warehouseManifest";

function door(layout: EvidenceLayout, exit: DispatchExit) {
  return layout.exits[exit === "staff" ? 1 : 0]!;
}

/** Move and, when eligible, Run on the dispatcher's own turn. Fall back to
 * the nearest reachable exit if the requested one is blocked. A closed
 * security door and other bodies count for both searches. */
export function dispatcherStep(
  input: Parameters<typeof escapePath>[0] & {
    round: number;
    runner: Point;
    carrying: boolean;
    dispatch: DispatchState | undefined;
  },
) {
  const { layout, from, runner, dispatch, round, carrying } = input;
  const handoff = dispatch?.handoff;
  const lastRound = dispatchDeadline(dispatch, evidencePosition(layout, runner).atDesk);
  const waiting =
    !handoff &&
    (!carrying || dispatch?.pocket?.success || dispatch?.sign?.success) &&
    round <= lastRound &&
    evidencePosition(layout, from).atDesk;
  const sidestep = waiting ? makeRoomAtDesk(input) : null;
  if (waiting && !sidestep) return null;

  const requested = handoff?.success && handoff.exit ? door(layout, handoff.exit) : null;
  const route = requested && escapePath({ ...input, layout: { ...layout, exits: [requested] } });
  const blocked =
    requested && route?.length === 1 && !requested.squares.some((p) => samePoint(p, from));
  // Clear the desk at a walk. With the signed file in hand and no other
  // Action needed, use RED Run on the way out. Re-plan from the legal stop
  // so a diagonal cannot borrow part of the next Move. Never bypass a body.
  const first = sidestep ?? (route && !blocked ? route : escapePath(input));
  const stop = first.at(-1)!;
  const run =
    requested &&
    !evidencePosition(layout, from).atDesk &&
    first.length > 1 &&
    !layout.exits.some((e) => e.squares.some((p) => samePoint(p, stop)))
      ? escapePath({
          ...input,
          from: stop,
          layout: blocked ? layout : { ...layout, exits: [requested] },
        })
      : null;
  const path = run ? [...first, ...run.slice(1)] : first;
  const position = path.at(-1)!;
  const exit = layout.exits.find((e) => e.squares.some((p) => samePoint(p, position)));
  const escaped: DispatchExit | null = !exit
    ? null
    : exit === layout.exits[0]
      ? "reception"
      : "staff";
  // Ask the player to step aside only when vacating that exact square
  // would make a route legal. Never route through the player on this turn.
  const playerInWay =
    handoff?.success &&
    !exit &&
    path.length === 1 &&
    escapePath({ ...input, occupied: input.occupied.filter((p) => !samePoint(p, runner)) }).length >
      1;
  return {
    path,
    position,
    escaped,
    playerInWay,
    ran: !!run && run.length > 1,
    makingRoom: !!sidestep,
    label: exit?.label,
    fallback: blocked ? requested.label : null,
    destination: blocked ? layout.exits.find((e) => e !== requested)?.label : requested?.label,
    hasFile: handoff?.success === true,
  };
}

type GuardInput = Parameters<typeof evidenceGuardPlan>[0] & {
  guardId: string;
  round: number;
  courier: Point | null;
  dispatch: DispatchState | undefined;
  responded: DispatchMove[] | undefined;
};
type GuardStep = {
  path: Point[];
  post: string;
  response?: DispatchMove;
  sightedFileAt?: string;
  skipAttack: boolean;
};

function sawSwitch(dispatch: DispatchState | undefined, guardId: string) {
  return dispatch?.handoff?.success && dispatch.handoff.observers.includes(guardId);
}

/** The nearest guard was selected at the time of the confirmation. No
 * substitution if that guard is already out by their initiative slot. */
export function dispatchStandDown(
  dispatch: DispatchState | undefined,
  guardId: string,
  responded: DispatchMove[] | undefined,
) {
  return (["verify", "inspect"] as const).find((move) => {
    const attempt = dispatch?.[move];
    return attempt?.success && attempt.observers[0] === guardId && !responded?.includes(move);
  });
}

export function dispatchDoubt(
  dispatch: DispatchState | undefined,
  guardId: string,
  responded: DispatchMove[] | undefined,
) {
  return (
    dispatch?.doubt?.success &&
    dispatch.doubt.observers[0] === guardId &&
    !responded?.includes("doubt")
  );
}

/** The board and the guard's turn consult the same saved audience. */
export function pendingDispatchDiversion(
  dispatch: DispatchState | undefined,
  guardId: string,
  responded: DispatchMove[] | undefined,
) {
  if (
    dispatch?.sign?.success ||
    sawSwitch(dispatch, guardId) ||
    dispatchStandDown(dispatch, guardId, responded)
  )
    return null;
  for (const move of ["lead", "bluff", "intercom", "noise", "reinforcements"] as const) {
    const attempt = dispatch?.[move];
    if (
      attempt?.success &&
      !responded?.includes(move) &&
      attempt.observers.includes(guardId) &&
      (move === "noise" || attempt.exit)
    )
      return { ...attempt, move };
  }
  return null;
}

/** Use only knowledge this guard acquired. Even a witness must see the
 * courier to track them. Losing sight sends the guard to their own post,
 * independent of the private exit order. */
export function dispatchGuardStep(input: GuardInput): GuardStep {
  const { dispatch, guardId, courier, layout, arena, cover, from, responded } = input;
  const approach = (toward: Point[], target: Point | null) =>
    manifestGuardMove({
      arena,
      cover,
      from,
      toward,
      target,
      occupied: input.occupied,
      allowance: input.allowance,
      circulation: [
        ...layout.controls,
        ...layout.threshold,
        ...layout.exits.flatMap((e) => e.squares),
      ],
    });
  if (sawSwitch(dispatch, guardId)) {
    const visible = courier && shotObstacles(arena, from, courier, cover).length === 0;
    const plan = visible
      ? { path: approach([courier], courier), post: "the dispatcher" }
      : evidenceGuardPlan({ ...input, carrying: false, seen: true });
    return {
      path: plan.path,
      post: plan.post,
      ...(!responded?.includes("handoff") ? { response: "handoff" } : {}),
      skipAttack: false,
    };
  }
  // The public register supersedes any outstanding cover story. A
  // guard spends one activation verifying it, then covers their exit.
  if (dispatch?.sign?.success) {
    if (dispatch.sign.observers.includes(guardId) && !responded?.includes("sign"))
      return { path: [from], post: "the register", response: "sign", skipAttack: true };
    const plan = evidenceGuardPlan({ ...input, carrying: true, seen: true });
    return { path: plan.path, post: plan.post, skipAttack: false };
  }
  if (
    dispatch?.rift?.success &&
    dispatch.rift.observers.includes(guardId) &&
    !responded?.includes("rift")
  )
    return { path: [from], post: "their partner", response: "rift", skipAttack: true };
  // A guard answers only on their own initiative. Attention can still
  // mask a handoff next round after that one response has been consumed.
  const opening = dispatchOpening(dispatch, input.round);
  const busy = opening?.guards.includes(guardId);
  if (opening && busy && !responded?.includes(opening.move)) {
    return { path: [from], post: "their post", response: opening.move, skipAttack: true };
  }
  const attempt = pendingDispatchDiversion(dispatch, guardId, responded);
  if (attempt) {
    const exit = attempt.exit && door(layout, attempt.exit);
    return {
      path: approach(exit ? exit.squares : [attempt.at], null),
      post: exit?.label ?? "the noise",
      response: attempt.move,
      skipAttack: true,
    };
  }
  const alibi = dispatch?.alibi;
  if (alibi && alibiThrough(dispatch, input.round, guardId) && !responded?.includes("alibi")) {
    // They heard the pitch. They don't know where you moved behind a wall.
    const visible = !shotObstacles(arena, from, input.runner, cover).length;
    return {
      path: approach([visible ? input.runner : alibi.at], visible ? input.runner : null),
      post: "the speaker",
      response: "alibi",
      skipAttack: false,
    };
  }
  const plan = evidenceGuardPlan({
    ...input,
    carrying: input.carrying && !busy && !paperworkHidden(dispatch ?? {}),
  });
  return {
    path: plan.path,
    post: plan.post,
    ...(plan.spotsFile ? { sightedFileAt: plan.exit } : {}),
    skipAttack: false,
  };
}
