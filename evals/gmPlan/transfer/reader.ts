import { z } from "zod";
import { getVendor } from "@/engine/vendors";
import { optionIds, capability, counterFixture } from "../capability/capabilities";
import { recorded } from "../capability/plan";
import { type Room } from "../menu";
import { patch, empty, people, termsPrompt } from "../phaseC/request";
import { change, type Meaning } from "../structured/intent";
import { visit } from "../structured/social";
import { rule } from "../structured/compare";
import { decline } from "../phaseC/preview";

export type Setting = Room | "market";
export type Arm = "planner" | "structured";
export const arms: Arm[] = ["planner", "structured"];
export const roomOf = (scene: Setting): Room => (scene === "market" ? "life" : scene);
export const counterFor = (scene: Setting) =>
  scene === "market" ? visit : scene === "life" ? counterFixture() : undefined;
export function state(scene: Setting) {
  const room = roomOf(scene),
    counter = counterFor(scene);
  const identities =
    scene === "market"
      ? { player: "you", [visit.vendorId]: getVendor(visit.vendorId).keeper!.name }
      : people(room);
  const options = optionIds(room, "collect", counter).map((id) => {
    const { effect, access, cost } = capability(room, id, counter)!.card;
    return { id, effect, access, cost };
  });
  return { room: scene, identities, options };
}

// Restrict the provider wire vocabulary to registered research fixtures.
// The previous Planner gains the same names for the new Life options.
const target = z.enum([...patch.shape.target.unwrap().options, "street@o3"]);
const goal = z.enum([...patch.shape.goal.unwrap().options, "collect", "haggle"]);
const method = z.enum([
  ...patch.shape.method.unwrap().options,
  "pitch.bulk",
  "pitch.flaws",
  "pitch.walk",
]);
const keys = { target: target.nullable(), goal: goal.nullable(), method: method.nullable() };
const choice = z.string().nullable();
const flat = patch.extend(keys);
const restriction = z
  .object({
    owner: z.enum([...patch.shape.actor.unwrap().options, "respondent", "unknown"]),
    rule: z.enum([...patch.shape.add.element.options, "budget"]),
    maximum: z.number().nullable(),
  })
  .strict();
const scoped = z
  .object({
    initiator: patch.shape.actor,
    subject: keys.target,
    purpose: keys.goal,
    method: keys.method,
    beneficiary: patch.shape.beneficiary,
    place: patch.shape.place,
    delivery: z.enum(["spoken", "silent", "unspecified"]).nullable(),
    offerEb: z.number().nullable(),
    add: z.array(restriction),
    lift: z.array(restriction),
    alternatives: z
      .array(z.enum(["oneListener", "uncertainBenefit", "personalDiversion", "unpaid"]))
      .nullable(),
  })
  .strict();
export const schemas = {
  planner: z.object({ edit: flat, choice }).strict(),
  structured: z.object({ edit: scoped, choice }).strict(),
};
const lifeNote =
  "\nOn a receipt, balance means amount due, deposit already paid and expiry last day. Collect means taking the reservation yourself from the seller (target seller, method deal). Haggle means try a Trading pitch, with seller ID as target. Match the pitch method to the chosen approach. Collecting, checking a fact and arguing about price are different. Never infer a player's limit or offer from the actual price.";
const select =
  "\nChoose one supplied option ID for the updated request. Prefer a faithful legal attempt, then a useful smaller offer with the same purpose if the player's constraints permit. A partial distraction, read of one subject or short unpaid pause can be proposed only when compatible. Never substitute for a mandatory condition. Null for no match. Prefer less travel. No actions or invented facts.";
const scopeNote = `
For this schema actor means initiator, target means subject, goal means purpose, remove means lift. Preserve intent even for unsupported requests. Interpret before selecting. Asking someone to do something makes the player the initiator of the request and that person the respondent. If someone else is to perform the option, they are initiator. Keep beneficiary separate.
Use spoken for audible delivery, silent for expressly silent delivery, unspecified for neither. Use public only for an actual broadcast or public requirement, private for a privacy requirement. Conditions are (owner, rule, maximum). Owner player for constraints on the player or action itself, including channel. Stationary binds whoever must stay put. Use respondent when a condition travels with the requested listener, a named ID only for a named person's own limit independent of listener. Unknown only if genuinely unresolved. Use an exact matching lift including owner and maximum. Omit old conditions from add.
Budget means an upper bound with numeric maximum. For all other rules maximum is null. An exact tender is payment owned by its payer plus offerEb, never a budget. offerEb null preserves, 0 clears. No offer implies no payment rule. Do not add payment merely because an available option has a cost. FixedTerms is for additional binding terms which no specific field captures. A reciprocal step for keeping distance uses reciprocal. A simple momentary pause needs no exact duration.
Alternatives are permission to propose a specific compromise, never execution. Use unpaid only if a free substitute is explicitly welcome, oneListener for explicit narrowing, uncertainBenefit when benefit to the named person need not be guaranteed, personalDiversion for a performer replacing another source. List all currently allowed alternatives or [] to withdraw. Null keeps unchanged permissions only on unchanged deals. On switching parties or terms, renew only if the player carries the permission forward. All changed fields must describe what is being requested, not what the closest option does.`;
type Old = Omit<typeof empty, "target" | "goal" | "method"> & {
  target: z.infer<typeof target>;
  goal: z.infer<typeof goal>;
  method: z.infer<typeof method>;
};
export type Reading = {
  meaning: Meaning | null;
  memory: Meaning | Old | null;
  preview: ReturnType<typeof decline>;
  reason: string;
};
export function prompt(
  arm: Arm,
  scene: Setting,
  input: string,
  prior?: Reading,
  previousWords?: string,
) {
  return {
    schemaName: arm === "planner" ? "choose_preview" : "structured_preview",
    system:
      termsPrompt +
      (roomOf(scene) === "life" ? lifeNote : "") +
      (arm === "structured" ? scopeNote : "") +
      select,
    prompt: JSON.stringify({
      state: state(scene),
      previousWords,
      previousRequest: prior?.memory,
      previousPreview: prior?.preview.id,
      input,
    }),
  };
}
const blank: Meaning = {
  initiator: "player",
  subject: "none",
  purpose: "other",
  method: "none",
  place: "none",
  beneficiary: "none",
  delivery: "unspecified",
  offerEb: null,
  restrictions: [],
  alternatives: [],
};
const filled = (fields: object) =>
  Object.fromEntries(Object.entries(fields).filter(([, v]) => v !== null));
function limit({ owner, rule, maximum }: z.infer<typeof restriction>) {
  if (rule === "budget") return { owner, rule, maximum };
  if (maximum !== null) throw Error("Unexpected maximum");
  return { owner, rule };
}
export function apply(arm: Arm, scene: Setting, raw: unknown, prior?: Reading): Reading {
  if (!raw)
    return {
      meaning: null,
      memory: null,
      preview: decline("No verified reading."),
      reason: "generation",
    };
  try {
    const room = roomOf(scene);
    let memory: Old | Meaning, meaning: Meaning;
    const result = schemas[arm].parse(raw);
    const edit = result.edit;
    if ("actor" in edit) {
      const prev = prior?.memory && "actor" in prior.memory ? prior.memory : empty;
      const { add, remove, ...fields } = edit;
      const old: Old = {
        ...prev,
        ...filled(fields),
        flags: [...new Set([...prev.flags.filter((f) => !remove.includes(f)), ...add])].sort(),
      };
      // Reuse the former flag/permission translation with the old vocabulary.
      // Restore the additional Life nouns, which don't affect that translation.
      const plan = recorded(null, {
        ...edit,
        goal: patch.shape.goal.catch(null).parse(old.goal),
        target: patch.shape.target.catch(null).parse(old.target),
        method: patch.shape.method.catch(null).parse(old.method),
        actor: old.actor,
        place: old.place,
        beneficiary: old.beneficiary,
        add: old.flags,
        remove: [],
      });
      memory = old;
      meaning = {
        initiator: old.actor,
        subject: old.target,
        purpose: old.goal,
        method: old.method,
        place: old.place,
        beneficiary: old.beneficiary,
        restrictions: plan.restrictions.map((r) => restrictionToMeaning(r)),
        alternatives: [...plan.alternatives],
        offerEb: null,
        delivery: "unspecified",
      };
    } else {
      const { add, lift, offerEb, ...fields } = edit;
      meaning = change(room, prior?.meaning ?? blank, {
        ...filled(fields),
        add: add.map(limit),
        lift: lift.map(limit),
        ...(offerEb === null ? {} : { offerEb: offerEb === 0 ? null : offerEb }),
      });
      memory = meaning;
    }
    return { meaning, memory, ...rule(room, meaning, result.choice, counterFor(scene)) };
  } catch {
    return {
      meaning: null,
      memory: null,
      preview: decline("Invalid interpretation."),
      reason: "invalid",
    };
  }
}
function restrictionToMeaning(
  r: import("../capability/plan").Restriction,
): Meaning["restrictions"][number] {
  if (r.owner === "none" || r.owner === "other") throw Error("Unscoped owner");
  return { ...r, owner: r.owner };
}
