import { readCreativePlan } from "./creativePlan";
import { amendConditions, sameClause, type ConditionEdit } from "./conversation";
import {
  groundedReading,
  withListenerMotion,
  sceneNames,
  type SceneCast,
  type ScenePlan,
  type SceneReading,
} from "./scenePlan";
import { separateRestriction, statedLimit } from "./sceneInquiry";

// What would count as success? This is independent of the proposed means.
// A performance can seek a real answer. Paying someone can seek absence.
export const results = [
  "information",
  "reaction",
  "observation",
  "bargain",
  "absence",
  "delay",
  "attention",
  "destination",
  "shelter",
  "agreement",
  "record",
  "liveWitness",
  "newEntry",
  "reference",
  "resolve",
  "visibility",
  "other",
  "unclear",
] as const;
export const topics = [
  "access",
  "assignment",
  "routine",
  "condition",
  "route",
  "firstStop",
  "document",
  "watch",
  "authority",
  "identity",
  "leadership",
  "other",
] as const;
export type ProposalTerms = {
  result: (typeof results)[number];
  topic: (typeof topics)[number] | null;
  channel: "private" | "public" | "unspecified";
  performer: string | null;
  recipient: string | null;
  beneficiary: string | null;
  place: string | null;
};
export type ProposalReading = SceneReading & {
  motion?: { effect: "hold" | "approach" | "free"; quote: string } | null;
  terms: ProposalTerms;
  conditions?: ConditionEdit[];
  change: "fresh" | "amend" | "replace";
};

// A name or destination can be carried over in a correction, never introduced
// by the interpreter. Non-roster references can be acknowledged, never bound.
function mentioned(input: string, value: string) {
  return (" " + input.toLowerCase().replace(/[^\p{L}\d]+/gu, " ") + " ").includes(
    " " +
      value
        .toLowerCase()
        .replace(/[^\p{L}\d]+/gu, " ")
        .trim() +
      " ",
  );
}
export function privateChannel(input: string) {
  return /\b(?:private(?:ly)?|in confidence|secretly|quietly|whisper\w*|between us|out of earshot|no one else (?:hears|listens))\b/i.test(
    input,
  );
}
export function requiresAbsence(input: string) {
  return /\b(?:(?:go|step|walk|wait|stand|stay|remain) outside|break outside|out of (?:the |this )?(?:building|room|garage)|stay away|walk out|leave the (?:building|room|garage)|go home)\b/i.test(
    input,
  );
}

// Accept verified echoes only for the same slots on an unambiguous,
// named listener change. A role or tactic cannot change as a side effect.
function listenerEdit(input: string, cast: SceneCast, reading: ProposalReading, prior?: ScenePlan) {
  if (
    !prior?.listener ||
    prior.blocked ||
    !prior.terms ||
    !["delay", "attention"].includes(prior.terms.result) ||
    prior.terms.result !== reading.terms.result ||
    reading.change !== "amend" ||
    reading.aim !== prior.aim ||
    reading.actor !== prior.actor ||
    reading.scope !== prior.scope ||
    (reading.approach && reading.approach !== prior.approach) ||
    reading.conditions?.length ||
    reading.terms.channel !== prior.terms.channel ||
    (["performer", "beneficiary", "place", "topic"] as const).some(
      (key) => reading.terms[key] && reading.terms[key] !== prior.terms?.[key],
    ) ||
    (reading.method && reading.method !== prior.method) ||
    (reading.limit && reading.limit !== prior.limit)
  )
    return false;
  const recipient = reading.terms.recipient;
  const [name, ...other] = sceneNames(input, cast.opponents, "opponents");
  return (
    !!name &&
    !other.length &&
    name === recipient &&
    name !== prior.listener &&
    sameClause(
      input.replace(/ (?:in (?:his|her|their) place|instead)(?:,? please)?[.!?]?$/i, ""),
      name,
    )
  );
}

// An affirmative request can be the whole instruction even when the
// reader supplied only the desired movement as its purpose.
function switchesToPersuasion(input: string, method: string | null) {
  const text = input.trim();
  if (
    /^(?:(?:i(?:['’]ll| will)?|please) )?(?:use |switch to |try )?persuasion(?: instead)?[.!]?$/i.test(
      text,
    )
  )
    return true;
  if (/(?:^|[.!?]\s+)(?:instead )?(?:i )?(?:just |please )?ask (?:[\w'-]+ ){1,4}to\b/i.test(text))
    return true;
  if (!method || !text.includes(method)) return false;
  const before = text.slice(0, text.indexOf(method));
  if (/\b(?:not|don't|don’t|never|without|avoid|instead of) (?:by )?$/i.test(before)) return false;
  return (
    /^(?:(?:i(?:['’]ll| will)?|please|instead|just) )?(?:persuade|convince|negotiate|talk|argue|challenge|ask|tell)\b/i.test(
      method.trim(),
    ) ||
    (/\bby $/i.test(before) && /^talking to\b/i.test(method.trim()))
  );
}

export function interpretTerms(
  input: string,
  cast: SceneCast,
  reading: ProposalReading,
  prior?: ScenePlan,
): ScenePlan | undefined {
  const edits = reading.conditions ?? [];
  const conditions = amendConditions(input, prior?.conditions ?? [], edits);
  if (!conditions) return;
  // A restriction can quote its own text or echo a verified part of the
  // active attempt. It cannot introduce a new target, method or permission.
  const restrictAttempt =
    prior?.terms &&
    !prior.blocked &&
    reading.change === "amend" &&
    ["attention", "delay"].includes(prior.terms.result) &&
    reading.terms.result === prior.terms.result &&
    conditions.onlyConditions &&
    edits.every((e) => e.operation === "add");
  if (
    restrictAttempt &&
    (reading.actor !== prior.actor ||
      reading.aim !== prior.aim ||
      (reading.approach && reading.approach !== prior.approach) ||
      reading.scope !== prior.scope ||
      (reading.method && reading.method !== prior.method) ||
      (reading.terms.channel !== "unspecified" && reading.terms.channel !== prior.terms?.channel))
  )
    return;
  if (!groundedReading(input, reading)) {
    // An amendment may repeat the exact same slot from the active draft.
    // It cannot borrow evidence from a different role, goal or past turn.
    if (
      !prior?.terms ||
      reading.change !== "amend" ||
      prior.terms.result !== reading.terms.result ||
      reading.actor !== prior.actor ||
      (!restrictAttempt &&
        !listenerEdit(input, cast, reading, prior) &&
        !["reaction", "observation", "bargain", "visibility", "information"].includes(
          prior.terms.result,
        ) &&
        !(
          ["attention", "delay"].includes(prior.terms.result) &&
          reading.aim === prior.aim &&
          !prior.blocked &&
          reading.terms.channel === prior.terms.channel &&
          !reading.terms.performer &&
          !prior.terms.performer &&
          (!reading.terms.beneficiary || reading.terms.beneficiary === prior.terms.beneficiary) &&
          (!reading.terms.place || reading.terms.place === prior.terms.place) &&
          !edits.length &&
          (!reading.approach || reading.approach === prior.approach)
        ))
    )
      return;
    const quoted = (s: string | null, original: string | undefined) =>
      s === null || s === original || (s.trim().length >= 2 && input.includes(s));
    if (
      !quoted(reading.purpose, prior.purpose) ||
      !quoted(reading.limit, prior.limit) ||
      !quoted(reading.method, prior.method)
    )
      return;
  }
  // Only an explicit reset clears prior restrictions. A different goal
  // can replace the proposed means without granting new permissions.
  const conditionOnly =
    conditions.onlyConditions &&
    prior?.terms &&
    reading.change === "amend" &&
    (reading.terms.result === prior.terms.result || reading.terms.result === "unclear");
  // Switching between a delay and a lure can preserve an implicit
  // listener. A different objective must not inherit that listener.
  const retactic =
    prior?.terms &&
    ["attention", "delay"].includes(prior.terms.result) &&
    ["attention", "delay"].includes(reading.terms.result) &&
    reading.actor === prior.actor &&
    !prior.terms.performer;
  const old = reading.change === "replace" && !retactic ? undefined : prior;
  // The subject of a question can change while its addressee stays
  // the same. A reference back to them still needs that addressee.
  const continuesQuestion =
    prior?.terms &&
    ["reaction", "observation", "information"].includes(prior.terms.result) &&
    !prior.terms.performer &&
    !prior.terms.beneficiary &&
    reading.terms.result === "information" &&
    (/\b(?:him|her|them|they|he|she)\b/i.test(input) ||
      (edits.some((e) => e.rule === "answer" && e.operation === "add") &&
        !reading.terms.recipient &&
        !sceneNames(input, cast.people, "people").length &&
        !sceneNames(input, cast.opponents, "opponents").length)) &&
    reading.scope !== "group";
  const terms = { ...reading.terms };
  if (conditionOnly && old?.terms) {
    // A quoted condition is not evidence for silently rebinding someone.
    // If the reader tried to change a role at the same time, ask again.
    for (const key of ["performer", "recipient", "beneficiary", "place"] as const)
      if (terms[key] && terms[key] !== old.terms[key]) return;
  }
  const takesOver =
    !conditionOnly &&
    reading.actor === "player" &&
    !terms.performer &&
    /\b(?:i(?:'ll|’ll| will| can| do| am)|let me|myself|i instead)\b/i.test(input);
  const wantsGroup =
    reading.scope === "group" &&
    !terms.recipient &&
    /\b(?:both|the pair|the two|all of them|everyone)\b/i.test(input);
  // "One guard" asks for a choice, never the first matching opponent.
  if (
    terms.recipient &&
    ["delay", "attention"].includes(terms.result) &&
    /^(?:(?:one|a|an|any) (?:single )?(?:guard|ganger|opponent|enemy|listener)|one of (?:the|our|those|these) (?:guards|gangers|opponents|enemies|listeners))$/i.test(
      terms.recipient,
    )
  ) {
    terms.recipient = null;
    if (old?.listener) return;
  }
  const roster = [...cast.people, ...cast.opponents];
  for (const key of ["performer", "recipient", "beneficiary", "place"] as const) {
    const value = terms[key];
    const priorName = (key === "recipient" && continuesQuestion ? prior : old)?.terms?.[key];
    if (!value) {
      if (!(key === "performer" && takesOver) && !(key === "recipient" && wantsGroup))
        terms[key] = priorName ?? null;
      continue;
    }
    if (priorName === value) continue;
    if (
      priorName &&
      /^(?:her|him|them|there|she|he|they|it)$/i.test(value) &&
      mentioned(input, value)
    ) {
      terms[key] = priorName;
      continue;
    }
    const names = key === "place" ? (cast.destinations ?? []) : roster;
    const choices =
      key === "place"
        ? names.filter((n) => mentioned(input, n))
        : [
            ...sceneNames(input, cast.people, "people"),
            ...sceneNames(input, cast.opponents, "opponents"),
          ];
    const exact = names.find((n) => n.toLowerCase() === value.toLowerCase());
    if (exact && choices.includes(exact)) {
      terms[key] = exact;
      continue;
    }
    if (!mentioned(input, value)) return;
    // A forecast may name a subset. Keep its entire span for the crew
    // reader so "Ren and somebody unknown" cannot silently become Ren.
    if (
      (key === "beneficiary" || key === "recipient") &&
      terms.result === "information" &&
      ["firstStop", "route"].includes(terms.topic ?? old?.terms?.topic ?? "")
    ) {
      const named = cast.people.filter(
        (name) => name.split(" ")[0]!.toLowerCase() === value.toLowerCase(),
      );
      if (named.length === 1 && choices.includes(named[0]!)) terms[key] = named[0]!;
      continue;
    }
    const alias = value.replace(/^the /i, "");
    // "the enforcer at Reception" is a grounded reference to one
    // opponent and one exit. Resolve identities within the span itself.
    const same =
      key === "place"
        ? choices.filter((n) => mentioned(n, alias) || mentioned(alias, n))
        : [
            ...sceneNames(alias, cast.people, "people"),
            ...sceneNames(alias, cast.opponents, "opponents"),
          ].filter((n) => choices.includes(n));
    // The people buying time helps need not be the listener. Preserve
    // a named group as the beneficiary, never collapse it to one person.
    if (same.length > 1) {
      if (
        key === "beneficiary" &&
        ["delay", "attention"].includes(terms.result) &&
        same.length === cast.people.length &&
        same.every((n) => cast.people.includes(n))
      )
        continue;
      return;
    }
    if (same.length === 1) terms[key] = same[0]!;
  }
  if (
    reading.scope === "group" &&
    terms.recipient &&
    /^(?:(?:the|both|all|all the) )?(?:guards|opponents|gangers|collectors|intruders|everyone|both|everybody)$/i.test(
      terms.recipient,
    )
  )
    terms.recipient = null;
  if (terms.result === "destination" && cast.relayTarget) terms.place = cast.relayTarget;
  // Keeping my distance is my side of a bargain. It doesn't require the
  // listener to leave. Still check the rest of the proposal for that demand.
  const request =
    terms.result === "bargain"
      ? input.replace(/\bI(?:['’]ll| will| can| promise to)? stay away\b/gi, "")
      : input;
  if ((terms.result === "delay" || terms.result === "bargain") && requiresAbsence(request))
    terms.result = "absence";
  const opened = conditions.lifted.some((c) => c.rule === "private");
  if (opened) terms.channel = "unspecified";
  else if (
    privateChannel(terms.result === "observation" ? input.replace(/\bquietly\b/gi, "") : input) ||
    conditions.active.some((c) => c.rule === "private")
  )
    terms.channel = "private";
  else if (terms.channel === "unspecified" && old?.terms) terms.channel = old.terms.channel;
  if (
    prior?.terms?.channel === "private" &&
    !opened &&
    terms.channel !== "private" &&
    !/\b(?:publicly|make it public|everyone can hear)\b/i.test(input)
  )
    terms.channel = "private";
  if (terms.result === "unclear" && old?.terms) terms.result = old.terms.result;
  // Scope and a privacy requirement survive. An old public cue is no
  // longer an active delivery channel on a silent observation.
  if (terms.result === "observation" && terms.channel === "public") terms.channel = "unspecified";
  if (!terms.topic && old?.terms?.result === terms.result) terms.topic = old.terms.topic;
  // Preserve unrelated clauses (including custody). Never carry the words
  // releasing a restriction forward as a fresh prohibition.
  const releases = edits.filter(
    (e) => e.operation === "lift" && conditions.lifted.some((c) => c.rule === e.rule),
  );
  const remainder = releases.reduce((text, e) => text.replace(e.quote, " "), input);
  // A standalone movement edit already supplies the complete constraint.
  // Keep one canonical quote so lifting it also removes the displayed limit.
  const movement =
    conditionOnly && edits.length === 1 && edits[0]?.rule === "stayHere"
      ? edits[0].quote
      : undefined;
  // A leading restriction can be the entire method of a silent study.
  // Don't absorb the subject into it when the rest is exactly the stated
  // purpose. Keep any further clauses or independently named limits intact.
  const preface =
    terms.result === "observation" &&
    !reading.limit &&
    remainder.match(/^(without [^,;.!?]+),\s*(?:I\s+)?([^,;.!?]+)[.!?]?$/i);
  const leadingLimit =
    preface &&
    ((preface[1] === reading.method && preface[2] === reading.purpose) ||
      edits.some(
        (e) => e.operation === "add" && e.rule === "noContact" && e.quote === preface[1],
      )) &&
    !statedLimit(preface[2]!)
      ? preface[1]
      : undefined;
  // A question following a timing condition can contain the exit.
  // Changing the exit leaves that timing condition intact.
  const routeQuestion =
    terms.result === "information" &&
    terms.topic === "firstStop" &&
    remainder.match(
      /^((?:before|after) [^,;.!?]+),\s*((?:where|which|who|how|would|can) [^,;.!?]+)[?]?$/i,
    );
  const timing = routeQuestion && !statedLimit(routeQuestion[2]!) ? routeQuestion[1] : undefined;
  const incoming =
    movement ??
    reading.limit ??
    separateRestriction(input).restriction ??
    leadingLimit ??
    timing ??
    statedLimit(remainder);
  const retired = [...conditions.lifted, ...conditions.replaced];
  const withdrewFee =
    conditions.lifted.some((c) => c.rule === "incentive" || c.rule === "payment") &&
    !conditions.active.some((c) => c.rule === "payment" || c.rule === "incentive");
  const limits = (prior?.limit?.split(" · ") ?? []).filter(
    (s) =>
      !(
        reading.motion &&
        prior?.motionQuote &&
        sameClause(s, prior.motionQuote) &&
        input.includes(reading.motion.quote)
      ) &&
      !retired.some((c) => sameClause(s, c.quote)) &&
      !(
        withdrewFee &&
        /^payable (?:if|when|once|after|on|at)\b(?!.*\b(?:and|but|without|unless)\b)/i.test(s)
      ),
  );
  if (
    incoming &&
    !edits.some((e) => e.operation === "lift" && sameClause(incoming, e.quote)) &&
    !retired.some((c) => sameClause(incoming, c.quote))
  )
    limits.push(incoming);
  const limit = [...new Set(limits)].join(" · ");
  const actor = terms.performer
    ? "other"
    : reading.actor === "unknown" && old
      ? old.actor
      : reading.actor;
  const listener =
    terms.recipient && cast.opponents.includes(terms.recipient) ? terms.recipient : undefined;
  const recipient =
    terms.recipient && cast.people.includes(terms.recipient) ? terms.recipient : undefined;
  const person = terms.beneficiary ?? recipient ?? terms.performer;
  const role = terms.beneficiary ? "beneficiary" : recipient ? "audience" : "performer";
  const subject = person && cast.people.includes(person) ? person : undefined;
  // The person the player wants to identify may be singular even though
  // the comparison explicitly covers a pair. Never widen an ambiguous pair.
  const comparePair =
    (terms.result === "observation" || terms.result === "reaction") &&
    terms.channel !== "private" &&
    !terms.recipient &&
    /\b(?:both|the two|these two) (?:intruders|collectors|guards|opponents|gangers|rivals|people opposing me)\b/i.test(
      input,
    );
  const individual = terms.channel === "private" || !!listener || !!recipient;
  const same = old?.terms?.result === terms.result;
  // Changing the requested response from approach to hold cannot
  // silently turn a performance into a negotiation. A replacement
  // tactic needs evidence of the new method in the current words.
  const continuingAct = retactic && old?.approach === "acting";
  const keepMethod = (same || retactic) && !retired.some((c) => old?.method?.includes(c.quote));
  const usePersuasion =
    continuingAct &&
    reading.approach === "persuasion" &&
    switchesToPersuasion(input, reading.method);
  const keepAct = keepMethod && continuingAct && reading.approach !== "acting" && !usePersuasion;
  const approach = keepAct
    ? old.approach
    : (reading.approach ?? (keepMethod ? old?.approach : undefined));
  const method = keepAct
    ? old.method
    : (reading.method ?? (keepMethod && !usePersuasion ? old?.method : undefined));
  const editsTermsOnly =
    same &&
    edits.length > 0 &&
    (conditionOnly || edits.some((e) => sameClause(e.quote, reading.purpose))) &&
    !retired.some(
      (c) =>
        old?.purpose.includes(c.quote) &&
        !conditions.active.some((active) => active.quote === c.quote),
    );
  const plan: ScenePlan = {
    aim:
      withdrewFee && old?.aim === "payment" && reading.aim === "payment" && terms.result === "delay"
        ? "pause"
        : conditionOnly && old && !withdrewFee
          ? old.aim
          : reading.aim,
    terms,
    ...(conditions.active.length && { conditions: conditions.active }),
    actor,
    scope:
      comparePair && cast.opponents.length === 2
        ? "group"
        : individual
          ? "individual"
          : reading.scope === "unknown" && old
            ? old.scope
            : reading.scope,
    purpose: editsTermsOnly && old ? old.purpose : reading.purpose,
    ...(method && { method }),
    ...(limit && { limit: limit.slice(0, 220) }),
    ...(approach && { approach }),
    ...(listener && { listener }),
    ...(subject && { participant: { name: subject, role } }),
    ...(terms.place && { destination: terms.place }),
    ...(terms.result === "visibility" && terms.beneficiary
      ? { perspective: "opponentToPeople" as const }
      : reading.perspective &&
        reading.perspective !== "unknown" && { perspective: reading.perspective }),
    ...(old?.relayMethod &&
      (same ||
        (old.terms?.result === "unclear" &&
          terms.result === "destination" &&
          reading.aim === "redirect" &&
          !reading.method &&
          terms.place)) && { relayMethod: old.relayMethod }),
    ...(same && old?.holdPosition !== undefined && { holdPosition: old.holdPosition }),
  };
  if (comparePair && cast.opponents.length !== 2)
    plan.blocked = "Which two people do you want to compare?";
  // Giving someone time describes the purpose of one diversion. Keep
  // every other command and every denial in the original instruction.
  const purpose =
    terms.result === "attention" && actor === "player" && terms.recipient
      ? input.replace(
          /\band give (?:the |my |our )?(?:crew|workers|mechanics|team|them|us) (?:some |a little |a )?(?:time|breather|head start)(?=[.!?,]|$)/gi,
          "",
        )
      : input;
  const instruction = readCreativePlan(purpose);
  // In an exchange of space the player's quoted promise to keep their
  // distance is itself a term. Leave every other refusal intact.
  const promise =
    terms.result === "bargain" &&
    actor === "player" &&
    reading.limit &&
    /^I (?:won['’]t|will not) (?:(?:come|move|step|get)(?: any)? (?:closer|nearer)|(?:close|narrow) the (?:gap|distance))[.!?,]?$/i.test(
      reading.limit,
    )
      ? reading.limit
      : undefined;
  // "I don't mind ..." expresses permission only inside a grounded
  // release. Keep every other denial, and check the entire original for
  // a second action even if a release quote overlaps it.
  // A grounded restriction on the player's own movement doesn't
  // negate their speech. Never erase a denial of another action.
  let stationary = input;
  if (conditions.active.some((c) => c.rule === "stayHere"))
    stationary = stationary.replace(
      /\bi (?:still )?(?:won['’]t|will not|do not|don['’]t|can['’]t|cannot) (?:(?:move|budge|walk|step)(?: anywhere| at all| an inch)?|leave (?:my|this) (?:spot|square|position)|change (?:my )?position)(?=[.!?,]|$)/gi,
      "I stay here",
    );
  // A prohibition on the addressed listener's travel is a positive
  // requirement for a pause. Preserve denials of the request itself and
  // never let the supplied quote suppress a second instruction.
  if (
    reading.motion?.effect === "hold" &&
    terms.result === "delay" &&
    actor === "player" &&
    !terms.performer &&
    terms.recipient !== "player" &&
    input.includes(reading.motion.quote)
  ) {
    stationary = stationary
      .replace(
        /\b(?:ask|tell|persuade|convince|want|need) ([^,;.!?]{1,50}?) not to (?:budge|move|take a step|come (?:any )?closer)\b/gi,
        (clause, who: string) =>
          /^(?:him|her|them|(?:a |one |the )?(?:single )?(?:guard|ganger|opponent|enemy|listener))$/i.test(
            who,
          ) ||
          (listener &&
            sceneNames(who, cast.opponents, "opponents").includes(listener) &&
            !readCreativePlan(who).denial)
            ? clause.replace(/not to .+$/i, "to stay put")
            : clause,
      )
      .replace(
        /\b(?:don['’]t|do not) let (?:him|her|them) (?:come|move|step|get) (?:any )?closer\b/gi,
        "keep the listener still",
      );
  }
  const consent = releases.reduce(
    (text, e) => text.replace(e.quote, e.quote.replace(/\b(?:don['’]?t|do not) mind\b/gi, "allow")),
    promise ? input.replace(promise, "I keep my distance ") : stationary,
  );
  if (
    instruction.multiple ||
    (instruction.denial &&
      (consent === input || readCreativePlan(consent).denial) &&
      [
        "redirect",
        "withdraw",
        "solidarity",
        "payment",
        "pause",
        "stall",
        "terms",
        "diversion",
      ].includes(plan.aim))
  )
    plan.blocked = "I’ve held off. Which single action do you want to preview?";
  if (limit.length > 220)
    plan.blocked =
      "There are more conditions than I can verify together. Which ones must this review keep?";
  if (
    (old?.terms?.result === "information" || old?.terms?.result === "reaction") &&
    (terms.result === "delay" || terms.result === "attention")
  )
    plan.blocked = "Are you still trying to get an answer, or do you want to occupy them instead?";
  if (terms.result === "unclear")
    plan.blocked = "What do you want to learn or change if that works?";
  const motion = reading.motion;
  if (
    motion &&
    !input.includes(motion.quote) &&
    !(
      reading.change === "amend" &&
      old?.listenerMotion === motion.effect &&
      old.motionQuote === motion.quote
    )
  )
    return;
  const revised = withListenerMotion(input, old, plan, motion?.effect);
  if (!revised.blocked && revised.listenerMotion) {
    const quote =
      motion?.quote ??
      (revised.listenerMotion === old?.listenerMotion ? old.motionQuote : undefined);
    if (quote) revised.motionQuote = quote;
  }
  return revised;
}
