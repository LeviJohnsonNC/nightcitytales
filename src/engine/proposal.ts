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
  if (!groundedReading(input, reading)) return;
  const old = reading.change === "amend" ? prior : undefined;
  const terms = { ...reading.terms };
  const roster = [...cast.people, ...cast.opponents];
  for (const key of ["performer", "recipient", "beneficiary", "place"] as const) {
    const value = terms[key];
    if (!value) {
      terms[key] = old?.terms?.[key] ?? null;
      continue;
    }
    if (old?.terms?.[key] === value) continue;
    const priorName = old?.terms?.[key];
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
    const same = choices.filter((n) => mentioned(n, alias));
    if (same.length > 1) return;
    if (same.length === 1) terms[key] = same[0]!;
  }
  if (terms.result === "delay" && requiresAbsence(input)) terms.result = "absence";
  if (privateChannel(input)) terms.channel = "private";
  else if (terms.channel === "unspecified" && old?.terms) terms.channel = old.terms.channel;
  if (
    old?.terms?.channel === "private" &&
    terms.channel === "public" &&
    !/\b(?:publicly|make it public|everyone can hear)\b/i.test(input)
  )
    terms.channel = "private";
  if (terms.result === "unclear" && old?.terms) terms.result = old.terms.result;
  if (!terms.topic && old?.terms?.result === terms.result) terms.topic = old.terms.topic;
  const limits = [
    old?.limit,
    separateRestriction(input).restriction ?? reading.limit ?? statedLimit(input),
  ].filter((s): s is string => !!s);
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
  const individual = terms.channel === "private" || !!listener || !!recipient;
  const approach = reading.approach ?? old?.approach;
  const method = reading.method ?? old?.method;
  const same = old?.terms?.result === terms.result;
  const plan: ScenePlan = {
    aim: reading.aim,
    terms,
    actor,
    scope: individual ? "individual" : reading.scope,
    purpose: reading.purpose,
    ...(method && { method }),
    ...(limit && { limit: limit.slice(0, 220) }),
    ...(approach && { approach }),
    ...(listener && { listener }),
    ...(subject && { participant: { name: subject, role } }),
    ...(terms.place && { destination: terms.place }),
    ...(reading.perspective &&
      reading.perspective !== "unknown" && { perspective: reading.perspective }),
    ...(same && old?.holdPosition !== undefined && { holdPosition: old.holdPosition }),
  };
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
