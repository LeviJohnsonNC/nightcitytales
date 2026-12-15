import {
  addressesGuard,
  isStory,
  needsDispatchExit,
  type DispatchExit,
  type DispatchPlan,
} from "./dispatch";
import { readCreativePlan } from "./creativePlan";
import type { DispatchIdea } from "./dispatchIntent";

// A purpose can be understood even if the invented method isn't available.
// The classifier can propose one of these questions. It cannot supply a
// listener, an exit, or a change to the room.
export const OFFICE_PURPOSES = [
  "protectReputation",
  "divideCrew",
  "publicCustody",
  "testReaction",
  "sendLooking",
  "blockPassage",
] as const;
export type OfficePurpose = (typeof OFFICE_PURPOSES)[number];

const location = (text: string) => {
  const front = /\b(reception|lobby|front (?:desk|door|exit|entrance))\b/.test(text);
  const back = /\b(staff|service (?:door|exit|entrance)|back (?:door|exit))\b/.test(text);
  return front === back ? undefined : front ? "reception" : "staff";
};

// "Tell 2 that 1 is keeping the money" has one listener and a subject.
// An ambiguous pair must never silently shrink to the first name.
function listener(text: string, names: string[], purpose: OfficePurpose) {
  if (names.length === 1) return names[0];
  if (purpose !== "divideCrew" || names.length !== 2) return;
  const directed = text.match(
    /\b(?:make|convince|tell|ask|get|persuade|warn|whisper to|have|want) (?:ganger|guard)\s*(\d+) (?:that |to |think|believe|suspect|question|confront|doubt|his |her |their )/,
  );
  return directed ? "Ganger " + directed[1] : undefined;
}

function unsafe(text: string) {
  // A condition inside a pitch describes the story. A conditional order to
  // the player would require a future decision. Never queue that decision.
  const p = readCreativePlan(
    text.replace(/\bif (?:he|she|they) (?:runs?|hurr(?:y|ies)|leaves? now)\b/g, ""),
  );
  return (
    p.denial ||
    p.condition ||
    p.multiple ||
    p.delegated ||
    /\b(then|attack|shoot|grab|shove|roll|surrender|guarantee|automatically|teleport|mind control|end turn|i (?:run|move|walk|fire|leave|take the file)|and (?:i )?(?:give|hand|transfer|escape|dim|kill|open|close))\b/.test(
      text,
    )
  );
}

export function mentionsPartner(text: string, mentioned = readCreativePlan(text).mentioned) {
  return (
    mentioned.length > 1 ||
    /\b(partner|other guard|each other|one another|teammate|the rest of (?:the|his|her|their) crew)\b/.test(
      text,
    )
  );
}

export function officePurpose(input: string, witness: string): OfficePurpose | undefined {
  const { text, audience, mentioned } = readCreativePlan(input, witness);
  const dispatcher =
    /\b(dispatcher|clerk|witness|receptionist)\b/.test(text) ||
    text.split(/[^\p{L}]+/u).includes(witness.toLowerCase().split(" ")[0]!);
  const crew =
    audience.length ||
    /\b(guards?|gangers?|partners?|crew|guys|them|him|her|security)\b/.test(text);
  if (
    /\b(doorway|door|hallway|threshold|corridor|passage|entrance)\b/.test(text) &&
    /\b(barricade|jam|wedge|obstruct|block|casters|furniture|pile up)\b/.test(text) &&
    !/\b(hear|alarm|chime|warn|warning|scrape|noise)\b/.test(text)
  )
    return "blockPassage";
  if (
    dispatcher &&
    !/\b(?:another|other) (?:clerk|dispatcher|courier|receptionist)\b/.test(text) &&
    /\b(alibi|turned me away|turning me away|refus(?:ing|ed|es) (?:me|to)|follow(?:s|ed|ing) (?:the )?(?:rules|procedure|protocol)|did nothing wrong|blameless|innocent|clear (?:her|his|their) name|wasn't involved|had nothing to do with|take the blame)\b/.test(
      text,
    )
  )
    return "protectReputation";
  if (
    /\b(?:i (?:will |can |want to )?sign (?:for|out) (?:it|(?:the )?(?:order|original|file|document|evidence|package|papers|paperwork))|(?:have|let|see|watch) me sign|(?:list|register|log|record|put) me (?:down )?as (?:the )?(?:courier|recipient)|i (?:take|carry|receive|collect) .{0,32}(?:openly|in public|on the record)|my (?:name|signature) (?:on|in) (?:the )?(?:log|register|book))\b/.test(
      text,
    )
  )
    return "publicCustody";
  if (
    crew &&
    mentionsPartner(text, mentioned) &&
    /\b(skimming|cheating|sold (?:him|her|them|you) out|pocket(?:ing|ed)|shortchang(?:e|ed|ing)|double[ -]cross|distrust|mistrust|confront|cut (?:him|her|them|you) out|keeping|betray(?:al|ed|ing)?|turn .{1,20} against|payment|missing money|stole|split the money|his cut|her cut|their cut|underpaid)\b/.test(
      text,
    ) &&
    !/\b(bribe|i (?:pay|offer|steal)|i give .{1,20} money)\b/.test(text)
  )
    return "divideCrew";
  if (
    crew &&
    /\b(watch|watching|study|read|see|observe|look for|check)\b/.test(text) &&
    /\b(glances?|flinch(?:es)?|looks? (?:at|away)|blinks?|twitch(?:es)?|tell|reacts?|gives? .{0,14} away)\b/.test(
      text,
    ) &&
    /\b(which|who|mention|say|when|faces|expressions?)\b/.test(text)
  )
    return "testReaction";
  if (
    crew &&
    /\b(tell|told|tip|tip off|rumou?r|lie|bluff(?:ing)?|convince|claim|mislead|send|trick|bait|let slip|whisper)\b/.test(
      text,
    ) &&
    /\b(catch|chase|follow|gone|left|go after|search|looking|check out|investigate|false lead|false trail|detour)\b/.test(
      text,
    ) &&
    !/\b(backup|reinforcements|intercom|page|pa|loudspeaker|empty folder|decoy folder|courier|dispatcher|clerk)\b/.test(
      text,
    ) &&
    (audience.length || location(text) || /\b(?:a|one|the) (?:guard|ganger)\b/.test(text))
  )
    return "sendLooking";
  return undefined;
}

export function purposePreview(
  input: string,
  purpose: OfficePurpose,
  offered = false,
  witness = "",
): DispatchIdea {
  const p = readCreativePlan(input, witness);
  const { text } = p;
  const guard = listener(text, p.audience, purpose);
  const exit = location(text);
  const addressed = guard ? { guard } : {};
  const one = purpose === "divideCrew" || purpose === "sendLooking";
  if (
    unsafe(
      purpose === "protectReputation"
        ? p.positive.replace(/\b(?:is|was) not involved\b/g, "is innocent")
        : p.positive,
    ) ||
    (purpose !== "publicCustody" &&
      /\b(?:ask|tell|order|have|make|get) (?:the )?[\p{L}'-]+(?: [\p{L}'-]+)? to (?:say|tell|lie|convince|pretend|cover|vouch|trick|announce)\b/u.test(
        text,
      ))
  )
    return {
      clarification:
        "I can preview one thing you do now. Who should hear it and what should they believe?",
    };
  if (purpose === "blockPassage")
    return {
      clarification:
        "I can’t move furniture here. Close the security door at its controls to block both sides, or keep it open and use the chime to stop the first guard’s Move. Neither changes Reception.",
      advice: { subject: "passage", choices: [{ move: "chime" }] },
    };
  if (
    (one || purpose === "protectReputation") &&
    ((p.audience.length > 1 && !guard) || (p.group && !!guard))
  )
    return {
      clarification: "Who is listening? Name the guard you want to convince first.",
      ...(one && {
        advice: {
          subject: "purpose",
          choices: [
            purpose === "divideCrew" ? { move: "rift" } : { move: "lead", ...(exit && { exit }) },
          ],
        },
      }),
    };
  if (
    purpose === "publicCustody" &&
    p.receive &&
    p.reverse &&
    !/\b(?:dummy|copy|fake|forged|forgery)\b/.test(text)
  )
    return {
      clarification:
        "You want to walk away with the original without drawing attention. Signing the register would give you away. Take it discreetly instead?",
      advice: { subject: "carrier", choices: [{ move: "pocket" }] },
    };
  if (
    purpose === "publicCustody" &&
    (p.reverse ||
      /\b(hidden|secretly|quietly|discreetly|under the desk|without|unseen|copy|fake|forgery)\b/.test(
        text,
      ))
  )
    return {
      clarification:
        "Signing puts your name on the record. Do you want a public signature or a discreet exchange?",
      advice: { subject: "carrier", choices: [{ move: "sign" }, { move: "pocket" }] },
    };
  const choice: Record<Exclude<OfficePurpose, "blockPassage">, DispatchPlan> = {
    protectReputation: { move: "alibi", ...addressed },
    divideCrew: { move: "rift", ...addressed },
    publicCustody: { move: "sign" },
    testReaction: { move: "read" },
    sendLooking: { move: "lead", ...addressed, ...(exit ? { exit } : {}) },
  };
  const plan = choice[purpose];
  const why = {
    protectReputation:
      "You take the heat. The dispatcher doesn’t have to say a word or touch the file.",
    divideCrew:
      "You’re planting suspicion. Only the listener stops to question their partner. No money changes hands.",
    publicCustody: "You want a paper trail with your name on it. The dispatcher stays at work.",
    testReaction:
      "Their eyes can tell you who’s watching the exchange. A glance won’t prove what anyone was ordered to do.",
    sendLooking:
      "You’re selling a story. One guard can follow the lead without bringing the crew along.",
  }[purpose];
  if (offered || text.includes("?") || (one && p.group))
    return {
      clarification: why + " Would this work?",
      advice: { subject: "purpose", choices: [plan] },
    };
  return isStory(plan.move) ? plan : { ...plan, clarification: why };
}

/** Corrections edit a draft. A slot-only reply keeps the other slots.
 * A new tactic replaces the previous one and never appends a command. */
export function amendPreview(plan: DispatchPlan, input: string): DispatchIdea | undefined {
  const { positive, audience, denial, condition, multiple, delegated } = readCreativePlan(input);
  const reply = positive.replace(/[.!]+$/, "");
  if (denial || condition) return;
  // A description of past coercion adds a reason to the alibi. It doesn't
  // authorize an additional action, or change who hears it.
  if (
    plan.move === "alibi" &&
    !audience.length &&
    !multiple &&
    !delegated &&
    /\b(?:tell|say|explain|claim|argue|because|story|story is|let .+ believe)\b/.test(reply) &&
    /\bi (?:forced|threatened|pressured|coerced|made|intimidated|blackmailed) (?:him|her|them|the clerk|the dispatcher)\b/.test(
      reply,
    ) &&
    !/\?|[.;]|\b(?:then|and|while|everyone|both|attack|move|give|hand|take)\b/.test(reply)
  )
    return {
      ...plan,
      clarification: "You’ll say the dispatcher had no choice. The story puts the blame on you.",
    };
  if (
    addressesGuard(plan.move) &&
    audience.length === 1 &&
    /^(?:(?:only|just|to|tell|for|address|make it|let|i mean|i want) )?(?:the )?(?:guard|ganger)\s*\d+(?: (?:only|instead|(?:to )?hear (?:it|me|this|that)|is the one|is listening))?$/.test(
      reply,
    )
  )
    return { ...plan, guard: audience[0]! };
  if (
    needsDispatchExit(plan.move) &&
    /^(?:(?:to|via|through|toward|at|make it) )?(?:the )?(?:staff(?: entrance)?|reception|lobby|front door|back door)(?: instead)?$/.test(
      reply,
    )
  ) {
    const exit: DispatchExit | undefined = location(reply);
    if (exit) return { ...plan, exit };
  }
  if (
    (plan.move === "pocket" || plan.move === "handoff") &&
    /^(openly|publicly|i sign for it|on the record|in my name)$/.test(reply)
  )
    return {
      move: "sign",
      clarification: "You’d sign the register yourself. Everyone learns who has the original.",
    };
  if (
    plan.move === "sign" &&
    /^(secretly|quietly|under the desk|off the record|discreetly)$/.test(reply)
  )
    return {
      move: "pocket",
      clarification: "You’d receive the original out of sight. No public signature.",
    };
  return undefined;
}
