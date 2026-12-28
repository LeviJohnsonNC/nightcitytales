import rules from "@/data/rules/intervention.json";
import { metresBetween, type Point } from "./battlefield";
import { playerCombatant } from "./encounter";
import { combatMoveSquares } from "./combat";
import { centreOf, pathTo, reachableTiles, tileOf } from "./grid";
import type { ContactField } from "./closeContact";

export const methods = { persuasion: "Challenge", acting: "Make a scene" } as const;
export type Approach = keyof typeof methods;
export type ProtectionChoice = {
  // Review only. Never persist a request as if the listener had agreed.
  requiredMotion?: "hold" | "approach";
  bargain?: true;
  targetId: string;
  personId: string;
  method: Approach;
  standstill?: true;
};
export type Voice = { cool: number; acting: number; persuasion: number };
export type Attention = {
  bargain?: true;
  standstill?: true;
  personId: string;
  method: Approach;
  round: number;
  at: Point;
  status: "resisted" | "drawn" | "answered";
};
export function readAttention(raw: unknown): Attention | undefined {
  if (!raw || typeof raw !== "object") return;
  const { personId, method, round, at, status, standstill, bargain } = raw as Attention;
  if (
    (bargain !== undefined && (bargain !== true || standstill !== true)) ||
    (standstill !== undefined && (standstill !== true || method !== "persuasion")) ||
    typeof personId !== "string" ||
    !personId ||
    (method !== "acting" && method !== "persuasion") ||
    !Number.isInteger(round) ||
    round < 1 ||
    !Number.isFinite(at?.x) ||
    !Number.isFinite(at?.y) ||
    !["resisted", "drawn", "answered"].includes(status)
  )
    return;
  return {
    ...(bargain && { bargain }),
    ...(standstill && { standstill }),
    personId,
    method,
    round,
    at: { x: at.x, y: at.y },
    status,
  };
}

type Field = ContactField & {
  data: Record<string, { attention?: Attention; move: number }>;
};

export function keptDistance(offeredAt: Point, current: Point, listener: Point) {
  return metresBetween(current, listener) >= metresBetween(offeredAt, listener);
}

/** One legal approach towards the original call, regardless of a later
 * split Move. Never follow hidden motion or pass through another person. */
export function answerChallenge(field: Field, id: string) {
  const row = field.data[id],
    actor = field.state.combatants[id],
    mark = row?.attention;
  if (
    !row ||
    !actor ||
    mark?.status !== "drawn" ||
    actor.side !== "hostile" ||
    actor.hp <= 0 ||
    actor.defeated ||
    field.state.round < mark.round ||
    field.state.round > mark.round + 1
  )
    return;
  // A counteroffer is tested on the listener's activation. The saved
  // location is where the player made the offer, never a tracking target.
  const player = playerCombatant(field.state);
  const now = player && field.data[player.id]?.position;
  if (mark.bargain && (!now || !keptDistance(mark.at, now, row.position)))
    return { mark, path: [row.position], lapsed: true };
  if (mark.standstill && !mark.bargain) return { mark, path: [row.position] };
  const { arena, cover } = field;
  const from = tileOf(arena, row.position);
  const occupied = field.state.order.flatMap((key) =>
    key !== id && !field.state.combatants[key]!.defeated ? [field.data[key]!.position] : [],
  );
  const steps = reachableTiles({
    arena,
    cover,
    from,
    occupied,
    allowance: Math.min(
      mark.bargain ? rules.yieldSquares : rules.responseSquares,
      combatMoveSquares(row.move, actor.woundState),
    ),
  });
  let best = from,
    distance = metresBetween(row.position, mark.bargain ? now! : mark.at);
  for (const { tile } of steps.values()) {
    const next = metresBetween(centreOf(tile), mark.bargain ? now! : mark.at);
    if (mark.bargain ? next > distance : next < distance) {
      best = tile;
      distance = next;
    }
  }
  return { path: (pathTo(steps, best) ?? [from]).map(centreOf), mark };
}
