import { readCreativePlan } from "./creativePlan";
import { amendConditions, type ConditionEdit } from "./conversation";
import {
  groundedReading,
  sceneNames,
  type SceneCast,
  type ScenePlan,
  type SceneReading,
} from "./scenePlan";
import { separateRestriction, statedLimit } from "./sceneInquiry";

// What would count as success? This is independent of the proposed means.
// A performance can seek a real answer. Paying someone can seek absence.
export const results = [
  "information",
  "reaction",
  "observation",
  "bargain",
  "absence",
  "delay",
  "attention",
  "destination",
  "shelter",
  "agreement",
  "record",
  "liveWitness",
  "newEntry",
  "reference",
  "resolve",
  "visibility",
  "other",
  "unclear",
] as const;
export const topics = [
  "access",
  "assignment",
  "routine",
  "condition",
  "route",
  "watch",
  "authority",
  "identity",
  "leadership",
  "other",
] as const;
export type ProposalTerms = {
  result: (typeof results)[number];
  topic: (typeof topics)[number] | null;
  channel: "private" | "public" | "unspecified";
  performer: string | null;
  recipient: string | null;
  beneficiary: string | null;
  place: string | null;
};
export type ProposalReading = SceneReading & {
  terms: ProposalTerms;
  conditions?: ConditionEdit[];
  change: "fresh" | "amend" | "replace";
};

// A name or destination can be carried over in a correction, never introduced
// by the interpreter. Non-roster references can be acknowledged, never bound.
function mentioned(input: string, value: string) {
  return (" " + input.toLowerCase().replace(/[^\p{L}\d]+/gu, " ") + " ").includes(
    " " +
      value
        .toLowerCase()
        .replace(/[^\p{L}\d]+/gu, " ")
        .trim() +
      " ",
  );
}
export function privateChannel(input: string) {
  return /\b(?:private(?:ly)?|in confidence|secretly|quietly|whisper\w*|between us|out of earshot|no one else (?:hears|listens))\b/i.test(
    input,
  );
}
export function requiresAbsence(input: string) {
  return /\b(?:(?:go|step|walk|wait|stand|stay|remain) outside|break outside|out of (?:the |this )?(?:building|room|garage)|stay away|walk out|leave the (?:building|room|garage)|go home)\b/i.test(
    input,
  );
}
export function interpretTerms(
  input: string,
  cast: SceneCast,
  reading: ProposalReading,
  prior?: ScenePlan,
): ScenePlan | undefined {
  if (!groundedReading(input, reading)) {
    // An amendment may repeat the exact same slot from the active draft.
    // It cannot borrow evidence from a different role, goal or past turn.
    if (
      !prior?.terms ||
      reading.change !== "amend" ||
      prior.terms.result !== reading.terms.result ||
      reading.actor !== prior.actor ||
      !["reaction", "observation", "bargain"].includes(prior.terms.result)
    )
      return;
    const quoted = (s: string | null, original: string | undefined) =>
      s === null || s === original || (s.trim().length >= 2 && input.includes(s));
    if (
      !quoted(reading.purpose, prior.purpose) ||
      !quoted(reading.limit, prior.limit) ||
      !quoted(reading.method, prior.method)
    )
      return;
  }
  const edits = reading.conditions ?? [];
  const conditions = amendConditions(input, prior?.conditions ?? [], edits);
  if (!conditions) return;
  // Only an explicit reset clears prior restrictions. A different goal
  // can replace the proposed means without granting new permissions.
  const old = reading.change === "replace" ? undefined : prior;
  // The subject of a question can change while its addressee stays
  // the same. A reference back to them still needs that addressee.
  const continuesQuestion =
    prior?.terms?.result === "information" &&
    !prior.terms.performer &&
    !prior.terms.beneficiary &&
    reading.terms.result === "information" &&
    /\b(?:him|her|them|they|he|she)\b/i.test(input) &&
    reading.scope !== "group";
  const terms = { ...reading.terms };
  const takesOver =
    reading.actor === "player" &&
    !terms.performer &&
    /\b(?:i(?:'ll|’ll| will| can| do| am)|let me|myself|i instead)\b/i.test(input);
  const wantsGroup =
    reading.scope === "group" &&
    !terms.recipient &&
    /\b(?:both|the pair|the two|all of them|everyone)\b/i.test(input);
  const roster = [...cast.people, ...cast.opponents];
  for (const key of ["performer", "recipient", "beneficiary", "place"] as const) {
    const value = terms[key];
    const priorName = (key === "recipient" && continuesQuestion ? prior : old)?.terms?.[key];
    if (!value) {
      if (!(key === "performer" && takesOver) && !(key === "recipient" && wantsGroup))
        terms[key] = priorName ?? null;
      continue;
    }
    if (priorName === value) continue;
    if (
      priorName &&
      /^(?:her|him|them|there|she|he|they|it)$/i.test(value) &&
      mentioned(input, value)
    ) {
      terms[key] = priorName;
      continue;
    }
    const names = key === "place" ? (cast.destinations ?? []) : roster;
    const choices =
      key === "place"
        ? names.filter((n) => mentioned(input, n))
        : [
            ...sceneNames(input, cast.people, "people"),
            ...sceneNames(input, cast.opponents, "opponents"),
          ];
    const exact = names.find((n) => n.toLowerCase() === value.toLowerCase());
    if (exact && choices.includes(exact)) {
      terms[key] = exact;
      continue;
    }
    if (!mentioned(input, value)) return;
    const alias = value.replace(/^the /i, "");
    // "the enforcer at Reception" is a grounded reference to one
    // opponent and one exit. Resolve identities within the span itself.
    const same =
      key === "place"
        ? choices.filter((n) => mentioned(n, alias) || mentioned(alias, n))
        : [
            ...sceneNames(alias, cast.people, "people"),
            ...sceneNames(alias, cast.opponents, "opponents"),
          ].filter((n) => choices.includes(n));
    if (same.length > 1) return;
    if (same.length === 1) terms[key] = same[0]!;
  }
  if (
    reading.scope === "group" &&
    terms.recipient &&
    /^(?:(?:the|both|all|all the) )?(?:guards|opponents|gangers|collectors|intruders|everyone|both|everybody)$/i.test(
      terms.recipient,
    )
  )
    terms.recipient = null;
  if (terms.result === "destination" && cast.relayTarget) terms.place = cast.relayTarget;
  // Keeping my distance is my side of a bargain. It doesn't require the
  // listener to leave. Still check the rest of the proposal for that demand.
  const request =
    terms.result === "bargain"
      ? input.replace(/\bI(?:['’]ll| will| can| promise to)? stay away\b/gi, "")
      : input;
  if ((terms.result === "delay" || terms.result === "bargain") && requiresAbsence(request))
    terms.result = "absence";
  const opened = conditions.lifted.some((c) => c.rule === "private");
  if (opened) terms.channel = "unspecified";
  else if (
    privateChannel(terms.result === "observation" ? input.replace(/\bquietly\b/gi, "") : input) ||
    conditions.active.some((c) => c.rule === "private")
  )
    terms.channel = "private";
  else if (terms.channel === "unspecified" && old?.terms) terms.channel = old.terms.channel;
  if (
    prior?.terms?.channel === "private" &&
    !opened &&
    terms.channel !== "private" &&
    !/\b(?:publicly|make it public|everyone can hear)\b/i.test(input)
  )
    terms.channel = "private";
  if (terms.result === "unclear" && old?.terms) terms.result = old.terms.result;
  if (!terms.topic && old?.terms?.result === terms.result) terms.topic = old.terms.topic;
  // Preserve unrelated clauses (including custody). Never carry the words
  // releasing a restriction forward as a fresh prohibition.
  const releases = edits.filter(
    (e) => e.operation === "lift" && conditions.lifted.some((c) => c.rule === e.rule),
  );
  const remainder = releases.reduce((text, e) => text.replace(e.quote, " "), input);
  const incoming =
    separateRestriction(input).restriction ?? reading.limit ?? statedLimit(remainder);
  const sameQuote = (a: string, b: string) =>
    a
      .replace(/[.!?,]+$/, "")
      .trim()
      .toLowerCase() ===
    b
      .replace(/[.!?,]+$/, "")
      .trim()
      .toLowerCase();
  const limits = (prior?.limit?.split(" · ") ?? []).filter(
    (s) => !conditions.lifted.some((c) => sameQuote(s, c.quote)),
  );
  if (incoming && !edits.some((e) => e.operation === "lift" && sameQuote(incoming, e.quote)))
    limits.push(incoming);
  const limit = [...new Set(limits)].join(" · ");
  const actor = terms.performer
    ? "other"
    : reading.actor === "unknown" && old
      ? old.actor
      : reading.actor;
  const listener =
    terms.recipient && cast.opponents.includes(terms.recipient) ? terms.recipient : undefined;
  const recipient =
    terms.recipient && cast.people.includes(terms.recipient) ? terms.recipient : undefined;
  const person = terms.beneficiary ?? recipient ?? terms.performer;
  const role = terms.beneficiary ? "beneficiary" : recipient ? "audience" : "performer";
  const subject = person && cast.people.includes(person) ? person : undefined;
  // The person the player wants to identify may be singular even though
  // the comparison explicitly covers a pair. Never widen an ambiguous pair.
  const comparePair =
    (terms.result === "observation" || terms.result === "reaction") &&
    terms.channel !== "private" &&
    !terms.recipient &&
    /\b(?:both|the two|these two) (?:intruders|collectors|guards|opponents|gangers|rivals|people opposing me)\b/i.test(
      input,
    );
  const individual = terms.channel === "private" || !!listener || !!recipient;
  const approach = reading.approach ?? old?.approach;
  const method = reading.method ?? old?.method;
  const same = old?.terms?.result === terms.result;
  const plan: ScenePlan = {
    aim: reading.aim,
    terms,
    ...(conditions.active.length && { conditions: conditions.active }),
    actor,
    scope:
      comparePair && cast.opponents.length === 2
        ? "group"
        : individual
          ? "individual"
          : reading.scope === "unknown" && old
            ? old.scope
            : reading.scope,
    purpose: reading.purpose,
    ...(method && { method }),
    ...(limit && { limit: limit.slice(0, 220) }),
    ...(approach && { approach }),
    ...(listener && { listener }),
    ...(subject && { participant: { name: subject, role } }),
    ...(terms.place && { destination: terms.place }),
    ...(reading.perspective &&
      reading.perspective !== "unknown" && { perspective: reading.perspective }),
    ...(old?.relayMethod &&
      (same ||
        (old.terms?.result === "unclear" &&
          terms.result === "destination" &&
          reading.aim === "redirect" &&
          !reading.method &&
          terms.place)) && { relayMethod: old.relayMethod }),
    ...(same && old?.holdPosition !== undefined && { holdPosition: old.holdPosition }),
  };
  if (comparePair && cast.opponents.length !== 2)
    plan.blocked = "Which two people do you want to compare?";
  // "I don't mind ..." expresses permission only inside a grounded
  // release. Keep every other denial, and check the entire original for
  // a second action even if a release quote overlaps it.
  const instruction = readCreativePlan(input);
  const consent = releases.reduce(
    (text, e) => text.replace(e.quote, e.quote.replace(/\b(?:don['’]?t|do not) mind\b/gi, "allow")),
    input,
  );
  if (
    instruction.multiple ||
    (instruction.denial &&
      (consent === input || readCreativePlan(consent).denial) &&
      [
        "redirect",
        "withdraw",
        "solidarity",
        "payment",
        "pause",
        "stall",
        "terms",
        "diversion",
      ].includes(plan.aim))
  )
    plan.blocked = "I’ve held off. Which single action do you want to preview?";
  if (limit.length > 220)
    plan.blocked =
      "There are more conditions than I can verify together. Which ones must this review keep?";
  if (
    (old?.terms?.result === "information" || old?.terms?.result === "reaction") &&
    (terms.result === "delay" || terms.result === "attention")
  )
    plan.blocked = "Are you still trying to get an answer, or do you want to occupy them instead?";
  if (terms.result === "unclear")
    plan.blocked = "What do you want to learn or change if that works?";
  return plan;
}
