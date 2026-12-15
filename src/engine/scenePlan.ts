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
  participant?: {
    name: string;
    role: "performer" | "beneficiary" | "audience" | "unspecified";
  };
  blocked?: string;
};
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
  if (collective.test(s) && leave.test(s) && !/\bsurrender\b/.test(s)) return "withdraw";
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
    /\b(?:who (?:signed|authorized)|signatory|signature|name (?:at|on|under)|read (?:it|the .{0,24}) aloud)\b/.test(
      s,
    ) &&
    /\b(?:tell me|read|learn|show me|see|stays?|without taking|say|find out)\b/.test(s) &&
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
    /\b(?:duck|crouch|take shelter|stay down|get down|take cover|hide (?:her|him|them)self|get under)\b/.test(
      s,
    ) &&
    /\b(?:tell|signal|ask|want|keep|until|herself|himself|themselves|instruct)\b/.test(s)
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
    /\b(?:mirror|reflection|reflective|sightline|line of sight|peek|without (?:being seen|showing|him seeing|her seeing)|can (?:they|he|she) see me)\b/.test(
      s,
    ) &&
    /\b(?:watch|observe|check|look|see|seeing|spot|peek|view|sightline|line of sight)\b/.test(s) &&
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
  const listeners = sceneNames(s, cast.opponents, "opponents");
  const people = sceneNames(s, cast.people, "people");
  const continuing =
    prior &&
    !local &&
    !p.denial &&
    !p.multiple &&
    !p.delegated &&
    (listeners.length || people.length || collective.test(s)) &&
    !/\b(?:new plan|forget|change of plan|drop|abandon|cancel|stop|instead of|else|other person|start over|actually i want|tell|shout|announce|ask|move|hand|call|hide|take|attack|shoot|watch|distract)\b/.test(
      s,
    );
  const aim = local ?? (continuing ? prior.aim : hint?.aim);
  if (!aim) return;
  const old = prior?.aim === aim ? prior : undefined;
  const individual = /\b(private|privately|just one|alone|only|nobody else|one of)\b/.test(s);
  const group = collective.test(s) && !individual;
  const ambiguous = (listeners.length > 1 && !group) || (individual && collective.test(s));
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
      : aim === "diversion" && actor === "player"
        ? "beneficiary"
        : actor === "other" && ["identify", "hideInPlace", "shelter"].includes(aim)
          ? "performer"
          : "unspecified";
  const approach = aim === "diversion" && local ? "acting" : (hint?.approach ?? old?.approach);
  const method = hint?.method ?? (continuing && old?.method);
  const limit = hint?.limit ?? old?.limit;
  const blocked = ambiguous
    ? "Should this reach one opponent or everyone in earshot?"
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
    ...(listener && { listener }),
    ...(participant && { participant: { name: participant, role } }),
    ...(approach && { approach }),
    ...(method && { method }),
    ...(limit && { limit }),
    ...(blocked && { blocked }),
  };
}
