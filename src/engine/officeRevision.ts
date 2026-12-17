import {
  addressesGuard,
  dispatchExitLabel,
  isDiversion,
  needsDispatchExit,
  type DispatchPlan,
} from "./dispatch";
import { diversionReply, participantReply } from "./creativePlan";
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

// Strip review annotations before carrying any choice into a new preview.
function previewPlan({ move, guard, exit }: DispatchPlan): DispatchPlan {
  return {
    move,
    ...(guard && addressesGuard(move) && { guard }),
    ...(exit && needsDispatchExit(move) && { exit }),
  };
}

export function focusOf(
  plan: DispatchPlan,
  offered: boolean,
  pitch: Pitch,
  evidence?: DispatchIdea["evidence"],
): OfficeFocus {
  const { speaker, beneficiary, escape } = pitch;
  return {
    plan: previewPlan(plan),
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

// The scene supplies the vocabulary for its actual destinations.
const lureDestinations = [
  {
    id: "staff",
    name: "Staff entrance",
    aliases: [
      "staff",
      "back door",
      "back exit",
      "service door",
      "service exit",
      "service entrance",
    ],
  },
  {
    id: "reception",
    name: "Reception",
    aliases: ["lobby", "front door", "front entrance", "front exit"],
  },
] as const;

export function officeListener(
  input: string,
  listeners: readonly string[],
  current: string | undefined,
) {
  return participantReply(
    input,
    listeners.map((name) => ({
      id: name,
      name,
      role: "listener",
      aliases: [name.replace(/^Ganger /i, "Guard ")],
    })),
    { listener: current },
  );
}

// A model can identify the kind of edit, never supply the new value. Apply
// exactly one change to the actual selection. Unaccepted offers stay offers.
export function reviseOffice(
  focus: OfficeFocus,
  input: string,
  witness: string,
  {
    suggested,
    listeners,
  }: { suggested?: OfficeEdit; listeners?: readonly string[] | undefined } = {},
): DispatchIdea | undefined {
  const { plan: before, offered } = focus;
  const { plan: p, reading, request, trade, clears, effect } = officeReading(input, witness);
  const s = p.positive.replace(/[.!]+$/, "");
  const listener = officeListener(p.text, listeners ?? p.mentioned, before.guard);
  if (
    addressesGuard(before.move) &&
    !suggested &&
    /\b(?:instead of|rather than)\b/.test(p.text) &&
    /^(?:make (?:that|it) |(?:the )?(?:guard|ganger) \d+)/.test(p.text)
  ) {
    if (!listener)
      return { clarification: "Check the current listener. Which one guard should hear this?" };
    const swapped = { ...before, guard: listener.name };
    return offered ? offer(swapped, "Keep this approach with the new listener?") : swapped;
  }
  // A player may repeat a description of the same speech while changing
  // just its addressee. Keep the selected tactic and any later decisions.
  if (
    addressesGuard(before.move) &&
    !p.multiple &&
    !p.denial &&
    !p.condition &&
    !p.delegated &&
    !p.group &&
    p.mentioned.length === 1 &&
    /^(?:give|deliver|repeat|direct|use|make) (?:the |my )?same (?:[\p{L}'-]+ ){0,5}(?:lecture|talk|speech|story|argument|pitch|spiel|routine|explanation|bluff|warning) (?:to|for|on) (?:ganger|guard) ?\d+$/u.test(
      s,
    ) &&
    (!listeners || listeners.includes(p.mentioned[0]!))
  ) {
    const swapped = { ...before, guard: p.mentioned[0]! };
    return offered ? offer(swapped, "Keep this approach with the new listener?") : swapped;
  }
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
    p.receive ||
    p.warning ||
    p.staged ||
    /\?|\b(?:then|unless|stop|cancel|forget|abandon|drop|roll|attack|shoot|shove|reload|grab|end turn|take|move|run|carry|open|close|pass|hand|give|secure|escape|leave|pick up|pretend|forge|signal|guarantee)\b/.test(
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
    /\b(?:announce|page|broadcast|public announcement|over the (?:public )?(?:pa|intercom|speakers))\b/.test(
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
    (!suggested || !exit || exit === before.exit) &&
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
  if (!suggested && listener && addressesGuard(before.move)) {
    // Answering "which listener?" completes the question itself.
    if (!before.guard && offered) return { ...before, guard: listener.name };
    return swap({ ...before, guard: listener.name });
  }
  if (
    addressesGuard(before.move) &&
    reading.listener &&
    !exit &&
    suggested === "changeListener" &&
    p.mentioned.length === 1 &&
    !/\b(?:read|watch|study|investigate|forgive|convince|decoy|story about|look|avoid|ignore|distract|support|instead of)\b/.test(
      s,
    )
  ) {
    return swap({ ...before, guard: reading.listener });
  }
  if (
    exit &&
    isDiversion(before.move) &&
    needsDispatchExit(before.move) &&
    !p.mentioned.length &&
    !reading.escape &&
    (!suggested || suggested === "changeDestination") &&
    !/\b(?:my|our|their|her|his) (?:route|exit|way out)\b/.test(s)
  ) {
    if (diversionReply(s, lureDestinations)?.id === exit) return swap({ ...before, exit });
    if (
      suggested &&
      !/\b(?:door chime|chime|call|alibi|lie|tip|bluff|noise|sound|story|talk|say|whisper|clue|learn|study|observe|check|investigate|for me|myself)\b/.test(
        s,
      )
    )
      return swap({ ...before, exit });
  }
  if (suggested) return;
  const edited = amendPreview(before, input);
  // Going on the record widens the audience and can switch the carrier.
  if (edited?.move === "sign" && before.move !== "sign")
    return offer(
      previewPlan({ ...edited, move: edited.move }),
      edited.clarification ?? "Use this method instead?",
    );
  if (edited?.move === before.move && offered && (before.guard || !edited.guard))
    return offer(
      previewPlan({ ...edited, move: edited.move }),
      "Keep this approach with that change?",
    );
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
