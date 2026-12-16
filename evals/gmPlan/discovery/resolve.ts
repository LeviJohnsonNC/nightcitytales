import type { Room } from "../menu";
import { decline } from "../phaseC/preview";
import { people } from "../phaseC/request";
import { capability, optionIds, type Capability, type Counter } from "../capability/capabilities";
import type { Plan } from "../capability/plan";
import { review, type Ruling } from "../capability/review";

export const modes = {
  previous: { search: false, expression: false },
  discovery: { search: true, expression: false },
  expression: { search: false, expression: true },
  combined: { search: true, expression: true },
} as const;
export type Mode = keyof typeof modes;
export type Delivery = "unspecified" | "silent" | "spoken";
type Context = { counter?: Counter; delivery?: Delivery };
type Technique = { mechanical: Plan["method"]; condition: string };
type Result = Ruling & {
  kind: "direct" | "offer" | "clarify" | "refuse";
  technique: Technique | null;
  discovered: boolean;
};

// An expression can realize a mechanic while adding a condition. Never
// claim that the extra condition came from the player. These are the only
// compositions supported here. No player text or answer key is consulted.
function compose(p: Plan, c: Capability, delivery: Delivery | undefined): Technique | undefined {
  if (p.purpose !== c.purpose) return;
  if (p.purpose === "read" && p.method === "acting" && c.methods.includes("cue"))
    return {
      mechanical: "cue",
      condition:
        delivery === "spoken"
          ? "You'd perform it aloud and watch for a reaction. You won't need an answer."
          : "Would you perform it aloud and watch for a reaction? You won't need an answer.",
    };
  if (p.purpose !== "delay") return;
  if (p.method === "acting" && c.methods.includes("questions"))
    return {
      mechanical: "questions",
      condition:
        "Would you ask questions in character to keep their attention? You won't learn the answer.",
    };
  if (p.method === "questions" && c.methods.includes("acting"))
    return {
      mechanical: "acting",
      condition:
        "Would you play up the questions as a distraction? That could draw attention toward you. It won't get you an answer.",
    };
  return;
}

function result(r: Ruling, technique: Technique | null = null, discovered = false): Result {
  return {
    ...r,
    technique,
    discovered,
    // Classify the original GM's no-card questions for display only. No
    // result label affects selection, eligibility, consent or frozen grades.
    kind:
      r.preview.kind === "offer"
        ? "offer"
        : r.preview.id
          ? "direct"
          : r.preview.text.trimEnd().endsWith("?")
            ? "clarify"
            : "refuse",
  };
}

// A clarification cannot carry a preview or become an action. Keep the
// original blocker for the audit, even if the visible question changes.
function clarify(plan: Plan, blocked: Ruling, room: Room): Result {
  const has = (rule: string) => plan.restrictions.some((r) => r.rule === rule);
  const person = people(room)[plan.initiator];
  const who = person && plan.initiator !== "player" ? person : "the other person";
  let question: string | undefined;
  if (blocked.reason === "no-choice" && has("unavailable"))
    question = "Which condition must the proposed action satisfy?";
  else if (blocked.reason === "initiator" && ["pause", "space"].includes(plan.purpose))
    question = "Are you making the proposal to " + who + ", or asking " + who + " to make it?";
  else if (blocked.reason === "owner") question = blocked.preview.text;
  else if (blocked.reason === "mandatory")
    question = has("payment")
      ? "Is the payment essential, or would you consider an unpaid pause?"
      : has("reciprocal")
        ? "Is keeping your distance the entire deal, or must they also agree to something else?"
        : blocked.preview.text;
  else if (blocked.reason === "unresolved")
    question =
      plan.purpose === "read"
        ? "Do you only want to gauge composure, or is there another condition?"
        : blocked.preview.text;
  else if (blocked.reason === "purpose" && plan.method === "object" && has("mustUse"))
    return result({
      reason: "source",
      preview: decline(
        "The diversion would come from you. I can't make the sound come from that object.",
      ),
    });
  else if (blocked.reason === "no-choice" && plan.purpose === "delay" && plan.method === "none")
    question = "How would you hold their attention?";
  else if (blocked.reason === "no-choice" && plan.purpose === "read" && plan.method === "acting")
    question = "Does the performance have to be silent, or could they hear you?";
  return question
    ? { ...result(blocked), kind: "clarify", preview: decline(question) }
    : result(blocked);
}

function consider(
  room: Room,
  plan: Plan,
  c: Capability,
  express: boolean,
  context: Context,
): Result | undefined {
  const candidate = { ...plan, choice: c.card.id };
  const direct = review(room, candidate, context.counter);
  const silent = context.delivery === "silent";
  if (
    silent &&
    (c.broadcast ||
      c.methods.includes("cue") ||
      plan.method === "questions" ||
      c.methods.includes("questions") ||
      c.purpose === "haggle")
  )
    return;
  if (context.delivery === "spoken" && c.methods.includes("silent")) return;
  if (direct.preview.id) return result(direct, null, !plan.choice);
  // A composition may only address a method mismatch. Re-run every
  // existing check, including any remaining source and recipient checks.
  if (!express || silent || direct.reason !== "method") return;
  const technique = compose(plan, c, context.delivery);
  if (!technique) return;
  const matched = review(room, { ...candidate, method: technique.mechanical }, context.counter);
  const p = matched.preview;
  if (!p.id) return;
  const text = [
    technique.condition,
    ...(p.kind === "offer" ? [] : ["Alternative awaiting your agreement."]),
    p.text,
  ].join("\n");
  // Additional conditions are distinct from dropped details. A request
  // requiring a disclosed omission still needs the original omission.
  return result(
    { reason: "composition", preview: { ...p, kind: "offer", text } },
    technique,
    !plan.choice,
  );
}

export function resolve(room: Room, plan: Plan, mode: Mode, context: Context = {}): Result {
  const initial = review(room, plan, context.counter);
  if (mode === "previous") return result(initial);
  const { search, expression } = modes[mode];
  if (plan.choice !== null) {
    const c = capability(room, plan.choice, context.counter);
    const proposed = c && consider(room, plan, c, expression, context);
    if (proposed) return proposed;
    if (context.delivery === "silent" && initial.reason === "method" && c?.methods.includes("cue"))
      return result({
        reason: "channel",
        preview: decline("A silent performance cannot supply the audible cue."),
      });
    if (initial.preview.id)
      return result({
        reason: "channel",
        preview: decline("That delivery conflicts with the required channel."),
      });
    return clarify(plan, initial, room);
  }
  if (!search) return clarify(plan, initial, room);
  // Never invent a way to spend money. The extra Life counter can only
  // be considered on an explicit collection request in that fixture.
  const ids = optionIds(room, plan.purpose, context.counter);
  const legal = ids.flatMap((id) => {
    const c = capability(room, id, context.counter);
    if (!c || c.card.access === "blocked") return [];
    const ruling = consider(room, plan, c, expression, context);
    return ruling ? [{ ruling, c }] : [];
  });
  if (
    !legal.length &&
    context.delivery === "silent" &&
    plan.purpose === "read" &&
    plan.method === "acting"
  )
    return result({
      reason: "channel",
      preview: decline("A silent performance cannot supply the audible cue."),
    });
  if (!legal.length) return clarify(plan, initial, room);
  if (plan.method === "none" && new Set(legal.map((x) => x.c.methods[0])).size > 1)
    return clarify(plan, initial, room);
  // A conditional delivery retains more of the request than dropping a listener.
  legal.sort(
    (a, b) =>
      a.ruling.preview.omitted.length - b.ruling.preview.omitted.length ||
      Number(!!a.ruling.technique) - Number(!!b.ruling.technique) ||
      (a.c.card.cost ?? 0) - (b.c.card.cost ?? 0) ||
      a.c.card.id.localeCompare(b.c.card.id),
  );
  return legal[0]!.ruling;
}
