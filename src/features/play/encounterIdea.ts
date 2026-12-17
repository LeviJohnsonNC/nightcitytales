import { DISPATCH_MOVES } from "@/engine/dispatch";
import type { CombatBundle } from "./combatOps";
import { itemCapabilities } from "./capabilityModel";
import { dispatchOfficeState } from "./dispatchCombat";
import { acceptsPreview, interpretDispatch, type OfficeDraft } from "./dispatchIdea";
import {
  hasSceneReview,
  readOpenIdea,
  needsInterpretation,
  requestsListenerEffect,
} from "./sceneIdea";
import { reviewControl } from "@/engine/creativePlan";
import type { ScenePlan } from "@/engine/scenePlan";
import { askDistraction, plainDistraction } from "@/engine/officeIdeas";
import { MAX_DISPATCH_TEXT } from "@/engine/dispatchIntent";
import { officeReading } from "@/engine/officeMeaning";
import { privateChannel } from "@/engine/proposal";
import { protectionIntent } from "@/engine/protectionIntent";
import { canProtect } from "./intervention";
import { protectionRoster } from "./protectionIdea";

// Only bridge a plain, unresolved protection request. A method, movement
// prerequisite or escape warning belongs to the original protection preview.
function officeDiscussion(
  live: NonNullable<CombatBundle["encounter"]>,
  input: string,
): OfficeDraft["intent"] | undefined {
  if (
    !live.origin ||
    !live.sceneContext?.evidence ||
    input.length > MAX_DISPATCH_TEXT ||
    !canProtect(live)
  )
    return;
  const roster = protectionRoster(live);
  const witness = roster.people.find((p) => p.id === roster.courier);
  if (!witness) return;
  const direct = protectionIntent(input, roster);
  if (
    direct?.goal !== "attention" ||
    direct.method ||
    direct.note ||
    direct.personId !== witness.id ||
    !direct.targetId
  )
    return;
  const { reading, plan } = officeReading(input, witness.name);
  if (
    reading.aim !== "occupy" ||
    reading.speaker !== "player" ||
    reading.beneficiary !== "dispatcher" ||
    !reading.listener ||
    reading.listener !== roster.opponents.find((o) => o.id === direct.targetId)?.name ||
    !plainDistraction(plan.text, witness.name)
  )
    return;
  // Verbal acceptance replaces the current wording with the reply. Carry
  // the roles on the offer so that the preview still names the beneficiary.
  return {
    ...askDistraction(reading.listener, witness.name),
    pitch: { speaker: reading.speaker, beneficiary: reading.beneficiary },
  };
}

export function opensSceneReview(live: NonNullable<CombatBundle["encounter"]>, input: string) {
  if (!live.origin) return false;
  if (hasSceneReview(input, live)) return true;
  if (!needsInterpretation(input, live)) return !!officeDiscussion(live, input);
  const direct = canProtect(live) && protectionIntent(input, protectionRoster(live));
  return (
    requestsListenerEffect(input) ||
    !(direct && direct.goal === "attention" && direct.method && direct.personId && direct.targetId)
  );
}

// Dispatch may have offered more than one way to occupy a guard. Common
// roles are context for a correction. Never choose an unselected tactic,
// infer assent, or borrow the guard of an unrelated offer.
function attentionContext(draft: OfficeDraft, witness: string): ScenePlan | undefined {
  const { intent, selected } = draft;
  const plans = selected ? [selected] : intent.move ? [intent] : (intent.advice?.choices ?? []);
  if (!plans.length || !plans.every((p) => p.move === "talk" || p.move === "report")) return;
  const listener = plans[0]?.guard;
  if (!listener || !plans.every((p) => p.guard === listener)) return;
  const words = draft.history?.[0] ?? draft.idea;
  const pitch = intent.pitch ?? officeReading(words, witness).reading;
  if (pitch.speaker !== "player") return;
  const beneficiary =
    pitch.beneficiary === "dispatcher" ||
    words.toLowerCase().includes("for " + witness.split(" ")[0]!.toLowerCase())
      ? witness
      : null;
  const channel = privateChannel(words) ? "private" : "unspecified";
  return {
    aim: "stall",
    actor: "player",
    scope: "individual",
    listener,
    purpose: words,
    terms: {
      result: "delay",
      topic: null,
      performer: null,
      recipient: listener,
      beneficiary,
      channel,
      place: null,
    },
    ...(beneficiary && { participant: { name: beneficiary, role: "beneficiary" } }),
    ...(intent.limit && { limit: intent.limit }),
  };
}

// Share the actual routing decision with offline replay. An Office reply
// may switch readers while keeping the review from the previous turn.
export function reviewEncounterIdea(
  live: CombatBundle["encounter"] | undefined,
  input: string,
  witness: string,
  inventory: CombatBundle["inventory"],
  draft?: OfficeDraft,
) {
  const room = live && dispatchOfficeState(live, false, false);
  const reset = reviewControl(input);
  const changingEffect =
    draft &&
    !reset &&
    !acceptsPreview(input) &&
    (requestsListenerEffect(input) ||
      /\b(?:pause|waiting|stay|hold|stop|approach|budge|stand still|closer|toward[s]? me|without (?:him|her|them) (?:moving|taking))\b/i.test(
        input,
      ));
  const prior =
    draft?.intent.field ?? (changingEffect ? attentionContext(draft, witness) : undefined);
  // Selected Dispatch tactics have their own typed edits and assent.
  // A fresh creative proposal takes the same path in every room.
  const open =
    !draft ||
    prior ||
    reset === "replace" ||
    (changingEffect && !draft.selected && !draft.intent.move);
  if (live && (!room || (open && needsInterpretation(input, live, prior)))) {
    return readOpenIdea(live, input, prior, {
      setting: room ? "office" : "scene",
      ...(draft?.idea && { previousWords: draft.idea }),
    });
  }
  if (room && live && !draft) {
    const discussion = officeDiscussion(live, input);
    if (discussion) return Promise.resolve(discussion);
  }
  return interpretDispatch(
    input,
    witness,
    itemCapabilities(inventory).map((item) => item.name),
    draft,
    room
      ? {
          listeners: room.guards.map((g) => g.name).slice(0, 6),
          dispatcherPresent: !!room.witness,
          custody: room.taken ? "player" : room.state.handoff?.success ? "dispatcher" : "desk",
          tried: DISPATCH_MOVES.filter((move) => !!room.state[move]),
        }
      : undefined,
  );
}
