import { readOfficeEffect, aimFor } from "./officeRuling";
import { readCreativePlan } from "./creativePlan";
import {
  dispatchExitLabel,
  type DispatchExit,
  type DispatchPlan,
  type DispatchMove,
} from "./dispatch";
import type { DispatchIdea } from "./dispatchIntent";

// The player's desired effect is separate from the available means. In
// particular the route for a person must never become the target of a lure.
export const aims = [
  "clearName",
  "occupy",
  "misdirect",
  "passage",
  "separate",
  "observe",
  "disputeExchange",
  "delayPursuit",
  "conceal",
  "transfer",
  "unknown",
] as const;
export type Aim = (typeof aims)[number];
export type Speaker = "player" | "dispatcher" | "other" | "unknown";
export type OfficeContext = {
  listeners: string[];
  dispatcherPresent: boolean;
  custody: "player" | "dispatcher" | "desk";
  tried: DispatchMove[];
};
export type Reading = {
  speaker: Speaker;
  listener?: string;
  beneficiary?: "dispatcher" | "player";
  aim: Aim;
  diversion?: DispatchExit;
  escape?: DispatchExit;
};

function exitIn(text: string): DispatchExit | undefined {
  const front = /\b(reception|lobby|front (?:door|exit|entrance))\b/.test(text);
  const back = /\b(staff|service (?:door|exit|entrance)|back (?:door|exit|entrance))\b/.test(text);
  return front === back ? undefined : front ? "reception" : "staff";
}

// Accept only a destination or the current courier's stated path.
// A command, different actor or combined change needs its own review.
export function escapeCorrection(input: string, courier: string) {
  const words = input.trim().toLowerCase();
  const path = /^(.+?) (?:walks|runs|heads|goes|slips) (?:to|towards?|through|via) (.+)$/.exec(
    words,
  );
  const name = courier.toLowerCase();
  if (path && ![name, name.split(" ")[0]!, "the courier", "the dispatcher"].includes(path[1]!))
    return;
  const text = path ? path[2]! : words;
  if (
    /^(?:via |through |to )?(?:the )?(?:staff(?: (?:entrance|exit))?|reception|lobby|(?:front|service|back) (?:exit|door|entrance))(?: instead)?[.!]*$/.test(
      text,
    )
  )
    return exitIn(text);
  return undefined;
}

export function officeReading(input: string, witness: string) {
  const plan = readCreativePlan(input, witness);
  const { text, audience } = plan;
  const first = witness.split(" ")[0]!.toLowerCase();
  const named =
    text.split(/[^\p{L}'-]+/u).includes(first) ||
    /\b(dispatcher|clerk|courier|receptionist)\b/.test(text);
  const roleText = text.replace(/[\p{L}'-]+/gu, (word) => (word === first ? "dispatcher" : word));
  const request =
    /\b(?:ask|tell|order|instruct|get|want|have|make|let|signal|persuade|convince|need) (?:the )?(?:dispatcher|clerk|receptionist|courier|her|him|them) (?:to )?(?:quietly |privately |secretly )?(?:lie|say|tell|pretend|fake|act|distract|stage|call|perform|announce|page|(?:post|send|issue|transmit|relay|put out) (?=.{0,36}(?:message|notice|alert|summons|announcement))|broadcast|claim|vouch|convince|bluff|trick|mislead|cover for|spread|talk|report|fabricate)\b/.test(
      roleText,
    ) ||
    /\b(?:dispatcher|clerk|courier|receptionist) (?:should|could|can|will|would|must) (?:lie|say|tell|pretend|fake|call|announce|page|broadcast|claim|vouch|bluff|trick)\b/.test(
      roleText,
    );
  const messenger =
    request &&
    /\b(?:notice|message|announce\w*|page|summons|intercom|pa|broadcast|speakers?)\b/.test(text);
  const trade =
    /\b(?:i (?:offer|promise|propose|volunteer|agree|bargain)|in (?:return|exchange)|as (?:their |a )?(?:hostage|witness|collateral)|on condition)\b/.test(
      text,
    ) &&
    /\b(?:let|allow|leave|free|spare|safe|passage|through|go|clock out|walk|past)\b/.test(text) &&
    !/\b(?:copy|copies|duplicate)\b/.test(text);
  const clears =
    named &&
    !/\b(?:another|other) (?:clerk|dispatcher|courier|receptionist)\b/.test(roleText) &&
    /\b(?:blam(?:e|es|ing) me|my fault|on me alone|take (?:all )?(?:the )?(?:blame|fall|rap|heat)|forced (?:her|him|them|the dispatcher)|under duress|innocent|not involved|unaware|no (?:part|choice)|wasn't (?:her|his|their) fault|nothing to do with|out of (?:this|trouble)|off the hook|clear (?:her|his|their) name|alibi|refus(?:ed|es|ing) to)\b/.test(
      roleText,
    );
  const route = named
    ? roleText.match(
        /\b(?:(?:while|so|as|let|for|give|allow) )?(?:she|he|they|her|him|them|(?:the )?(?:dispatcher|courier|clerk)) (?:can |to |a |an )?(?:slip\w*|duck\w*|escap\w*|head\w*|walk\w*|go(?:es)?|exit\w*|lane|way|path|route|get\w*|leave\w*|run\w*|sneak\w*) [^.!?,]{0,36}?\b(?:staff|reception|lobby|(?:front|back|service) (?:exit|door|entrance))\b/,
      )
    : null;
  const ownRoute = roleText.match(
    /\b(?:while|so|as) i (?:can |will )?(?:get out|leave|exit|slip out|escape|head out|walk out|run out) (?:by|through|via|toward|at|out of) (?:the )?(?:staff(?: entrance)?|reception|lobby|(?:front|back|service) (?:exit|door|entrance))\b/,
  );
  const escape = route ? exitIn(route[0]) : ownRoute && exitIn(ownRoute[0]);
  // Keep a final intended escape separate from the actual pitch. Only
  // peel off a movement wish, never a handoff, order or later action.
  const pretext =
    route &&
    /^(?:as|so|while) /.test(route[0]) &&
    /^[.! ]*$/.test(roleText.slice(route.index! + route[0].length)) &&
    !/\b(?:and|then|with|original|evidence|order|file)\b/.test(route[0])
      ? roleText.slice(0, route.index).replace(/[, ]+$/, "")
      : undefined;
  const diversion = exitIn(
    (route ? roleText.replace(route[0], "") : roleText).replace(ownRoute?.[0] ?? "", ""),
  );
  const lure =
    diversion &&
    /\b(?:lure|draw|draws|divert|redirect|chase|investigate|detour|flock|hurry|going|go looking|scramble|rush|check out|lose interest)\b/.test(
      text,
    );
  const effect = !request && !trade && !clears ? readOfficeEffect(plan) : undefined;
  const performer =
    effect &&
    /\b(?:ask|tell|have|get|want|make|let|instruct|order) (?:the )?(?:dispatcher|courier|clerk|her|him|them) (?:to )?(?:quietly |secretly )?(?:flash|display|parade|wave|hold up|study|watch|read|give|show|brandish|present|observe|monitor|plant)\b/.test(
      roleText,
    );
  const aim: Aim = trade
    ? "passage"
    : messenger || lure
      ? "misdirect"
      : clears
        ? "clearName"
        : plan.staged || plan.delay || request || (escape && /\bfollows? me\b/.test(text))
          ? "occupy"
          : "unknown";
  const reading: Reading = {
    speaker: request || performer ? (named ? "dispatcher" : "other") : "player",
    ...(audience.length === 1 && !plan.group && { listener: audience[0]! }),
    ...((named || escape) &&
      (trade || clears || escape || plan.excluded.length || plan.delay) && {
        beneficiary: "dispatcher" as const,
      }),
    ...(/\b(?:on my behalf|for me)\b/.test(text) && request && { beneficiary: "player" as const }),
    ...(ownRoute && !route && { beneficiary: "player" as const }),
    ...(escape && { escape }),
    ...(diversion && { diversion }),
    aim: effect ? aimFor[effect] : aim,
  };
  return { reading, plan, trade, request, clears, pretext, effect, namesDispatcher: named };
}

export function offerForMeaning(reading: Reading, name: string): DispatchIdea | undefined {
  const { listener, speaker, aim, diversion, escape } = reading;
  const directed = listener ? { guard: listener } : {};
  const who = listener ?? "the guards";
  const as = speaker === "dispatcher" ? name : "Someone else";
  const route = escape
    ? " " + dispatchExitLabel(escape) + " is the intended way out. This won’t move the courier."
    : "";
  function offer(clarification: string, ...choices: DispatchPlan[]): DispatchIdea {
    return { clarification: clarification + route, advice: { subject: "purpose", choices } };
  }
  if (aim === "passage")
    return offer(
      "You’re asking for safe passage" +
        (reading.beneficiary === "dispatcher" ? " for " + name : "") +
        ". There’s no binding deal here. Keep " +
        who +
        " talking yourself or take the blame to shield the dispatcher from suspicion?",
      { move: "talk", ...directed },
      { move: "alibi", ...directed },
    );
  if (aim === "misdirect") {
    const where = diversion ? " toward " + dispatchExitLabel(diversion) : " away";
    const change =
      speaker === "player"
        ? "That method isn’t available."
        : as + " can’t send that message for you.";
    return listener
      ? offer(
          change +
            " Tell " +
            listener +
            " a false lead yourself to draw them" +
            where +
            "? A page would reach more people.",
          { move: "lead", guard: listener, ...(diversion && { exit: diversion }) },
        )
      : offer(
          change +
            " You could draw eligible guards" +
            where +
            " by making a false page yourself at the desk. It’s a public announcement.",
          { move: "intercom", ...(diversion && { exit: diversion }) },
        );
  }
  if (aim === "clearName")
    return offer(
      "You want " +
        who +
        " to clear " +
        name +
        " of suspicion. " +
        (speaker === "dispatcher" ? name + " can’t make the pitch. " : "") +
        "Would you take the blame yourself?",
      { move: "alibi", ...directed },
    );
  if (aim === "occupy") {
    const change =
      speaker === "player"
        ? "That method isn’t available."
        : as + " can’t tell that story for you.";
    return offer(
      change +
        " You can keep " +
        who +
        " listening yourself. Would a conversation or a staged witness report work?",
      { move: "talk", ...directed },
      { move: "report", ...directed },
    );
  }
  if (aim === "observe")
    return offer(
      "You can study the guards’ reactions yourself. This reveals who is watching the exchange, without proving what they know.",
      { move: "read" },
    );
  if (aim === "separate")
    return offer(
      "You can try to turn one guard against their partner. Only the listener will stop to question the other on a success.",
      { move: "rift", ...directed },
    );
  if (aim === "conceal")
    return offer(
      "There’s a plain sleeve at the desk. You can hide the signed original inside it, but someone still has to carry it out.",
      { move: "conceal" },
    );
  if (aim === "transfer")
    return {
      clarification: "The original has to leave in person. Who will carry it?",
      advice: {
        subject: "carrier",
        choices: [{ move: "pocket" }, { move: "handoff", ...(escape && { exit: escape }) }],
      },
    };
  return undefined;
}

// A change of actor or a bargain is never a direct match. Both alternatives
// require an explicit preview selection before the ordinary confirmation.
export function socialAlternative(
  { reading, plan, request, trade }: ReturnType<typeof officeReading>,
  witness: string,
): DispatchIdea | undefined {
  if (!request && !trade) return;
  if (
    plan.denial ||
    plan.multiple ||
    /\b(?:then|unless|cancel|only if|guarantee|attack|shoot|grab|shove)\b/.test(plan.text) ||
    (plan.condition && !trade)
  )
    return { clarification: "Nothing queued. What’s the one thing you want to change now?" };
  if (plan.audience.length > 1 || (plan.audience.length && plan.group))
    return {
      clarification: "Who should hear the story? Choose one guard or address the whole room.",
    };
  return offerForMeaning(reading, witness);
}
