import type { SceneCast, ScenePlan } from "./scenePlan";
import { participantReply } from "./creativePlan";
import { privateChannel } from "./proposal";

// Only update the active reading. Quoted history, conditions and the
// previous preview are immutable. Never retarget a prohibition by inference.
export function alignSelection(previous: ScenePlan, next: ScenePlan): ScenePlan {
  const plan = { ...next };
  function replace(old: string | undefined, value: string | undefined) {
    if (!old || !value || old === value) return;
    const pattern = new RegExp(
      "(?<![\\p{L}\\d])" + old.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "(?![\\p{L}\\d])",
      "giu",
    );
    if (previous.limit?.match(pattern))
      plan.blocked = "Does the condition about " + old + " still apply, or should it change too?";
    plan.purpose = plan.purpose.replace(pattern, () => value);
    if (plan.method) plan.method = plan.method.replace(pattern, () => value);
  }
  replace(previous.listener, plan.listener);
  replace(previous.destination, plan.destination);
  if (previous.participant?.role === plan.participant?.role)
    replace(previous.participant?.name, plan.participant?.name);
  if (previous.scope === "group" && plan.scope === "individual" && plan.listener) {
    const narrow = (s: string) =>
      s.replace(
        /\b(?:(?:all|both)(?: of)?(?: the)? (?:guards|gangers|opponents|collectors|them)|everyone|everybody)\b/gi,
        () => plan.listener!,
      );
    plan.purpose = narrow(plan.purpose);
    if (plan.method) plan.method = narrow(plan.method);
  }
  return plan;
}

export function conflictingEdit(input: string, prior: ScenePlan) {
  const limit = prior.limit ?? "";
  if (
    /\b(?:stays?|remains?|nobody|no one|without taking|leave .+ alone)\b/i.test(limit) &&
    /^(?:please |now )?(?:hand|pass|give|take|move|carry|transfer)\b.*\b(?:it|original|order|paper\w*|document|file)\b/i.test(
      input.trim(),
    )
  )
    return "Moving the original conflicts with your earlier condition. Should it stay where it is?";
  if (
    /\buntil\b/i.test(limit) &&
    /\b(?:only|even if|instead)\b.*\b(?:minute|second|turn|round)s?\b/i.test(input)
  )
    return "Which duration should apply, the earlier condition or this shorter interval?";
  return;
}

export function reviseSelection(
  input: string,
  prior: ScenePlan,
  cast: SceneCast,
): ScenePlan | undefined {
  const conflict = conflictingEdit(input, prior);
  if (conflict) return { ...prior, blocked: conflict };
  const terms = prior.terms;
  if (!terms || prior.blocked) return;
  const value = input
    .trim()
    .replace(/[.!?]+$/, "")
    .replace(/ instead$/i, "")
    .toLowerCase();
  if (/^(?:(?:make|keep) (?:this|that|it) )?private(?:ly)?$/.test(value) && privateChannel(input))
    return { ...prior, terms: { ...terms, channel: "private" } };
  const place = cast.destinations?.find((d) => d.toLowerCase() === value);
  if (place && prior.aim === "redirect")
    return alignSelection(prior, { ...prior, destination: place, terms: { ...terms, place } });
  const change = participantReply(
    input
      .replace(/^(?:do (?:that|it)|same (?:thing|plan)) (?:with|to|for) /i, "")
      .replace(/ alone[.!]?$/i, ""),
    [
      ...cast.people.map((name) => ({
        name,
        id: name,
        role: "beneficiary" as const,
        aliases: [name.split(" ")[0]!],
      })),
      ...cast.opponents.map((name) => ({
        name,
        id: name,
        role: "listener" as const,
        aliases: [
          name.split(" ").at(-1)!,
          name.replace(/^Ganger /, "Guard "),
          "the " + name.split(" ").at(-1)!,
        ],
      })),
    ],
    { beneficiary: prior.participant?.name, listener: prior.listener },
  );
  if (!change) return;
  if (change.role === "listener") {
    if (terms.recipient && terms.recipient !== prior.listener) return;
    return alignSelection(prior, {
      ...prior,
      listener: change.name,
      scope: "individual",
      terms: { ...terms, recipient: change.name },
    });
  }
  if (!prior.participant) return;
  const key =
    prior.participant.role === "audience"
      ? "recipient"
      : prior.participant.role === "performer"
        ? "performer"
        : "beneficiary";
  if (
    [terms.recipient, terms.performer, terms.beneficiary].filter(
      (n) => n && cast.people.includes(n),
    ).length > 1
  )
    return {
      ...prior,
      blocked: "Which role should change, the speaker, listener or person helped?",
    };
  return alignSelection(prior, {
    ...prior,
    participant: { ...prior.participant, name: change.name },
    terms: { ...terms, [key]: change.name },
  });
}
