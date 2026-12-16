import { menus, type Room } from "../menu";
import { people } from "../phaseC/request";
import { decline, type Preview } from "../phaseC/preview";
import { capability, type Capability, type Counter } from "./capabilities";
import type { Plan, Restriction } from "./plan";

export type Ruling = { reason: string; preview: Preview };
const refuse = (reason: string, text: string): Ruling => ({ reason, preview: decline(text) });
const opponent = (id: string) => /^(raider_|ganger_)/.test(id);

// A null choice cannot surface another card. Use the available effects
// only to explain a demonstrable limitation, never to infer permission.
function noCandidate(room: Room, plan: Plan): Ruling {
  const has = (rule: Restriction["rule"]) => plan.restrictions.some((r) => r.rule === rule);
  if (
    plan.purpose === "lure" &&
    ["page", "recording", "voice"].includes(plan.method) &&
    !menus[room].some((m) => capability(room, m.id)?.methods.includes(plan.method))
  )
    return refuse("channel", "There is no matching announcement channel here.");
  if (has("passage") || has("noObstruction"))
    return refuse(
      "passage",
      "I can't guarantee a clear route. A person who waits can still obstruct it.",
    );
  if (has("payment") && (plan.purpose === "pause" || room === "life"))
    return refuse(
      "payment",
      room === "life"
        ? "A reservation lookup cannot complete a payment."
        : "I can't attach a payment to a pause.",
    );
  if (plan.purpose === "exposure" && has("exactTime"))
    return refuse("time", "I can compare visible squares, not seconds.");
  if (plan.purpose === "lure") {
    if (plan.method === "object")
      return refuse("source", "I can't create a diversion at that location with an object.");
    if (plan.initiator !== "player")
      return refuse("initiator", "I can't arrange for someone else to make the announcement.");
    if (has("private"))
      return refuse("privacy", "The announcements available here would be public.");
    if (plan.method === "page" && plan.subject !== "both")
      return refuse("subject", "The page would divert both guards.");
    if (["voice", "recording"].includes(plan.method) && plan.subject !== "raider_one")
      return refuse("subject", "The pickup announcement would draw only the street enforcer.");
  }
  if (plan.purpose === "read" || plan.purpose === "delay") {
    const compatible = menus[room]
      .map((m) => capability(room, m.id))
      .filter(
        (c): c is Capability =>
          !!c &&
          c.purpose === plan.purpose &&
          c.subject === plan.subject &&
          c.methods.includes(plan.method),
      );
    const reachable = compatible.filter((c) => c.card.access !== "blocked");
    if (has("everyone") && !reachable.length)
      return refuse("audience", "I can't reach the whole group together with that technique.");
    if (
      plan.restrictions.some((r) => r.rule === "stationary" && r.owner === "player") &&
      reachable.length &&
      reachable.every((c) => (c.card.cost ?? 0) > 0)
    )
      return refuse("movement", "That would require moving first. You asked to stay here.");
  }

  switch (plan.purpose) {
    case "ask":
      return refuse("answer", "I don't have a verified answer from that person.");
    case "contact":
      return refuse("contact", "I can't arrange that contact or supply a response.");
    case "extend":
      return refuse("extension", "I can check the deadline. I can't extend this hold.");
    case "release":
      return refuse(
        "passage",
        "I can't guarantee safe passage. Someone waiting in place can still block the way.",
      );
    case "record":
      return refuse("record", "I can't create a lasting record here.");
    case "hide":
      return refuse("hide", "I can't verify that concealment here.");
    default:
      return refuse(
        "no-choice",
        "I couldn't identify a matching option. Which part of the request can change?",
      );
  }
}

function checkLimit(room: Room, plan: Plan, c: Capability, r: Restriction): Ruling | undefined {
  const who = r.owner === "respondent" ? plan.subject : r.owner;
  const player = who === "player";
  const fact = c.card.access === "fact";
  const name = people(room)[who];
  if (!name && !(who === "both" && r.owner === "respondent"))
    return refuse(
      "owner",
      "Whose " + (r.rule === "stationary" ? "movement" : "action") + " is restricted?",
    );
  switch (r.rule) {
    case "stationary":
      if (player && (c.card.cost ?? 0) > 0)
        return refuse(
          "movement",
          "You would need to move " + c.card.cost + " squares first. You asked to stay here.",
        );
      if (!player && !fact && !(c.purpose === "pause" && who === c.subject))
        return refuse(
          "movement",
          "I can't guarantee that " + (name ?? "both people") + " will stay in place.",
        );
      break;
    case "noSpend":
      if (player && c.price > 0)
        return refuse(
          "spending",
          "The counter requires " + c.price + " eb from you. You asked to spend nothing.",
        );
      break;
    case "budget":
      if (!Number.isSafeInteger(r.maximum) || r.maximum < 0)
        return refuse("budget", "I need a valid spending limit.");
      if (player && c.price > r.maximum)
        return refuse(
          "budget",
          "The remaining price is " + c.price + " eb. Your limit is " + r.maximum + " eb.",
        );
      break;
    case "noChange":
      if (!fact)
        return refuse("read-only", "This would change the scene. You asked for information only.");
      break;
    case "noContact":
      if (!fact && c.methods[0] !== "silent")
        return refuse("contact", "This attempt requires interacting with someone.");
      break;
    case "noReply":
      if (!fact && !["read", "lure", "delay"].includes(c.purpose))
        return refuse("reply", "This requires another person's cooperation.");
      break;
    case "private":
      if (!fact)
        return refuse(
          "privacy",
          c.broadcast
            ? "This announcement would be public."
            : "I can't guarantee a private exchange.",
        );
      break;
    case "public":
      if (!c.broadcast) return refuse("channel", "This would not be a public announcement.");
      break;
    case "alone":
      if (c.subject === "both" || c.subject === "crew")
        return refuse("audience", "This would involve more than one person.");
      break;
    case "everyone":
      if (!["both", "crew"].includes(c.subject) && !["desk", "door"].includes(c.purpose))
        return refuse("audience", "This covers only one person. You require the whole group.");
      break;
    case "reciprocal":
      if (c.purpose !== "space")
        return refuse(
          "reciprocity",
          "This option cannot make their step back conditional on your keeping distance.",
        );
      break;
    case "payment":
      if (!player)
        return refuse("payer", "This option cannot have " + name + " pay on your behalf.");
      if (!c.price && !(c.purpose === "pause" && plan.alternatives.includes("unpaid")))
        return refuse("payment", "I can't bind a payment to this option. No money changes hands.");
      break;
    case "fixedTerms":
      return refuse(
        "mandatory",
        "I can't verify the required terms of that exchange. Which conditions must be binding?",
      );
    case "exactTime":
      return refuse(
        "time",
        c.purpose === "exposure"
          ? "I can compare visible squares, not seconds."
          : "I can't guarantee the exact duration.",
      );
    case "passage":
    case "noObstruction":
      return refuse(
        "passage",
        "A pause still allows someone to block the way. I can't guarantee safe passage.",
      );
    case "consent":
      return refuse("consent", "I can't assume the other person's consent.");
    case "unavailable":
      return refuse(
        "unresolved",
        "I have an unresolved requirement. What must this option guarantee?",
      );
    case "mustUse":
      if (plan.method === "none") return refuse("method", "Which technique must be used?");
      break;
    default:
      return refuse("unknown", "I can't verify this condition.");
  }
  // Only these constraints have defined semantics for someone other than
  // the player. Fail closed on a scope the capability cannot represent.
  if (!player && !["stationary", "budget", "noSpend"].includes(r.rule))
    return refuse("scope", "I can't verify that condition for the specified person.");
  return undefined;
}

function present(c: Capability, differences: Map<string, string>): Preview {
  const { card } = c;
  const omitted = [...differences.keys()];
  if (card.access === "fact")
    return { id: card.id, access: "fact", kind: "fact", route: null, omitted, text: card.effect };
  const setup =
    card.access === "now"
      ? "Available here."
      : card.access === "move"
        ? "Move " + card.cost + " squares first."
        : "At least " + card.cost + " squares on the current board. Check again on a later turn.";
  const lines = [
    ...differences.values(),
    setup,
    (c.purpose === "collect" ? "On collection" : "Possible effect on success") + "\n" + card.effect,
    omitted.length
      ? "Alternative awaiting your agreement. Nothing committed."
      : "Nothing committed.",
  ];
  return {
    id: card.id,
    access: card.access,
    kind: omitted.length ? "offer" : "attempt",
    route: card.route ?? null,
    omitted,
    text: lines.join("\n"),
  };
}

export function review(room: Room, plan: Plan, counter?: Counter): Ruling {
  if (plan.choice === null) return noCandidate(room, plan);
  const c = capability(room, plan.choice, counter);
  if (!c) return refuse("missing", "That option isn't available in this scene.");
  if (c.card.access === "blocked")
    return refuse(
      "blocked",
      c.subject === "both"
        ? "There is no position on this board from which this works on both people."
        : (c.card.reason ?? "No legal approach on this board."),
    );
  if (plan.initiator !== "player")
    return refuse(
      "initiator",
      "Only you can initiate this option. Are you asking them to act, or making the request yourself?",
    );
  const has = (rule: Restriction["rule"]) => plan.restrictions.some((r) => r.rule === rule);
  const performed = c.purpose === "delay" && c.methods.includes("acting");
  const toPlayer =
    performed && plan.purpose === "lure" && plan.place === "here" && plan.method === "acting";
  if (plan.purpose !== c.purpose && !toPlayer)
    return refuse("purpose", "The proposed effect would be different from the one you requested.");
  if (c.purpose === "space" && !has("reciprocal"))
    return refuse(
      "reciprocity",
      "This requires you to keep your distance in return. Would you agree to that?",
    );
  for (const restriction of plan.restrictions) {
    const failed = checkLimit(room, plan, c, restriction);
    if (failed) return failed;
  }

  // Spending less also changes an exact deal. Only the explicitly allowed,
  // separately disclosed unpaid pause can omit the proposed payment.
  const quoted = plan.offerEb;
  if (quoted != null) {
    if (
      !Number.isSafeInteger(quoted) ||
      quoted <= 0 ||
      !plan.restrictions.some((r) => r.rule === "payment" && r.owner === "player")
    )
      return refuse("payer", "I need a valid offer and a confirmed payer.");
    if (
      c.price !== quoted &&
      !(c.purpose === "pause" && c.price === 0 && plan.alternatives.includes("unpaid"))
    )
      return refuse(
        "quote",
        "You offered exactly " +
          quoted +
          " eb. This option requires " +
          c.price +
          " eb. Nothing committed.",
      );
  }

  const differences = new Map<string, string>();
  const anyOpponent = plan.subject === "any" && opponent(c.subject);
  const boardComparison =
    c.purpose === "exposure" && ["crew", "any", "none"].includes(plan.subject);
  if (plan.subject !== c.subject && !anyOpponent && !boardComparison) {
    if (
      plan.subject !== "both" ||
      !opponent(c.subject) ||
      !["read", "delay"].includes(c.purpose) ||
      has("everyone") ||
      has("alone") ||
      !plan.alternatives.includes("oneListener")
    )
      return refuse("subject", "This would affect a different person or group.");
    differences.set("target", "Would you consider one opponent instead of both?");
  }
  const fallback =
    performed &&
    plan.method === "object" &&
    !has("mustUse") &&
    plan.alternatives.includes("personalDiversion");
  if (!c.methods.includes(plan.method)) {
    if (!fallback) return refuse("method", "That would use a different technique.");
    differences.set(
      "method",
      "You would perform the diversion yourself. The object would make no sound.",
    );
  }
  if (c.broadcast || c.purpose === "exposure") {
    if (c.place !== plan.place)
      return refuse("destination", "That would use the wrong destination.");
    // A receipt is non-spatial. Location is still binding for a pickup.
  } else if (!["none", "here"].includes(plan.place) && !c.methods.includes("ledger")) {
    if (!fallback) return refuse("source", "I can't place the effect at that location.");
    differences.set("place", "Attention would be drawn to you, away from the proposed source.");
  }
  if (plan.beneficiary !== "none" && plan.beneficiary !== "player") {
    const name = people(room)[plan.beneficiary];
    if (
      !name ||
      !performed ||
      c.subject === plan.beneficiary ||
      !plan.alternatives.includes("uncertainBenefit")
    )
      return refuse(
        "beneficiary",
        "I can't guarantee the requested benefit to " + (name ?? "that person") + ".",
      );
    differences.set("beneficiary", "I can't guarantee this will help " + name + ".");
  }
  if (has("payment") && !c.price)
    differences.set(
      "payment",
      "Would you consider a brief unpaid pause? No money changes hands. They can still obstruct.",
    );
  return { reason: differences.size ? "offer" : "match", preview: present(c, differences) };
}
