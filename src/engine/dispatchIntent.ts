import {
  needsDispatchExit,
  needsListener,
  type DispatchExit,
  type DispatchMove,
  type DispatchPlan,
} from "./dispatch";
import { sceneAim } from "./scenePlan";
import { rulingFor, type Evidence } from "./officeRuling";
import { mentionsPartner, officePurpose, purposePreview } from "./officePurpose";
import { officePitch } from "./officeRevision";
import { officeReading, socialAlternative } from "./officeMeaning";
import { officeMethod, type OfficeAdvice } from "./officeIdeas";
import { gap, type DispatchGoal } from "./dispatchAlternatives";
import { SKILLS } from "./rulesData";
import { evidenceIntent } from "./evidenceObjective";
import { officeSecurityDoorIntent } from "./officeExtraction";

/** A suggestion for the preview. Even a complete plan cannot spend a turn. */
export type DispatchIdea = Partial<DispatchPlan> & {
  via?: "model" | "fallback";
  field?: import("./scenePlan").ScenePlan;
  evidence?: Evidence;
  clarification?: string;
  advice?: OfficeAdvice;
  goal?: DispatchGoal;
  destination?: DispatchExit;
  chooseHandoffExit?: boolean;
  later?: DispatchPlan[];
};

export const MAX_DISPATCH_STEPS = 3;
export const MAX_DISPATCH_TEXT = 1200;
export const unclearDispatch = "What do you want to change in the office? Nothing has been spent.";
export const tooManySteps = "Try a shorter plan, one decision at a time.";
export const unsupportedDispatch =
  "I can’t resolve that in this office. Try a different approach. Nothing has been spent.";
const separate =
  "Give that order separately. A Switch preview can’t also move you, take the file or resolve an attack.";

const words = (text: string) =>
  text
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
// Leave a single explicit use of an existing Skill or piece of the player's
// kit on the ordinary GM path. Office-specific actions take precedence, so
// "use Basic Tech to page the guards" still previews the actual intercom.
const skillNames = SKILLS.map((skill) => words(skill.name));
function ordinaryCheckOrItem(text: string, kit: readonly string[]) {
  const order = text.match(
    /^(?:i |ill )?(?:use|attempt|try|make|roll|apply|drink|eat|consume|activate) (?:(?:my|a|an|the) )?(.+)$/,
  )?.[1];
  if (!order) return false;
  const matches = (name: string) => !!name && (order === name || order.startsWith(name + " "));
  return skillNames.some(matches) || kit.some((item) => matches(words(item)));
}

const ordinary =
  /^(?:i |ill )?(?:move|run|head|walk|step|dash|advance|approach|go|take cover|shoot|fire|open fire|attack|aim|target|punch|kick the guard|reload|end (?:my |the )?turn|call (?:for )?backup|equip|draw my)\b/;
const collect =
  /^(?:i |ill )?(?:take|grab|collect|secure|pick up|retrieve) (?:the )?(?:real |signed |transfer )?(?:file|document|order|original|evidence)\b/;
const channel =
  /\b(?:intercom|pa|p a|loudspeakers?|speakers?|(?:false|fake) page|page (?:the )?(?:guards?|crew)|paging|broadcast)\b/;
const authority =
  /\b(?:chain of custody|authori[sz](?:ation|ed)|appeal to authority|bureaucracy|who signed|who approved)\b/;

function namedExit(text: string): DispatchExit | "both" | undefined {
  const front = /\b(?:reception|lobby|front(?! of)|main (?:door|entrance|exit))\b/.test(text);
  const back =
    /\b(?:employee|service|rear|back) (?:way|door|entrance|exit|hall|hallway)\b|\b(?:out back|staff(?! member))\b/.test(
      text,
    );
  return front && back ? "both" : front ? "reception" : back ? "staff" : undefined;
}

function mentionsCourier(text: string, witness: string) {
  const subject = words(witness).split(" ")[0];
  return (
    /\b(?:dispatcher|witness|source|clerk)\b/.test(text) ||
    (!!subject && text.split(" ").includes(subject))
  );
}
const officialRole = /\b(?:inspectors?|inspection|auditors?|audit|compliance officer)\b/;
const requestsPapers =
  /\b(?:demand|ask|request|check|inspect|examine)\b.*\b(?:permits?|licenses?|credentials|badges?|papers|records|ids?)\b/;

function requestsEscort(text: string) {
  return (
    /\b(?:walk|take) me through\b/.test(text) &&
    (!!namedExit(text) ||
      /\bthrough (?:[a-z]+ ){0,3}(?:doors?|doorway|exit|entrance|gate|checkpoint|hallway|corridor|room|office|building)(?:$| (?:to|into|with|without|and)\b)/.test(
        text,
      ))
  );
}

// An assumed identity supplies context for a conversation. Only join it to
// a request for an explanation directed at security, never an order to
// escort the player, release the document, or carry out another action.
function conversationalAsk(text: string) {
  return (
    /^(?:i |ill )?(?:get|ask|have|invite|persuade) (?:both )?(?:the )?(?:guards?|gangers?|security|crew|sentries|lookouts?) (?:to )?(?:(?:walk|talk|take) me through|explain|teach me|tell me about|for a rundown of|how|where|why|when) .+$/.test(
      text,
    ) &&
    !authority.test(text) &&
    !requestsPapers.test(text) &&
    !requestsEscort(text)
  );
}

function coverStory(text: string) {
  return (
    /^(?:i |ill )?(?:pretend (?:to be|im|i am)|pose as|act like|pass myself off as|introduce myself as|claim to be) (?:a |an |the )?[a-z]+(?: [a-z]+){0,4}$/.test(
      text,
    ) &&
    !officialRole.test(text) &&
    !namedExit(text) &&
    !/\bto (?!be\b)/.test(text) &&
    !/\b(?:and|then|move|read|take|grab|use|send|hand|pass the|signal|hide|ask)\b/.test(text)
  );
}

// A silent alarm aimed at an exit describes where attention should go.
// It cannot select a page, spend an Action, or create an imaginary prop.
const point =
  /^(?:i |ill )?(?:(?:urgently|frantically|silently) )?(?:point|gesture|motion|nod|wave)(?: urgently| frantically)?(?: (?:past|behind|over) (?:the )?(?:guards?|sentries|crew|gangers?))? (?:at|to|towards?|in the direction of) (?:the )?(?:reception|lobby|(?:front|main|staff|back|rear|employee|service)(?: entrance| door| exit| hallway| hall)?)$/;
const warning =
  /^(?:i |ill )?(?:silently |urgently )?(?:mouth|mouthing|mime|miming|whisper|whispering|signal|signaling|shout|shouting) (?:the word |a |an )?(?:fire|danger|warning|emergency|alarm|trouble|look out|help)$/;
/** Match only a pair of halves of the same act. Reuse this boundary for
 * both local suggestions and review of an unfamiliar model proposal. */
function dispatchPerformance(text: string) {
  const [first, second, extra] = text.split(
    / and | (?=mouthing |miming |whispering |signaling |shouting |asking )/,
  );
  if (!first || !second || extra !== undefined) return null;
  if (coverStory(first) && conversationalAsk(second.replace(/^asking /, "ask "))) return "talk";
  if ((point.test(first) && warning.test(second)) || (warning.test(first) && point.test(second)))
    return "divert";
  return null;
}

// A warning about being used as a scapegoat can address one guard.
// Accusing a partner belongs to the separate crew-dispute review.
export function describesSetup(text: string) {
  return /\b(?:setup|set up|set (?:him|her|them|you) up(?=[.!?,]|$)|hang them out to dry|fall guys?|scapegoats?|taking the fall|double crossed|sold (?:them|you) out|framed)\b/.test(
    text,
  );
}

function intent(text: string, witness: string): DispatchMove | null {
  const dispatcher = mentionsCourier(text, witness);
  const file =
    /\b(?:file|document|order|evidence|papers?|paperwork|folder|envelope|original|packet|sheet|copy)\b/.test(
      text,
    );
  // The actor matters. A courier cannot stall the guards on the player's behalf.
  const guards = /\b(?:guards?|gangers?|crew|security|them|everyone|lookouts?|sentries)\b/.test(
    text,
  );
  if (
    dispatcher &&
    /\b(?:wait|sit tight|hold (?:on|off|tight|position)|stay put|stand by|hang back)\b/.test(
      text,
    ) &&
    !guards
  )
    return "signal";
  if (!dispatcher && !authority.test(text)) {
    if (guards && /\bplant doubt\b/.test(text)) return "doubt";
    if (
      guards &&
      /\b(?:distract|stall|occupy)\b.*\b(?:sign|signature|asking|questions?)\b/.test(text)
    )
      return "talk";
    if (conversationalAsk(text) || dispatchPerformance(text) === "talk") return "talk";
    if (
      officialRole.test(text) &&
      /\b(?:voice|tone|persona|impression|guise|routine)\b/.test(text) &&
      requestsPapers.test(text)
    )
      return "inspect";
    if (
      guards &&
      /\b(?:bet|wager|quiz|riddle|trivia)\b/.test(text) &&
      /\b(?:distract|attention|busy|occupied|stop watching)\b/.test(text)
    )
      return "talk";
    if (
      /\b(?:pretend|pose|posing|introduce myself as|act|claim|impersonate|pass myself off|bluff|say|tell|announce)\b/.test(
        text,
      ) &&
      /\b(?:inspector|inspection|auditor|audit|compliance officer)\b/.test(text)
    )
      return "inspect";
    if (
      /\b(?:warn|say|tell|convince|persuade|make|suggest|argue)\b/.test(text) &&
      describesSetup(text) &&
      !mentionsPartner(text)
    )
      return "doubt";
    if (
      /\b(?:pretend|claim|say|yell|shout|lie|warn|tell|convince|bluff|fake|announce|declare|insist)\b/.test(
        text,
      ) &&
      /\b(?:reinforcements|backup|back up|the cops|ncpd|my crew|(?:corporate|corp|building) security|security team|police)\b/.test(
        text,
      ) &&
      /\b(?:coming|arriving|way|inbound|outside|here|arrived|en route|incoming|at|through)\b/.test(
        text,
      )
    )
      return "reinforcements";
    if (
      /\b(?:knock|scatter|sweep|spill|send|push|swat|fling|fan)\b/.test(text) &&
      /\b(?:papers?|paperwork|documents|files|folders|forms|sheets)\b/.test(text) &&
      !/\b(?:original|evidence|signed)\b/.test(text)
    )
      return "scatter";
    if (
      (guards &&
        /\b(?:demand|insist|ask|press|pester|complain|badger|grill|question|argue|make a fuss)\b/.test(
          text,
        ) &&
        /\b(?:missing|lost|late|delayed|overdue|misplaced|wrong) (?:delivery|package|shipment|parcel|order)\b/.test(
          text,
        )) ||
      (guards &&
        /\bget (?:the |both )?(?:guards?|sentries|crew|gangers?) (?:talking|chatting|debating)\b/.test(
          text,
        )) ||
      (guards &&
        /\b(?:keep|engage|distract|stall|occupy|chat|delay|distracting|tie up|hold)\b.*\b(?:conversation|talking|chatting|questions?|occupied|busy|directions|small talk|attention)\b/.test(
          text,
        )) ||
      /\b(?:ask|asking|stop|engage|chat up)\b.*\b(?:directions|small talk|conversation)\b/.test(
        text,
      ) ||
      (guards &&
        /\b(?:chat up|chat with|make small talk|talk to|strike up a conversation|stall)\b/.test(
          text,
        ))
    )
      return "talk";
  }
  const dummy = /\b(?:empty|blank|decoy|fake|dummy|bogus|false)\b/.test(text);
  if (
    authority.test(text) ||
    (/\b(?:signature|stamp|paperwork)\b/.test(text) &&
      /\b(?:show|present|point out)\b/.test(text)) ||
    (file && /\b(?:challenge|contest|dispute|verify|authenticate|validate)\b/.test(text)) ||
    (dispatcher && file && /\b(?:explain|confirm|vouch|prove|certify)\b/.test(text))
  )
    return "verify";
  if (/^(?:i )?pass the original$/.test(text)) return "handoff";
  if (
    dispatcher &&
    !dummy &&
    file &&
    /\b(?:send|ferry|hand|give|pass|slide|entrust|palm|carry|smuggle|take|bring|deliver|runs?|slips?|leaves?|walks?|escapes?|gets? out|carries|takes|sneaks?)\b/.test(
      text,
    )
  )
    return "handoff";
  if (
    channel.test(text) &&
    /\b(?:page|summons|announce|play|call|send|broadcast|lure|draw|fake|spoof|trick|divert|distract)\b/.test(
      text,
    )
  )
    return "intercom";
  if (
    !dispatcher &&
    file &&
    (dummy || /\b(?:bluff|pretend|wave|brandish|flaunt|show off)\b/.test(text))
  )
    return "bluff";
  if (
    /\b(?:bring|turn) (?:the )?(?:[a-z]+ )?lights? down\b/.test(text) ||
    /\b(?:blackout|black out|lights out)\b/.test(text) ||
    (/\b(?:dim|cut|kill|switch off|turn off|douse|shut off|drop|lower|lights off|emergency lighting)\b/.test(
      text,
    ) &&
      /\b(?:lights?|lighting)\b/.test(text))
  )
    return "blackout";
  if (
    text === "plain sleeve" ||
    (!dispatcher &&
      file &&
      /\b(?:conceal|hide|sleeve|slip|stash|disguise|camouflage|tuck)\b/.test(text))
  )
    return "conceal";
  if (
    /\b(?:watch|track|study|observe)\b.*\b(?:glancing|glances|gazes?|sightlines?|watching)\b/.test(
      text,
    )
  )
    return "read";
  if (
    /\b(?:read|study|watch|scan|survey|assess|check|predict|size up|map|observe)\b/.test(text) &&
    /\b(?:room|sight ?lines?|guards?|sentries|faces|gazes?|expressions|patrols?|office|reactions?|angles?|fields? of view)\b/.test(
      text,
    )
  )
    return "read";
  if (
    /\b(?:make|cause|raise|create|kick up|start)\b.*\b(?:noise|racket|din|commotion|ruckus|clatter)\b/.test(
      text,
    ) ||
    /\b(?:drum .{0,50}on|bang on|clap|whistle|stomp)\b/.test(text) ||
    /^(?:i )?(?:shout|yell|scream)(?: here| loudly)?$/.test(text)
  )
    return "noise";
  return null;
}

// Only strip descriptive tails whose subject and verb are bounded. A new
// instruction ("while I ...", "and I walk ...") still costs its own decision.
function decisions(input: string) {
  // Only a comparison about the decoy is incidental. Keep the original
  // exits, questions, negatives and any further condition for review.
  const lower = input.toLowerCase();
  const description = /\b(?:dummy|empty|decoy|fake|bogus|blank|false)\b/.test(lower)
    ? lower.replace(
        /\bas if (?=it(?:['’]s| (?:is|was|were|contains|holds|contained|held))\b)/g,
        "as though ",
      )
    : lower;
  return description
    .replace(
      /,?\s+(?:while|once)\s+(?:the |both )?(?:guards?|gangers?|crew|they) (?:are |is |stay |remain )?(?:distracted|busy|looking away|occupied|preoccupied)\b(?=[.,;!]|$)/g,
      "",
    )
    .replace(
      /,?\s+(?:hoping|so|so that|in hopes?) (?:that )?(?:the |both )?(?:guards?|gangers?|crew|they)(?:['’]ll| will| would| might)? (?:chase|follow|pursue|go after|look at|watch) (?:me|the (?:decoy|folder)) (?:instead of|rather than) (?:the )?(?:[a-z]+(?: [a-z]+)?)(?=[.!;]|$)/g,
      "",
    )
    .replace(
      /,?\s+(?:hoping|so|so that) (?:that )?(?:they|the guards)(?:['’]ll| will| might)? (?:argue|fight|quarrel|bicker)(?: about (?:responsibility|it|the blame))?(?=[.!;]|$)/g,
      "",
    );
}

function clauses(input: string) {
  // “Grab an empty folder and head for reception” names the destination of
  // the bluff. “And I move to reception” is a separate order.
  return (
    decisions(input)
      // Showing a slip while asking for a signature is one conversation.
      .replace(
        /^(?:i )?(?:show|hold up|wave|brandish|flash) (?:my |an? |the )?(?:[a-z]+ ){0,3}(?:notice|ticket|form|slip|receipt) and (?=(?:distract|ask|stall|occupy)\b)/,
        "",
      )
      // Leaning over a counter introduces the demand. It isn't a second Action.
      .replace(
        /^(?:i )?lean (?:over|across) (?:the )?(?:reception |front )?(?:desk|counter) and /,
        "",
      )
      // A gesture, tone or ID is the performance, not a second use of kit.
      .replace(
        /^(?:i )?(?:flash|show|wave) (?:my |a |an )?(?:badge|id|identification|credentials),? (?:adopt (?:an? )?(?:[a-z]+ ){0,3}tone )?and (?=(?:tell|claim|say|announce)\b.*\b(?:inspection|inspector|audit)\b)/,
        "",
      )
      .split(
        /(?:[.;!]\s+|,\s+(?=(?:i|grab|secure|take|pick up|move|run|walk)\b)|\b(?:and then|then|after that|next|while|meanwhile|so that|so(?= (?:luz|the dispatcher|the witness|i)\b))\b)/,
      )
      .flatMap((part) => {
        if (collect.test(words(part))) return part.split(/\band\b/);
        const units = part.split(/\band\b/).map(words);
        // Join only within this decision. "Then" and "while" still split
        // steps, and the original wording remains visible in the preview.
        const grouped: string[] = [];
        for (const unit of units) {
          const before = grouped.at(-1);
          // A direction can finish a courier order or a bluff. After a
          // conversation or warning it is a separate instruction.
          const direction =
            before &&
            /^(?:leave|head(?:ing)?|slip out|walk out|take it) (?:via|through|for|by|toward|to)\b/.test(
              unit,
            ) &&
            intent(before, "") !== "talk" &&
            dispatchPerformance(before) !== "divert";
          if (before && (direction || dispatchPerformance(before + " and " + unit)))
            grouped[grouped.length - 1] = before + " and " + unit;
          else grouped.push(unit);
        }
        return grouped;
      })
      .map(words)
      .reduce<string[]>((parts, part) => {
        const prev = parts.at(-1);
        // Merge only a bounded prelude and its matching performance. A
        // following independent verb still occupies its own plan slot.
        const performance =
          prev &&
          ((/^(?:i )?(?:catch|meet|hold|follow|seek) (?:the |both |their )?(?:(?:guards?|sentries|crew|gangers?) )?(?:eyes|gaze|eye contact)$/.test(
            prev,
          ) &&
            /^(?:i )?(?:read|study|watch|scan|assess|observe)\b/.test(part) &&
            intent(part, "") === "read") ||
            (/^(?:i )?(?:put on|adopt|use|do|try) (?:[a-z]+ ){0,6}(?:voice|tone|persona|impression|guise|routine)$/.test(
              prev,
            ) &&
              officialRole.test(prev) &&
              /^(?:i )?(?:demand|ask|request|check|inspect|examine)\b/.test(part) &&
              requestsPapers.test(part)));
        const courier =
          /^(?:(?:ask|tell|have|urge|instruct|send|let) (?:her|him|them|the dispatcher) (?:to )?)?(?:walk|carry|take|get|bring|slip|sneak|run|deliver|hurry|head) (?:it |them |the (?:file|original|order) )?(?:out )?(?:together )?(?:via|through|by|past|to|toward|for|out) (?:the )?(?:reception|lobby|staff|front|back|service|main|rear|employee)(?: (?:entrance|door|exit|way|hall))?$/.test(
            part,
          );
        const watch =
          /^(?:tell|order|ask|urge|warn) (?:the )?(?:guards?|gangers?|them|crew|security) (?:they )?(?:had better |to |should )?(?:cover|watch|check|secure|guard) (?:that|the|this) (?:entrance|door|exit|way)$/.test(
            part,
          );
        if (
          prev &&
          (performance ||
            (courier &&
              (/\b(?:original|file|order|evidence|document|packet|paperwork)\b/.test(prev) ||
                (/\bsend\b/.test(prev) && !!namedExit(prev))) &&
              !collect.test(prev) &&
              !/\b(?:empty|decoy|fake)\b/.test(prev) &&
              /^(?:(?:ask|tell|have|urge|instruct|send|let) |(?:walk|carry|take|get|bring|slip|sneak|run|deliver) (?:it|them) )/.test(
                part,
              )) ||
            (watch && namedExit(prev) && intent(prev, "") === "reinforcements"))
        )
          parts[parts.length - 1] = prev + " and " + part;
        else if (part) parts.push(part);
        return parts;
      }, [])
      .filter(
        (part) => part && !/^(?:i|ill) (?:stay|remain|wait) (?:here|put|where i am)$/.test(part),
      )
  );
}

/** The classifier can identify a goal when an invented method has no
 * literal implementation. Directions still come exclusively from the input. */
export function proposeDispatchAlternative(input: string, goal: DispatchGoal): DispatchIdea {
  const parts = clauses(input);
  const text = words(decisions(input));
  const dest = namedExit(text);
  if (
    parts.length !== 1 ||
    uncertain.test(text) ||
    input.includes("?") ||
    dest === "both" ||
    ordinary.test(text) ||
    collect.test(text)
  )
    return { clarification: unclearDispatch };
  return gap(goal, dest);
}

/** Model and local suggestions pass the same shape checks. In particular an
 * unknown exit is never resolved by guessing a direction for the player. */
export function reviewDispatch(steps: (DispatchPlan | null)[], input: string): DispatchIdea {
  if (uncertain.test(words(decisions(input)))) return { clarification: unclearDispatch };
  const plans = steps.filter((p): p is DispatchPlan => !!p);
  if (!plans.length || plans.length > MAX_DISPATCH_STEPS) return { clarification: unclearDispatch };
  const parts = clauses(input);
  if (parts.length !== steps.length || steps.length > MAX_DISPATCH_STEPS)
    return {
      clarification:
        parts.length > 1
          ? "I may have split your idea in the wrong place. What do you want the other person to believe or do?"
          : "I found more than one possible action. What should change first, the guards’ attention or the file’s location?",
    };
  const missing: string[] = [];
  for (const [i, plan] of steps.entries()) {
    if (!plan) {
      missing.push(parts[i]!);
      continue;
    }
    const part = parts[i]!;
    const guards = [...new Set(part.match(/\b(?:ganger|guard) \d+\b/g))];
    if (
      guards.length === 1 &&
      (plan.move === "report" || plan.move === "talk" || plan.move === "doubt")
    ) {
      const guard = guards[0]!.replace(/^guard /, "ganger ");
      // Only input can constrain the audience. Don't mutate a model suggestion.
      const index = plans.indexOf(plan);
      plans[index] = { ...plan, guard: guard[0]!.toUpperCase() + guard.slice(1) };
    }
    const named = namedExit(part);
    // A destination tells us where the player wants attention. It does
    // not authorize a page or noise here. Mixed plans still need review.
    if (
      dispatchPerformance(part) === "divert" ||
      (named &&
        (plan.move === "intercom" || plan.move === "noise") &&
        !channel.test(part) &&
        /\b(?:alarm|siren|klaxon|ringtone|recording|audio clip)\b/.test(part))
    )
      return proposeDispatchAlternative(input, "divert");
    if (plan.move === "talk" && requestsEscort(part)) return { clarification: unsupportedDispatch };
    const needsExit = needsDispatchExit(plan.move);
    if (needsExit && (!plan.exit || plan.exit !== named)) {
      const clarification = "Which way, Reception or Staff entrance?";
      if (
        !named &&
        !plan.exit &&
        plan.move === "handoff" &&
        (i > 0 || (steps[1]?.move === "talk" && /\bwhile\b/i.test(input)))
      )
        continue;
      return i === 0 && steps.length === 1
        ? { move: plan.move, clarification }
        : { clarification: "Step " + (i + 1) + " needs an exit. " + clarification };
    }
    if (!needsExit && plan.exit) return { clarification: unsupportedDispatch };
  }
  // A simultaneous distraction must come before the exchange to protect it.
  if (
    plans.length === 2 &&
    plans[0]?.move === "handoff" &&
    (plans[1]?.move === "report" || plans[1]?.move === "talk" || plans[1]?.move === "scatter") &&
    /\bwhile\b/i.test(input)
  ) {
    plans.reverse();
  }
  const idea: DispatchIdea =
    plans.length === 1 ? { ...plans[0] } : { ...plans[0], later: plans.slice(1) };
  if (missing.length)
    idea.clarification =
      "Left out “" +
      missing.join("” and “") +
      "”. Review the remaining plan. Only the selected step can spend an Action.";
  return idea;
}

/** Preserve explicitly recognized steps if the classifier declines a
 * compound request or is unavailable. This never runs a regular order. */
export function recoverDispatch(input: string, witness: string): DispatchIdea | null {
  const parts = clauses(input);
  if (uncertain.test(words(decisions(input))) || input.includes("?")) return null;
  if (parts.length < 2 || parts.length > MAX_DISPATCH_STEPS) return null;
  const steps = parts.map((part): DispatchPlan | null => {
    if (
      ordinary.test(part) ||
      collect.test(part) ||
      /\b(?:bribe|pay off|photograph|photocopy|forge|duplicate|copy|dont|not|never)\b/.test(part)
    )
      return null;
    const move = intent(part, witness);
    const exit = move === "talk" ? undefined : namedExit(part);
    if (
      !move ||
      exit === "both" ||
      (exit && !needsDispatchExit(move)) ||
      (move === "noise" && remoteNoise.test(part))
    )
      return null;
    return exit ? { move, exit } : { move };
  });
  if (!steps.includes(null)) return null;
  const recovered = reviewDispatch(steps, input);
  return recovered.move ? recovered : null;
}
const negated = /\b(?:dont|wont|cant|wouldnt|shouldnt|cannot|isnt|not|never|cancel)\b/;
const uncertain =
  /\b(?:if|unless|dont|wont|cant|wouldnt|shouldnt|cannot|isnt|not|never|cancel|instead of|or)\b/;
const remoteNoise = /\b(?:over there|across|away|throw|toss|remote)\b/;

// Preserve the whole pretext within each decision. Only an explicit "then"
// separates these steps. No partial match, guessed listener, model call or
// ordinary turn is allowed into a chain of social plays.
function pitchSequence(input: string, witness: string, kit: readonly string[]): DispatchIdea {
  const parts = input.split(/\b(?:and\s+)?then\b/i);
  const unclear = {
    clarification: "Which step should we preview first? Each play needs its own decision.",
  };
  if (parts.length > MAX_DISPATCH_STEPS || input.includes("?")) return unclear;
  const plans: DispatchPlan[] = [];
  for (const part of parts) {
    const text = part.trim().replace(/[.,;]$/, "");
    if (!text) return unclear;
    // Each part has no "then" and cannot re-enter pitchSequence.
    const next = dispatchIntent(text, witness, kit);
    if (
      !next ||
      next === "interpret" ||
      !next.move ||
      next.later ||
      next.advice ||
      next.goal ||
      next.chooseHandoffExit ||
      (needsDispatchExit(next.move) && !next.exit) ||
      (needsListener(next.move) && !next.guard)
    )
      return unclear;
    const { move, guard, exit } = next;
    if (plans.some((p) => p.move === move))
      return { clarification: "Each tactic is available once. Which step should we keep?" };
    plans.push({ move, ...(guard && { guard }), ...(exit && { exit }) });
  }
  if (
    plans.filter((p) => p.move === "sign" || p.move === "pocket" || p.move === "handoff").length > 1
  )
    return { clarification: "The original can only have one carrier. Who should take it?" };
  const sign = plans.findIndex((p) => p.move === "sign");
  if (
    sign >= 0 &&
    (sign !== plans.length - 1 || plans.some((p) => p.move === "blackout" || p.move === "conceal"))
  )
    return {
      clarification:
        "Signing publicly identifies the carrier. Leave the file visible and sign last, or keep your plan discreet?",
    };
  return {
    ...plans[0],
    later: plans.slice(1),
    clarification:
      "Review the first play now. On success you can reconsider the next step in the changed room.",
  };
}

/** null leaves normal play alone. Only unfamiliar ideas need interpretation.
 * An unresolved clause never lets an adjacent real command run on its own. */
export function dispatchIntent(
  input: string,
  witness: string,
  kit: readonly string[] = [],
): DispatchIdea | "interpret" | null {
  if (input.length > MAX_DISPATCH_TEXT) return { clarification: tooManySteps };
  if (evidenceIntent(input) || officeSecurityDoorIntent(input)) return null;
  const direction = sceneAim(input);
  if (direction === "solidarity" || direction === "keepOpen")
    return {
      clarification:
        direction === "solidarity"
          ? "You want them to work together. Would you ask them to walk away together?"
          : "You want to keep the way open. Closing or blocking it would defeat the purpose.",
    };
  const context = officeReading(input, witness);
  const change = socialAlternative(context, witness);
  if (change) return change;
  if (
    context.pretext &&
    context.reading.diversion &&
    !context.plan.condition &&
    !context.plan.denial &&
    !context.plan.multiple &&
    !/\bthen\b|\?/i.test(input)
  ) {
    // The trailing wish isn't another order. Reuse the normal review only
    // for a single, explicit diversion. Never guess a page from a destination.
    const pitch = dispatchIntent(context.pretext, witness, kit);
    if (
      pitch &&
      pitch !== "interpret" &&
      !pitch.later &&
      pitch.exit === context.reading.diversion &&
      (pitch.move === "lead" ||
        pitch.move === "intercom" ||
        pitch.move === "bluff" ||
        pitch.move === "reinforcements")
    )
      return pitch;
  }
  const inferred = officePitch(context);
  if (inferred) return inferred;
  const purpose =
    officePurpose(input, witness) ??
    (context.clears && !context.plan.staged ? "protectReputation" : undefined);
  if (
    !purpose &&
    context.plan.receive &&
    !context.plan.reverse &&
    !context.plan.denial &&
    !context.plan.multiple &&
    !context.plan.condition &&
    !/\b(?:then|leave|escape|run|carry|give up)\b/.test(context.plan.text)
  )
    return {
      clarification:
        "You want to carry the original yourself. Should the dispatcher slip it to you discreetly, or put your name on the public register?",
      advice: { subject: "carrier", choices: [{ move: "pocket" }, { move: "sign" }] },
    };
  if (context.effect && !purpose && !/\bthen\b/i.test(input))
    return rulingFor(context, context.effect);
  if (purpose && /\bthen\b/i.test(input)) return pitchSequence(input, witness, kit);
  if (purpose) return purposePreview(input, purpose, false, witness);
  // Reporting an alarm over the PA is different from setting one up.
  const method = channel.test(words(input)) ? undefined : officeMethod(input, witness);
  if (method) {
    // Reuse the existing ordered plan for an explicit sequence. A compound
    // proposal with a normal command, a question or an unclear step must
    // stay unselected. In particular "then" is never a queue of commands.
    if (/\bthen\b/i.test(input) && !input.includes("?")) {
      const parts = clauses(input);
      if (parts.length > 1 && parts.length <= MAX_DISPATCH_STEPS) {
        const steps = parts.map((part): DispatchPlan | null => {
          const idea = officeMethod(part, witness);
          if (idea)
            return idea.move
              ? { move: idea.move, ...(idea.guard ? { guard: idea.guard } : {}) }
              : null;
          if (ordinary.test(part) || collect.test(part)) return null;
          const move = intent(part, witness);
          const exit = namedExit(part);
          if (
            !move ||
            exit === "both" ||
            (exit && !needsDispatchExit(move)) ||
            (move === "noise" && remoteNoise.test(part))
          )
            return null;
          return exit ? { move, exit } : { move };
        });
        if (
          steps.every((s) => s !== null) &&
          steps.some((s) => s.move === "chime" || s.move === "report" || s.move === "pocket")
        ) {
          if (steps.some((s) => s.move === "handoff") && steps.some((s) => s.move === "pocket"))
            return { clarification: "The original can only have one carrier. Who should take it?" };
          return reviewDispatch(steps, input);
        }
        return {
          clarification:
            "I can’t combine every part of that plan. Which step should we preview first?",
        };
      }
    }
    return method;
  }
  const text = words(decisions(input));
  // A question can explain a consequence or ask for a choice, never
  // select a move. Check negation before inferring any positive goal.
  if (negated.test(text)) {
    return {
      clarification:
        intent(text, witness) === "handoff"
          ? "No handoff planned. Keep the original at the desk or take it yourself with Secure the evidence?"
          : "I’ve left that out. What would you like to try instead? Nothing has been spent.",
    };
  }
  const only = text.match(/\b(?:ganger|guard) (\d+)\b/);
  if (
    only &&
    channel.test(text) &&
    /\b(?:alone|only|just|in their name)\b/.test(text) &&
    clauses(input).length === 1 &&
    !input.includes("?") &&
    !uncertain.test(text) &&
    !mentionsCourier(text, witness) &&
    !ordinary.test(text)
  ) {
    const guard = "Ganger " + only[1];
    return {
      move: "talk",
      guard,
      clarification:
        "A false page can draw both guards. To single out " +
        guard +
        ", preview a direct distraction instead. Nothing has been spent.",
    };
  }
  if (
    namedExit(text) === "both" &&
    /\bor\b/.test(text) &&
    intent(text, witness) === "handoff" &&
    !input.includes("?") &&
    !/\b(?:if|unless|instead of)\b/.test(text) &&
    /(?:reception|lobby|staff)(?: entrance| door| exit)? or (?:the )?(?:reception|lobby|staff)\b/.test(
      text,
    ) &&
    clauses(input).length <= 2
  ) {
    return {
      chooseHandoffExit: true,
      clarification:
        "Which way should the dispatcher carry the original? Preview Reception or Staff entrance.",
    };
  }
  if (
    /\b(?:truce|deal|exchange|trade|passage|bargain)\b/.test(text) &&
    /\b(?:copy|copies|duplicate|duplicates)\b/.test(text) &&
    /\b(?:leave|pass|passage|through|go|walk)\b/.test(text)
  ) {
    // A deal and its requested terms are one goal. No exit or carried
    // evidence is inferred from either side of the offer.
    const terms = clauses(input);
    if (
      !uncertain.test(text) &&
      !input.includes("?") &&
      !ordinary.test(text) &&
      !collect.test(text) &&
      (terms.length === 1 ||
        (terms.length === 2 &&
          /^(?:lets?|allows?) (?:me|us) (?:to )?(?:leave|pass|go|walk)\b/.test(terms[1]!)))
    )
      return gap("bargain");
    return { clarification: gap("bargain").clarification };
  }
  if (/\b(?:bribe|pay off)\b/.test(text))
    return (
      recoverDispatch(input, witness) ?? {
        clarification: "You can question a guard’s authority here. A payoff isn’t available.",
      }
    );
  if (
    /\b(?:photograph|photocopy|duplicate|forge|copy the|(?:make|print) (?:a |another )?copy|offer\b.*\ba copy)\b/.test(
      text,
    )
  )
    return (
      recoverDispatch(input, witness) ?? {
        clarification:
          "The signed original matters here. You can’t make or send copies or photos of it.",
      }
    );
  if (
    channel.test(text) &&
    (authority.test(text) || /\b(?:confirm|verify|approve|clearance|permission)\b/.test(text))
  )
    return {
      clarification:
        "The intercom can draw guards to an exit. To check authority, challenge the order with the dispatcher at the desk. No clearance was requested.",
    };
  if (/\b(?:inside|under|into|in) my (?:jacket|coat|pocket|bag)\b/.test(text))
    return {
      clarification:
        "The plain sleeve hides the paperwork on the desk. Taking it and distracting the guards are separate decisions.",
    };
  if (
    /\b(?:escrow|notary|third party|pneumatic|mail tube|mail chute|courier service|drone delivery|mail slot|messenger (?:bird|pigeon)|carrier pigeon)\b/.test(
      text,
    ) &&
    /\b(?:file|order|document|evidence|original|paperwork)\b/.test(text) &&
    !ordinary.test(text)
  )
    return uncertain.test(text)
      ? {
          clarification:
            "There’s no third-party collection here. The original must leave with you or the dispatcher. Which would you prefer?",
        }
      : proposeDispatchAlternative(input, "deliver");
  if (
    !text ||
    (input.includes("?") && !/^(?:i )?(?:ask|demand|challenge)\b/.test(text)) ||
    /^(?:what|where|when|why|how|can i|could i|should i|would|is|are)\b/.test(text) ||
    uncertain.test(text)
  )
    return {
      clarification:
        namedExit(text) === "both"
          ? "Which exit do you mean for this step, Reception or Staff entrance?"
          : intent(text, witness) === "talk"
            ? "Questions can keep the guards talking. A successful distraction can hide a handoff through next round. Want to try that?"
            : intent(text, witness) === "handoff"
              ? "The dispatcher can carry the original out through Reception or Staff entrance. Which route would you like to preview?"
              : unclearDispatch,
    };
  const parts = clauses(input);
  if (parts.length > MAX_DISPATCH_STEPS) return { clarification: tooManySteps };
  if (parts.length === 1 && !ordinary.test(text) && !collect.test(text)) {
    if (namedExit(text) && dispatchPerformance(text) === "divert")
      return proposeDispatchAlternative(input, "divert");
    if (
      /\b(?:hologram|holographic (?:image|double|decoy)|illusion)\b/.test(text) &&
      /\b(?:of (?:me|myself)|my (?:double|decoy)|i (?:already )?left|decoy)\b/.test(text)
    )
      return proposeDispatchAlternative(input, "decoy");
    if (
      /\b(?:recording|recorded sound|audio clip)\b/.test(text) &&
      /\b(?:distract|draw|lure|divert|investigate)\b/.test(text)
    )
      return proposeDispatchAlternative(input, "divert");
    if (
      !mentionsCourier(text, witness) &&
      /\b(?:official|municipal|bureaucrat|city hall|regulator)\b/.test(text) &&
      requestsPapers.test(text) &&
      !intent(text, witness)
    )
      return proposeDispatchAlternative(input, "authority");
    if (
      /\b(?:cart|trolley|speaker|radio|toy)\b/.test(text) &&
      /\b(?:noise|sound|squeaky|rattle|clatter|ring)\b/.test(text) &&
      /\b(?:away|distant|far|corridor|investigate)\b/.test(text)
    )
      return proposeDispatchAlternative(input, "divert");
    if (
      /\b(?:ring|rings|ringing|vibrate|alarm|timer|buzz|beep|ringtones?)\b/.test(text) &&
      /\b(?:agent|phone|handset|device|timer|alarm)\b/.test(text) &&
      /\b(?:distract|divert|attention|lure|draw|decoy|noise)\b/.test(text)
    )
      return proposeDispatchAlternative(input, "divert");
    if (
      /\b(?:tuck|conceal|stash|hide|disguise|mix|slip|slide|bury|blend)\b/.test(text) &&
      /\b(?:payroll|outgoing|envelopes|mailbag|correspondence|invoices|junk mail|mail pile)\b/.test(
        text,
      ) &&
      /\b(?:file|order|document|original|paperwork)\b/.test(text)
    )
      return proposeDispatchAlternative(input, mentionsCourier(text, witness) ? "smuggle" : "hide");
    if (
      !mentionsCourier(text, witness) &&
      intent(text, witness) !== "talk" &&
      /\b(?:guards?|gangers?|crew|security)\b/.test(text) &&
      /\b(?:sign|blame|liable|liability|responsibility|responsible|accountable|accountability)\b/.test(
        text,
      ) &&
      /\b(?:ask|question|demand|insist|press|grill)\b/.test(text)
    )
      return proposeDispatchAlternative(input, "delay");
  }
  if (parts.length === 1 && !intent(text, witness) && ordinaryCheckOrItem(text, kit)) return null;
  // Check the speaker before ordinary pickup/Move routing or the model
  // can recast the request as a distraction performed by the player.
  if (
    parts.some(
      (part) =>
        mentionsCourier(part, witness) &&
        /\b(?:ask|tell|have|order|instruct|get)\b/.test(part) &&
        /\b(?:keep|distract|delay|stall|occupy|tie up)\b/.test(part) &&
        /\b(?:guards?|security|sentries|gangers?|lookouts?|crew)\b/.test(part),
    )
  ) {
    return {
      clarification:
        "The dispatcher can’t stall security for you. You can keep the guards talking yourself or secure the evidence at the desk. Which do you want to do first?",
    };
  }
  const ordinaryIndex = parts.findIndex(
    (part) =>
      ordinary.test(part) ||
      collect.test(part) ||
      evidenceIntent(part) ||
      officeSecurityDoorIntent(part.replace(/^i /, "")),
  );
  if (ordinaryIndex >= 0 && parts.length > 1 && collect.test(parts[0]!))
    return {
      clarification:
        "Secure the evidence at the desk, then use Move separately. A bluff requires the empty folder. Neither order has run.",
    };
  if (ordinaryIndex === 0) {
    if (parts.length > 1 || intent(text, witness)) return { clarification: separate };
    return null;
  }
  const plans: DispatchPlan[] = [];
  const mixed = ordinaryIndex > 0;
  for (const part of mixed ? parts.slice(0, 1) : parts) {
    const move = intent(part, witness);
    if (
      !move &&
      (mixed ||
        part.includes("dispatcher") ||
        part.split(" ").includes(words(witness).split(" ")[0]!)) &&
      /\b(?:keep|distract|delay|stall)\b/.test(part) &&
      /\bguards?\b/.test(part)
    )
      return {
        clarification:
          "The dispatcher can explain the order or carry it. They can’t stall the guards for you. Secure the evidence separately if you want to take it.",
      };
    if (!move) return mixed ? { clarification: separate } : "interpret";
    const exit = move === "talk" ? undefined : namedExit(part);
    if (exit === "both") return { clarification: "Which exit is the target of this step?" };
    if (move === "noise" && (exit || remoteNoise.test(part)))
      return { clarification: "Noise draws attention where you stand. Is that where you want it?" };
    plans.push(exit ? { move, exit } : { move });
  }
  // Showing a signature and citing authorization are one procedural argument.
  if (!mixed && plans.length && plans.every((p) => p.move === "verify" && !p.exit))
    return { move: "verify" };
  if (!mixed) return reviewDispatch(plans, input);
  const first = reviewDispatch(plans, parts[0]!);
  if (first.clarification) return { clarification: separate };
  const next = [
    ...(parts.some((part) => collect.test(part)) ? ["Secure the evidence"] : []),
    ...(parts.some((part) => /^(?:i |ill )?(?:move|walk|run|dash|step|head)\b/.test(part))
      ? ["Move"]
      : []),
  ];
  return {
    ...first,
    clarification:
      "Previewing the first step only. " +
      (next.length
        ? "Use " + next.join(" and ") + " separately when available."
        : "Issue the remaining orders separately."),
  };
}
