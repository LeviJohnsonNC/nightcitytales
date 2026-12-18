import type { LiveEncounter } from "@/features/campaign/encounterState";
import { sceneNames, type ScenePlan } from "@/engine/scenePlan";
import { conversationBlock } from "@/engine/conversation";
import { boardQuestion, crewGroup, sceneKnowledge, sceneRoster } from "./sceneKnowledge";

// A fact is read from public scene data. The interpreter supplies a topic,
// never testimony, a fact, or a claim that a conversation occurred.
export function proposalBoundary(live: LiveEncounter, plan: ScenePlan) {
  const { terms, aim } = plan;
  if (!terms && !plan.listenerMotion) return;
  const stop = (explanation: string, title = "Check the proposal") => ({
    title,
    explanation,
    knowledge: [] as { source: string; text: string }[],
  });
  if (plan.blocked) return stop(plan.blocked);
  if (plan.listenerMotion === "hold" && plan.approach === "acting")
    return stop(
      "With Acting, the listener may approach you. Holding them in place would take Persuasion instead. Would you change methods or keep the performance?",
    );
  if (plan.listenerMotion === "hold" && plan.holdPosition === false)
    return stop("A diversion could move the listener. Do you still need them to hold position?");
  if (plan.listenerMotion === "approach" && plan.holdPosition === true)
    return stop("A pause would keep them in place. Do you still need them to come toward you?");
  if (!terms) return;
  const { recipient, beneficiary, performer, result, channel, topic } = terms;
  if (
    plan.conditions &&
    ["delay", "attention", "agreement", "destination", "absence"].includes(result)
  ) {
    // A group proposal can still lead to a one-listener preview. Test the
    // offered mechanism's audience, not the audience requested by the reader.
    const groupAppeal = plan.scope === "group" && (aim === "withdraw" || aim === "solidarity");
    const conflict = conversationBlock(plan.conditions, "bargain", groupAppeal);
    if (conflict) return stop(conflict);
  }
  const roster = sceneRoster(live);
  const known = (name: string) => roster.active.some((c) => c.name === name);
  if (result === "information" || result === "reaction") {
    const from = recipient ? " from " + recipient : "";
    if (
      recipient &&
      plan.conditions?.some((c) => c.rule === "answer") &&
      plan.conditions.some((c) => c.rule === "noContact")
    )
      return stop(
        "Getting an answer" +
          from +
          " would require contact. May you ask, or should you keep watching silently?",
      );
    const projection = boardQuestion(live, plan);
    if (projection) return projection;
    const facts = sceneKnowledge(
      live,
      {
        ...plan,
        aim:
          topic === "access" || topic === "identity"
            ? "access"
            : topic === "condition"
              ? "welfare"
              : topic === "route"
                ? "escapeRoute"
                : topic === "routine"
                  ? "routine"
                  : "question",
      },
      roster,
    );
    const knowledge = facts.filter(({ source, observation }) => {
      if (observation) return topic === "leadership";
      switch (topic) {
        case "assignment":
          return source === "Assignment";
        case "watch":
          return source === "Watch" || source === "Interception";
        case "access":
        case "identity":
          return source === "Job brief";
        case "routine":
          return source === "Shift routine";
        case "route":
          return source === "Known entrances" || source === recipient;
        case "condition":
          return recipient ? source === recipient : roster.people.some((c) => c.name === source);
        default:
          return false;
      }
    });
    const subject =
      result === "reaction"
        ? "You want to learn something from their reaction. I can’t establish how they would react from this preview."
        : topic === "authority"
          ? "You want to know who gave the order. The available evidence doesn’t establish that."
          : topic === "identity"
            ? "I can’t establish that identity from the available evidence."
            : topic === "leadership"
              ? "The available evidence doesn’t establish who gives the orders."
              : knowledge.length
                ? "Here’s what you already know."
                : "I don’t have a verified answer" + from + ".";
    return {
      title: "Check what’s known",
      explanation: subject + " No message sent or reply assumed.",
      knowledge,
    };
  }
  if (result === "liveWitness")
    return stop(
      "You want a live witness. I can’t connect someone to this scene. No call or recording has started.",
    );
  if (result === "newEntry")
    return stop(
      "You want a new record. This scene has no way to write that entry. Nothing has been logged.",
    );
  if (result === "reference" || aim === "reference")
    return stop(
      "You want someone to vouch" +
        (beneficiary ? " for " + beneficiary : "") +
        (recipient ? " to " + recipient : "") +
        ". I can’t arrange a third-party call here. No one has been contacted.",
    );
  if (result === "record")
    return stop(
      "You want to preserve proof. I can’t capture or send a recording here. No one received anything.",
    );
  if (aim === "redirect") {
    if (channel === "private")
      return stop(
        "That station broadcasts publicly. Would you change the audience, or keep the message private?",
      );
    if (performer || plan.actor !== "player")
      return stop("Only you can make that announcement here. Would you take over as speaker?");
    if (result !== "destination" || plan.scope === "group")
      return stop(
        "A public false pickup can only draw the enforcer. Would that narrower audience work?",
      );
  }
  if (result === "absence" && (aim !== "withdraw" || plan.scope !== "group"))
    return stop(
      "You need them to leave. A pause would keep them here. Would you consider an appeal to withdraw without payment?",
    );
  if (result === "destination" && aim !== "redirect")
    return stop("That would bring attention to you. Where should they go instead?");
  if (result === "visibility" && !["observe", "witnesses"].includes(aim))
    return stop("Whose view should I check, and of whom?");
  if ([performer, recipient].some((n) => n && !known(n)))
    return stop("I can’t verify everyone involved here. Who on the scene should act or listen?");
  if (beneficiary && !known(beneficiary) && !["payment", "terms", "pause"].includes(aim)) {
    const crew = roster.people.map((p) => p.name);
    const group =
      live.sceneContext?.evacuation &&
      crew.length > 1 &&
      ["attention", "delay"].includes(result) &&
      (crewGroup(beneficiary) || sceneNames(beneficiary, crew, "people").length === crew.length);
    if (!group) return stop("Who are you trying to help? I can’t verify " + beneficiary + " here.");
  }
  if (plan.actor === "unknown" && !["leadership", "observe", "witnesses"].includes(aim))
    return stop("Who should take that action?");
  if (
    result === "other" &&
    ["stall", "payment", "diversion", "withdraw", "pause", "solidarity", "terms"].includes(aim)
  )
    return stop(
      "That action wouldn’t establish the result you described. What would need to change first?",
    );
  if (plan.actor === "other" && !["shelter", "hideInPlace", "identify"].includes(aim))
    return stop(
      "I can’t have " +
        (performer ?? "someone else") +
        " do that for you. Would you take over the action?",
    );
  if (channel === "private" && (plan.scope === "group" || ["solidarity", "withdraw"].includes(aim)))
    return stop("An appeal would be public. Should the conversation stay private?");
  if (
    recipient &&
    roster.people.some((c) => c.name === recipient) &&
    ["payment", "pause", "stall", "terms", "diversion", "solidarity", "withdraw"].includes(aim)
  )
    return stop(
      "That offer is for " +
        recipient +
        ". I can’t substitute an opponent or bind anyone to a deal.",
    );
  if (result === "resolve" && aim !== "leadership")
    return stop("You’re assessing resolve. A different check won’t establish who might give up.");
  if (result === "shelter" && !["screen", "shelter", "reassure", "diversion"].includes(aim))
    return stop(
      "This would leave the person you want to protect exposed. What should change for them?",
    );
  if (result === "attention" && !["diversion", "stall"].includes(aim))
    return stop("Should the attention come to you, or go somewhere else?");
  if (result === "delay" && !["pause", "stall", "payment", "terms", "diversion"].includes(aim))
    return stop("This wouldn’t buy the time you asked for. Would a pause work?");
  if (result === "agreement" && !["solidarity", "terms", "payment", "pause"].includes(aim))
    return stop("I can’t establish that agreement with this action. Which term matters most?");
  if (aim === "unknown")
    return stop("Which change matters most to you? I can’t match that to an available action yet.");
  return;
}
