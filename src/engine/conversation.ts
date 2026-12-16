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

export function amendConditions(
  input: string,
  previous: readonly Condition[],
  edits: readonly ConditionEdit[],
) {
  const active = new Map(previous.map((c) => [c.rule, c]));
  const changed = new Set<Rule>();
  const lifted: Condition[] = [];
  for (const { rule, operation, quote } of edits) {
    if (changed.has(rule) || quote.trim().length < 2 || !input.includes(quote)) return;
    changed.add(rule);
    if (operation === "add") active.set(rule, { rule, quote });
    else {
      const condition = active.get(rule);
      if (!condition) continue;
      // Refuse an echoed constraint masquerading as permission.
      if (condition.quote.toLowerCase() === quote.toLowerCase()) return;
      lifted.push(condition);
      active.delete(rule);
    }
  }
  return { active: [...active.values()], lifted };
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
