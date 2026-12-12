import {
  needsDispatchExit,
  type DispatchExit,
  type DispatchMove,
  type DispatchPlan,
} from "./dispatch";
import { SKILLS } from "./rulesData";
import { evidenceIntent } from "./evidenceObjective";
import { officeSecurityDoorIntent } from "./officeExtraction";

/** A suggestion for the preview. Even a complete plan cannot spend a turn. */
export type DispatchIdea = Partial<DispatchPlan> & {
  clarification?: string;
  later?: DispatchPlan[];
};

export const MAX_DISPATCH_STEPS = 3;
export const MAX_DISPATCH_TEXT = 1200;
export const unclearDispatch = "What do you want to change in the office? Nothing has been spent.";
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

function intent(text: string, witness: string): DispatchMove | null {
  const subject = words(witness).split(" ")[0];
  const dispatcher =
    /\b(?:dispatcher|witness|source|clerk)\b/.test(text) ||
    (subject && text.split(" ").includes(subject));
  const file =
    /\b(?:file|document|order|evidence|papers?|paperwork|folder|envelope|original|packet|copy)\b/.test(
      text,
    );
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
    /\b(?:send|hand|give|pass|carry|smuggle|take|bring|deliver|run|slip|leave|walk|escape|get out)\b/.test(
      text,
    )
  )
    return "handoff";
  if (
    channel.test(text) &&
    /\b(?:page|announce|play|call|send|broadcast|lure|draw|fake|spoof|trick|divert|distract)\b/.test(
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
    /\b(?:read|study|watch|scan|survey|assess|check|predict|size up|map|observe)\b/.test(text) &&
    /\b(?:room|sight ?lines?|guards?|patrols?|office|reactions?|angles?|fields? of view)\b/.test(
      text,
    )
  )
    return "read";
  if (
    /\b(?:make|cause|raise|create|kick up|start)\b.*\b(?:noise|racket|din|commotion|ruckus|clatter)\b/.test(
      text,
    ) ||
    /\b(?:bang on|clap|whistle|stomp)\b/.test(text) ||
    /^(?:i )?(?:shout|yell|scream)(?: here| loudly)?$/.test(text)
  )
    return "noise";
  return null;
}

function clauses(input: string) {
  // “Grab an empty folder and head for reception” names the destination of
  // the bluff. “And I move to reception” is a separate order.
  return input
    .toLowerCase()
    .split(
      /(?:[.;!]\s+|,\s+(?=(?:i|grab|secure|take|pick up|move|run|walk)\b)|\b(?:and then|then|after that|next|while|meanwhile)\b)/,
    )
    .flatMap((part) => {
      if (collect.test(words(part))) return part.split(/\band\b/);
      return part.split(
        /\band\b(?! (?:leave|head(?:ing)?|slip out|walk out|take it) (?:via|through|for|by|toward|to)\b)/,
      );
    })
    .map(words)
    .filter(
      (part) => part && !/^(?:i|ill) (?:stay|remain|wait) (?:here|put|where i am)$/.test(part),
    );
}

/** Model and local suggestions pass the same shape checks. In particular an
 * unknown exit is never resolved by guessing a direction for the player. */
export function reviewDispatch(plans: DispatchPlan[], input: string): DispatchIdea {
  if (!plans.length || plans.length > MAX_DISPATCH_STEPS) return { clarification: unclearDispatch };
  const parts = clauses(input);
  if (parts.length !== plans.length)
    return { clarification: "I couldn’t match all the steps. Which should come first?" };
  for (const [i, plan] of plans.entries()) {
    const named = namedExit(parts[i]!);
    const needsExit = needsDispatchExit(plan.move);
    if (needsExit && (!plan.exit || plan.exit !== named)) {
      const clarification = "Which way, Reception or Staff entrance?";
      return i === 0 && plans.length === 1
        ? { move: plan.move, clarification }
        : { clarification: "Step " + (i + 1) + " needs an exit. " + clarification };
    }
    if (!needsExit && plan.exit) return { clarification: unsupportedDispatch };
  }
  return plans.length === 1 ? plans[0]! : { ...plans[0], later: plans.slice(1) };
}

/** null leaves normal play alone. Only unfamiliar ideas need interpretation.
 * An unresolved clause never lets an adjacent real command run on its own. */
export function dispatchIntent(
  input: string,
  witness: string,
  kit: readonly string[] = [],
): DispatchIdea | "interpret" | null {
  if (input.length > MAX_DISPATCH_TEXT)
    return { clarification: "Try a shorter plan, one decision at a time." };
  if (evidenceIntent(input) || officeSecurityDoorIntent(input)) return null;
  const text = words(input);
  if (/\b(?:bribe|pay off)\b/.test(text))
    return {
      clarification: "You can question a guard’s authority here. A payoff isn’t available.",
    };
  if (
    /\b(?:photograph|photocopy|duplicate|forge|copy the|(?:make|print) (?:a |another )?copy|offer\b.*\ba copy)\b/.test(
      text,
    )
  )
    return {
      clarification:
        "The signed original matters here. You can’t make or send copies or photos of it.",
    };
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
    !text ||
    (input.includes("?") && !/^(?:i )?(?:ask|demand|challenge)\b/.test(text)) ||
    /^(?:what|where|when|why|how|can i|could i|should i|would|is|are)\b/.test(text) ||
    /\b(?:if|unless|dont|not|never|cancel|instead of|or)\b/.test(text)
  )
    return { clarification: unclearDispatch };
  const parts = clauses(input);
  if (parts.length > MAX_DISPATCH_STEPS)
    return { clarification: "Try a shorter plan, one decision at a time." };
  if (parts.length === 1 && !intent(text, witness) && ordinaryCheckOrItem(text, kit)) return null;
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
      mixed &&
      /\b(?:keep|distract|delay|stall)\b/.test(part) &&
      /\bguards?\b/.test(part)
    )
      return {
        clarification:
          "The dispatcher can explain the order or carry it. They can’t stall the guards for you. Secure the evidence separately if you want to take it.",
      };
    if (!move) return mixed ? { clarification: separate } : "interpret";
    const exit = namedExit(part);
    if (exit === "both") return { clarification: "Which exit is the target of this step?" };
    if (move === "noise" && (exit || /\b(?:over there|across|away|throw|toss|remote)\b/.test(part)))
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
