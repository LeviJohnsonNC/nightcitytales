import type { SceneCast, ScenePlan } from "./scenePlan";
import { sceneNames } from "./scenePlan";
import { participantReply } from "./creativePlan";
import { privateChannel } from "./proposal";

// A full sentence can name both people and also change the tactic. Only
// lift the ambiguity guard if the outgoing person is the active subject.
// The rest of the sentence still goes through the ordinary review.
export function socialRetarget(input: string, prior: ScenePlan, cast: SceneCast) {
  const terms = prior.terms;
  if (
    !terms?.recipient ||
    terms.performer ||
    terms.beneficiary ||
    !["observation", "reaction", "bargain"].includes(terms.result)
  )
    return;
  const parts = input.split(/\b(?:instead of|rather than)\b/i);
  if (parts.length !== 2) return;
  const names = (text: string) => [
    ...sceneNames(text, cast.people, "people"),
    ...sceneNames(text, cast.opponents, "opponents"),
  ];
  const first = names(parts[0]!),
    last = names(parts[1]!);
  if (
    first.length === 1 &&
    last.length === 1 &&
    first[0] !== last[0] &&
    last[0] === terms.recipient
  )
    return first[0];
  return;
}

// Only update the active reading. Quoted history, conditions and the
// previous preview are immutable. Never retarget a prohibition by inference.
export function alignSelection(previous: ScenePlan, next: ScenePlan, cast?: SceneCast): ScenePlan {
  const plan = { ...next };
  function replace(old: string | undefined, value: string | undefined, alias?: string) {
    if (!old || !value || old === value) return;
    const spans = [old];
    if (alias && alias !== old && !/^\d+$/.test(alias)) spans.push(alias);
    const pattern = new RegExp(
      "(?<![\\p{L}\\d])" +
        "(?:" +
        spans.map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|") +
        ")" +
        "(?![\\p{L}\\d])",
      "giu",
    );
    if (previous.limit?.match(pattern)) {
      // "If X will step back" belongs to the proposed listener. A separate
      // restriction naming X is ambiguous and must not move with the offer.
      if (
        previous.terms?.result === "bargain" &&
        previous.terms.recipient === old &&
        plan.limit === previous.limit &&
        /^if /i.test(plan.limit) &&
        !/\b(?:not|never|without|no|unless|except)\b/i.test(plan.limit) &&
        plan.limit.match(pattern)?.length === 1 &&
        plan.limit.slice(3).search(pattern) === 0
      )
        plan.limit = plan.limit.replace(pattern, () => value);
      else
        plan.blocked = "Does the condition about " + old + " still apply, or should it change too?";
    }
    plan.purpose = plan.purpose.replace(pattern, () => value);
    if (plan.method) plan.method = plan.method.replace(pattern, () => value);
  }
  function aliasFor(name: string | undefined, names: string[] | undefined, index: number) {
    const alias = name?.split(" ").at(index);
    return alias && names?.filter((n) => n.split(" ").at(index) === alias).length === 1
      ? alias
      : undefined;
  }
  replace(previous.listener, plan.listener, aliasFor(previous.listener, cast?.opponents, -1));
  replace(previous.destination, plan.destination);
  if (previous.participant?.role === plan.participant?.role)
    replace(
      previous.participant?.name,
      plan.participant?.name,
      aliasFor(previous.participant?.name, cast?.people, 0),
    );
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
    return alignSelection(
      prior,
      {
        ...prior,
        listener: change.name,
        scope: "individual",
        terms: { ...terms, recipient: change.name },
      },
      cast,
    );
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
  return alignSelection(
    prior,
    {
      ...prior,
      participant: { ...prior.participant, name: change.name },
      terms: { ...terms, [key]: change.name },
    },
    cast,
  );
}
