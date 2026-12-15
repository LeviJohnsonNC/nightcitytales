import { readCreativePlan } from "./creativePlan";
import type { Approach } from "./intervention";

// What would be different if this worked? These are intentions, never
// commands. A room can understand a purpose even when it has no such effect.
export const intentions = [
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
  aim: Intention;
  scope: SceneReading["scope"];
  actor: SceneReading["actor"];
  approach?: Approach;
  purpose: string;
  method?: string;
  limit?: string;
  listener?: string;
  perspective?: NonNullable<SceneReading["perspective"]>;
  participant?: {
    name: string;
    role: "performer" | "beneficiary" | "audience" | "unspecified";
  };
  blocked?: string;
};
export function sceneContextForReview(plan: ScenePlan) {
  const { blocked: _blocked, ...context } = plan;
  return context;
}
export type SceneCast = { people: string[]; opponents: string[] };

const collective =
  /\b(both|all of (?:you|them)|whole (?:crew|group)|together|everyone|everybody|each other|same side|all the \w+|these two|as a group|the pair)\b/;
const commonCause =
  /\b(same side|common (?:enemy|ground|cause)|work together|join (?:me|us|forces)|team up|unite|solidarity|help (?:me|us) (?:expose|stop|bring down|take down)|against (?:their|your|the) (?:boss|employer|client)|turn on (?:their|your|the) (?:boss|employer|client)|allies|ally with|we're all in this)\b/;
const payment =
  /\b(bribe|payoff|pay (?:him|her|you|them|off)|(?:offer|split|give|gets?|pay|promise|cut .{1,14} in).{0,48}(?:\d{2,}|eddies|eurobucks|my fee|eb\b|my cut))\b/;
const leave =
  /\b(back off|bow out|withdraw|walk away|go home|stand down|stand aside|sit (?:this|it) out|leave in peace|call (?:it|this) off|stop fighting|truce|lay down (?:your|their)|let's all leave)\b/;

// Only take priority over established orders when the direction of the
// request is clear. Keeping access open and blocking access are opposites.
export function sceneAim(input: string): Intention | undefined {
  const s = readCreativePlan(input).text;
  if (commonCause.test(s)) return "solidarity";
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
    /\b(tip|tipping|flip|overturn|yank|drag|push|shift|slide|create|build|make|pull|turn over|knock over)\b/.test(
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
    /\b(?:at (?:her|his|their|the) (?:own )?(?:desk|station|workstation)|in place|under(?:neath)? (?:the |her |his |their )?(?:keyboard|monitor|mat|terminal)|stay[s]? (?:here|there|put)|nobody is taking)\b/.test(
      s,
    ) &&
    !/\b(?:me (?:the|a)|into my|to me|give me|hand me|carry it out|plain sleeve)\b/.test(s)
  )
    return "hideInPlace";
  if (
    /\b(?:mirrors?|reflections?|reflective|sightlines?|line of sight|peek|can i see|can (?:they|he|she) see|which .{1,35} can (?:i|the .{1,20}) see|from (?:here|where i.m standing) (?:can|could|which|what|who)|in (?:the |their )?view|without (?:being seen|showing|him seeing|her seeing)|can (?:they|he|she) see me)\b/.test(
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
  prior?: ScenePlan,
): ScenePlan | undefined {
  const p = readCreativePlan(input);
  const s = p.text;
  const local = sceneAim(s);
  const hint =
    suggested && groundedReading(input, suggested) && (!local || suggested.aim === local)
      ? suggested
      : undefined;
  // A negative clause excludes someone, it never adds another listener.
  const narrowed = /^(?:actually,? )?(?:just|only) ([^.,;]+?)(?: should hear| alone|[.,;]|$)/.exec(
    s,
  );
  const selected = narrowed && sceneNames(narrowed[1]!, cast.opponents, "opponents");
  const listeners = selected?.length === 1 ? selected : sceneNames(s, cast.opponents, "opponents");
  const people = sceneNames(s, cast.people, "people");
  const continuing =
    prior &&
    !local &&
    (!p.denial || selected?.length === 1) &&
    !p.multiple &&
    !p.delegated &&
    (listeners.length || people.length || collective.test(s)) &&
    !/\b(?:new plan|forget|change of plan|drop|abandon|cancel|stop|instead of|else|other person|start over|actually i want|tell|shout|announce|ask|move|hand|call|hide|take|attack|shoot|watch|distract)\b/.test(
      s,
    );
  const aim = local ?? (continuing && (!hint || hint.aim === "unknown") ? prior.aim : hint?.aim);
  if (!aim) return;
  const old =
    prior?.aim === aim && !/\b(new plan|start over|forget|cancel|change of plan)\b/.test(s)
      ? prior
      : undefined;
  const individual = /\b(private|privately|just one|alone|only|nobody else|one of)\b/.test(s);
  const group = collective.test(s) && !individual;
  const ambiguous =
    (aim !== "observe" && listeners.length > 1 && !group) || (individual && collective.test(s));
  const scope = individual
    ? "individual"
    : group
      ? "group"
      : listeners.length || /\b(?:private|only|alone|just one|the guy|one of)\b/.test(s)
        ? "individual"
        : (old?.scope ?? hint?.scope ?? "unknown");
  const keep = (value: string | undefined, live: string[]) =>
    value && live.includes(value) ? value : undefined;
  const listener =
    scope !== "group" &&
    (listeners.length === 1 ? listeners[0] : keep(old?.listener, cast.opponents));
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
  const actor =
    p.delegated ||
    aim === "shelter" ||
    aim === "reference" ||
    (["identify", "hideInPlace"].includes(aim) && people.length)
      ? "other"
      : continuing
        ? prior.actor
        : (hint?.actor ?? (local ? "player" : "unknown"));
  // The same name can refer to a listener, the person being helped, or
  // someone the player asks to act. Avoid crediting them with the wrong role.
  const role =
    aim === "reference"
      ? "audience"
      : ["diversion", "screen", "payment", "reassure", "escapeRoute"].includes(aim) &&
          actor === "player"
        ? "beneficiary"
        : actor === "other" && ["identify", "hideInPlace", "shelter"].includes(aim)
          ? "performer"
          : "unspecified";
  const approach = aim === "diversion" && local ? "acting" : (hint?.approach ?? old?.approach);
  const method = hint?.method ?? old?.method;
  const limit = hint?.limit ?? old?.limit;
  const blocked = ambiguous
    ? "Should this reach one opponent or everyone in earshot?"
    : selected?.length === 1 &&
        continuing &&
        individual &&
        !p.multiple &&
        !p.condition &&
        !/\b(attack|shoot|then|roll|cancel|stop|move)\b/.test(s)
      ? undefined
      : /\b(?:cancel|forget it|never mind|don't|do not|won't|instead of (?:asking|telling|calling|trying)|not (?:asking|offering|paying|trying)|never (?:ask|make|offer|talk|call|address))\b/.test(
            s,
          ) ||
          ((p.condition || p.denial || /\b(?:except|exclude|without|no one else)\b/.test(s)) &&
            (aim === "withdraw" || aim === "solidarity")) ||
          p.multiple ||
          /\b(?:then|roll|attack|shoot|end turn|automatically)\b/.test(s)
        ? "I’ve held off. Which single part do you want to keep?"
        : people.length > 1 && aim === "diversion"
          ? "Who needs the opening? Choose one person first."
          : undefined;
  return {
    aim,
    scope,
    actor,
    purpose: continuing ? prior.purpose : (hint?.purpose ?? input),
    ...(perspective && { perspective }),
    ...(listener && { listener }),
    ...(participant && { participant: { name: participant, role } }),
    ...(approach && { approach }),
    ...(method && { method }),
    ...(limit && { limit }),
    ...(blocked && { blocked }),
  };
}
