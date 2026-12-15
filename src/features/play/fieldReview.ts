import { battlefieldFor, playerCombatant } from "@/engine";
import { rangeMetres } from "@/engine/battlefield";
import { shotObstacles } from "@/engine/cover";
import { officeSecurityDoor } from "@/engine/officeExtraction";
import { appealPreview } from "@/engine/appeal";
import type { Voice } from "@/engine/intervention";
import type { DispatchPlan } from "@/engine/dispatch";
import type { ScenePlan, Intention } from "@/engine/scenePlan";
import type { ProtectionIdea } from "@/engine/protectionIntent";
import type { LiveEncounter } from "@/features/campaign/encounterState";
import { dispatchOfficeState } from "./dispatchCombat";
import { canProtect } from "./intervention";
import { protectionRoster } from "./protectionIdea";

const title: Record<Intention, string> = {
  solidarity: "Find common ground",
  withdraw: "Ask them to walk away",
  payment: "Buy cooperation",
  identify: "Learn what’s on the document",
  question: "Get information from the opposition",
  reference: "Have someone vouch for you",
  shelter: "Get someone to safety",
  keepOpen: "Keep the way open",
  hideInPlace: "Hide it without moving it",
  observe: "Scout from here",
  diversion: "Draw attention to yourself",
  unknown: "Talk it through",
};

export function fieldReview(live: LiveEncounter, voice: Voice, plan: ScenePlan) {
  const room = dispatchOfficeState(live, false, false);
  const { people, opponents } = protectionRoster(live);
  const player = playerCombatant(live.state)!;
  const data = live.data[player.id]!;
  const arena = battlefieldFor(live);
  const person = people.find((p) => p.name === plan.participant?.name);
  const listener = opponents.find((o) => o.name === plan.listener);
  const who = person?.name ?? "the person you want to help";
  const pitch =
    plan.scope === "group" &&
    plan.actor === "player" &&
    live.origin &&
    (plan.aim === "solidarity" || plan.aim === "withdraw");
  const appeal = !plan.blocked && pitch ? appealPreview({ ...live, arena }, voice) : undefined;
  const sight =
    plan.aim === "observe" || plan.aim === "shelter"
      ? opponents
          .filter((o) => !listener || listener.id === o.id)
          .map((o) => {
            const at = live.data[o.id]!.position;
            const from =
              plan.aim === "shelter" && person ? live.data[person.id]!.position : data.position;
            return {
              id: o.id,
              name: o.name,
              metres: rangeMetres(from, at),
              obstructed: shotObstacles(arena, from, at, live.cover).length > 0,
            };
          })
      : [];
  const options: DispatchPlan[] = [];
  let protection: ProtectionIdea | undefined;
  let explanation: string;
  switch (plan.aim) {
    case "solidarity":
    case "withdraw": {
      const scope = appeal
        ? "You can offer everyone in sight and earshot a chance to leave. Each decides independently."
        : "Would you make a public appeal to the whole group?";
      explanation =
        (plan.aim === "solidarity"
          ? "You want them on the same side. They can’t join your side or act against a third party. "
          : "There’s no binding ceasefire. ") + scope;
      if (room && !room.state.doubt && !appeal && listener && plan.aim === "solidarity") {
        options.push({ move: "doubt", guard: listener.name });
        explanation +=
          " Privately warning " +
          listener.name +
          " about a setup could make them reconsider fighting.";
      }
      break;
    }
    case "payment":
      explanation =
        "You’re offering a deal" +
        (listener ? " to " + listener.name : "") +
        ". I can’t transfer a bribe or bind them to sit this out. Your cash and fee stay untouched.";
      if (room && listener && !room.state.talk) {
        options.push({ move: "talk", guard: listener.name });
        explanation +=
          " You could keep just " +
          listener.name +
          " talking for a turn. That buys time without making a deal.";
      } else if (!listener)
        explanation += " If you’d settle for a delay, who should hear the pitch?";
      break;
    case "question":
      explanation =
        "You want a name or a clue from the opposition. I can’t make a witness identify a client, promise protection or invent an answer. No demand to leave has been made.";
      break;
    case "identify":
      explanation =
        "You want information without taking possession. I can’t reveal a signature or document contents from here. Nothing changes hands.";
      break;
    case "reference":
      explanation =
        "You want a third party to establish trust" +
        (person ? " with " + person.name : "") +
        ". Calls and recordings can’t establish a reference during this fight. No call went out.";
      break;
    case "keepOpen": {
      const frozen = live.layout?.arena;
      const access =
        frozen && officeSecurityDoor(frozen, room?.layout.securityDoorZone)
          ? data.officeSecurityDoorClosed
            ? "The security door is shut. You can reopen it beside the marked door."
            : "The security door is open now. Leave it open to keep that route."
          : frozen?.environment?.manifest?.shutter
            ? data.warehouseShutterOpen
              ? "The loading shutter is open."
              : "The loading shutter is shut. Check the control by the rack."
            : "Check the marked exits before committing to a route.";
      explanation =
        access + " You can’t wedge an opening or disable its controls. I won’t close it.";
      break;
    }
    case "hideInPlace":
      explanation =
        "You want to conceal the object where it is. I can’t direct another person to hide it.";
      if (room && !room.taken && !room.state.handoff?.success && !room.state.conceal) {
        explanation +=
          " You could sleeve the original yourself at the desk. It stays there. Picking it up would be a separate decision.";
        options.push({ move: "conceal" });
      }
      break;
    case "observe":
      explanation =
        "Here’s the current line of sight from your square. No movement or contact. Reflections can’t reveal hidden actions or guarantee you stay unseen.";
      if (room && !room.state.read) {
        explanation += " To learn who might notice an exchange, you can study the room.";
        options.push({ move: "read" });
      }
      break;
    case "shelter":
    case "diversion": {
      const shelter = plan.aim === "shelter";
      explanation = shelter
        ? "I can’t order " + who + " to crouch or wait for a signal."
        : "A personal diversion draws one opponent to your position. It doesn’t move anyone else or issue an order.";
      if (!shelter && plan.actor === "other") explanation += " You’d have to perform it yourself.";
      if (canProtect(live) && people.length) {
        if (shelter) explanation += " You could move to make room or draw one opponent away.";
        if (!shelter && plan.scope === "group")
          explanation += " You’d have to choose one listener.";
        protection = {
          text: plan.purpose,
          goal: shelter ? "position" : "attention",
          ...(person && { personId: person.id }),
          ...(!shelter && listener && { targetId: listener.id }),
          ...(!shelter && plan.approach && { method: plan.approach }),
        };
      } else explanation += " There’s nobody available for a protective play here.";
      break;
    }
    case "unknown":
      explanation =
        "What needs to change first? Tell me who should do what and what you want to keep safe.";
      break;
  }
  return {
    title: title[plan.aim],
    explanation: plan.blocked ?? explanation,
    sight,
    subject: plan.aim === "shelter" && person ? person.name : "You",
    options: plan.blocked ? [] : options,
    protection: plan.blocked ? undefined : protection,
    appeal,
  };
}
