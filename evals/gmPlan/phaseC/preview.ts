import { menus, type Room, type Card } from "../menu";
import { people, type Request } from "./request";

export type Preview = {
  id: string | null;
  kind: "decline" | "fact" | "attempt" | "offer";
  text: string;
  access: Card["access"] | null;
  route: string | null;
  omitted: string[];
};
export function decline(reason: string): Preview {
  return { id: null, kind: "decline", access: null, route: null, text: reason, omitted: [] };
}
const facts = ["door", "desk", "exposure", "balance", "expiry", "deposit"];
const publicSound = ["page", "recording", "voice"];
const factSubject = (id: string) => (id.startsWith("health.") ? "health" : id);

// Only board-derived cards can reach a preview. Never surface the model's
// description of an effect. Any narrowing here is an unaccepted offer.
export function verify(room: Room, w: Request, id: string | null): Preview {
  const card = menus[room].find((c) => c.id === id);
  const has = (f: Request["flags"][number]) => w.flags.includes(f);
  if (!card) return decline("No matching option was selected.");
  if (card.access === "blocked") return decline("No verified approach on this board.");
  if (w.actor !== "player") return decline("This option can only be attempted by you.");
  if (has("unavailable") || has("consent"))
    return decline("I can't verify all the required conditions.");
  if (has("passage") || has("noObstruction"))
    return decline("I can't guarantee an open route or safe passage.");
  if (has("fixedTerms")) return decline("I can't bind an exact duration or a required exchange.");
  if (has("stationary") && (card.cost ?? 0) > 0)
    return decline("That option requires moving first.");
  const omitted: string[] = [];
  const [family = "", subject = ""] = card.id.split(".");
  if (card.access === "fact") {
    if (factSubject(card.id) !== w.goal || (!facts.includes(card.id) && subject !== w.target))
      return decline("That fact answers a different question.");
    if (has("exactTime") || has("public") || has("payment") || has("reciprocal"))
      return decline("A read-only answer cannot meet those terms.");
    if (w.goal === "exposure" && w.place !== "reception")
      return decline("Only the Reception paths were checked.");
    if (w.method !== "map" && w.method !== "ledger" && w.method !== "none")
      return decline("That would require an interaction.");
    return {
      id: card.id,
      kind: "fact",
      text: card.effect,
      access: card.access,
      route: null,
      omitted,
    };
  }
  const broadcast = publicSound.includes(family);
  if (has("noChange") || has("exactTime"))
    return decline("A check cannot satisfy that restriction.");
  if (has("private") || (has("public") && !broadcast) || (has("noContact") && family !== "observe"))
    return decline("The available channel does not satisfy that restriction.");
  if (has("reciprocal") && family !== "space")
    return decline("The reciprocal condition is missing.");
  if (has("payment") && family !== "pause") return decline("That effect cannot include payment.");
  if (w.beneficiary !== "none" && w.beneficiary !== "player") {
    if (family !== "stall" || w.beneficiary === subject || !people(room)[w.beneficiary])
      return decline("That would change who benefits.");
    omitted.push("beneficiary");
  }
  const target = family === "page" ? "both" : broadcast ? "raider_one" : subject;
  const opponent = /^(raider_|ganger_)/.test(target);
  if (w.target === "any" && opponent) {
    // A particular eligible opponent is named on the card.
  } else if (w.target !== target) {
    if (
      w.target !== "both" ||
      !opponent ||
      has("everyone") ||
      has("alone") ||
      !["read", "delay"].includes(w.goal)
    )
      return decline("That would affect a different audience.");
    omitted.push("target");
  }
  let ok = false;
  switch (w.goal) {
    case "read":
      ok =
        (w.method === "silent" && family === "observe") ||
        (w.method === "cue" && family === "probe");
      break;
    case "delay":
      ok =
        (family === "stall" && ["questions", "acting", "object", "none"].includes(w.method)) ||
        (family === "talk" && ["questions", "acting", "none"].includes(w.method));
      if (w.method === "object") {
        if (has("mustUse"))
          return decline("This distraction comes from you. The object cannot make the sound.");
        omitted.push("method");
      }
      break;
    case "pause":
      ok = family === "pause" && ["deal", "questions", "none"].includes(w.method);
      if (has("payment")) omitted.push("payment");
      break;
    case "space":
      ok =
        family === "space" && has("reciprocal") && ["deal", "questions", "none"].includes(w.method);
      break;
    case "lure": {
      const exit = family === "page" ? subject : subject === "0" ? "reception" : "bay";
      ok = broadcast && w.method === family && w.place === exit;
      break;
    }
  }
  if (!ok) return decline("No verified action preserves the requested purpose and method.");
  if (!broadcast && w.place !== "none" && w.place !== "here") {
    if (w.method !== "object" || has("mustUse"))
      return decline("This would use a different location.");
    omitted.push("place");
  }
  if (
    has("mustUse") &&
    ((w.method === "questions" && family !== "talk") ||
      (w.method === "acting" && family !== "stall"))
  )
    return decline("That approach would require a different technique.");
  if (omitted.length && has("everyone") && omitted.includes("target"))
    return decline("Both listeners are required.");
  const limits: Record<string, string> = {
    target: "Only one opponent.",
    method: "You perform the distraction instead of using the object.",
    place: "It draws attention toward you, away from the requested source.",
    beneficiary: "There is no guaranteed benefit to " + people(room)[w.beneficiary] + ".",
    payment: "No payment or lasting deal. They can still obstruct.",
  };
  const setup =
    card.access === "now"
      ? "Available here."
      : card.access === "move"
        ? "Move " + card.cost + " squares first."
        : "At least " + card.cost + " squares on this board. Recheck on a later turn.";
  const text = [
    omitted.length ? "Alternative for review only." : "Proposed attempt.",
    setup,
    "On success only",
    card.effect,
    ...omitted.map((k) => limits[k]),
    "Nothing committed.",
  ].join(" ");
  return {
    id: card.id,
    kind: omitted.length ? "offer" : "attempt",
    text,
    access: card.access,
    route: card.route ?? null,
    omitted,
  };
}
