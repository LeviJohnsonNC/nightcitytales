import { dispatchExitLabel, type DispatchPlan } from "./dispatch";
import type { DispatchIdea } from "./dispatchIntent";
import type { readCreativePlan } from "./creativePlan";
import type { Aim, OfficeContext, officeReading } from "./officeMeaning";

// A technique explains HOW the player hopes to produce an effect. No new
// equipment, belief, location, roll or order comes from this interpretation.
// Even a plausible substitute goes through the ordinary preview.
export const techniques = [
  "watch",
  "showDecoy",
  "denyExchange",
  "plantTip",
  "engage",
  "makeSound",
  "distrust",
  "vouch",
  "camouflage",
  "delayPursuit",
  "bargain",
] as const;
export type Technique = (typeof techniques)[number];
export type Evidence = { technique: Technique; method: string; purpose: string };
type Plan = ReturnType<typeof readCreativePlan>;
type Context = ReturnType<typeof officeReading>;

export const aimFor: Readonly<Record<Technique, Aim>> = {
  watch: "observe",
  showDecoy: "misdirect",
  denyExchange: "disputeExchange",
  plantTip: "misdirect",
  engage: "occupy",
  makeSound: "misdirect",
  distrust: "separate",
  vouch: "clearName",
  camouflage: "conceal",
  delayPursuit: "delayPursuit",
  bargain: "passage",
};

export function supportsAim(technique: Technique, aim: Aim) {
  return aimFor[technique] === aim || (technique === "makeSound" && aim === "occupy");
}

// Recognize the direction of attention before the protection and office
// planners compete. "Watch who's looking" and "make them look" are opposites.
export function readOfficeEffect(p: Plan): Technique | undefined {
  const s = p.text;
  const inquiry =
    /\b(?:read|study|observe|watch|monitor|scan|track|learn|figure out|find out|work out|tell which|check who|trying to see|look for|who(?:'s| is)|which (?:one|guard))\b/.test(
      s,
    );
  const tell =
    /\b(?:body language|gaze|eyes?|faces?|expressions?|glances?|sightlines?|reactions?|attention|watching|looking|focused|watchful|spot|notice me|see the (?:desk|exchange|switch))\b/.test(
      s,
    );
  const intervene =
    /\b(?:make|keep|get|draw|distract|attract|divert|engage|convince|shout|pretend|wave|flash|turn|force|challenge|order|protect|stall|point|yell|signal|occupy)\b/.test(
      s,
    );
  if (inquiry && tell && !intervene && !p.warning && !p.staged) return "watch";

  if (
    /\b(?:nothing (?:has |had |ever )?(?:changed hands|happened|passed|was (?:passed|exchanged|handed))|(?:no|never (?:made|did)) (?:exchange|handoff|switch|trade|transfer)|(?:exchange|handoff|switch|transfer) (?:has |had )?never (?:happened|occurred|took place))\b/.test(
      s,
    ) &&
    /\b(?:believe|convince|persuade|prove|think|assume|sell|show|claim|tell|insist|demonstrate|make it (?:look|seem))\b/.test(
      s,
    )
  )
    return "denyExchange";

  if (
    p.audience.length &&
    /\b(?:false (?:lead|trail|tip)|bogus (?:tip|intel)|red herring|wild goose chase)\b/.test(s) &&
    !/\b(?:intercom|broadcast|page|loudspeaker)\b/.test(s)
  )
    return "plantTip";

  // A stand-in is a performance. Never construe a real handover, forged
  // credentials or an accusation about a signature as that performance.
  if (
    /\b(?:flash|wave|hold up|flaunt|parade|brandish|display|show off|flourish|dangle|treat|present)\b/.test(
      s,
    ) &&
    /\b(?:wrong|decoy|dummy|worthless|bogus|stand-in|fake|priceless|precious|as (?:if|though)|like the (?:prize|real|original)|mistake .{1,40} for)\b/.test(
      s,
    ) &&
    !/\b(?:folder|envelope|packet|decoy document|badge|inspector|credentials|identity|agent|backup|reinforcements|forge|block|surrender)\b/.test(
      s,
    ) &&
    !p.reverse &&
    !p.staged &&
    !p.warning
  )
    return "showDecoy";
  return;
}

// Some negatives are the point of the proposal. Strip only an observation's
// privacy limit, never "don't watch" or a second instruction.
function singleProposal(p: Plan, technique: Technique) {
  const words =
    technique === "watch"
      ? p.positive.replace(
          /\b(?:i (?:don't|do not) want (?:them|anyone) to (?:see|notice) me|without (?:alerting|telling) (?:them|anyone))\b/g,
          "",
        )
      : p.positive;
  return (
    !p.multiple &&
    !p.delegated &&
    !p.condition &&
    !/\b(?:don't|dont|do not|won't|never|not|instead of|without (?:telling|using|giving|alerting|asking|calling)|cancel|stop that|forget it|can't|cannot|except|unless|then|guarantee|automatically|teleport|mind control|shoot|attack|grab|shove|reload|end turn|roll|i (?:move|take|run|leave|escape|secure|pass|hand|close|open)|and (?:move|pass|hand|steal|leave|run|order|sign|take|give|open|close))\b/.test(
      words.replace(
        /\b(?:transfer|exchange|handoff|switch) never (?:happened|occurred|took place)\b/g,
        "",
      ),
    )
  );
}

export function rulingFor(context: Context, technique: Technique, offered = false): DispatchIdea {
  const { plan, reading, request } = context;
  const { listener, diversion } = reading;
  const addressed = listener ? { guard: listener } : {};
  const destination = diversion ? { exit: diversion } : {};
  const who = listener ?? "the guards";
  const offer = (clarification: string, ...choices: DispatchPlan[]): DispatchIdea => ({
    clarification,
    advice: { subject: "purpose", choices },
  });
  if (request || !singleProposal(plan, technique))
    return {
      clarification:
        "I won’t assume a second action or act for anyone else. Which part should we look at first?",
    };
  if (technique !== "watch" && (plan.audience.length > 1 || (listener && plan.group)))
    return {
      clarification: "Do you want just one listener or the whole room? I haven’t picked anyone.",
    };
  const changeActor = reading.speaker !== "player";
  const propose = (choice: DispatchPlan, clarification: string): DispatchIdea =>
    changeActor
      ? offer("You would need to do this yourself. " + clarification, choice)
      : offered || plan.text.includes("?")
        ? offer(clarification, choice)
        : { ...choice, clarification };
  const way = diversion ? " toward " + dispatchExitLabel(diversion) : " toward an exit";
  const lead: DispatchPlan = { move: "lead", ...addressed, ...destination };
  const talk: DispatchPlan = { move: "talk", ...addressed };
  switch (technique) {
    case "watch":
      if (!changeActor && !offered && !plan.text.includes("?")) return { move: "read" };
      return propose(
        { move: "read" },
        "You’re studying their attention. A good read tells you who could spot the switch. Nobody gets a message or a new order.",
      );
    case "showDecoy":
      if (/\b(?:projector|drone|hologram|flying|illusion|teleport)\b/.test(plan.text) && !listener)
        return offer(
          "There’s no equipment for that projection here. Could you sell the same trick in person with the empty folder?",
          { move: "bluff", ...destination },
        );
      if (listener || /\b(?:only|privately|quietly to|in secret)\b/.test(plan.text))
        return offer(
          "A visible decoy could catch anyone’s eye. To keep it between you and " +
            (listener ?? "one guard") +
            ", would you plant a private tip instead?",
          lead,
        );
      return propose(
        { move: "bluff", ...destination },
        "Work your prop into an empty-folder bluff. Make it look like you’re carrying the prize" +
          way +
          ". Anyone with a clear view can see it. Witnesses remember the real exchange. The original stays put.",
      );
    case "denyExchange":
      return offer(
        "You want " +
          who +
          " to believe nothing changed hands. You can’t erase a sighting. Read who could have seen it, or keep " +
          who +
          " talking to cover a future switch?",
        { move: "read" },
        talk,
      );
    case "plantTip":
      if (!changeActor && !offered && !plan.text.includes("?")) return lead;
      return propose(
        lead,
        "One listener can follow your lead" +
          way +
          ". Everyone else keeps their plan. No page goes out.",
      );
    case "engage":
      return propose(
        talk,
        "Use your story to keep " +
          who +
          " listening here. It can buy time for a switch, without making the story true.",
      );
    case "makeSound":
      if (
        listener ||
        diversion ||
        /\b(?:distant|remote|other side|over there|throw|toss|across|elsewhere|down the hall)\b/.test(
          plan.text,
        )
      )
        return offer(
          "Noise draws attention to where you’re standing and can carry to everyone. Would a tip to one guard" +
            way +
            " work instead?",
          lead,
        );
      return propose(
        { move: "noise" },
        "Make that sound where you stand. Guards can investigate this spot even if you move away. No device is created.",
      );
    case "distrust":
      return offer(
        "Turn one partner against the other. Only the listener stops to demand answers.",
        { move: "rift", ...addressed },
      );
    case "vouch":
      return offer(
        "You can give the dispatcher cover by taking the blame yourself. That puts you under scrutiny.",
        { move: "alibi", ...addressed },
      );
    case "camouflage":
      return offer(
        "Disguise the paperwork at the desk with the plain sleeve. You still need a carrier.",
        { move: "conceal" },
      );
    case "delayPursuit":
      return {
        clarification:
          "Only the Staff door has controls. You can close it there or set a chime to stop the first guard’s Move. Reception stays open.",
        advice: { subject: "passage", choices: [{ move: "chime" }] },
      };
    case "bargain":
      return offer(
        "A deal can’t guarantee safe passage. You can keep " +
          who +
          " talking while someone gets clear. You keep the original where it is.",
        talk,
      );
  }
}

// Keep a proposed compromise honest when a file has already changed
// hands, or when the guard singled out has left. Never quietly switch to
// a different person. This is a preview filter, not a legality check.
export function groundRuling(
  idea: DispatchIdea,
  context: Context,
  scene: OfficeContext,
): DispatchIdea {
  const source = idea.via ? { via: idea.via } : {};
  const addressed = idea.guard ?? idea.advice?.choices.find((c) => c.guard)?.guard;
  if (addressed && !scene.listeners.includes(addressed))
    return { ...source, clarification: addressed + " isn’t here. Who else should hear you?" };
  const guard = context.reading.listener;
  if (guard && !scene.listeners.includes(guard) && (idea.move || idea.advice || idea.goal))
    return { ...source, clarification: guard + " isn’t here. Who else should this concern?" };
  if (
    guard &&
    !idea.later &&
    (idea.move === "bluff" ||
      idea.move === "noise" ||
      idea.move === "intercom" ||
      idea.goal === "divert" ||
      idea.goal === "decoy")
  ) {
    const exit = idea.exit ?? idea.destination ?? context.reading.diversion;
    return {
      ...source,
      clarification:
        "That could get the whole room’s attention. To reach only " +
        guard +
        ", would you tell them a private story instead?",
      advice: { subject: "purpose", choices: [{ move: "lead", guard, ...(exit && { exit }) }] },
    };
  }
  const denial = context.effect === "denyExchange" || idea.evidence?.technique === "denyExchange";
  if (denial && scene.custody !== "desk" && idea.advice)
    return scene.tried.includes("read")
      ? {
          ...source,
          clarification:
            "The file already changed hands. No performance can undo a sighting. You’ve already read the room. Check the exits for a clear route.",
        }
      : {
          ...idea,
          clarification:
            "The file already changed hands. A performance won’t undo a sighting. You can still study which guards might follow a decoy.",
          advice: { subject: "purpose", choices: [{ move: "read" }] },
        };
  if (
    (idea.move === "bluff" || idea.advice?.choices.some((p) => p.move === "bluff")) &&
    scene.custody === "player" &&
    !idea.later
  )
    return scene.tried.includes("read")
      ? {
          ...source,
          clarification:
            "You have the original. The second-folder bluff won’t work. You’ve already read the room. Check the exits for a clear route.",
        }
      : {
          ...source,
          clarification:
            "You have the original. You can’t sell a second folder as the real one. Read who’s watching before you choose a route?",
          advice: { subject: "purpose", choices: [{ move: "read" }] },
        };
  return idea;
}
