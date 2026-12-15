import { centreOf, type ReachField } from "./grid";
import { metresBetween } from "./battlefield";
import { opposedPercent } from "./checkOdds";
import { currentCombatant, turnDeathSaveOwed } from "./encounter";
import type { ContactField } from "./closeContact";
import { challengeRange, socialSide, type Voice } from "./intervention";

// The listeners are fixed at the instant of the appeal, even if either side
// moves afterwards. Each NPC spends its own Morale trigger in initiative.
export type Appeal = { round: number; listeners: string[]; success: boolean };
export function readAppeal(value: unknown): Appeal | undefined {
  if (!value || typeof value !== "object") return;
  const { round, listeners, success } = value as Appeal;
  if (
    !Number.isSafeInteger(round) ||
    round < 1 ||
    typeof success !== "boolean" ||
    !Array.isArray(listeners) ||
    !listeners.length ||
    !listeners.every((id) => typeof id === "string" && id.length) ||
    new Set(listeners).size !== listeners.length
  )
    return;
  return { round, listeners: [...listeners], success };
}

type Field = ContactField & { data: Record<string, { appeal?: Appeal }> };

// Public speech never implies private agreement, money, information or immunity.
// Everyone present is shown, including people who won't hear the appeal.
export function appealPreview(field: Field, voice: Voice) {
  const { state, data } = field;
  const actor = currentCombatant(state);
  if (!actor?.isPlayer || state.status !== "active") return;
  const player = data[actor.id]!;
  const turn = player.turn;
  const crowd = state.order.flatMap((id) => {
    const c = state.combatants[id],
      row = data[id];
    if (!c || !row || c.side !== "hostile" || c.defeated || c.hp <= 0) return [];
    return [
      {
        id,
        name: c.name,
        reason: challengeRange(field, player.position, row.position),
        defense: socialSide(c, "REF", c.ref, "Resolve", row.attackSkill),
      },
    ];
  });
  const listeners = crowd.filter((c) => !c.reason);
  const strongest = listeners.slice().sort((a, b) => b.defense.base - a.defense.base)[0];
  const a = socialSide(actor, "COOL", voice.cool, "Persuasion", voice.persuasion);
  const locked =
    actor.hp <= 0 || actor.defeated || turnDeathSaveOwed(state)
      ? "You cannot speak for the group right now."
      : player.appeal
        ? "You already made your appeal this fight."
        : turn?.round === state.round && (turn.actionUsed || turn.shotsThisRound)
          ? "Needs an unused Action."
          : crowd.some((c) => data[c.id]?.grip)
            ? "Release your grip before asking for a truce."
            : null;
  const reason = locked ?? (!strongest ? "No opponent can see and hear you from here." : null);
  return {
    locked,
    actor,
    crowd,
    listeners,
    strongest,
    a,
    reason,
    percent: strongest && opposedPercent(a.base, strongest.defense.base),
  };
}

/** Prefer a legal square that reaches more of the intended group. With
 * nobody in reach, show progress toward the closest opponent as a Move
 * only. The board still owns the actual route, reaction warnings and cost. */
export function appealPosition(
  field: ContactField,
  preview: NonNullable<ReturnType<typeof appealPreview>>,
  reach: ReachField,
) {
  if (preview.locked || preview.listeners.length === preview.crowd.length) return;
  const nearest = (at: { x: number; y: number }) =>
    Math.min(...preview.crowd.map((c) => metresBetween(at, field.data[c.id]!.position)));
  const gap = nearest(field.data[preview.actor.id]!.position);
  return [...reach.values()]
    .filter((s) => s.cost > 0)
    .map(({ tile, cost }) => {
      const at = centreOf(tile);
      const listeners = preview.crowd.filter(
        (c) => !challengeRange(field, at, field.data[c.id]!.position),
      );
      return { at, cost, listeners, gap: nearest(at) };
    })
    .filter(
      (s) =>
        (s.listeners.length > preview.listeners.length &&
          preview.listeners.every((a) => s.listeners.some((c) => a.id === c.id))) ||
        (!preview.listeners.length && s.gap < gap),
    )
    .sort(
      (a, b) =>
        b.listeners.length - a.listeners.length ||
        (a.listeners.length ? a.cost - b.cost : a.gap - b.gap || a.cost - b.cost),
    )[0];
}
