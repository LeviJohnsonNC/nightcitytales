import {
  addressesGuard,
  dispatchExitLabel,
  isDiversion,
  needsDispatchExit,
  type DispatchPlan,
} from "./dispatch";
import type { DispatchIdea } from "./dispatchIntent";
import { officeReading, type Reading } from "./officeMeaning";
import { amendPreview } from "./officePurpose";

// A snapshot of a review, never an order. The plan is the current choice in
// the controls or a single outstanding offer. A menu has no default answer.
export type Pitch = Pick<Reading, "speaker" | "beneficiary" | "escape">;
export type OfficeFocus = {
  plan: DispatchPlan;
  offered: boolean;
  pitch: Pitch;
  recipient?: "player" | "dispatcher";
  approach?: string;
  purpose?: string;
};
export const edits = ["changeListener", "changeDestination", "goPublic"] as const;
export type OfficeEdit = (typeof edits)[number];

export function focusOf(
  plan: DispatchPlan,
  offered: boolean,
  pitch: Pitch,
  evidence?: DispatchIdea["evidence"],
): OfficeFocus {
  const { speaker, beneficiary, escape } = pitch;
  return {
    plan: {
      move: plan.move,
      ...(plan.guard && addressesGuard(plan.move) && { guard: plan.guard }),
      ...(plan.exit && needsDispatchExit(plan.move) && { exit: plan.exit }),
    },
    offered,
    pitch: { speaker, ...(beneficiary && { beneficiary }), ...(escape && { escape }) },
    ...(plan.move === "handoff"
      ? { recipient: "dispatcher" }
      : plan.move === "pocket" || plan.move === "sign"
        ? { recipient: "player" }
        : {}),
    ...(evidence && { approach: evidence.method, purpose: evidence.purpose }),
  };
}

const offer = (plan: DispatchPlan, clarification: string): DispatchIdea => ({
  clarification,
  advice: { subject: "purpose", choices: [plan] },
});

// A model can identify the kind of edit, never supply the new value. Apply
// exactly one change to the actual selection. Unaccepted offers stay offers.
export function reviseOffice(
  focus: OfficeFocus,
  input: string,
  witness: string,
  suggested?: OfficeEdit,
): DispatchIdea | undefined {
  const { plan: before, offered } = focus;
  const { plan: p, reading, request, trade, clears, effect } = officeReading(input, witness);
  const s = p.positive.replace(/[.!]+$/, "");
  if (
    p.denial ||
    p.condition ||
    p.multiple ||
    p.delegated ||
    request ||
    trade ||
    clears ||
    effect ||
    p.reverse ||
    p.staged ||
    /\?|\b(?:then|unless|stop|cancel|forget|abandon|drop|roll|attack|shoot|shove|reload|grab|end turn|take|move|run|open|close|pass|hand|give|secure|escape|leave|pick up|pretend|forge|signal|guarantee)\b/.test(
      s,
    )
  )
    return;
  const swap = (next: DispatchPlan) =>
    offered || suggested
      ? offer(next, "Keep the same approach with that change? Review it before spending an Action.")
      : next;
  const exit = reading.diversion;
  const publicRequest =
    /\b(?:announce|page|broadcast|public announcement|over the (?:pa|intercom|speakers))\b/.test(
      s,
    ) &&
    /\b(?:publicly|public|everyone|whole (?:office|room)|everybody|all the guards|both guards)\b/.test(
      s,
    );
  if (
    publicRequest &&
    (!suggested || suggested === "goPublic") &&
    before.move === "lead" &&
    !p.mentioned.length &&
    !/\b(?:private|privately|only|except|whisper)\b/.test(s)
  ) {
    const where = exit ?? before.exit;
    return offer(
      { move: "intercom", ...(where && { exit: where }) },
      "That changes a private tip into a public page. The whole office can hear you" +
        (where ? " call the crew to " + dispatchExitLabel(where) : "") +
        ". Make the page yourself at the desk?",
    );
  }
  if (
    p.group ||
    publicRequest ||
    /\b(?:page|broadcast|announce|intercom|speakers|publicly)\b/.test(s)
  )
    return;
  if (
    addressesGuard(before.move) &&
    reading.listener &&
    !exit &&
    (!suggested || suggested === "changeListener") &&
    p.mentioned.length === 1 &&
    (suggested ||
      /^(?:make that|change (?:it|that|the listener|the target) to|switch to|same (?:story|idea|plan) (?:but )?(?:for|with)|aim (?:it|that) at|i (?:meant|mean)) (?:the )?(?:guard|ganger)\s*\d+(?: instead| only)?$/.test(
        s,
      ))
  ) {
    return swap({ ...before, guard: reading.listener });
  }
  if (
    exit &&
    needsDispatchExit(before.move) &&
    !p.mentioned.length &&
    !reading.escape &&
    (!suggested || suggested === "changeDestination") &&
    !/\b(?:my|our|their|her|his) (?:route|exit|way out)\b/.test(s)
  ) {
    const lure =
      /^(?:(?:i want |i'd like |i mean |let's |i )?(?:(?:them|him|her|the guards) (?:to )?follow(?:ing)? (?:me|that|the|this|my)(?: [\p{L}'-]+){0,3}|(?:lead|lure|draw|send|direct|divert|steer|bring) (?:him|her|them|the guards)|(?:tell|let) (?:him|her|them) (?:it's|it is|the file is|the order is|to look)) (?:to|at|towards?|through|by)|(?:the )?(?:destination|lure|diversion|decoy) (?:is|to|goes to)|change (?:the )?(?:destination|exit) to) (?:the )?(?:reception|staff(?: entrance)?|lobby|(?:front|back|service) (?:exit|door|entrance))(?: instead)?$/u.test(
        s,
      );
    if (
      isDiversion(before.move) &&
      (lure ||
        (suggested &&
          !/\b(?:door|chime|call|alibi|lie|tip|bluff|noise|sound|story|talk|say|whisper)\b/.test(
            s,
          )))
    )
      return swap({ ...before, exit });
  }
  if (suggested) return;
  const edited = amendPreview(before, input);
  if (edited?.move === before.move && offered && (before.guard || !edited.guard))
    return offer(edited as DispatchPlan, "Keep this approach with that change?");
  return edited;
}

// When a social pretext contains a second name, require an unambiguous
// addressee. A rival mentioned as the comparison isn't a second listener.
export function officePitch(context: ReturnType<typeof officeReading>): DispatchIdea | undefined {
  const { plan: p, reading, request } = context;
  const s = p.text;
  if (
    p.multiple ||
    p.denial ||
    p.condition ||
    request ||
    p.delegated ||
    p.staged ||
    p.group ||
    /\b(?:attack|move|run|roll|shove|shoot|take|give|grab|hand|pass|pay (?:him|her|them)|bribe|open|close|leave|end turn|steal|guarantee|force)\b/.test(
      s,
    )
  )
    return;
  if (
    reading.listener &&
    reading.diversion &&
    reading.escape &&
    reading.beneficiary === "player" &&
    /\b(?:tell|mislead|whisper|tip off|lie to)\b/.test(s) &&
    /\b(?:file|papers|order|original|evidence)\b/.test(s) &&
    /\b(?:look there|follow|search|investigate|check it|false lead)\b/.test(s) &&
    !/[?]|\b(?:then|announce|page|intercom|publicly)\b/.test(s)
  )
    return { move: "lead", guard: reading.listener, exit: reading.diversion };
  const addressee = s.match(
    /\b(?:ask|tell|whisper to|warn|convince) (?:guard|ganger)\s*(\d+) (?:how|why|what|about|that|whether|if|his|her|their)\b/,
  );
  if (
    addressee &&
    /\b(?:partner|colleague|other guard)\b/.test(s) &&
    /\b(?:compare (?:their )?(?:pay|cuts?|shares?|wages?|bonuses)|paid (?:more|less)|got (?:more|less)|shortchanged)\b/.test(
      s,
    ) &&
    !/\b(?:tell|ask|whisper to|warn|convince) (?:guard|ganger)\s*\d+\b/.test(
      s.slice(addressee.index! + addressee[0].length),
    )
  )
    return offer(
      { move: "rift", guard: "Ganger " + addressee[1] },
      "You want one guard to question their partner’s cut. A successful pitch costs the listener an attack. No pay changes hands.",
    );
  return;
}
