import type { ScenePlan } from "./scenePlan";
import { shotObstacles } from "./cover";
import { currentCombatant, turnDeathSaveOwed } from "./encounter";
import type { ContactField } from "./closeContact";
import {
  approachStep,
  challengeRange,
  socialSide,
  interventionPreview,
  type Voice,
  type ProtectionChoice,
} from "./intervention";
import { centreOf, type ReachField } from "./grid";
import type { Perception } from "./readNerve";
import { opposedPercent } from "./checkOdds";

// A request can be recognized in any conversation. Only the caller can
// establish presence, visibility and what that scene can actually change.
export type SocialAttempt = {
  kind: "observe" | "probe" | "bargain";
  subject: string | null;
};
export function socialAttempt(plan: ScenePlan): SocialAttempt | undefined {
  const { terms, purpose, aim } = plan;
  if (plan.blocked || plan.actor !== "player" || terms?.performer) return;
  const result = terms?.result;
  const subject =
    terms?.recipient ??
    plan.listener ??
    (plan.participant?.role === "audience" ? plan.participant.name : null);
  // Dispatch can split the evidence across fields: the method names
  // the deliberate silent read, the purpose describes the tell. Keep
  // factual questions and explicit resolve checks on their own paths.
  const silentStudy = [purpose, plan.method, plan.limit].join(" ");
  if (
    result === "observation" ||
    (aim === "leadership" &&
      /\b(?:silently|silent|in silence|without speaking|without saying)\b/i.test(silentStudy) &&
      /\b(?:study|observe|watch|read|compare|scrutinize)\b/i.test(silentStudy) &&
      (/\b(?:leader|in charge|orders|calling the shots|calls the shots|authority|defers?|directing)\b/i.test(
        purpose,
      ) ||
        (!terms &&
          subject &&
          /\b(?:tense|tensed up|tension|composure|nervous|anxious|rattled|relaxed)\b/i.test(
            purpose,
          ))))
  )
    return { kind: "observe", subject };
  if (
    result === "reaction" &&
    terms?.channel !== "private" &&
    !/\b(silent\w*|without speaking|without saying|quietly)\b/i.test(plan.limit ?? "")
  )
    return { kind: "probe", subject };
  if (
    (result === "bargain" ||
      (!terms &&
        ["payment", "terms"].includes(aim) &&
        /\b(?:passage|pass|through|unharmed|alone with|room|space|let .+ (?:go|out|walk|leave))\b/i.test(
          purpose,
        ))) &&
    subject &&
    plan.scope !== "group" &&
    terms?.channel !== "private"
  )
    return { kind: "bargain", subject };
  return;
}

export type ObservationChoice = { kind: "observe" | "probe"; ids: string[] };
export type SocialChoice =
  ObservationChoice | (ProtectionChoice & { bargain: true; standstill: true });
export type SocialObservation = ObservationChoice & {
  round: number;
  success: boolean;
  tells: { id: string; resolve: number }[];
};
export function readObservation(raw: unknown): SocialObservation | undefined {
  if (!raw || typeof raw !== "object") return;
  const { kind, ids, round, success, tells } = raw as SocialObservation;
  if (
    (kind !== "observe" && kind !== "probe") ||
    !Number.isSafeInteger(round) ||
    round < 1 ||
    typeof success !== "boolean" ||
    !Array.isArray(ids) ||
    !ids.length ||
    !ids.every((id) => typeof id === "string" && id.length > 0) ||
    new Set(ids).size !== ids.length ||
    !Array.isArray(tells) ||
    tells.length !== (success ? ids.length : 0) ||
    !tells.every((t, i) => t && t.id === ids[i] && Number.isSafeInteger(t.resolve))
  )
    return;
  return {
    kind,
    ids: [...ids],
    round,
    success,
    tells: tells.map(({ id, resolve }) => ({ id, resolve })),
  };
}

// Compare composure without manufacturing a chain of command or a reply.
// Equal defenses stay tied, regardless of initiative order.
export function tellText(observation: SocialObservation, id: string) {
  const tell = observation.tells.find((t) => t.id === id);
  if (!tell) return;
  const highest = Math.max(...observation.tells.map((t) => t.resolve));
  const relative =
    observation.tells.length === 1
      ? "Composure"
      : tell.resolve < highest
        ? "More likely to yield under pressure"
        : observation.tells.filter((t) => t.resolve === highest).length > 1
          ? "Equally steady"
          : "Steadiest under pressure";
  return relative + " · Resolve " + tell.resolve;
}

export function observationPreview(
  field: ContactField & { data: Record<string, { observation?: SocialObservation }> },
  profile: Perception,
  choice: ObservationChoice,
) {
  const { state, data, arena, cover } = field;
  const actor = currentCombatant(state);
  if (
    !actor?.isPlayer ||
    state.status !== "active" ||
    !choice.ids.length ||
    new Set(choice.ids).size !== choice.ids.length ||
    !["probe", "observe"].includes(choice.kind)
  )
    return;
  const player = data[actor.id]!;
  const subjects = choice.ids.flatMap((id) => {
    const c = state.combatants[id],
      row = data[id];
    if (
      !c ||
      !row ||
      c.isPlayer ||
      !["neutral", "hostile"].includes(c.side) ||
      c.defeated ||
      c.hp <= 0 ||
      !state.order.includes(id)
    )
      return [];
    const reason =
      choice.kind === "probe"
        ? challengeRange(field, player.position, row.position)
        : shotObstacles(arena, player.position, row.position, cover).length
          ? "Get a clear view first."
          : null;
    return [{ c, defense: socialSide(c, "REF", c.ref, "Resolve", row.attackSkill), reason }];
  });
  if (subjects.length !== choice.ids.length) return;
  const strongest = subjects.reduce((best, s) => (s.defense.base > best.defense.base ? s : best));
  const a = socialSide(actor, "EMP", profile.emp, "Human Perception", profile.humanPerception);
  const turn = player.turn;
  const obscured = subjects.find((s) => s.reason);
  const locked = player.observation
    ? "You already tried a social read in this encounter."
    : actor.defeated || actor.hp <= 0 || turnDeathSaveOwed(state)
      ? "You cannot act right now."
      : turn?.round === state.round && (turn.actionUsed || turn.shotsThisRound)
        ? "Needs an unused Action."
        : null;
  const reason = locked ?? (obscured ? obscured.c.name + " · " + obscured.reason : null);
  return {
    actor,
    a,
    subjects,
    strongest,
    locked,
    reason,
    percent: opposedPercent(a.base, strongest.defense.base),
  };
}

// The destination must allow the same preview for every subject.
// Distinguish a complete move from the first leg of a longer route.
export function socialPosition(
  field: Parameters<typeof observationPreview>[0] & Parameters<typeof interventionPreview>[0],
  reach: ReachField,
  profile: { perception: Perception; voice: Voice },
  choice: ObservationChoice | ProtectionChoice,
  conditions: ScenePlan["conditions"],
) {
  if (conditions?.some((c) => c.rule === "stayHere")) return;
  const check = (f: typeof field) =>
    "kind" in choice
      ? observationPreview(f, profile.perception, choice)
      : interventionPreview(f, profile.voice, choice);
  const current = check(field);
  if (!current?.reason || current.locked) return;
  const id = current.actor.id;
  const accepts = (at: ReturnType<typeof centreOf>) =>
    check({
      ...field,
      data: { ...field.data, [id]: { ...field.data[id]!, position: at } },
    })?.reason === null;
  for (const { tile, cost } of [...reach.values()].sort((a, b) => a.cost - b.cost)) {
    if (cost <= 0) continue;
    const at = centreOf(tile);
    if (accepts(at)) return { at, cost, total: cost };
  }
  return approachStep(field, reach, accepts);
}
