// A condition describes the requested exchange. A listener change does not
// change whether the player needs an answer or is willing to make contact.
// Keep independent restrictions on named people in the original scene plan.
export const conversationRules = [
  "noContact",
  "private",
  "noReply",
  "answer",
  "noSpend",
  "payment",
  "incentive",
  "guarantee",
  "wholeGroup",
  "stayHere",
] as const;
type Rule = (typeof conversationRules)[number];
export type Condition = { rule: Rule; quote: string };
export type ConditionEdit = Condition & { operation: "add" | "lift" };

export function sameClause(a: string, b: string) {
  const normalize = (s: string) =>
    s
      .trim()
      .replace(/[.!?,]+$/, "")
      .trim()
      .toLowerCase();
  return normalize(a) === normalize(b);
}

export function amendConditions(
  input: string,
  previous: readonly Condition[],
  edits: readonly ConditionEdit[],
) {
  const active = new Map(previous.map((c) => [c.rule, c]));
  const changed = new Set<Rule>();
  const lifted: Condition[] = [];
  const replaced: Condition[] = [];
  for (const { rule, operation, quote } of edits) {
    if (changed.has(rule) || quote.trim().length < 2 || !input.includes(quote)) return;
    changed.add(rule);
    if (operation === "add") {
      // A required answer and "no answer needed" are two values of the
      // same term. Neither one gives permission to make contact.
      const other = rule === "answer" ? "noReply" : rule === "noReply" ? "answer" : undefined;
      if (other && edits.some((edit) => edit.rule === other && edit.operation === "add")) return;
      if (other && !edits.some((edit) => edit.rule === other)) {
        const former = active.get(other);
        if (former) replaced.push(former);
        active.delete(other);
      }
      const before = active.get(rule);
      if (before && before.quote !== quote) replaced.push(before);
      active.set(rule, { rule, quote });
    } else {
      const condition = active.get(rule);
      if (!condition) continue;
      // Refuse an echoed constraint masquerading as permission.
      if (sameClause(condition.quote, quote)) return;
      lifted.push(condition);
      active.delete(rule);
    }
  }
  // Making an existing offer mandatory changes its force. Preserve the
  // amount if the new obligation refers back to it without quoting a sum.
  const proposal = lifted.find((c) => c.rule === "incentive");
  const payment = active.get("payment");
  if (
    proposal &&
    payment &&
    changed.has("payment") &&
    !/\d/.test(payment.quote) &&
    /\d/.test(proposal.quote)
  ) {
    // The old quote supplies the amount. The current edit supplies the
    // requirement. A later release must not resurrect an optional offer.
    active.set("payment", { rule: "payment", quote: proposal.quote });
  }
  // Quotes can overlap. Remove the longest first, and only treat a short
  // lead-in as part of a constraint when it precedes an actual addition.
  const remainder = [...edits]
    .sort((a, b) => b.quote.length - a.quote.length)
    .reduce((s, e) => s.replace(e.quote, " "), input)
    .replace(/[\s,.!?]/g, "");
  const onlyConditions =
    edits.length > 0 &&
    (!remainder ||
      (edits.every((e) => e.operation === "add") &&
        edits.some(({ quote, rule }) => {
          const at = input.indexOf(quote);
          const tail = input.slice(at + quote.length).trim();
          if (
            tail.replace(/[\s,.!?]/g, "") &&
            !(
              rule === "stayHere" &&
              /^(?:during|for|throughout) (?:the|this|my) (?:act|performance|diversion|attempt|distraction)[.!?]?$/i.test(
                tail,
              )
            )
          )
            return false;
          const prefix = input.slice(0, at).trim();
          return (
            /^(?:i (?:need|have|want) to|only if)$/i.test(prefix) ||
            (rule === "payment" && /^(?:they|the seller|you)$/i.test(prefix))
          );
        })));
  return { active: [...active.values()], lifted, replaced, onlyConditions };
}

// Summarize the transition separately from the list of active conditions.
// A new quote can make a proposed payment mandatory, even at a new amount.
export function conditionChanges(previous: Condition[] = [], current: Condition[] = []) {
  const required = current.find((c) => c.rule === "payment");
  return previous
    .filter((c) => !current.some((now) => now.rule === c.rule))
    .map((c) =>
      c.rule === "incentive" && required && !previous.some((old) => old.rule === "payment")
        ? "Payment required · " + required.quote
        : "Dropped · " + c.quote,
    );
}

export type Exchange = "observe" | "probe" | "bargain" | "haggle";
export function conversationBlock(
  conditions: readonly Condition[],
  exchange: Exchange,
  group = false,
) {
  const has = (rule: Rule) => conditions.some((c) => c.rule === rule);
  const silent = exchange === "observe";
  const shop = exchange === "haggle";
  if (has("noContact") && !silent)
    return shop
      ? "A pitch means engaging the seller. Would you be willing to do that?"
      : exchange === "probe"
        ? "An audible cue would make contact. Would you prefer to watch silently?"
        : "You’d have to speak to make this offer. Would you allow that?";
  if (has("private") && !silent)
    return shop
      ? "Other shoppers might overhear. Would you still make the pitch?"
      : "People in earshot could hear you. Would you allow that?";
  if (has("wholeGroup") && !group)
    return "That would reach only one person. You asked for the whole group.";
  if (has("answer"))
    return shop
      ? "A pitch can win a discount. It can’t secure an answer to a question."
      : "You asked for an answer. This attempt can’t get one.";
  if (has("payment") || (shop && has("incentive")))
    return shop
      ? "You can try for a discount here. The seller can’t agree to a specific price or payment through this pitch."
      : "This attempt can’t bind anyone to a payment. Would you consider it without money changing hands?";
  if (has("guarantee"))
    return shop
      ? "The seller could turn you down. Would you try for a discount without a guarantee?"
      : "This attempt can fail. I can’t guarantee the outcome you asked for.";
  // No reply is needed to read a tell. None of these attempts spends money.
  return;
}
