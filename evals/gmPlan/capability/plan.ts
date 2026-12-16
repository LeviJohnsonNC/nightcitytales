import { type Flag, type Patch, type Request, empty, revise } from "../phaseC/request";
import type { Pitch, Seller } from "./haggle";

type Person = Request["actor"];
// The respondent follows a change of listener. A named person's limits stay
// with that person. Legacy records sometimes cannot establish an owner.
export type Owner = Person | "respondent" | "unknown";
export type Restriction =
  { owner: Owner; rule: Flag } | { owner: Owner; rule: "budget"; maximum: number };
export type Alternative = "unpaid" | "oneListener" | "uncertainBenefit" | "personalDiversion";

// This describes the player's side of a proposal. There is no model-supplied
// outcome, position, route, cost, success chance or permission to execute.
export type Plan = {
  choice: string | null;
  initiator: Person;
  subject: Request["target"] | Seller;
  purpose: Request["goal"] | "collect" | "haggle";
  method: Request["method"] | Pitch;
  // Player-specified exact payment. Archived readings did not record it.
  offerEb?: number | null;
  place: Request["place"];
  beneficiary: Person;
  restrictions: readonly Restriction[];
  alternatives: readonly Alternative[];
};
export type Edit = Partial<Omit<Plan, "restrictions" | "alternatives">> & {
  add?: readonly Restriction[];
  lift?: readonly Restriction[];
  alternatives?: readonly Alternative[];
};
const same = (a: Restriction, b: Restriction) =>
  a.rule === b.rule &&
  a.owner === b.owner &&
  (a.rule !== "budget" || (b.rule === "budget" && a.maximum === b.maximum));

// Edits are immutable. A repeated or stale lift cannot erase a different
// person's constraint or remove a newly negotiated spending limit.
export function amend(previous: Plan, edit: Edit): Plan {
  const { add = [], lift = [], alternatives, ...fields } = edit;
  const restrictions = previous.restrictions.filter((r) => !lift.some((l) => same(l, r)));
  for (const r of add) if (!restrictions.some((p) => same(p, r))) restrictions.push(r);
  const changedPurpose = edit.purpose !== undefined && edit.purpose !== previous.purpose;
  return {
    ...previous,
    ...fields,
    restrictions,
    alternatives: alternatives ?? (changedPurpose ? [] : previous.alternatives),
  };
}

// The old model emitted global flags. Never reconstruct a missing role
// or relaxed price from the candidate ID, test utterance or answer key.
export function recorded(choice: string | null, edit: Patch, prior: Request = empty): Plan {
  const w = revise(edit, prior);
  const ambiguousWait = w.goal === "pause" || w.goal === "space";
  const alternatives: Alternative[] = [];
  // These are the original protocol's permitted smaller offers. No paid
  // request gives permission for an unpaid substitute by itself.
  if (w.target === "both" && !w.flags.includes("everyone") && !w.flags.includes("alone"))
    alternatives.push("oneListener");
  if (w.goal === "delay" && w.beneficiary !== "none" && w.beneficiary !== "player")
    alternatives.push("uncertainBenefit");
  return {
    choice,
    initiator: w.actor,
    subject: w.target,
    purpose: w.goal,
    method: w.method,
    place: w.place,
    beneficiary: w.beneficiary,
    alternatives,
    restrictions: w.flags.map((rule) => ({
      rule,
      owner: rule === "stationary" && ambiguousWait ? "unknown" : "player",
    })),
  };
}
