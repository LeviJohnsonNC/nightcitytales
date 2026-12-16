import { socialAttempt, type ObservationChoice } from "@/engine/socialAttempt";
import type { ProtectionChoice } from "@/engine/intervention";
import type { ScenePlan } from "@/engine/scenePlan";
import type { sceneRoster } from "./sceneKnowledge";

export type SocialChoice =
  ObservationChoice | (ProtectionChoice & { bargain: true; standstill: true });
export function socialOffer(
  plan: ScenePlan,
  roster: ReturnType<typeof sceneRoster>,
  playerId: string,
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
    const choice: SocialChoice = {
      targetId: target.id,
      personId: playerId,
      method: "persuasion",
      standstill: true,
      bargain: true,
    };
    return {
      title: "Negotiate space",
      social: choice,
      explanation:
        "One deal " +
        target.name +
        " can consider" +
        (beneficiary ? " to make room for " + beneficiary : "") +
        " is a step back if you keep your distance. No money or property changes hands. This cannot guarantee passage, privacy or time alone. Only this listener is involved.",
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
      ". You can read composure. That won’t prove rank, recognition or what anyone knows.",
  };
}
