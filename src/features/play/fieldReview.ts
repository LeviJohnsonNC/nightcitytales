import { privateChannel, requiresAbsence } from "@/engine/proposal";
import { conditionChanges } from "@/engine/conversation";
import { socialOffer } from "./socialOffer";
import { proposalBoundary } from "./proposalBoundary";
import { battlefieldFor, playerCombatant } from "@/engine";
import { rangeMetres } from "@/engine/battlefield";
import { shotObstacles } from "@/engine/cover";
import { officeSecurityDoor } from "@/engine/officeExtraction";
import { reviewRelay } from "@/engine/evacuationIntent";
import type { DecoyPlan } from "@/engine/evacuationDecoy";
import { evacuationActions } from "./evacuationCombat";
import { appealPreview } from "@/engine/appeal";
import { protectedPeople, type ProtectionChoice, type Voice } from "@/engine/intervention";
import type { DispatchPlan } from "@/engine/dispatch";
import type { ScenePlan, Intention } from "@/engine/scenePlan";
import type { ProtectionIdea } from "@/engine/protectionIntent";
import type { LiveEncounter } from "@/features/campaign/encounterState";
import { dispatchOfficeState } from "./dispatchCombat";
import { sceneKnowledge, sceneRoster } from "./sceneKnowledge";
import { canProtect } from "./intervention";

const title: Record<Intention, string> = {
  leadership: "Size up the opposition",
  witnesses: "Who could spot the exchange?",
  routine: "What’s out of place?",
  access: "Check who has access",
  welfare: "Who needs a hand?",
  compare: "Check their stories",
  records: "Trace the paper trail",
  terms: "Negotiate terms",
  stall: "Keep them occupied",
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
  screen: "Make cover",
  escapeRoute: "Find a way out",
  record: "Preserve evidence",
  pause: "Buy a pause",
  reassure: "Steady someone",
  lighting: "Change the lighting",
  diversion: "Draw attention to yourself",
  redirect: "Draw attention elsewhere",
  disguise: "Disguise an object",
  unknown: "Talk it through",
};

export function fieldChanges(previous: ScenePlan | undefined, current: ScenePlan) {
  if (!previous) return [];
  const audience = (plan: ScenePlan) =>
    plan.listener ?? (plan.scope === "group" ? "the group" : undefined);
  const method = (plan: ScenePlan) =>
    plan.approach === "acting"
      ? "Acting"
      : plan.holdPosition || plan.listenerMotion === "hold"
        ? "Pause"
        : plan.approach === "persuasion"
          ? "Persuasion"
          : undefined;
  const changes: string[] = [];
  const compare = (before?: string, after?: string) => {
    if (before && after && before !== after) changes.push(before + " → " + after);
  };
  compare(title[previous.aim], title[current.aim]);
  compare(audience(previous), audience(current));
  compare(previous.participant?.name, current.participant?.name);
  compare(method(previous), method(current));
  compare(previous.destination, current.destination);
  const changesToTerms = conditionChanges(previous.conditions, current.conditions);
  if (changesToTerms.length) changes.push(...changesToTerms);
  else if (previous.limit && !current.limit) changes.push("Previous condition dropped");
  return changes;
}

// The preview, approach search and confirmed attempt must all use the
// same effect, including the difference between a pause and a challenge.
export function delayChoice(
  delay: NonNullable<ReturnType<typeof fieldReview>["delay"]>,
): ProtectionChoice {
  return {
    targetId: delay.listener?.id ?? "",
    personId: delay.personId,
    method: delay.standstill ? "persuasion" : (delay.method ?? "persuasion"),
    ...(delay.standstill && { standstill: true }),
    ...(delay.motion && { requiredMotion: delay.motion }),
  };
}

export function fieldReview(live: LiveEncounter, voice: Voice, plan: ScenePlan) {
  const room = dispatchOfficeState(live, false, false);
  const roster = sceneRoster(live);
  const { people, opponents } = roster;
  const player = playerCombatant(live.state)!;
  const data = live.data[player.id]!;
  const arena = battlefieldFor(live);
  const person = people.find((p) => p.name === plan.participant?.name);
  const escorts = canProtect(live) ? protectedPeople({ ...live, arena }) : [];
  const escort = person && escorts.some((p) => p.id === person.id);
  const listener = opponents.find((o) => o.name === plan.listener);
  const who = person?.name ?? "the person you want to help";
  const offer =
    live.origin && !plan.blocked ? socialOffer(plan, roster, player.id, escorts) : undefined;
  const limit = offer ? { ...offer, knowledge: [] } : proposalBoundary(live, plan);
  if (limit)
    return {
      ...limit,
      social: offer?.social,
      relay: undefined,
      alternatives: [],
      intel: false,
      delay: undefined,
      sight: [],
      subject: "",
      exits: undefined,
      options: [],
      protection: undefined,
      appeal: undefined,
    };
  const pitch =
    plan.scope === "group" &&
    plan.actor === "player" &&
    live.origin &&
    (plan.aim === "solidarity" || plan.aim === "withdraw");
  const appeal = !plan.blocked && pitch ? appealPreview({ ...live, arena }, voice) : undefined;
  const guards = listener ? [listener] : opponents;
  const knowledge = plan.blocked ? [] : sceneKnowledge(live, plan, roster);
  const intel =
    !plan.blocked && !!live.origin && ["leadership", "compare", "question"].includes(plan.aim);
  const absence =
    plan.terms?.result === "absence" || (plan.aim === "payment" && requiresAbsence(plan.purpose));
  const direct =
    plan.terms &&
    ["delay", "attention"].includes(plan.terms.result) &&
    ["pause", "stall", "diversion"].includes(plan.aim) &&
    plan.actor === "player";
  const stationary = plan.listenerMotion === "hold";
  const standstill =
    plan.holdPosition ??
    (plan.listenerMotion !== "approach" &&
      (stationary || ["terms", "payment", "pause", "withdraw", "solidarity"].includes(plan.aim)) &&
      plan.approach !== "acting");
  const delay =
    !absence &&
    !plan.blocked &&
    !!live.origin &&
    ["stall", "terms", "payment", "pause", "diversion", "withdraw", "solidarity"].includes(
      plan.aim,
    ) &&
    !pitch &&
    plan.actor !== "other" &&
    (direct || standstill || plan.listenerMotion || plan.holdPosition !== undefined || !escort) &&
    opponents.length > 0;
  const delayMethod =
    plan.approach ??
    (["terms", "payment", "withdraw", "solidarity"].includes(plan.aim) ? "persuasion" : undefined);
  const theirView = plan.perspective === "opponentToPeople";
  const fromPlayer = plan.perspective !== "opponentToPlayer" && !theirView;
  const protectedView = ["screen", "shelter", "reassure"].includes(plan.aim);
  const subjects = theirView || protectedView ? (person ? [person] : people) : [player];
  const sight =
    plan.aim === "observe" || protectedView || plan.aim === "record"
      ? guards.flatMap((o) =>
          subjects.map((subject) => {
            const a = live.data[subject.id]!.position;
            const b = live.data[o.id]!.position;
            const obstacle = shotObstacles(arena, a, b, live.cover)[0];
            const name = subject.id === player.id ? "You" : subject.name;
            return {
              id: subject.id === player.id ? o.id : o.id + "/" + subject.id,
              name: fromPlayer && !protectedView ? o.name : o.name + " → " + name,
              metres: rangeMetres(a, b),
              obstructed: !!obstacle,
              blocker: obstacle?.label,
            };
          }),
        )
      : [];
  // Read only the current map. A screened square isn't a safe route or a
  // promise that a future observer won't move.
  const exits =
    plan.aim === "escapeRoute"
      ? live.sceneContext?.evacuation?.exits.map((exit) => ({
          label: exit.label,
          squares: exit.squares.length,
          screened: exit.squares.filter((at) =>
            opponents.every(
              (o) => shotObstacles(arena, live.data[o.id]!.position, at, live.cover).length > 0,
            ),
          ).length,
        }))
      : undefined;
  const options: DispatchPlan[] = [];
  const alternatives: { label: string; field: ScenePlan }[] = [];
  let relay: DecoyPlan | undefined;
  let protection: ProtectionIdea | undefined;
  let explanation: string;
  switch (plan.aim) {
    case "witnesses":
      if (!room) {
        explanation =
          "There’s no exchange to assess here. You can check sightlines without moving.";
      } else if (room.taken || room.state.handoff?.success) {
        explanation =
          "The exchange has already happened. Check the guards’ reactions on the board to see what they remember.";
      } else if (room.state.read) {
        explanation = room.state.read.success
          ? "You’ve studied their reactions. Check each guard’s awareness on the board."
          : "You couldn’t read them. You only get one look this fight.";
      } else {
        explanation =
          "You can study who might catch the exchange. Success reveals which guards can recognize it and who could still be fooled. The original stays put.";
        options.push({ move: "read" });
      }
      break;
    case "leadership":
      explanation =
        "No chain of command is confirmed. You can read who’s closest to backing down. That tells you whose nerve might break if you appeal to the group.";
      break;
    case "compare":
      explanation =
        "I can’t get independent testimony or verify a third party’s identity here. If you want to find a weak link, you can study the opposition’s composure.";
      break;
    case "routine":
      explanation =
        (person ? person.name + "’s shift" : "The usual routine") +
        " · " +
        (knowledge.some((k) => k.source === "Shift routine")
          ? "Compare the normal handover with the routes open right now."
          : "I can check assignments, but there’s no account of a normal shift here.");
      break;
    case "access":
      explanation =
        (person && plan.scope === "individual"
          ? "A private question for " + person.name + ". "
          : "") +
        "Checking access leaves everything with its current holder. " +
        (knowledge.some((k) => k.source === "Job brief")
          ? "No keys requested or handed over."
          : "I can’t confirm a spare or issue a new credential.");
      break;
    case "welfare":
      explanation = people.length
        ? "Check their condition and who might need room to get through. Nothing has been signalled."
        : "I don’t see anyone here waiting for an escort.";
      if (person ? escort : escorts.length)
        protection = {
          text: plan.purpose,
          goal: "position",
          ...(person && { personId: person.id }),
        };
      break;
    case "records":
      explanation =
        "There’s no searchable log here." +
        (room
          ? " The original can establish who authorized the transfer after extraction. A screen can’t substitute for that evidence."
          : " Only the assignments and objects already established here can be verified.");
      break;
    case "terms":
      explanation =
        "Your condition stays part of the proposal. I can’t bind anyone to a future exchange, transfer property or promise safe passage. You can ask one opponent to hold position for one activation while the exchange stays off the table.";
      if (person && listener && escort)
        protection = {
          text: plan.purpose,
          goal: "attention",
          personId: person.id,
          targetId: listener.id,
          method: "persuasion",
        };
      break;
    case "stall":
      explanation =
        "You can try to occupy " +
        (listener?.name ?? "one opponent") +
        " for their next activation. The pretext buys time. It won’t extract an answer or stop the others.";
      if (plan.actor === "other") explanation += " You would have to make the diversion yourself.";
      if (person && escort)
        protection = {
          text: plan.purpose,
          goal: "attention",
          personId: person.id,
          ...(listener && { targetId: listener.id }),
          ...(plan.approach && { method: plan.approach }),
        };
      break;
    case "solidarity":
    case "withdraw": {
      const scope = appeal
        ? "You can offer everyone in sight and earshot a chance to leave. Each decides independently."
        : "I can’t arrange a private withdrawal. If you’re willing to address everyone in reach, choose Preview public appeal on the board.";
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
      if (absence) {
        explanation +=
          " You need them to leave. A pause would keep them here. Would you consider asking for withdrawal without payment?";
        break;
      }
      if (room && listener && !room.state.talk) {
        options.push({ move: "talk", guard: listener.name });
        explanation +=
          " You could keep just " +
          listener.name +
          " talking for a turn. That buys time without making a deal.";
      } else if (listener && person && escort) {
        explanation +=
          " You can try to occupy " +
          listener.name +
          " while " +
          person.name +
          " gets clear. It lasts for one activation and doesn’t guarantee passage.";
        protection = {
          text: plan.purpose,
          goal: "attention",
          targetId: listener.id,
          personId: person.id,
          method: "persuasion",
        };
      } else if (!listener)
        explanation += " If you’d settle for a delay, who should hear the pitch?";
      else if (delay)
        explanation +=
          " You can ask " +
          listener.name +
          " for one activation of delay. They may refuse and will still remember what they saw.";
      break;
    case "escapeRoute":
      explanation = exits?.length
        ? "No extra ride or hidden exit is available. These pickup squares are screened from every opponent right now. The route there can still be exposed. Preview a route on the board before you signal."
        : "I can’t add an exit or summon a ride. Use the marked openings and check the route on the board.";
      break;
    case "record":
      explanation =
        "I can show who is visible now. There’s no way to save or pass on a recording as evidence in this fight.";
      break;
    case "pause":
      explanation =
        "You’re asking for time. Nobody has agreed to stop, and nobody has touched anything. You can buy one activation from a single listener. The others keep acting.";
      if (person && escort)
        protection = {
          text: plan.purpose,
          goal: "attention",
          personId: person.id,
          ...(listener && { targetId: listener.id }),
          ...(plan.approach && { method: plan.approach }),
        };
      if (room && !room.state.talk && listener)
        options.push({ move: "talk", guard: listener.name });
      break;
    case "lighting":
      explanation =
        "You can’t light different parts of this room separately. I’ve left the lights as they are. Check sightlines from cover instead.";
      break;
    case "question":
      explanation =
        "You want a name or a clue from the opposition. I can’t make a witness identify a client, promise protection or invent an answer. No demand to leave has been made.";
      break;
    case "identify":
      explanation = room
        ? "You want information without taking possession. The signed order is sealed until extraction. Reading or photographing it from here can’t reveal a signature. Nothing changes hands."
        : "I can’t confirm the contents of a document from here. Nothing changes hands.";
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
      if (!fromPlayer)
        explanation = sight.length
          ? "These are clear or obstructed lines from the opposition’s current squares. That tells you who is exposed, not what anyone has noticed."
          : "There’s nobody here I can check that sightline for.";
      if (fromPlayer && room && !room.state.read) {
        explanation += " To learn who might notice an exchange, you can study the room.";
        options.push({ move: "read" });
      }
      break;
    case "redirect": {
      const rescue = evacuationActions(live, false, false);
      const request = plan.relayMethod
        ? { skillId: plan.relayMethod }
        : rescue && reviewRelay(rescue.layout, plan.purpose);
      const index = rescue?.layout.exits.findIndex((exit) => exit.label === plan.destination);
      if (!plan.blocked && rescue && request && index !== undefined && index >= 0) {
        const { layout, enforcer, allSafe } = rescue;
        explanation =
          "You want attention at " +
          plan.destination +
          ". The public channel at the " +
          layout.station +
          " can only sell a false pickup to the enforcer. It can’t summon the group or change the crew’s private orders.";
        if (allSafe || !enforcer || data.evacuationDecoy)
          explanation += allSafe
            ? " Everyone is safe."
            : !enforcer
              ? " The enforcer is gone."
              : " That broadcast has already been used.";
        else if (
          plan.actor !== "player" ||
          (plan.listener && listener?.id !== enforcer.id) ||
          plan.terms?.channel === "private" ||
          privateChannel(plan.purpose)
        )
          explanation += " That would change who speaks or who hears you, so I’ve left it out.";
        else {
          relay = { target: index === 0 ? "primary" : "secondary", skillId: request.skillId };
          explanation +=
            " You can review the check here. Broadcasting requires reaching the station and spending an Action.";
        }
        break;
      }
      explanation =
        "You want them to investigate " +
        (plan.destination ?? "somewhere else") +
        ". I can’t send them to a chosen spot here. A personal diversion would draw one opponent toward you instead, so I’ve left that out.";
      break;
    }
    case "disguise":
      explanation =
        "You want them to mistake what they’re looking at. I can’t change how they recognize that object or promise they’ll pass it by.";
      break;
    case "reassure":
    case "screen":
    case "shelter":
    case "diversion": {
      const shelter = plan.aim !== "diversion";
      explanation =
        plan.aim === "screen"
          ? "I can’t reposition scenery to make cover. Here’s who has a clear line to " +
            who +
            " right now."
          : plan.aim === "reassure"
            ? "A pep talk can’t change " + who + "’s next roll. You can check who can see them now."
            : shelter
              ? "I can’t order " + who + " to crouch or wait for a signal."
              : "A personal diversion draws one opponent to your position. It doesn’t move anyone else or issue an order.";
      if (!shelter && plan.actor === "other") explanation += " You’d have to perform it yourself.";
      if (person ? escort : escorts.length) {
        if (shelter) explanation += " You could move to make room or draw one opponent away.";
        if (!shelter && plan.scope === "group")
          explanation += " You’d have to choose one listener.";
        protection = {
          text: plan.purpose,
          goal: shelter ? "position" : "attention",
          ...(person && { personId: person.id }),
          ...(listener && { targetId: listener.id }),
          ...(!shelter && plan.approach && { method: plan.approach }),
        };
      } else if (shelter) explanation += " There’s nobody available for a protective play here.";
      break;
    }
    case "unknown":
      // An unresolved method is not consent to a tactic. Ask about the
      // effect on this particular board. Each answer opens another review.
      explanation =
        "I can’t resolve that method yet. Which result would help? You can also describe a different outcome below.";
      if (guards.length && !plan.blocked) {
        const affected = person?.name ?? "you";
        const observer = listener?.name ?? "the opposition";
        alternatives.push({
          label: "Check whether " + observer + " can see " + affected,
          field: {
            ...plan,
            aim: "observe",
            perspective: person ? "opponentToPeople" : "opponentToPlayer",
          },
        });
        if (plan.actor !== "other" && live.origin) {
          alternatives.push({
            label:
              (person ? "Buy " + person.name + " time by delaying " : "Buy time by delaying ") +
              (listener?.name ?? "one opponent"),
            field: {
              ...plan,
              aim: "stall",
              actor: "player",
              ...(person && { participant: { name: person.name, role: "beneficiary" } }),
            },
          });
        }
      }
      break;
  }
  if (delay && direct) {
    explanation =
      "A pause keeps one listener in place. A diversion uses their next activation to respond to your current square and may bring them closer.";
  }
  if (delay && stationary) {
    explanation =
      "You can ask one listener to hold position for their next activation. They can still block the way.";
  }
  if (delay && listener && plan.terms?.beneficiary && !person) {
    explanation +=
      " Only " +
      listener.name +
      " is affected for one activation. This won’t guarantee passage for " +
      plan.terms.beneficiary +
      ".";
  }
  return {
    title: title[stationary ? "pause" : plan.aim],
    social: undefined,
    relay: plan.blocked ? undefined : relay,
    alternatives: plan.blocked ? [] : alternatives,
    knowledge,
    intel,
    delay: delay
      ? {
          guards: opponents,
          conditions: plan.conditions,
          method: delayMethod,
          listener,
          standstill,
          motion: plan.listenerMotion,
          direct: !!direct,
          chosen: plan.holdPosition !== undefined,
          personId: escort && person ? person.id : player.id,
        }
      : undefined,
    explanation:
      plan.blocked && !["record", "escapeRoute", "observe", "lighting"].includes(plan.aim)
        ? plan.blocked
        : explanation,
    sight,
    subject: !fromPlayer || protectedView ? "Opponent sightlines" : "From here · You",
    exits,
    options: plan.blocked || stationary ? [] : options,
    protection:
      plan.blocked || (delay && direct) || stationary || (delay && !standstill)
        ? undefined
        : protection,
    appeal,
  };
}
