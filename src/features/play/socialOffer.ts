import { socialAttempt, type ObservationChoice } from "@/engine/socialAttempt";
import { conversationBlock } from "@/engine/conversation";
import type { ProtectionChoice } from "@/engine/intervention";
import type { ScenePlan } from "@/engine/scenePlan";
import type { sceneRoster } from "./sceneKnowledge";

export type SocialChoice =
  ObservationChoice | (ProtectionChoice & { bargain: true; standstill: true });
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
    if (!plan.blocked && ["observation", "bargain"].includes(plan.terms?.result ?? ""))
      return clarify(
        plan.terms?.channel === "private"
          ? "They would have to hear you. Would you accept speaking openly?"
          : "Who should make the attempt, and who should it reach?",
      );
    return;
  }
  const { kind, subject } = attempt;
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
        "Ask " +
        target.name +
        " to step back" +
        (helped ? " to make room for " + helped.name : "") +
        " if you keep your distance. Only you and this listener make a deal. No money or property changes hands. This cannot guarantee passage, privacy or time alone.",
    };
  }
  const choice: ObservationChoice = { kind, ids: selected.map((c) => c.id) };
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
