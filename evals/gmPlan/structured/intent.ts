import { z } from "zod";
import { amend, type Plan } from "../capability/plan";
import { people, patch } from "../phaseC/request";
import { type Room } from "../menu";
import { isPitch, isSeller, type Pitch, type Seller } from "../capability/haggle";

// The same identities and closed vocabulary as the archived reader. Only
// requests and edits cross this boundary. Card selection is independent.
const person = patch.shape.actor.unwrap();
const owner = person.exclude(["none", "other"]).or(z.enum(["respondent", "unknown"]));
const restriction = z.union([
  z.object({ owner, rule: patch.shape.add.element }).strict(),
  z
    .object({ owner, rule: z.literal("budget"), maximum: z.number().int().safe().nonnegative() })
    .strict(),
]);
const fields = z
  .object({
    initiator: person,
    subject: patch.shape.target.unwrap().or(z.custom<Seller>(isSeller)),
    beneficiary: person,
    purpose: patch.shape.goal.unwrap().or(z.enum(["collect", "haggle"])),
    method: patch.shape.method.unwrap().or(z.custom<Pitch>(isPitch)),
    place: patch.shape.place.unwrap(),
    delivery: z.enum(["silent", "spoken", "unspecified"]),
    offerEb: z.number().int().safe().positive().nullable(),
    alternatives: z.array(
      z.enum(["oneListener", "uncertainBenefit", "personalDiversion", "unpaid"]),
    ),
  })
  .strict();
const limits = z.array(restriction);
export const request = fields.extend({ restrictions: limits });
export const revision = fields
  .partial()
  .extend({ add: limits.optional(), lift: limits.optional() });
export type Meaning = z.infer<typeof request>;
export type Change = z.infer<typeof revision>;

function check(room: Room, intent: Meaning) {
  const roster = people(room);
  const named: string[] = [
    intent.initiator,
    intent.beneficiary,
    ...intent.restrictions.map((r) => r.owner),
  ];
  if (
    !["both", "crew", "any"].includes(intent.subject) &&
    !(room === "life" && isSeller(intent.subject))
  )
    named.push(intent.subject);
  if (
    named.some((p) => !["none", "unknown", "respondent"].includes(p) && !Object.hasOwn(roster, p))
  )
    throw Error("Person outside the scene");
  const payers = intent.restrictions.filter((r) => r.rule === "payment");
  if (payers.length > 1 || (intent.offerEb !== null && !payers.length))
    throw Error("A quoted offer requires a single payer");
  if (
    intent.alternatives.includes("unpaid") &&
    !intent.restrictions.some((r) => r.rule === "payment")
  )
    throw Error("Unpaid alternative without a proposed payment");
  return intent;
}

export function start(room: Room, raw: unknown): Meaning {
  return check(room, request.parse(raw));
}

export function change(room: Room, previous: Meaning, raw: unknown): Meaning {
  const edit = revision.parse(raw);
  const { delivery, offerEb, add, lift, alternatives, ...updates } = edit;
  const prior = start(room, previous);
  const payer = prior.restrictions.find((r) => r.rule === "payment");
  const payerRemoved = payer && lift?.some((r) => r.rule === "payment" && r.owner === payer.owner);
  // A proposed compromise is scoped to the deal. A new party, price or
  // purpose needs its own permission. No alternative is an acceptance.
  const rescope =
    (Object.keys(updates) as (keyof typeof updates)[]).some((k) => updates[k] !== prior[k]) ||
    (offerEb !== undefined && offerEb !== prior.offerEb) ||
    (delivery !== undefined && delivery !== prior.delivery) ||
    payerRemoved;
  const { choice: _choice, ...merged } = amend(asPlan(prior, null), {
    add: add ?? [],
    lift: lift ?? [],
    alternatives: alternatives ?? (rescope ? [] : prior.alternatives),
  });
  const payment = merged.restrictions.some((r) => r.rule === "payment");
  return start(room, {
    ...merged,
    ...updates,
    delivery: delivery ?? prior.delivery,
    offerEb: offerEb !== undefined ? offerEb : payment && !payerRemoved ? prior.offerEb : null,
  });
}

export function asPlan(meaning: Meaning, choice: string | null): Plan {
  const { delivery: _delivery, ...plan } = meaning;
  return { ...plan, choice };
}

export function conflicts(m: Meaning): string[] {
  const has = (rule: string) => m.restrictions.some((r) => r.rule === rule);
  const issues = [];
  if (has("private") && has("public")) issues.push("Must this be private or public?");
  if (has("alone") && has("everyone")) issues.push("Who must be included?");
  if (m.delivery === "spoken" && m.method === "silent")
    issues.push("Should this be spoken or silent?");
  if (
    m.restrictions.some((r) => r.rule === "payment" && r.owner === "player") &&
    m.restrictions.some(
      (r) =>
        r.owner === "player" &&
        (r.rule === "noSpend" ||
          (r.rule === "budget" && m.offerEb !== null && m.offerEb > r.maximum)),
    ) &&
    !m.alternatives.includes("unpaid")
  )
    issues.push("Should I keep the spending limit or the proposed payment?");
  return issues;
}
