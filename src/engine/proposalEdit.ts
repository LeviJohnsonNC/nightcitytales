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
  // A numbered label can be restated as an ordinal. Never infer an
  // ordinal from initiative order, or use it to resolve a mixed cast.
  const ordinal = parts[1]!
    .trim()
    .match(/^(?:the )?(first|second) (?:guy|guard|ganger|one)[.!?]?$/i);
  if (!last.length && ordinal) {
    const label = "Ganger " + (ordinal[1]!.toLowerCase() === "first" ? 1 : 2);
    if (cast.opponents.includes(label)) last.push(label);
  }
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
    // Only the counterparty's part of this specific exchange follows
    // the listener. Quoted restrictions and unrelated roles never do.
    const question = "Does the condition about " + old + " still apply, or should it change too?";
    if (plan.conditions?.some((c) => c.quote.match(pattern))) plan.blocked ??= question;
    if (plan.limit)
      plan.limit = plan.limit
        .split(" · ")
        .map((clause) => {
          if (!clause.match(pattern) || !previous.limit?.split(" · ").includes(clause))
            return clause;
          // A listener's requested response can also appear in the limit
          // line. Only a complete, affirmative restatement of the selected
          // pause follows that listener. Never rewrite a separate condition.
          if (
            previous.terms?.result === "delay" &&
            plan.terms?.result === "delay" &&
            previous.terms.recipient === old &&
            plan.terms.recipient === value &&
            previous.listenerMotion === "hold" &&
            plan.listenerMotion === "hold" &&
            previous.motionQuote === clause &&
            plan.motionQuote === clause &&
            /^(?:keep|get|ask|persuade|tell) @ (?:to )?(?:(?:wait|stay|stand|hold) )?(?:still|in place|put|planted|planted there|position|there)[.!]?$/i.test(
              clause.replace(pattern, "@"),
            )
          ) {
            plan.motionQuote = clause.replace(pattern, () => value);
            return plan.motionQuote;
          }
          // A forecast can be phrased as a hypothetical route. Only
          // that entire route clause follows the exit. A deadline, a
          // prohibition or a separate named condition still needs review.
          if (
            previous.terms?.result === "information" &&
            ["firstStop", "route"].includes(previous.terms.topic ?? "") &&
            previous.terms.place === old &&
            plan.terms?.place === value &&
            /^if (?:they|the (?:(?:whole|entire) )?(?:workers|crew|mechanics|team)) (?:heads?|go(?:es)?|moves?|runs?|leaves?|exits?|evacuates?|makes?) (?:for|via|to|through|towards?) (?:the )?@[.?!]?$/i.test(
              clause.replace(pattern, "@"),
            )
          )
            return clause.replace(pattern, () => value);
          const subject = clause.replace(/^if (?:the )?/i, "");
          if (
            previous.terms?.result === "bargain" &&
            previous.terms.recipient === old &&
            subject !== clause &&
            subject.search(pattern) === 0 &&
            subject.match(pattern)?.length === 1 &&
            /^@ (?:will |can |would )?(?:steps? back|takes? (?:one |a )?step back|backs? (?:up|off)|gives? me (?:space|room))\b/i.test(
              subject.replace(pattern, "@"),
            ) &&
            !/\b(?:not|never|without|no|unless|except)\b/i.test(clause)
          )
            return clause.replace(pattern, () => value);
          plan.blocked ??= question;
          return clause;
        })
        .join(" · ");
    if (plan.blocked) return;
    if (next.purpose === previous.purpose)
      plan.purpose = plan.purpose.replace(pattern, () => value);
    if (plan.method && next.method === previous.method)
      plan.method = plan.method.replace(pattern, () => value);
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
        /\b(?:(?:all|both|the two)(?: of)?(?: the)? (?:guards|gangers|opponents|collectors|intruders|them)|both(?=\s*(?:$|[,.!?]))|everyone|everybody|the pair)\b(['’](?=\s))?/gi,
        (_, possessive: string | undefined) =>
          plan.listener! + (possessive ? possessive + "s" : ""),
      );
    if (next.purpose === previous.purpose) plan.purpose = narrow(plan.purpose);
    if (plan.method && next.method === previous.method) plan.method = narrow(plan.method);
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

// Resolve an explicit request to repeat the same action on another
// listener just like a button selection. The entire remaining phrase
// must identify one roster entry. A new method or limit goes for review.
function repeatOn(input: string, prior: ScenePlan) {
  if (!prior.listener || prior.listener !== prior.terms?.recipient) return input;
  const observation = prior.terms.result === "observation";
  if (!observation && !["delay", "attention"].includes(prior.terms.result)) return input;
  let words = input.trim().replace(/[.!]+$/, "");
  const unchanged =
    /[,.; —]+(?:no other changes?|nothing else changes|same (?:conditions|terms|request|plan))$/i;
  const repeat = unchanged.test(words) || /\binstead\b/i.test(words);
  words = words.replace(unchanged, "");
  if (observation) {
    words = words.replace(/[,.; —]+still (?:in silence|silently|without speaking)$/i, "");
    if (repeat) words = words.replace(/^(?:read|study|assess|observe) (?:the )?/i, "address ");
  } else {
    words = words.replace(
      /^(?:direct|aim|make|take) (?:the |that )?same (?:request|appeal|pitch|challenge) (?:at|to) (?:the )?/i,
      "address ",
    );
  }
  if (repeat) words = words.replace(/^try (?:the )?/i, "address ");
  return words;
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
  if (
    place &&
    (prior.aim === "redirect" ||
      (terms.result === "information" && ["firstStop", "route"].includes(terms.topic ?? "")))
  )
    return alignSelection(prior, { ...prior, destination: place, terms: { ...terms, place } });
  const change = participantReply(
    repeatOn(input, prior)
      .replace(/^(?:do (?:that|it)|same (?:thing|plan)) (?:with|to|for) /i, "")
      // A complete target edit can explicitly reaffirm the rest. A
      // further clause (including a restriction) must still be reviewed.
      .replace(/[.,; —]+(?:same (?:request|plan|conditions|terms)|nothing else changes)[.!]?$/i, "")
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
