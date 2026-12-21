import type { EveningPlan, EveningStep } from "@/engine/evening";
import type { Draft } from "./reader";

// Extract the original characters, including punctuation. An apostrophe
// inside a word isn't a delimiter. Multiple quotes need a reviewed rendering.
function quotes(text: string) {
  return [
    ...text.matchAll(
      /“([^”]+)”|"([^"]+)"|(?:^|\s)‘(.+?)’(?=\s|[.,!?]|$)|(?:^|\s)'(.+?)'(?=\s|[.,!?]|$)/gu,
    ),
  ].map((m) => (m[1] ?? m[2] ?? m[3] ?? m[4]!).trim());
}

export function revisedDraft(
  plan: EveningPlan,
  input: string,
  prior?: Draft,
  enhanced = false,
): Draft {
  const current = structuredClone(plan);
  const history = prior ? [...(prior.history ?? []), prior.original].slice(-5) : [];
  const earlier = prior?.plan.steps ?? [];
  const carried = prior?.guards?.conditions ?? prior?.plan.attempt?.conditions ?? [];
  const conditions = [...new Set([...carried, ...(current.attempt?.conditions ?? [])])];
  // A model dropping a condition is not the player withdrawing it.
  const missing = carried.filter((c) => !current.attempt?.conditions.includes(c));
  const cap = Math.min(
    ...[
      prior?.guards?.ceiling ?? -1,
      ...earlier.map((x) => x.ceiling),
      ...current.steps.map((x) => x.ceiling),
    ].filter((x) => x >= 0),
  );
  const quiet = !!prior?.guards?.quiet || [...earlier, ...current.steps].some((x) => x.quiet);
  const literal = quotes(input);
  for (const step of current.steps) {
    // The previous ACTIVE span can be retained. Searching the whole draft
    // history here would resurrect a delivery the player already withdrew.
    if (enhanced) {
      const previous = earlier.find((x) => x.kind === step.kind && x.manner);
      if (step.manner && step.manner !== previous?.manner && !input.includes(step.manner)) {
        step.manner = null;
        missing.push("the exact delivery you want");
      }
      if (
        prior &&
        step.person &&
        (step.kind === "gesture" || step.kind === "pastime") &&
        step.detail &&
        !input.toLowerCase().includes(step.detail.toLowerCase()) &&
        !earlier.some((x) => x.kind === step.kind && x.detail === step.detail)
      ) {
        step.detail = "";
        missing.push("what they should notice");
      }
      if (previous && step.manner == null) missing.push("how to deliver the revised line");
    }
    if ((step.kind === "order" || step.kind === "quote") && cap < Infinity) step.ceiling = cap;
    if (["farewell", "speak", "offer", "request", "accept", "decline"].includes(step.kind)) {
      if (quiet) step.quiet = true;
      if (
        literal.length === 1 &&
        step.kind !== "offer" &&
        !step.otherwise &&
        (step.delivery === "quoted" || (!step.delivery && !!step.words))
      ) {
        // A quotation may name an object inside a longer request. When the
        // proposed words differ, require review of the entire rendering.
        if (enhanced && step.words !== literal[0]) step.delivery = "reported";
        else {
          step.words = literal[0]!;
          step.delivery = "quoted";
        }
      }
    }
  }
  return {
    plan: current,
    original: input,
    feedback: "",
    history,
    ...(enhanced &&
      prior &&
      (prior.review ||
        prior.plan.mode === "consider" ||
        current.steps.some((x) => x.person && (x.kind === "gesture" || x.kind === "pastime"))) && {
        review: true,
      }),
    guards: { quiet, ceiling: cap === Infinity ? -1 : cap, conditions: conditions.slice(0, 8) },
    missing,
  };
}

// Public dialogue always needs the player's consent to the actual audience.
// An indirect paraphrase gets a preview, even with a single listener.
export function literalSpeech(
  step: EveningStep,
  text: string,
  listener: string,
  inConversation: boolean,
  enhanced = false,
) {
  if (step.otherwise || !step.words) return false;
  const literal = quotes(text);
  if (literal.length)
    return (
      (!enhanced || text.trim().slice(1, -1) === step.words) &&
      literal.length === 1 &&
      step.delivery === "quoted" &&
      literal[0] === step.words
    );
  if (step.delivery !== "direct" || step.words !== text) return false;
  const name = listener.split(" ")[0]!.toLowerCase();
  return (
    inConversation ||
    text.toLowerCase().startsWith(name + ",") ||
    text.toLowerCase().startsWith(name + "!")
  );
}
