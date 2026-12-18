import {
  amendConditions,
  conversationBlock,
  type Condition,
  type ConditionEdit,
} from "./conversation";
import { HAGGLE_APPROACHES, OWN_PITCH } from "./vendors";

// A pending attempt lives only in the current seller dialog. Its output
// can select an existing approach. It cannot roll, buy or change a price.
export type PitchDraft = {
  approach: string | null;
  item?: string | undefined;
  ownWords?: string | undefined;
  conditions: Condition[];
} & Partial<Pick<PitchReading, "target" | "speaker" | "purpose">>;
export type PitchReading = {
  approach: string | null;
  target: "seller" | "other" | "unclear";
  speaker: "player" | "other" | "unclear";
  item?: string | null;
  purpose: "stock" | "discount" | "exchange" | "other" | "unclear";
  conditions: ConditionEdit[];
};
export type PitchReview = {
  draft: PitchDraft & Pick<PitchReading, "target" | "speaker" | "purpose">;
  reason: string | null;
};

// Buying here already is a personal appeal. The keeper-specific "bulk"
// tactic actually pitches future business. Never infer that promise from a
// present habit, or turn a commitment to deliver customers into a pitch.
function discountReading(input: string, reading: PitchReading): PitchReading {
  if (reading.purpose !== "discount") return reading;
  const bringPeople =
    /\b(?:i['’]ll|i will|if i) (?:bring|send|refer) (?:[\w'’-]+ ){0,4}(?:customers|clients|tenants|neighbou?rs|friends|people)\b/i.test(
      input,
    );
  const requiredReferral = /\bonly if (?:my |the )?referrals? (?:count|matter|qualif\w*)\b/i.test(
    input,
  );
  if (
    requiredReferral ||
    (bringPeople && /\b(?:price|discount|deal|cheaper|off|in exchange)\b/i.test(input))
  )
    return { ...reading, purpose: "exchange", approach: null };
  if (reading.approach !== "bulk" && reading.approach !== "quantity") return reading;
  // Only correct an appeal wholly about existing custom. Any additional
  // qualification may be a real quantity, condition or future commitment.
  const basis = input
    .trim()
    .replace(/^i(?:['’]m| am) asking because /i, "")
    .replace(
      /[.,!] (?:can|could|would) you (?:do better|knock something off|give me a discount)\??$/i,
      "",
    )
    .replace(/(?: instead)?[.!]$/i, "");
  if (
    /^i(?:['’]m| am) (?:already )?a regular(?: here)?$/i.test(basis) ||
    /^i (?:shop|come|buy) here (?:often|every (?:day|week|month)|regularly|all the time)$/i.test(
      basis,
    )
  )
    return { ...reading, approach: OWN_PITCH.id };
  return reading;
}

// Only supply a missing lift for two complete sentences. A fallible reader
// may include an amount or condition in its quoted item, so check that too.
function plainStockQuestion(text: string, quotedItem: PitchReading["item"]) {
  const item = quotedItem?.trim();
  if (
    !item ||
    !/^[a-z]+(?:[ -][a-z]+)*$/i.test(item) ||
    /\b(?:if|unless|but|no|not|only|price|limit|cap|under|over|below|above|cash|eb|eddies|eurobucks?)\b/i.test(
      item,
    ) ||
    !text.includes(item)
  )
    return false;
  return /^(?:(?:is|are) (?:the )?# (?:in stock|available|on (?:the|your) shelf)|do you (?:have|stock|carry) (?:any )?#)(?: today| now)?\?$/i.test(
    text.replace(item, "#"),
  );
}

export function reviewPitch(
  input: string,
  suggestion: PitchReading,
  prior?: PitchDraft,
): PitchReview | undefined {
  const reading = discountReading(input, suggestion);
  // Paying customers describe an exchange of referrals. They set no price.
  // Never lift an existing price or drop a separately quoted amount.
  const edits = reading.conditions.filter(
    (edit) =>
      !(
        reading.purpose === "exchange" &&
        edit.operation === "add" &&
        edit.rule === "payment" &&
        input.includes(edit.quote) &&
        reading.conditions.filter((c) => c.rule === "payment").length === 1 &&
        !/\b(?:eb|price|eurobucks?|eddies|payment|cash)\b|[$€]/i.test(edit.quote) &&
        /^(?:[\w-]+ )?paying (?:customers?|clients?|referrals?)(?: by [a-z]+)?[.!?]?$/i.test(
          edit.quote,
        )
      ),
  );
  // A stock lookup alone never withdraws a price. Resolve a pronoun only
  // for one unambiguous demand, never for a bundle of terms or an exchange.
  if (
    reading.purpose === "stock" &&
    prior?.purpose === "discount" &&
    prior.conditions.some((c) => c.rule === "payment") &&
    edits.length === 0
  ) {
    const release =
      /^(?:drop|forget|withdraw|set aside) (?:the |my )?(?:price limit|price cap|fixed price|price requirement)[.!]/i.exec(
        input,
      ) ??
      (prior.conditions.length === 1 &&
        /^(?:leave that aside|set that aside|forget that)[.!]/i.exec(input));
    if (release && plainStockQuestion(input.slice(release[0].length).trim(), reading.item))
      edits.push({ rule: "payment", operation: "lift", quote: release[0] });
  }
  const conditions = amendConditions(input, prior?.conditions ?? [], edits);
  if (!conditions) return;
  // Changing only a constraint cannot also authorize another participant.
  // A mandatory price with a walk-away ultimatum describes the player's
  // threshold. It doesn't replace an existing sales pitch with a bluff.
  const price = edits.find((e) => e.rule === "payment" && e.operation === "add");
  const threshold =
    prior &&
    price &&
    edits.length === 1 &&
    /^(?:i (?:need|want|require) (?:the )?|only (?:if |at )?|)(?:total |price )?#(?: or (?:the deal is off|no deal|i(?:['’]m| am) out|i walk))?[.!]?$/i.test(
      input.replace(price.quote, "#").trim(),
    );
  const onlyTerms = (conditions.onlyConditions || threshold) && reading.purpose !== "stock";
  if (reading.purpose === "stock") {
    // The model can quote an item. It cannot say what the seller has.
    const item = reading.item?.trim() || (prior?.purpose === "stock" ? prior.item : undefined);
    if (item && !input.includes(item) && prior?.item !== item) return;
    return {
      draft: {
        purpose: "stock",
        target: reading.target,
        speaker: reading.speaker,
        conditions: conditions.active,
        approach: null,
        ...(item && { item }),
      },
      reason:
        reading.target !== "seller"
          ? "I can only check this counter."
          : !item
            ? "Which item should I check on this shelf?"
            : null,
    };
  }
  const speaker =
    onlyTerms && prior?.speaker && reading.speaker === "player" ? prior.speaker : reading.speaker;
  const target =
    onlyTerms && prior?.target && reading.target === "seller" ? prior.target : reading.target;
  const purpose =
    onlyTerms && prior?.purpose && reading.purpose === "discount" ? prior.purpose : reading.purpose;
  // Null means no new tactic. It cannot carry an old offer across a
  // change of purpose, speaker or seller. A replacement personal appeal
  // must supply actual new words, even when the tactic stays the same.
  const samePitch =
    prior && prior.purpose === purpose && prior.speaker === speaker && prior.target === target;
  const wording = reading.conditions.reduce((s, e) => s.replace(e.quote, " "), input);
  const replace =
    /\b(?:forget|withdraw|retract|drop|scrap|instead|take back|never mind|cancel|no longer)\b/i.test(
      wording,
    );
  const newAppeal =
    prior?.approach === OWN_PITCH.id &&
    purpose === "discount" &&
    replace &&
    /[.!?,]\s*(?:just |instead |i['’]ll )?(?:appeal to|ask for|plead for|ask (?:them|her|him) for)\s+\w/i.test(
      wording,
    );
  // A removed term embedded in a personal pitch would still be visible
  // and active if we reused the original sentence. Ask for new wording.
  const retired = [...conditions.lifted, ...conditions.replaced].some((c) =>
    prior?.ownWords?.includes(c.quote),
  );
  const keep = samePitch && !replace && !retired;
  let approach = onlyTerms ? (prior?.approach ?? null) : reading.approach;
  if (onlyTerms && retired) approach = null;
  if (!onlyTerms && !approach) {
    if (newAppeal) approach = OWN_PITCH.id;
    else if (
      keep &&
      (prior.approach !== OWN_PITCH.id || reading.conditions.length || purpose === "exchange")
    )
      approach = prior.approach;
  }
  const own = approach === OWN_PITCH.id;
  // Keep amendments to an unsupported deal in the blocked draft. They
  // must never become the text of a subsequent Trading preview.
  const words = input.trim();
  let ownWords = !retired && (samePitch || onlyTerms) ? prior?.ownWords : undefined;
  if (purpose === "exchange" && !onlyTerms) {
    const amended = ownWords && !replace ? ownWords + "\n" + words : words;
    if (amended.length > 360) return;
    ownWords = amended;
  } else if (own && !onlyTerms && (reading.approach || newAppeal)) ownWords = words;
  if (own && !ownWords) return;
  const draft = {
    speaker,
    target,
    purpose,
    approach,
    conditions: conditions.active,
    ...((own || purpose === "exchange") && ownWords && { ownWords }),
  };
  if (
    approach &&
    approach !== "quantity" &&
    !own &&
    !HAGGLE_APPROACHES.some((a) => a.id === approach)
  )
    return;
  const fixedPrice = draft.conditions.some((c) => c.rule === "payment");
  const reason =
    target !== "seller"
      ? "This pitch would go to the seller at this counter. Is that who you mean?"
      : speaker !== "player"
        ? "Only you can make this pitch. Would you like to speak for yourself?"
        : purpose === "exchange"
          ? fixedPrice
            ? "Trading can't set an exact price or arrange an exchange. Would you like to ask for a discount alone?"
            : "Trading here can reduce today's eligible prices. It can't arrange another exchange or a future obligation. Would you like to ask for the discount alone?"
          : purpose !== "discount"
            ? "This is a chance to bargain for a discount. Is that what you want?"
            : (conversationBlock(draft.conditions, "haggle") ??
              (approach
                ? null
                : "What would you say to ask for a discount? You can use your own pitch."));
  return { draft, reason };
}

// Buying several now uses unmodified Trading. Only repeat custom uses
// the keeper-specific approach historically named "bulk".
export function pitchOptions({ draft, reason }: PitchReview) {
  if (reason || draft.purpose !== "discount") return [];
  const loyalty = HAGGLE_APPROACHES.find((a) => a.id === "bulk")!;
  if (draft.approach === "bulk" || draft.approach === "quantity")
    return [
      {
        ...OWN_PITCH,
        label: "Ask for a quantity discount",
        line: "Buying several today · ordinary Trading, no pitch modifier or purchase commitment.",
      },
      {
        ...loyalty,

        line: "Suggest repeat custom · the keeper’s preference applies. No purchase is promised.",
      },
    ];
  return [...HAGGLE_APPROACHES, OWN_PITCH].filter((a) => a.id === draft.approach);
}
