import { inquiries, inquiryAim, statedLimit, separateRestriction } from "./sceneInquiry";
import { readCreativePlan, participantReply, reviewControl } from "./creativePlan";
import type { Approach } from "./intervention";

// What would be different if this worked? These are intentions, never
// commands. A room can understand a purpose even when it has no such effect.
export const intentions = [
  ...inquiries,
  "solidarity",
  "withdraw",
  "payment",
  "identify",
  "question",
  "reference",
  "shelter",
  "keepOpen",
  "hideInPlace",
  "observe",
  "screen",
  "escapeRoute",
  "record",
  "pause",
  "reassure",
  "lighting",
  "diversion",
  "redirect",
  "disguise",
  "unknown",
] as const;
export type Intention = (typeof intentions)[number];
export type SceneReading = {
  aim: Intention;
  actor: "player" | "other" | "unknown";
  scope: "group" | "individual" | "unknown";
  approach: Approach | null;
  purpose: string;
  method: string | null;
  limit: string | null;
  perspective?: "opponentToPeople" | "opponentToPlayer" | "playerToOpponents" | "unknown";
};
export type ScenePlan = {
  terms?: import("./proposal").ProposalTerms;
  conditions?: import("./conversation").Condition[];
  relayMethod?: "acting" | "basic_tech";
  aim: Intention;
  scope: SceneReading["scope"];
  actor: SceneReading["actor"];
  approach?: Approach;
  // A requirement from the player's wording, distinct from their selected
  // tactic and from stayHere (a restriction on the player's own movement).
  listenerMotion?: "hold" | "approach";
  motionQuote?: string;
  // Explicitly chosen in the preview. This is a player choice, never model output.
  holdPosition?: boolean;
  purpose: string;
  method?: string;
  limit?: string;
  listener?: string;
  destination?: string;
  perspective?: NonNullable<SceneReading["perspective"]>;
  participant?: {
    name: string;
    role: "performer" | "beneficiary" | "audience" | "unspecified";
  };
  blocked?: string;
};
// Read motion once, from the player's complete instruction. A method
// supplied in a later edit may say only "the other guard". Neither a delay
// nor attention by itself requires a change in position.
export function withListenerMotion(
  input: string,
  previous: ScenePlan | undefined,
  plan: ScenePlan,
  reported?: "hold" | "approach" | "free",
): ScenePlan {
  const result = plan.terms?.result;
  if (
    plan.blocked ||
    (result
      ? result !== "delay" && result !== "attention"
      : !["stall", "pause", "diversion"].includes(plan.aim))
  )
    return plan;
  // Ignore player movement clauses. A demand that both people stay put
  // still applies to the listener. Never treat drawing attention as travel.
  const clauses = input
    .split(/[.!?,]|\b(?:while|but|and|as long as)\b/i)
    .map((s) => s.trim())
    .filter(
      (s) =>
        !/\b(?:I|we)(?:['’]ll| will| must| need to| have to| can)? (?:hold|keep|maintain|freeze|pause|stay|wait|remain|stop|stand|step|walk|move|run|come)\b(?! (?:the|him|her|them)\b)/i.test(
          s,
        ),
    );
  // Detect a refused request from the same words as an affirmative
  // hold. Never offer the refused movement or revive the old approach.
  const holds = clauses.flatMap((clause) => {
    const match =
      /\b(?:hold|keep|maintain) (?:his |her |their |your )?(?:position|ground)\b/i.exec(clause) ??
      /\b(?:keep|hold) (?:the [\w -]+|him|her|them) (?:still|in place|where (?:he is|she is|they are))\b/i.exec(
        clause,
      ) ??
      /\bkeep(?:ing)? (?:both|his|her|their|your) feet (?:exactly )?where they are\b/i.exec(
        clause,
      ) ??
      /\b(?:freeze|pause|stay|wait|remain|stop|stand|hold) (?:(?:right|exactly|perfectly|completely) )?(?:put|still|in place|on the spot|where (?:he is|she is|they are|you are))\b/i.exec(
        clause,
      );
    if (!match) return [];
    const before = clause.slice(0, match.index);
    if (/\b(?:I(?:['’]m| am)|we(?:['’]re| are)) $/i.test(before)) return [];
    return [
      /\b(?:not to|don['’]t|do not|never) (?:(?:ask|tell) .{1,35}? to )?$/i.test(before)
        ? "refused"
        : "hold",
    ];
  });
  const hold = holds.includes("hold");
  // A restriction on closing the gap is never a request to close it.
  const approach = clauses.some(
    (clause) =>
      !/\b(?:not to|(?:don['’]t|do not) let (?:him|her|them)) (?:come|move|step|get) (?:any )?closer\b/i.test(
        clause,
      ) &&
      /\b(?:comes?|walks?|moves?|steps?|heads?|runs?|approach(?:es)?|draw|lure|bring|call)\b.{0,60}\b(?:(?:to|towards?) (?:me|us)|closer)\b/i.test(
        clause,
      ) &&
      !/\b(?:attention|eyes|focus|gaze)\b/i.test(clause),
  );
  const unresolved =
    !hold &&
    clauses.some((clause) =>
      /\b(?:stationary|motionless|rooted|without moving|on (?:his|her|their|your) (?:square|tile)|stay (?:there|here))\b/i.test(
        clause,
      ),
    );
  // A quote can narrow the preview. Never let the reader displace
  // a contrary instruction detected in the player's own words.
  if (
    holds.includes("refused") ||
    (hold && approach) ||
    (unresolved && !reported) ||
    (hold && reported && reported !== "hold") ||
    (approach && reported === "hold")
  )
    return { ...plan, blocked: "Should the listener stay in place or come toward you?" };
  if (reported === "free") {
    const { holdPosition: _selection, listenerMotion: _motion, ...rest } = plan;
    return rest;
  }
  const requested = reported ?? (hold ? "hold" : approach ? "approach" : undefined);
  if (requested && previous?.listenerMotion !== requested) {
    // A new explicit request supersedes an earlier button selection.
    const { holdPosition: _selection, ...rest } = plan;
    return { ...rest, listenerMotion: requested };
  }
  // Attention and delay describe the same attempt when the listener's
  // response is revised. Neither label releases a movement restriction.
  const sameAttempt =
    previous?.terms?.result === result ||
    previous?.listener !== plan.listener ||
    (previous?.actor === plan.actor &&
      (previous.terms?.result === "attention" || previous.terms?.result === "delay"));
  const motion = requested ?? (sameAttempt ? previous?.listenerMotion : undefined);
  return motion ? { ...plan, listenerMotion: motion } : plan;
}

export function sceneContextForReview(plan: ScenePlan) {
  const {
    blocked: _blocked,
    holdPosition: _selection,
    listenerMotion: _motion,
    motionQuote: _motionQuote,
    relayMethod: _relay,
    ...context
  } = plan;
  return context;
}
export type SceneCast = {
  people: string[];
  opponents: string[];
  destinations?: string[];
  relayTarget?: string | undefined;
};

const collective =
  /\b(both|all of (?:you|them)|whole (?:crew|group)|together|everyone|everybody|each other|same side|all the \w+|these two|as a group|the pair|the two of (?:you|them)|the lot of (?:you|them))\b/;
const commonCause =
  /\b(same side|common (?:enemy|ground|cause)|work together|join (?:me|us|forces)|team up|unite|solidarity|help (?:me|us) (?:expose|stop|bring down|take down)|against (?:their|your|the) (?:boss|employer|client)|turn on (?:their|your|the) (?:boss|employer|client)|allies|ally with|we're all in this)\b/;
const payment =
  /\b(bribe|payoff|pay (?:him|her|you|them|off)|(?:offer|float|split|give|gets?|pay|promise|cut .{1,14} in).{0,48}(?:\d{2,}|eddies|eurobucks|my fee|eb\b|my cut))\b/;
const leave =
  /\b(back off|bow out|withdraw|walk away|get them to walk out|go home|stand down|stand aside|sit (?:this|it) out|leave in peace|call (?:it|this) off|stop fighting|truce|lay down (?:your|their)|let's all leave)\b/;

// Only take priority over established orders when the direction of the
// request is clear. Keeping access open and blocking access are opposites.
export function sceneAim(input: string): Intention | undefined {
  const s = readCreativePlan(input).text;
  if (commonCause.test(s)) return "solidarity";
  if (
    payment.test(s) &&
    /\b(?:forget|ignore|silence|walk out|leave|stay quiet|keep quiet|look away)\b/.test(s)
  )
    return "payment";
  if (
    /\b(?:jingle|jingling|rattle|rattling)\b/.test(s) &&
    /\b(?:at the|like i|as if|follow|bait|attention|toward me)\b/.test(s) &&
    !/\b(?:pa|page|intercom|alarm|door|entrance)\b/.test(s)
  )
    return "diversion";
  // The intended endpoint matters more than the prop. A personal
  // diversion, a remote lure and a disguise have different consequences.
  if (
    /\b(?:follow(?:s|ing)? me|draw .{1,42} away from|lure .{1,32} (?:to me|away from))\b/.test(s) &&
    !/\b(?:staff entrance|reception|intercom|page|announcement|pa)\b/.test(s) &&
    /\b(?:bait|jingle|rattl\w*|let me draw|i draw|i lure)\b/.test(s)
  )
    return "diversion";
  if (
    /\b(?:disguise|camouflage|pass .{1,25} off as|mistake .{1,32} for|looks? like)\b/.test(s) &&
    /\b(?:drape|cover|sheet|paint|vehicle|car|ride|van|truck)\b/.test(s) &&
    !/\b(?:file|order|document|folder|paper|original)\b/.test(s)
  )
    return "disguise";
  // A role played to obtain a real answer is a method, not a request for delay.
  if (
    /\bwho(?:ever)? (?:hired|sent|employs|paid)\b/.test(s) &&
    /\b(?:ask|learn|name|tell|find out)\b/.test(s)
  )
    return "question";
  const inquiry = inquiryAim(s);
  if (inquiry && !/\b(?:ceasefire|truce|hold fire|walk away|stop fighting|lay down)\b/.test(s))
    return inquiry;
  if (
    payment.test(s) &&
    (leave.test(s) ||
      /\b(out of this|sit this one out|stays? out|no offer|look the other way|neutral|bribe)\b/.test(
        s,
      ))
  )
    return "payment";
  if (
    /\b(ceasefire|cease fire|time out|pause the fight|hold fire|truce)\b/.test(s) ||
    (leave.test(s) &&
      /\b(for .{0,20}(seconds?|minutes?)|hear .{1,30} out|until|while .+ speaks?)\b/.test(s))
  )
    return "pause";
  if (
    leave.test(s) &&
    (collective.test(s) ||
      /\b(ask|persuade|urge|convince|implore|plead|beg|appeal|tell|talk)\b/.test(s)) &&
    !/\bsurrender\b/.test(s)
  )
    return "withdraw";
  if (
    /\b(cover|shield|shelter|duck behind|hide behind|barricade)\b/.test(s) &&
    /\b(tip|tipping|wedge|flip|overturn|yank|drag|push|shift|slide|create|build|make|pull|turn over|knock over)\b/.test(
      s,
    )
  )
    return "screen";
  if (
    /\b(escape route|getaway|way out|floor plan|service plan|pick us up|ride out|evacuation route|unwatched exit)\b/.test(
      s,
    ) &&
    /\b(check|plan|find|look|search|phone|summon|order|arrange|call|searching|waiting|locate)\b/.test(
      s,
    )
  )
    return "escapeRoute";
  if (
    /\b(lights?|lighting|dark|darkness|bright)\b/.test(s) &&
    /\b(except|only|everywhere but|just the|keep .{1,32} bright)\b/.test(s)
  )
    return "lighting";
  if (
    /\b(recording|record|film|video|photograph|take a picture)\b/.test(s) &&
    /\b(faces?|proof|evidence|footage|camera|video)\b/.test(s)
  )
    return "record";
  if (
    /\b(reassure|calm|calming|panic|steady .{1,20} nerves|talk .{1,18} through)\b/.test(s) &&
    /\b(panic|privately|calm|calming|nerves|freeze|breathe|channel)\b/.test(s)
  )
    return "reassure";
  if (
    /\b(door(?:way)?|opening|exit|passage|gate|shutter)\b/.test(s) &&
    /\b(?:keep|stay|hold|wedge|prop|jam|lock|leave)\b.{0,38}\bopen\b|\b(?:prevent|stop|nobody|keep|can't|cannot|from|never|no one)\b.{0,40}\b(?:clos(?:e|ed|ing)|shut(?:ting)?|seal(?:ed|ing)?)\b/.test(
      s,
    )
  )
    return "keepOpen";
  if (
    /\b(?:who(?:ever)? (?:hired|sent|employs|paid)|name (?:their|your|the) (?:client|boss|employer)|(?:client|employer|boss)'s name|identity of .{0,20}(?:client|boss|employer))\b/.test(
      s,
    )
  )
    return "question";
  if (
    /\b(?:who (?:signed|authorized)|signatory|signature|authorization number|name (?:at|on|under)|read (?:it|the .{0,24}) aloud)\b/.test(
      s,
    ) &&
    /\b(?:tell me|read|learn|show me|see|stays?|without taking|say|find out|copy|zoom|picture|legible|photograph)\b/.test(
      s,
    ) &&
    !/\b(?:verify|challenge|fake|forge|pass me|handoff)\b/.test(s)
  )
    return "identify";
  if (
    /\b(?:speakerphone|on speaker|call|voice (?:message|note)|hear .{1,40} say|ring|phone)\b/.test(
      s,
    ) &&
    /\b(?:vouch|reference|trust|good for|back me up|credibility|reassure)\b/.test(s)
  )
    return "reference";
  if (
    /\b(?:duck|crouch|lower (?:herself|himself|themselves)|take shelter|stay down|get down|take cover|hide (?:her|him|them)self|get under)\b/.test(
      s,
    ) &&
    /\b(?:tell|signal|ask|want|keep|until|herself|himself|themselves|instruct|catching|gesture|signaling)\b/.test(
      s,
    )
  )
    return "shelter";
  if (
    /\b(?:hide|stash|tuck|slip|conceal|bury|stow)\b/.test(s) &&
    /\b(?:at (?:her|his|their|the) (?:own )?(?:desk|station|workstation)|in place|(?:in|into|inside|under) (?:the |a |that |this )?(?:[a-z-]+ ){0,3}(?:cabinet|drawer|locker|cupboard|safe)|under(?:neath)? (?:the |her |his |their )?(?:keyboard|monitor|mat|terminal)|stay[s]? (?:here|there|put)|nobody is taking)\b/.test(
      s,
    ) &&
    !/\b(?:me (?:the|a)|into my|to me|give me|hand me|carry it out|plain sleeve)\b/.test(s)
  )
    return "hideInPlace";
  if (
    /\b(?:mirrors?|reflections?|reflective|sightlines?|line of sight|peek|can i see|who (?:can see|sees|is watching)|can (?:they|he|she) see|which .{1,35} can (?:i|the .{1,20}) see|from (?:here|where i.m standing) (?:can|could|which|what|who)|in (?:the |their )?view|without (?:being seen|showing|him seeing|her seeing)|can (?:they|he|she) see me)\b/.test(
      s,
    ) &&
    /\b(?:observe|check|look|see|seeing|spot|peek|view|sightlines?|line of sight|watch .{1,32} in)\b/.test(
      s,
    ) &&
    !/\b(?:attack|move|shoot|fire|advance|run|distract|draw)\b/.test(s)
  )
    return "observe";
  if (
    collective.test(s) &&
    /\b(?:look(?:ing)? (?:at me|over here)|eyes on me|watch me|draw .{0,30}attention|distract)\b/.test(
      s,
    ) &&
    /\b(?:feign|perform|fake|pretend|playing|imitate|act|mime)\b/.test(s)
  )
    return "diversion";
  return;
}

function quoted(s: string, span: string | null) {
  return !!span && span.trim().length >= 2 && s.includes(span);
}
export function groundedReading(input: string, candidate: SceneReading): boolean {
  return (
    quoted(input, candidate.purpose) &&
    [candidate.method, candidate.limit].every((x) => x === null || quoted(input, x))
  );
}

// Names are supplied by the current field. Full names win over aliases.
// A missing, shared or absent name cannot silently select a different person.
export function sceneNames(text: string, names: readonly string[], side: "people" | "opponents") {
  const tokenize = (s: string) =>
    s
      .toLowerCase()
      .replace(/[^\p{L}\d]+/gu, " ")
      .trim();
  const line = " " + tokenize(text) + " ";
  const has = (s: string) => !!s && line.includes(" " + s + " ");
  const exact = names.filter((name) => has(tokenize(name)));
  const rest = exact.reduce((line, name) => line.replaceAll(" " + tokenize(name) + " ", " "), line);
  return names.filter((name) => {
    const full = tokenize(name);
    if (has(full)) return true;
    const tokens = full.split(" ");
    if (side === "people") return rest.includes(" " + tokens[0] + " ");
    if (/^ganger \d+$/.test(full) && rest.includes(" guard " + tokens[1] + " ")) return true;
    const last = tokens.at(-1)!;
    return tokens.length > 1 && !/\d/.test(last) && rest.includes(" " + last + " ");
  });
}
// A sightline belongs to two endpoints. Resolve names from the live roster,
// even when a model correctly identifies the direction of the question.
function sightPerspective(
  s: string,
  listeners: string[],
  people: string[],
  hint?: SceneReading["perspective"],
  previous?: ScenePlan["perspective"],
): NonNullable<SceneReading["perspective"]> {
  const thirdParty =
    people.length > 0 ||
    /\b(workers?|crew|staff|mechanics?|civilians?|bystanders?|people|anyone else|team|them|friends?|guests?|patrons?|courier|hostages?|employees?)\b/.test(
      s,
    );
  const theirView =
    /\b(?:can|could|does|do) (?!i\b|we\b).{1,42} (?:see|spot|watch|notice)\b|\b(?:their|his|her|\w+'s) (?:view|sightlines?|line of sight)\b|\b(?:they|he|she|(?!i\b|we\b)\w+) can (?:actually )?(?:see|spot)\b|\bwho (?:sees|can see|is watching)\b/.test(
      s,
    );
  if (theirView && /\b(?:see|spot|notice|watching) me\b/.test(s)) return "opponentToPlayer";
  if (theirView && thirdParty) return "opponentToPeople";
  if (/\b(can i see|my line of sight|my view|i can see|i can spot)\b/.test(s))
    return "playerToOpponents";
  if (hint && hint !== "unknown") return hint;
  if (previous) return previous;
  if (people.length && listeners.length) return "opponentToPeople";
  return "playerToOpponents";
}

export function reviewScenePlan(
  input: string,
  cast: SceneCast,
  suggested?: SceneReading,
  previous?: ScenePlan,
): ScenePlan | undefined {
  const p = readCreativePlan(input);
  const s = p.text;
  const control = reviewControl(s);
  const prior = control ? undefined : previous;
  if (control === "cancel")
    return {
      aim: "unknown",
      actor: "unknown",
      scope: "unknown",
      purpose: input,
      blocked: "Set aside. Nothing spent.",
    };
  const { speech, restriction } = separateRestriction(input);
  // Remove only an intended consequence with a third-party subject.
  // A first-person refusal or a second order still blocks a preview.
  const instruction = s.replace(
    /\bso (?:that )?(?:he|she|they|the [\p{L} -]{1,32}) (?:won't|can't|cannot|don't|doesn't) (?:see|spot|notice|recognize|follow|hear|find|know|suspect)\b/gu,
    "",
  );
  const address = readCreativePlan(speech).text;
  const requestedPause =
    prior?.aim === "pause" &&
    /\bgive .{1,32} (?:a |one )?(?:moment|minute|second|beat) to (?:talk|speak|explain)\b/.test(s);
  const destinations = cast.destinations?.filter((label) => s.includes(label.toLowerCase()));
  const remote =
    cast.relayTarget ||
    (destinations?.length &&
      /\b(?:draw|lure|send|go there|investigate|lead them|divert|fake|false|bogus|pretend|decoy|mislead|trick)\b/.test(
        s,
      ) &&
      /\b(?:pa|broadcast|speaker\w*|intercom|announcement|announce|page)\b/.test(s));
  const destinationEdit =
    prior?.aim === "redirect" &&
    destinations?.length === 1 &&
    s
      .replace(/^(?:make (?:it|that) |(?:send them )?to )?(?:the )?/, "")
      .replace(/(?: instead)?[.!]?$/, "") === destinations[0]!.toLowerCase();
  const freshAim = sceneAim(s);
  const revisingDeal =
    (!freshAim || freshAim === "stall") &&
    prior?.aim === "payment" &&
    /\b(?:the (?:money|hundred|payment|offer|deal|fee)|eddies|eurobucks|my cut|same (?:amount|price))\b/.test(
      s,
    );
  const local =
    remote || destinationEdit
      ? "redirect"
      : requestedPause
        ? "pause"
        : revisingDeal
          ? "payment"
          : freshAim;
  const hint =
    suggested && groundedReading(input, suggested) && (!local || suggested.aim === local)
      ? suggested
      : undefined;
  // A negative clause excludes someone, it never adds another listener.
  const narrowed = /^(?:actually,? )?(?:just|only) ([^.,;]+?)(?: should hear| alone|[.,;]|$)/.exec(
    s,
  );
  const selected = narrowed && sceneNames(narrowed[1]!, cast.opponents, "opponents");
  const slot = address
    .replace(
      /^(?:make|direct|address|extend) (?:that|the|my) (?:invitation|pitch|appeal|offer|question) to /,
      "",
    )
    .replace(/ alone[.!]?$/, "");
  const replacement =
    prior &&
    !local &&
    participantReply(
      slot,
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
          aliases: [name.split(" ").at(-1)!, name.replace(/^Ganger /, "Guard ")],
        })),
      ],
      { beneficiary: prior.participant?.name, listener: prior.listener },
    );
  if (prior && !local && !replacement && /\b(?:instead of|rather than)\b/.test(address))
    return {
      ...prior,
      blocked:
        "Which one person should change? Check the current selection or restore the previous review.",
    };
  const listeners = replacement
    ? replacement.role === "listener"
      ? [replacement.name]
      : []
    : selected?.length === 1
      ? selected
      : sceneNames(address, cast.opponents, "opponents");
  const people = replacement
    ? replacement.role === "beneficiary"
      ? [replacement.name]
      : []
    : sceneNames(s, cast.people, "people");
  const samePitch =
    /\b(?:same|as before|nothing else|change only|everything else|keep (?:that|the|my|our))\b/.test(
      s,
    );
  const adjust =
    samePitch &&
    people.length + listeners.length > 0 &&
    !/\b(?:attack|move|give|transfer|signal|broadcast|everyone|cancel|then|take|demand|claim|offer|hire)\b/.test(
      s,
    );
  const priorTerms =
    prior?.aim === "terms" &&
    /\b(?:condition|agreement|bargain|terms|before|after|until|in return)\b/.test(s);
  const priorInquiry =
    prior &&
    inquiries.some((a) => a === prior.aim) &&
    (adjust ||
      priorTerms ||
      /^(?:no[, ]+)?(?:just |only )?(?:privately|keep it private|from memory|no paperwork|no documents?|same condition|keep the condition|without .+|only after .+)[.!]?$/.test(
        s,
      ));
  // A name in a new sentence is insufficient evidence of a slot edit.
  // Keep simple replacements local. A new pretext or objective gets
  // a contextual reading even if it mentions the same people.
  const roleEdit =
    prior &&
    (replacement ||
      selected?.length === 1 ||
      adjust ||
      /^(?:both|everyone|everybody|the whole group)(?: instead)?[.!]?$/.test(slot));
  const continuing =
    prior &&
    !local &&
    roleEdit &&
    (!p.denial || selected?.length === 1 || replacement) &&
    !p.multiple &&
    !p.delegated &&
    (listeners.length || people.length || collective.test(address)) &&
    !/\b(?:new plan|forget|change of plan|drop|abandon|cancel|stop|else|other person|start over|actually i want|tell|shout|announce|ask|move|hand|call|hide|take|attack|shoot|watch|distract)\b/.test(
      s,
    );
  const amend = prior && (destinationEdit || continuing || (priorInquiry && !local));
  const aim = local ?? (amend && (!hint || hint.aim === "unknown") ? prior.aim : hint?.aim);
  const destination =
    aim === "redirect"
      ? (cast.relayTarget ??
        (destinations?.length === 1
          ? destinations[0]
          : !destinations?.length &&
              prior?.destination &&
              cast.destinations?.includes(prior.destination)
            ? prior.destination
            : undefined))
      : undefined;
  if (!aim) return;
  const old =
    prior &&
    (prior.aim === aim ||
      (["pause", "stall", "diversion"].includes(prior.aim) &&
        ["pause", "stall", "diversion"].includes(aim)))
      ? prior
      : undefined;
  // Looking for a tell "from their expressions alone" limits the
  // evidence. It doesn't narrow a comparison to a private listener.
  const comparing = ["observe", "leadership", "witnesses", "compare"].includes(aim);
  const individual =
    /\b(private|privately|just one|nobody else|one of (?:them|you|the guards))\b/.test(address) ||
    !!selected?.length ||
    (listeners.length === 1 &&
      /\b(?:only (?!if|once|after|when|until|for)|alone\b)/.test(
        address.replace(/\bleaves? [^.,!?]{1,42} alone\b/g, ""),
      ));
  const addressedAgain =
    prior &&
    ["pause", "solidarity", "withdraw"].includes(aim) &&
    ["pause", "solidarity", "withdraw"].includes(prior.aim) &&
    /\b(?:invite|ask|tell|persuade|urge) them\b/.test(address);
  const group =
    collective.test(address) &&
    !individual &&
    !["terms", "welfare", "routine", "access"].includes(aim);
  const ambiguous =
    (!comparing && aim !== "redirect" && listeners.length > 1 && !group) ||
    (individual && collective.test(address));
  const scope = individual
    ? "individual"
    : group
      ? "group"
      : listeners.length || /\bthe guy\b/.test(address)
        ? "individual"
        : (old?.scope ?? (addressedAgain ? prior.scope : undefined) ?? hint?.scope ?? "unknown");
  const keep = (value: string | undefined, live: string[]) =>
    value && live.includes(value) ? value : undefined;
  const listener =
    scope !== "group" &&
    listeners.length <= 1 &&
    (listeners.length === 1
      ? listeners[0]
      : keep(old?.listener ?? (addressedAgain ? prior.listener : undefined), cast.opponents));
  const participant =
    people.length === 1
      ? people[0]
      : !people.length
        ? keep(old?.participant?.name, cast.people)
        : undefined;
  const perspective =
    aim === "observe"
      ? sightPerspective(
          s,
          listeners,
          people,
          hint?.perspective,
          continuing ? prior.perspective : undefined,
        )
      : undefined;
  const self =
    /\b(?:let me|i(?:'ll| will| can| want to)?) (?:draw|distract|lure|arrange|offer|negotiate|broker|put|push|wedge|drag|move|pull|perform|act|pretend|try|jingle)\b/.test(
      s,
    );
  const delegate =
    p.delegated ||
    (aim === "redirect" &&
      people.length === 1 &&
      (s.startsWith(people[0]!.split(" ")[0]!.toLowerCase() + " ") ||
        /\b(?:want|like|ask|have|tell|get) (?:the )?(?:[\p{L}'-]+ ){1,2}(?:to )?(?:make|splice|record|deliver|perform)\b/u.test(
          s,
        ))) ||
    (aim === "redirect" &&
      /\b(?:ask|tell|have|get|order) (?:the )?(?:[\p{L}'-]+ ){1,2}(?:to )?(?:use|operate|page|broadcast|announce|play|send)\b/u.test(
        s,
      ));
  const actor =
    self && !delegate
      ? "player"
      : delegate ||
          aim === "shelter" ||
          aim === "reference" ||
          (["identify", "hideInPlace"].includes(aim) && people.length)
        ? "other"
        : amend
          ? prior.actor
          : (hint?.actor ?? (local ? "player" : "unknown"));
  // The same name can refer to a listener, the person being helped, or
  // someone the player asks to act. Avoid crediting them with the wrong role.
  const role = ["reference", "routine", "access", "welfare", "records", "compare"].includes(aim)
    ? "audience"
    : [
          "diversion",
          "stall",
          "terms",
          "pause",
          "screen",
          "payment",
          "reassure",
          "escapeRoute",
        ].includes(aim) && actor === "player"
      ? "beneficiary"
      : actor === "other" && ["identify", "hideInPlace", "shelter", "redirect"].includes(aim)
        ? "performer"
        : "unspecified";
  const performance =
    /\b(?:act(?:ing)?|jingle|jingling|rattle|rattling|impersonat\w*|voice|sound like|pretend\w*|fake|bluff\w*|mime|feign|performance|play the part|posing as|pose as)\b/.test(
      s,
    );
  const changedActor = old && actor !== old.actor;
  const approach =
    ["stall", "pause", "diversion"].includes(aim) && performance
      ? "acting"
      : (hint?.approach ?? (changedActor ? undefined : old?.approach));
  const method =
    hint?.method ??
    (performance && aim === "stall" && !amend
      ? input.slice(0, 220)
      : changedActor
        ? undefined
        : old?.method);
  const keepSelection =
    old?.aim === aim &&
    !changedActor &&
    !performance &&
    !hint?.approach &&
    old.holdPosition !== undefined;
  const standing = prior?.limit && separateRestriction(prior.limit).restriction;
  const timing = statedLimit(input) ?? hint?.limit;
  const limit =
    restriction ??
    (standing && timing && !standing.includes(timing)
      ? [standing, timing].join(" · ").slice(0, 220)
      : (timing ?? old?.limit ?? standing));
  // “Then let me…” and “…, then.” are conversational. Internal
  // sequencing and explicit commands still need their own decision.
  const orders = s.replace(/^then,? let me /, "").replace(/, then[.!]?$/, "");
  const stale =
    old &&
    ((!listeners.length && old.listener && !cast.opponents.includes(old.listener)) ||
      (!people.length && old.participant && !cast.people.includes(old.participant.name)));
  const blocked = stale
    ? "Someone from that plan is no longer here. Who should take their place?"
    : ambiguous
      ? "Should this reach one opponent or everyone in earshot?"
      : selected?.length === 1 &&
          continuing &&
          individual &&
          !p.multiple &&
          !p.condition &&
          !/\b(attack|shoot|then|roll|cancel|stop|move)\b/.test(s)
        ? undefined
        : /\b(?:don't|do not|won't|instead of (?:asking|telling|calling|trying)|not (?:asking|offering|paying|trying)|never (?:ask|make|offer|talk|call|address))\b/.test(
              instruction,
            ) ||
            ((p.condition ||
              (!replacement && readCreativePlan(instruction).denial) ||
              /\b(?:except|exclude|without|no one else)\b/.test(s)) &&
              (aim === "withdraw" || aim === "solidarity")) ||
            p.multiple ||
            /\b(?:then|roll|attack|shoot|end turn|automatically)\b/.test(orders)
          ? "I’ve held off. Which single part do you want to keep?"
          : aim === "redirect" &&
              (p.denial || p.condition || (destinations && destinations.length > 1))
            ? "Which single pickup and method should I preview?"
            : people.length > 1 && aim === "diversion"
              ? "Who needs the opening? Choose one person first."
              : undefined;
  return withListenerMotion(input, old, {
    aim,
    scope,
    actor,
    purpose: amend && prior.aim === aim ? prior.purpose : (hint?.purpose ?? input),
    ...(destination && { destination }),
    ...(perspective && { perspective }),
    ...(listener && { listener }),
    ...(participant && { participant: { name: participant, role } }),
    ...(approach && { approach }),
    ...(keepSelection && { holdPosition: old.holdPosition }),
    ...(method && { method }),
    ...(limit && { limit }),
    ...(blocked && { blocked }),
  });
}
