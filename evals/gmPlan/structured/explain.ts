import { capability, optionIds, type Counter } from "../capability/capabilities";
import type { Plan } from "../capability/plan";
import { review, type Ruling } from "../capability/review";
import type { Room } from "../menu";
import { decline } from "../phaseC/preview";
import { people } from "../phaseC/request";

const stop = (reason: string, message: string): Ruling => ({ reason, preview: decline(message) });

// These are missing effects, not promises about people who might be present.
const unavailable: Partial<Record<Plan["purpose"], string>> = {
  lure: "There is no channel here for that diversion.",
  pause: "There is no option here to negotiate a pause.",
  space: "There is no option here to trade space for keeping your distance.",
  delay: "There is no distraction here that can hold someone's attention.",
  read: "There is no way here to assess composure.",
  collect: "There is no pickup option here.",
  haggle: "Haggling is unavailable here.",
  balance: "There is no balance available to check here.",
  expiry: "There is no reservation deadline to check here.",
  deposit: "There is no deposit available to check here.",
};

// Explain a refusal only. Never return another option, even when one would
// have passed. A selected card keeps its own veto.
export function explain(room: Room, plan: Plan, blocked: Ruling, counter?: Counter): Ruling {
  if (blocked.preview.id !== null) return blocked;
  const options = optionIds(room, plan.purpose, counter).flatMap((id) => {
    const c = capability(room, id, counter);
    return c?.purpose === plan.purpose ? [c] : [];
  });
  if (!options.length) {
    const problem = unavailable[plan.purpose];
    return problem ? stop("unavailable", problem) : blocked;
  }
  // The market visit has a specific keeper. The synthetic reservation
  // roster does not describe anybody present in this other shop.
  if (room === "life" && counter && "vendorId" in counter) {
    if (plan.subject !== counter.vendorId)
      return stop("subject", "That isn't the seller at this counter.");
    if (plan.initiator !== "player") return stop("initiator", "Only you can make this pitch.");
    if (!["player", "none"].includes(plan.beneficiary))
      return stop("beneficiary", "I can't promise this discount to someone else.");
  }
  if (plan.method === "questions" && options.every((c) => c.card.access === "fact")) {
    const who = people(room)[plan.subject];
    return stop(
      "answer",
      "I can check " +
        (room === "life" ? "the reservation" : "the board") +
        ", but I can't get an answer from " +
        (who ?? "that person") +
        ".",
    );
  }
  if (plan.initiator !== "player" && people(room)[plan.initiator])
    return stop(
      "initiator",
      "Only you can initiate this option. I can't have " +
        people(room)[plan.initiator] +
        " do it for you.",
    );
  if (plan.choice !== null) return blocked;

  // Search can discard the useful reason along with the candidate. Reuse a
  // failed check only when the requested effect, subject and method match
  // and all relevant options agree. Never guess between competing reasons.
  const matching = options.filter(
    (c) =>
      c.subject === plan.subject &&
      c.methods.includes(plan.method) &&
      (!c.broadcast || c.place === plan.place),
  );
  if (matching.length) {
    const failures = matching.map((c) => review(room, { ...plan, choice: c.card.id }, counter));
    const first = failures[0]!;
    if (
      failures.every(
        (f) =>
          f.preview.id === null &&
          f.reason === first.reason &&
          f.preview.text === first.preview.text,
      )
    )
      return first;
  }
  if (plan.purpose === "haggle") {
    if (plan.method === "none") return stop("pitch", "Which approach would you like to try?");
    if (!matching.length) return stop("method", "That pitch isn't available here.");
    return stop("channel", "A pitch requires speaking to the seller.");
  }
  return blocked;
}
