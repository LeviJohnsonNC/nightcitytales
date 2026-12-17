import { limitReason, readCreativePlan } from "./creativePlan";
import type { DispatchIdea } from "./dispatchIntent";
import type { DispatchPlan } from "./dispatch";

type Question =
  "carrier" | "audience" | "warning" | "goal" | "delay" | "passage" | "purpose" | "distraction";
export type OfficeAdvice = {
  subject: Question;
  choices: DispatchPlan[];
};

function advice(subject: Question, question: string, ...choices: DispatchPlan[]): DispatchIdea {
  return { clarification: question, advice: { subject, choices } };
}

const ownFile = { move: "pocket" } as const;
const call = { move: "report" } as const;
const chime = { move: "chime" } as const;
const conversation = { move: "talk" } as const;
const handoff = { move: "handoff" } as const;

function reportTo(names: string[]): DispatchPlan {
  return names.length === 1 ? { ...call, guard: names[0]! } : call;
}

// An explanation is separate from a tactic. In particular, we must not
// interpret an imagined obstruction as furniture that exists in the room.
export function officeMethod(input: string, witness: string): DispatchIdea | undefined {
  const p = readCreativePlan(input, witness);
  const { text, reverse, staged, warning, audience } = p;
  if (!reverse && !staged && !warning) return;
  if (
    p.denial ||
    p.delegated ||
    p.multiple ||
    (p.condition &&
      !(warning && /\bif (?:someone|somebody|anyone|anybody|a guard|they)\b/.test(text)))
  )
    return { clarification: limitReason(p) };
  if (warning && !staged && !reverse && !/\b(attack|shoot|steal|force)\b/.test(text)) {
    const elsewhere = /\b(reception|front|chair|cart|bell|both|lobby)\b/.test(text);
    if (!elsewhere && /\bchime\b/.test(text) && !text.includes("?")) return chime;
    return advice(
      "warning",
      "You want warning of pursuit. " +
        (elsewhere ? "I can’t move the furniture or rig Reception. " : "") +
        "The security door on the Staff side has a chime that stops the first guard crossing. Use that door or draw them away?",
      chime,
      { move: "intercom" },
    );
  }
  if (
    text.includes("?") ||
    /\b(guarantee|everyone will|make them surrender|force|shoot|attack|steal|teleport)\b/.test(
      text,
    ) ||
    [reverse, staged, warning].filter(Boolean).length > 1
  )
    return advice(
      "goal",
      "Which part do you want to explore first? Each step needs its own decision.",
      ...[...(reverse ? [ownFile] : []), ...(staged ? [call] : []), ...(warning ? [chime] : [])],
    );
  if (
    staged &&
    /\b(luz|the (?:courier|clerk|dispatcher)|she|they) (?:is |should |will )?(?:pretend|fake|stage|mimic|mime|make|call|feign|act|dial)/.test(
      text,
    )
  )
    return {
      clarification:
        "Only you can stage the call. Should you distract them yourself or arrange a signal with the dispatcher?",
    };
  const first = witness.split(" ")[0]!.toLowerCase();
  if (reverse) {
    if (/\bwhile i\b/.test(text)) return;
    if (
      /\b(?:i|i'll) (?:quietly |discreetly |secretly )?(?:give|hand|pass|slip|slide|send) (?:the )?(?:courier|clerk|dispatcher|luz)\b|\b(?:to|for) (?:the )?(?:luz|courier|dispatcher|clerk)\b/.test(
        text,
      )
    )
      return advice("carrier", "Which of you will leave with the original?", ownFile, handoff);
    const clerk =
      text.split(/[^\p{L}]+/u).includes(first) ||
      /\b(clerk|courier|dispatcher|receptionist)\b/.test(text);
    if (
      !clerk ||
      audience.length ||
      /\b(the guards?|the gangers?|both|everyone|copies|copy|fake|dummy|decoy|forged)\b/.test(text)
    )
      return advice(
        "carrier",
        "You need the signed original. Should the dispatcher slip it to you, or carry it out personally?",
        ownFile,
        handoff,
      );
    return {
      ...ownFile,
      clarification:
        "You’ll be the carrier. The dispatcher stays at work. Preview the exchange before committing.",
    };
  }
  if (
    /\b(?:ask|tell|order|have|get|instruct) .{1,26} (?:to |a )?(?:make|place|perform|pretend|act|dial|call|fake|stage)\b/.test(
      text,
    )
  )
    return { clarification: "Only you can stage the call. Do you want to act it out yourself?" };
  if (audience.length > 1 || (p.group && audience.length))
    return advice(
      "audience",
      "Should the performance reach every eligible listener, or just one guard?",
      call,
    );
  if (
    !audience.length &&
    !p.delay &&
    !p.group &&
    !/\b(report|statement|description|descriptions|describing|describe|record|identify)\b/.test(
      text,
    )
  )
    return advice(
      "audience",
      "Are you trying to hold their attention with the call or convince someone to stand down?",
      call,
      { move: "inspect" },
    );
  return {
    ...reportTo(audience),
    clarification:
      "A staged witness report draws attention to you. It sends no signal and calls no backup.",
  };
}

// The Office reader defaults to a player speaker and can treat any mention
// of the witness as a beneficiary. Require the entire request to express
// just those roles. Leave extra methods, restrictions and orders untouched.
export function plainDistraction(text: string, witness: string) {
  const match = text.match(
    /^(?:i(?:'ll| will| want to| try to)? )?(?:distract|stall|delay|occupy) (?:the )?(?:guard|ganger) ?\d+ for (.+?)[.!]*$/,
  );
  if (!match) return false;
  const name = witness.toLowerCase();
  return (
    match[1] === name ||
    match[1] === name.split(" ")[0] ||
    /^(?:the )?(?:dispatcher|courier|clerk)$/.test(match[1]!)
  );
}

export function askDistraction(guard: string, witness: string): DispatchIdea {
  return advice(
    "distraction",
    `How do you want to keep ${guard} busy for ${witness}? You could talk or stage a witness report.`,
    { ...conversation, guard },
    { ...call, guard },
  );
}

// Last resort when a model or the local parser can't offer a specific step.
// These are choices. Nothing here selects a roll, invents a route or spends.
export function askAboutGoal(input: string, suggestion?: DispatchPlan["move"]): DispatchIdea {
  const p = readCreativePlan(input);
  if (p.denial || p.delegated || p.multiple || p.condition)
    return { clarification: limitReason(p) };
  if (p.audience.length === 1)
    return advice(
      "audience",
      "How do you want to occupy " +
        p.audience[0] +
        "? Try a staged report or draw them into a conversation.",
      reportTo(p.audience),
      { ...conversation, guard: p.audience[0]! },
    );
  if (suggestion === "chime" || p.warning)
    return advice(
      "warning",
      "The Staff door can signal a crossing and stop the first guard there. Would that help, or do you want to send them away instead?",
      chime,
      { move: "intercom" },
    );
  if (p.file && /\b(copy|copies|photo|scan|duplicate|facsimile|digital)\b/.test(p.text))
    return advice(
      "carrier",
      "Only the signed original counts. Who should leave with it?",
      ownFile,
      handoff,
    );
  if (p.file || suggestion === "pocket")
    return advice(
      "carrier",
      "Who should carry the original? You can receive it discreetly, send the dispatcher, or first hide it in a sleeve.",
      ownFile,
      handoff,
      { move: "conceal" },
    );
  if (
    suggestion === "report" ||
    p.delay ||
    p.audience.length ||
    /\b(attention|scene|lie|noise|trick|fool|bluff|guard|guards|argument|performance|ganger|look|lure)\b/.test(
      p.text,
    )
  )
    return advice(
      "delay",
      "Do you want them listening to you here, or going somewhere else?",
      reportTo(p.audience),
      conversation,
      { move: "intercom" },
    );
  if (
    /\b(door|hall|entrance|escape|pursuit|chase|obstruct|block|barrier|pursue|delay)\b/.test(p.text)
  )
    return advice(
      "warning",
      "Do you want to slow pursuit at the security door, or draw guards to another exit?",
      chime,
      { move: "intercom" },
    );
  return advice(
    "goal",
    "What matters first — who carries the file, where the guards look, or keeping an exit clear?",
    ownFile,
    conversation,
    chime,
  );
}

/** A short reply refines an earlier review. Keep the old idea for the player
 * to inspect but never turn a reply into a second instruction. */
export function answerOfficeQuestion(question: OfficeAdvice, reply: string): DispatchIdea {
  const p = readCreativePlan(reply);
  const { text } = p;
  if (
    p.denial ||
    p.delegated ||
    p.multiple ||
    p.condition ||
    text.includes("?") ||
    p.audience.length > 1
  )
    return { clarification: limitReason(p) };
  if (p.audience.length && p.group)
    return { clarification: "Which guard should hear you?", advice: question };
  // A location alone is neither consent to a page nor a request to put
  // a chime there. Ask again if the reply still depends on the wrong door.
  const front = /\b(reception|front|lobby)\b/.test(text);
  const staff = /\b(staff|back door|service door)\b/.test(text);
  const page = /\b(elsewhere|away|page|intercom|draw them|send them|divert)\b/.test(text);
  if (question.subject === "warning" && front && !page)
    return {
      clarification:
        "Reception has no chime. Use the Staff chime, or page the guards to Reception?",
      advice: question,
    };
  // A pronoun alone can answer "who carries it?". In a sentence, require
  // transfer language. "Protect me" and "defend Luz" change the proposal.
  const recipientOnly =
    /^(?:just |only )?(?:me|mine|myself|my bag|luz|her|courier|dispatcher|she)(?:,? (?:via |to |through )?(?:staff(?: entrance)?|reception))?[.!]?$/.test(
      text,
    );
  const toPlayer = /\b(to me|into my|me the|me that)\b/.test(text);
  const matches = question.choices.filter(({ move }) => {
    switch (move) {
      case "sign":
        return /^(openly|publicly|public signature|on the record|in my name)[.!]?$/.test(text);
      case "pocket":
        return (
          /^(discreetly|secretly|quietly|off the record|under the desk)[.!]?$/.test(text) ||
          toPlayer ||
          (recipientOnly && /\b(me|mine|myself|my bag)\b/.test(text)) ||
          /^(i will|i'll carry|i carry|i take|to me)\b/.test(text)
        );
      case "handoff":
        return (
          !toPlayer &&
          (recipientOnly || /\b(carry|takes?|goes|bring|send|deliver)\b/.test(text)) &&
          /\b(luz|her|courier|dispatcher|she)\b/.test(text)
        );
      case "report":
        if (question.subject === "distraction")
          return /\b(report|call|acting|perform)\b/.test(text);
        return (
          !/\b(talk|questions|conversation|argue)\b/.test(text) &&
          (/\b(eyes|looking|look|listening|both|everyone|me|report|call|attention|distract|acting|perform|both guards)\b/.test(
            text,
          ) ||
            p.audience.length === 1)
        );
      case "inspect":
        return /\b(inspector|back down|stand down)\b/.test(text);
      case "lead":
        return (
          /\b(tip|privately|lead|investigate|elsewhere|away|look for|go looking)\b/.test(text) ||
          front !== staff
        );
      case "bluff":
        return /\b(decoy|bluff|folder|show it|flash it)\b/.test(text) || front !== staff;
      case "read":
        return /\b(read|study|observe|watch|find out|watching)\b/.test(text);
      case "intercom":
        return page;
      case "talk":
        return /\b(conversation|talk|questions|argue)\b/.test(text);
      case "chime":
        return (
          /\b(chime|warning|alert)\b/.test(text) ||
          (!page && !front && (staff || /\b(door|slow|pursuit)\b/.test(text)))
        );
      case "conceal":
        return /\b(sleeve|hide)\b/.test(text);
      default:
        return false;
    }
  });
  const first = matches[0];
  if (!first || matches.length !== 1)
    return {
      clarification: "I’m still unsure. Choose a preview below or refine the original idea.",
      advice: question,
    };
  if (first.move === "report" || first.move === "talk" || first.move === "lead") {
    if (p.audience.length === 1)
      return {
        ...first,
        guard: p.audience[0]!,
        ...(first.move === "lead" && front !== staff && { exit: front ? "reception" : "staff" }),
      };
    if (first.guard && p.group)
      return {
        clarification:
          "Your first idea was for one guard. Choose a name or refine the idea for everyone.",
        advice: question,
      };
  }
  if (
    first.move === "handoff" ||
    first.move === "intercom" ||
    first.move === "bluff" ||
    first.move === "lead"
  ) {
    if (staff !== front) return { ...first, exit: staff ? "staff" : "reception" };
    if (!staff && first.exit) return first;
    return { ...first, clarification: "Which way, Reception or Staff entrance?" };
  }
  return first;
}
