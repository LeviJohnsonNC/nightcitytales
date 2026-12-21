import type { EveningPlan } from "@/engine/evening";
import type { EveningVenue } from "@/engine/eveningVenue";

// Nobody is asked to confirm anything, so what can't be undone has to be in the
// player's own words. The reader proposes. This holds it to what they typed.
const PRICE =
  /\bhow much\b|\bwhat(?:['’]s| is| does| do| would| will)\b.*\b(?:cost|price|run me)\b/i;
const BUY =
  /\b(?:order|buy|buying|grab|get me|get us|give me|gimme|pour|bring me|i['’]?ll (?:have|take|get|do)|i(?:['’]d| would) (?:like|love|take)|i (?:get|take|want|need)|(?:can|could|may) (?:i|we) (?:get|have|grab)|let me (?:get|have)|have (?:a|an|another|some|one)|please)\b/i;
const AGAIN = /\b(?:another|again|same|round|refill|one more|more)\b/i;
const VAGUE = /\b(?:drinks?|something|food|snacks?|bite)\b/i;
const MANY =
  /\d|\b(?:two|three|four|five|six|seven|eight|nine|ten|twelve|couple|pair|few|both|each|all|round|every(?:one|body)|dozen|us|and)\b/i;

const stems = (text: string) =>
  new Set(
    (text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [])
      .filter((w) => w.length > 2)
      .map((w) => w.replace(/ies$/, "y").replace(/s$/, "")),
  );
function names(text: string, name: string) {
  const said = stems(text);
  return [...stems(name)].some((w) => said.has(w));
}

/** The part of the message that names this, without the parts that don't. */
function clause(text: string, name: string) {
  return text.split(/[.!?;,\n]|\bbut\b|\bjust\b|\binstead\b/i).find((part) => names(part, name));
}
const REFUSED = /\b(?:not|no|never|without|skip)\b|n['’]t\b/i;

/** Most of a phrase has to have come from the player. */
function theirs(phrase: string, text: string) {
  const said = stems(text);
  const words = [...stems(phrase)];
  return words.length > 0 && words.filter((w) => said.has(w)).length * 2 >= words.length;
}

const TENS: Record<string, number> = {
  five: 5,
  ten: 10,
  fifteen: 15,
  twenty: 20,
  thirty: 30,
  forty: 40,
  fifty: 50,
  sixty: 60,
  seventy: 70,
  eighty: 80,
  ninety: 90,
};
/** Every amount of money the message names, in figures or in words. */
export function offers(text: string) {
  const found = [...text.matchAll(/\d[\d,]*/g)].map((m) => Number(m[0].replace(/,/g, "")));
  const words = text.toLowerCase().replace(/-/g, " ");
  const ONES: Record<string, number> = { a: 1, one: 1, two: 2, three: 3, four: 4, five: 5 };
  for (const m of words.matchAll(/\b(?:(a|one|two|three|four|five) )?hundred\b/g))
    found.push((m[1] ? ONES[m[1]]! : 1) * 100);
  for (const [w, n] of Object.entries(TENS))
    if (new RegExp("\\b" + w + "\\b").test(words)) found.push(n);
  return found;
}

type Table = {
  /** The last thing said here, so "the soda" can answer "beer or soda?" */
  before?: string | undefined;
  /** What the terms in front of the player cost, if there are any. */
  demand?: number | undefined;
};

export function faithful(
  v: EveningVenue,
  plan: EveningPlan,
  text: string,
  { before = "", demand = 0 }: Table = {},
): EveningPlan {
  const steps: EveningPlan["steps"] = [];
  let { unclear } = plan;
  const quoted = [...text.matchAll(/“([^”]+)”|"([^"]+)"/gu)].map((q) => (q[1] ?? q[2]!).trim());
  const lines = plan.steps.filter((x) => x.kind === "speak" || x.kind === "farewell");
  for (const step of plan.steps) {
    // A line they wrote out is said as written, and nothing around it is.
    if (quoted.length === 1 && lines.length === 1 && step === lines[0] && !step.otherwise) {
      steps.push(step.requires == null ? { ...step, words: quoted[0]! } : step);
      continue;
    }
    if (step.kind === "attack" && !theirs(step.detail ?? "", text)) {
      steps.push({ ...step, kind: "think", person: "", words: "", detail: text.slice(0, 240) });
      continue;
    }
    // Money only changes hands at a figure they typed.
    if (step.kind === "bribe" && step.ceiling > 0 && !offers(text).includes(step.ceiling)) {
      unclear ||= "how much they're offering";
      continue;
    }
    if (step.kind === "accept" && demand > 0 && /[?？]/.test(text)) {
      steps.push({ ...step, kind: "speak", words: step.words || quoted[0] || text });
      continue;
    }
    const item = step.kind === "order" ? v.menu.find((i) => i.id === step.item) : undefined;
    if (!item) {
      steps.push(step);
      continue;
    }
    const part = clause(text, item.name);
    if (part && REFUSED.test(part)) continue;
    if (PRICE.test(text) && !BUY.test(text.replace(PRICE, ""))) {
      steps.push({ ...step, kind: "quote", words: "" });
      continue;
    }
    const known = !!part || AGAIN.test(text) || names(before, item.name);
    if (!known && VAGUE.test(text)) {
      unclear ||= "Which one they want. On offer: " + v.menu.map((i) => i.name).join(", ") + ".";
      continue;
    }
    if (!known && !BUY.test(text)) continue;
    steps.push(step.quantity > 1 && !MANY.test(text) ? { ...step, quantity: 1 } : step);
  }
  // Handing over a drink that was never bought would only read as a mistake.
  const bought = new Set(steps.filter((x) => x.kind === "order").map((x) => x.item));
  const dropped = new Set(
    plan.steps.filter((x) => x.kind === "order" && !bought.has(x.item)).map((x) => x.item),
  );
  return {
    unclear,
    steps: steps.filter(
      (x) => !(dropped.has(x.item) && (x.kind === "offer" || x.kind === "consume")),
    ),
  };
}
