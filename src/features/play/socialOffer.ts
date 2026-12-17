import { socialAttempt, type SocialChoice } from "@/engine/socialAttempt";
import { conversationBlock } from "@/engine/conversation";
import type { ScenePlan } from "@/engine/scenePlan";
import type { sceneRoster } from "./sceneKnowledge";

export type { SocialChoice };
export function socialOffer(
  plan: ScenePlan,
  roster: ReturnType<typeof sceneRoster>,
  playerId: string,
  escorts: { id: string; name: string }[],
) {
  const attempt = socialAttempt(plan);
  const clarify = (explanation: string) => ({
    title: "Check the proposal",
    explanation,
    social: undefined,
  });
  if (!attempt) {
    const terms = plan.terms;
    if (!plan.blocked && terms && ["observation", "reaction", "bargain"].includes(terms.result)) {
      if (terms.performer || plan.actor === "other")
        return clarify(
          "I can’t have " +
            (terms.performer ?? "someone else") +
            " do that for you. Would you make the attempt yourself?",
        );
      if (terms.result === "reaction" && terms.channel === "private")
        return clarify("Others could hear the cue. Would you prefer to watch silently?");
    }
    if (!plan.blocked && ["observation", "bargain"].includes(plan.terms?.result ?? ""))
      return clarify(
        plan.terms?.channel === "private"
          ? "They would have to hear you. Would you accept speaking openly?"
          : "Who should make the attempt, and who should it reach?",
      );
    return;
  }
  const { kind, subject } = attempt;
  if (subject && plan.scope === "group")
    return clarify("You named one person and a group. Which should this reach?");
  const block = conversationBlock(plan.conditions ?? [], kind, !subject && plan.scope === "group");
  if (block) return clarify(block);
  const candidates = [...roster.opponents, ...roster.people];
  const selected = subject
    ? candidates.filter((c) => c.name === subject)
    : plan.scope === "group"
      ? roster.opponents
      : [];
  if (!selected.length || (subject && selected.length !== 1))
    return clarify("Who here should this involve?");
  const target = selected[0]!;
  if (kind === "bargain") {
    if (target.side !== "hostile" || selected.length !== 1)
      return clarify("Which single opponent should hear your offer?");
    const beneficiary = plan.terms?.beneficiary;
    const helped = escorts.find((c) => c.name === beneficiary);
    if (beneficiary && !helped && !roster.people.some((c) => c.name === beneficiary))
      return clarify(
        "This agreement only binds you and the listener. Who should benefit from the space?",
      );
    const choice: SocialChoice = {
      targetId: target.id,
      personId: helped?.id ?? playerId,
      method: "persuasion",
      standstill: true,
      bargain: true,
    };
    return {
      title: "Negotiate space",
      social: choice,
      explanation:
        (plan.conditions?.some((c) => c.rule === "incentive")
          ? "I can’t transfer the payment. Here’s an unpaid alternative. "
          : "") +
        "Ask " +
        target.name +
        " to step back" +
        (helped ? " to make room for " + helped.name : "") +
        " if you keep your distance. Only you and this listener make a deal. No money or property changes hands. This cannot guarantee passage, privacy or time alone.",
    };
  }
  const choice: SocialChoice = { kind, ids: selected.map((c) => c.id) };
  return {
    title: kind === "probe" ? "Draw out a reaction" : "Study their composure",
    social: choice,
    explanation:
      (kind === "probe"
        ? "Try your cue in earshot and watch for a tell from "
        : "Watch silently for signs of pressure in ") +
      selected.map((c) => c.name).join(", ") +
      (kind === "probe" ? ". No answer needed" : ". No contact") +
      ". You can read composure. That won’t prove rank, recognition or what anyone knows.",
  };
}
