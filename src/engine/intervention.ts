import rules from "@/data/rules/intervention.json";
import { metresBetween, type Point } from "./battlefield";
import { shotObstacles } from "./cover";
import { playerCombatant, currentCombatant, turnDeathSaveOwed, type Combatant } from "./encounter";
import { woundActionPenalty, combatMoveSquares } from "./combat";
import { centreOf, pathTo, reachableTiles, tileOf, tileKey } from "./grid";
import { opposedPercent } from "./checkOdds";
import type { ContactField } from "./closeContact";
import type { OpposedSide } from "./opposedCheck";
import { LAST_CALL_CREW } from "./missions/lastCall";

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

export function protectedPeople(field: ContactField) {
  return field.state.order.flatMap((id) => {
    const c = field.state.combatants[id],
      key = field.data[id]?.key;
    return c &&
      c.side === "neutral" &&
      c.hp > 0 &&
      !c.defeated &&
      (key === "dispatcher" || LAST_CALL_CREW.some((p) => p.id === key))
      ? [c]
      : [];
  });
}

export function socialSide(
  c: Combatant,
  statLabel: string,
  statValue: number,
  skillLabel: string,
  skillValue: number,
) {
  const wound = woundActionPenalty(c.woundState);
  const roll: OpposedSide = {
    name: c.name,
    statLabel,
    statValue,
    skillLabel,
    skillValue,
    modifiers: wound ? [{ label: "Wound", value: wound }] : [],
  };
  return { roll, base: statValue + skillValue + wound };
}

export function challengeRange(field: ContactField, from: Point, at: Point) {
  if (metresBetween(from, at) > rules.reachMetres)
    return "Get within " + rules.reachMetres + " m to be heard.";
  if (shotObstacles(field.arena, from, at, field.cover).length)
    return "They need a clear view of you.";
  return null;
}

// Both a projected win and the actual roll create the same response.
// A step backward remains conditional on the player keeping their distance.
export function attentionFor(
  choice: Omit<ProtectionChoice, "targetId">,
  at: Point,
  round: number,
  success: boolean,
): Attention {
  return {
    ...(choice.bargain && { bargain: true }),
    ...(choice.standstill && { standstill: true }),
    personId: choice.personId,
    method: choice.method,
    at,
    round,
    status: success ? "drawn" : "resisted",
  };
}

function motionConflict(field: Field, choice: ProtectionChoice, at: Point) {
  const motion = choice.requiredMotion;
  if (!motion && !choice.bargain) return null;
  if (motion && ((motion === "hold") !== !!choice.standstill || choice.bargain))
    return "That tactic conflicts with the movement you requested.";
  const id = choice.targetId;
  const guard = field.data[id]!;
  const attention = attentionFor(choice, at, field.state.round, true);
  const answer = answerChallenge(
    { ...field, data: { ...field.data, [id]: { ...guard, attention } } },
    id,
  );
  const end = answer?.path.at(-1);
  if (!answer || !end) return "I can’t verify the listener’s response from here.";
  if (motion === "hold") return answer.path.length === 1 ? null : "That would move the listener.";
  const before = metresBetween(at, guard.position);
  const after = metresBetween(at, end);
  if (choice.bargain) return after > before ? null : "There’s no room to step back from you here.";
  return after < before ? null : "They can’t get any closer to you from here.";
}

export function interventionPreview(field: Field, profile: Voice, choice: ProtectionChoice) {
  const { state, data } = field;
  const actor = currentCombatant(state),
    target = state.combatants[choice.targetId];
  // The player can buy their own opening even when there is no escort.
  const person =
    choice.personId === actor?.id
      ? actor
      : protectedPeople(field).find((p) => p.id === choice.personId);
  const method = choice.method;
  if (
    state.status !== "active" ||
    !actor?.isPlayer ||
    !target ||
    target.side !== "hostile" ||
    target.defeated ||
    target.hp <= 0 ||
    !person ||
    (choice.bargain !== undefined && (choice.bargain !== true || choice.standstill !== true)) ||
    (choice.standstill !== undefined && (choice.standstill !== true || method !== "persuasion")) ||
    (method !== "acting" && method !== "persuasion")
  )
    return;
  const runner = data[actor.id]!,
    guard = data[target.id]!;
  const turn = runner.turn;
  const a = socialSide(
    actor,
    "COOL",
    profile.cool,
    method === "acting" ? "Acting" : "Persuasion",
    profile[method],
  );
  const b = socialSide(target, "REF", target.ref, "Resolve", guard.attackSkill);
  const locked =
    actor.hp <= 0 || actor.defeated || turnDeathSaveOwed(state)
      ? "You cannot act right now."
      : turn?.round === state.round && (turn.actionUsed || turn.shotsThisRound)
        ? "Needs an unused Action."
        : guard.attention
          ? "They’ve heard your play. One attempt per opponent."
          : null;
  const reason =
    locked ??
    challengeRange(field, runner.position, guard.position) ??
    motionConflict(field, choice, runner.position);
  return {
    actor,
    target,
    person,
    bargain: choice.bargain,
    standstill: choice.standstill,
    a,
    b,
    locked,
    reason,
    percent: opposedPercent(a.base, b.base),
  };
}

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

// Rank only legal player stops. Standing between two people changes occupancy,
// never creates bulletproof cover. The real route planner checks every finalist.
export function protectionStops(
  field: ContactField,
  reach: import("./grid").ReachField,
  personId: string,
  targetId?: string,
) {
  const person = field.data[personId]?.position,
    target = targetId && field.data[targetId]?.position;
  if (!person) return [];
  const midpoint = target && { x: (person.x + target.x) / 2, y: (person.y + target.y) / 2 };
  const stops = [...reach.values()]
    .filter((s) => s.cost > 0)
    .map(({ tile, cost }) => {
      const at = centreOf(tile);
      const between =
        !!target &&
        metresBetween(at, person) < metresBetween(target, person) &&
        metresBetween(at, target) < metresBetween(target, person) &&
        Math.abs(
          (at.x - person.x) * (target.y - person.y) - (at.y - person.y) * (target.x - person.x),
        ) <= metresBetween(person, target);
      const clear = !!target && !challengeRange(field, at, target);
      return {
        at,
        cost,
        between,
        clear,
        approach: false,
        offset: metresBetween(at, midpoint || person),
      };
    });
  // No incentive to spend a Move on an arbitrary square. When a clear sightline
  // is beyond this Move, find a legal route to one and offer just the first leg.
  if (target && stops.length && !stops.some((s) => s.clear)) {
    const step = approachStep(field, reach, (at) => !challengeRange(field, at, target));
    const selected = step && stops.find((s) => s.at.x === step.at.x && s.at.y === step.at.y);
    if (selected) selected.approach = true;
  }
  const ordered = stops.sort((a, b) => a.cost - b.cost || a.offset - b.offset);
  const best = [...stops].sort((a, b) => a.offset - b.offset || a.cost - b.cost);
  return [
    ...new Set([
      best.find((s) => s.between && s.clear),
      ordered.find((s) => s.clear || s.approach),
      ...ordered.slice(0, 4),
      ...best.slice(0, 2),
    ]),
  ].filter((s) => !!s);
}

// A snapshot can establish a path, never that people will stay put.
// Offer only a nonzero stop on the current board's legal movement field.
export function approachStep(
  field: ContactField,
  reach: import("./grid").ReachField,
  accepts: (at: Point) => boolean,
) {
  const actor = currentCombatant(field.state);
  if (!actor?.isPlayer || reach.size < 2) return;
  const { arena, cover } = field;
  const occupied = field.state.order
    .filter((id) => id !== actor.id && !field.state.combatants[id]!.defeated)
    .map((id) => field.data[id]!.position);
  const all = reachableTiles({
    arena,
    cover,
    occupied,
    from: tileOf(arena, field.data[actor.id]!.position),
    allowance: Infinity,
  });
  const goal = [...all.values()]
    .sort((a, b) => a.cost - b.cost)
    .find((s) => accepts(centreOf(s.tile)));
  const next =
    goal &&
    pathTo(all, goal.tile)
      ?.reverse()
      .find((tile) => reach.has(tileKey(tile)));
  if (!goal || !next) return;
  const step = reach.get(tileKey(next));
  if (!step?.cost) return;
  return { at: centreOf(next), cost: step.cost, total: goal.cost };
}
