/** One different, possible approach after a miss. A way changes how a
 * character can tackle a particular problem. It cannot open a closed room,
 * skip a condition, lower the author's DV or grant the next step for free. */
import { readyForCheck, type Ready } from "../homeRoom/ready";
import { holds, stepsHere, type StoryNow, type Standing } from "./storyNow";
import type { StoryMove } from "./storyMoves";
import type { Story, StoryStep } from "./storyTypes";

export type Means = {
  role?: string;
  carried: readonly string[];
  installed: readonly string[];
  companion?: string;
  wirehead?: string;
  ready?: Ready | null;
};

export const METHODS = [
  "press",
  "research",
  "picks",
  "tool",
  "partner",
  "distance",
  "scan",
  "medical",
  "record",
  "rig",
  "pair",
  "market",
  "motor",
  "tactical",
  "network",
  "perform",
  "company",
  "badge",
  "reconstruct",
  "neighbors",
] as const;
export type Method = (typeof METHODS)[number];
type Action = { via: Method; reason: string; words: string; skill: string };
export type Approach = Action & { risk: string };
type Route = NonNullable<StoryStep["another"]>[number];

/** Test equipment and company here, both before proposing the check and
 * before saving it. The job supplies the specific plan for this room. */
function option({ via, plan }: Route, m: Means): Action | undefined {
  const act = (skill: string, basis: string, lens = "") => ({
    via,
    skill,
    reason: [basis, plan.label].filter(Boolean).join(" "),
    words: plan.words
      .replace("{lens}", lens)
      .replace("{partner}", () => m.wirehead ?? m.companion ?? "my partner"),
  });
  switch (via) {
    case "scan":
      if (m.carried.includes("techscanner") || m.installed.includes("cyberarm_techscanner"))
        return act("electronics_security_tech", "Techscanner in reach.");
      break;
    case "medical":
      if (m.role === "medtech") return act("paramedic", "You’re a Medtech.");
      if (m.carried.includes("medscanner") || m.installed.includes("cyberarm_medscanner"))
        return act("first_aid", "Medscanner in reach.");
      break;
    case "record":
      if (m.carried.includes("video_camera") || m.carried.includes("agent"))
        return act("photography_film", "You have a camera.");
      break;
    case "rig":
      if (m.role === "tech") return act("basic_tech", "You’re a Tech.");
      if (m.carried.includes("techtool") || m.carried.includes("tech_bag"))
        return act("basic_tech", "You brought tools.");
      break;
    case "pair":
      if (m.companion) return act("perception", `${m.companion} is with you.`);
      break;
    case "market":
      if (m.role === "fixer") return act("streetwise", "You’re a Fixer.");
      break;
    case "motor":
      if (m.role === "nomad") return act("land_vehicle_tech", "You’re a Nomad.");
      break;
    case "tactical":
      if (m.role === "solo") return act("tactics", "You’re a Solo.");
      break;
    case "network":
      if (m.role === "netrunner") return act("electronics_security_tech", "You’re a Netrunner.");
      break;
    case "perform":
      if (m.role === "rockerboy") return act("acting", "You’re a Rockerboy.");
      break;
    case "company":
      if (m.role === "exec") return act("business", "You’re an Exec.");
      break;
    case "badge":
      if (m.role === "lawman") return act("criminology", "You’re a Lawman.");
      break;
    case "reconstruct":
      return act("deduction", "");
    case "neighbors":
      return act("conversation", "");
    case "press":
      if (m.role === "media") return act("conversation", "You’re a Media.");
      break;
    case "research":
      if (readyForCheck(m.ready, "library_search"))
        return act("library_search", m.ready!.label + ".");
      break;
    case "picks":
      if (m.carried.includes("lock_picking_set"))
        return act("pick_lock", "Lock Picking Set ready.");
      break;
    case "tool":
      if (m.installed.includes("tool_hand")) return act("basic_tech", "Tool Hand installed.");
      break;
    case "partner":
      if (m.wirehead) return act("basic_tech", `${m.wirehead} knows locks.`);
      break;
    case "distance": {
      const lens = m.installed.includes("teleoptics")
        ? "TeleOptics"
        : m.carried.includes("binoculars")
          ? "binoculars"
          : null;
      if (lens) return act("perception", `You have ${lens}.`, lens);
      break;
    }
  }
  return undefined;
}

/** On the first try these stay private. Log a tool or a contact already used
 * so that repeating the very same action cannot bring the step back. */
export function usingMethod(input: string, options: readonly Approach[]) {
  const normal = (s: string) => s.trim().toLowerCase().replaceAll("’", "'").replace(/\s+/g, " ");
  const words = normal(input);
  const exact = options.find((a) => normal(a.words) === words);
  if (exact) return exact;
  if (
    !words ||
    /\b(?:without|never|won't|don't|not|can't|couldn't|wouldn't|shouldn't|what if|maybe|instead of|rather than|or)\b|[?]/.test(
      words,
    )
  )
    return;
  return options.find((a) => {
    switch (a.via) {
      case "scan":
        return /\b(?:tech ?scanner|diagnostic scan)\b/.test(words);
      case "medical":
        return /\b(?:med ?scanner|medtech|triage|clinical exam)\b/.test(words);
      case "record":
        return /\b(?:photo(?:graph)?s?|camera|film|slow motion|frame by frame|record (?:it|the|a))\b/.test(
          words,
        );
      case "rig":
        return /\b(?:tech ?tool|tech bag|my tools|rewire|bypass|jumper|rig (?:a|the))\b/.test(
          words,
        );
      case "pair":
        return /\b(?:my partner|split up|two of us|together|second pair of eyes)\b/.test(words);
      case "market":
        return /\b(?:my buyers|my suppliers|fixer|price check|night market)\b/.test(words);
      case "motor":
        return /\b(?:axle|engine|odometer|motor pool|tire tracks|nomad)\b/.test(words);
      case "tactical":
        return /\b(?:angles? of fire|lines? of fire|crossfire|kill zone|firing position|tactics)\b/.test(
          words,
        );
      case "network":
        return /\b(?:packet|cache|handshake|netrunner|device log|network trace)\b/.test(words);
      case "perform":
        return /\b(?:act (?:out|like)|in character|audition|improvise|rehearse)\b/.test(words);
      case "company":
        return /\b(?:purchase orders?|procurement|invoices?|accounting|corporate)\b/.test(words);
      case "badge":
        return /\b(?:chain of custody|case file|incident report|evidence log|police procedure)\b/.test(
          words,
        );
      case "reconstruct":
        return /\b(?:reconstruct|retrace|recreate|work backwards|piece together|walk it back)\b/.test(
          words,
        );
      case "neighbors":
        return /\b(?:ask around|canvass|talk to the neighbors|ask the regulars)\b/.test(words);
      case "press":
        return /\b(?:off the record|tip line|protect (?:a|my|the) source|keep .{1,20}out of print|anonymous tip)\b/.test(
          words,
        );
      case "research":
        return /\b(?:archiv\w*|my (?:notes|research)|cross[- ]reference)\b/.test(words);
      case "picks":
        return /\b(?:pick (?:the |this |that |its )?lock|lock ?picks?|picking set|feel .{0,14}pins)\b/.test(
          words,
        );
      case "tool":
        return /\b(?:drill|tool hand|rivets)\b/.test(words);
      case "partner":
        return /\b(?:hinges|hold the latch|my partner|wirehead)\b/.test(words);
      case "distance":
        return /\b(?:binoculars|teleoptics|long lens|zoom|magnification)\b/.test(words);
    }
  });
}

export function availableMethods(step: StoryStep, m: Means, now?: StoryNow): Approach[] {
  return (step.another ?? []).flatMap((route) => {
    if (route.needs && (!now || !holds(route.needs, now))) return [];
    const act = option(route, m);
    return act ? [{ ...act, risk: route.risk }] : [];
  });
}

export const missedWith = (step: StoryStep, via: string | undefined) =>
  step.another?.find((a) => a.via === via) ?? step.miss;

/** Look behind just today's lockout. Every other condition, physical
 * location, interruption, opponent and previous success still applies. */
export function secondTries(
  story: Story,
  moves: readonly StoryMove[],
  now: StoryNow,
  at: Standing,
  means: Means,
) {
  if (!now.shut.size || now.over) return [];
  const today = (moves[0]?.day ?? 0) + now.day;
  return stepsHere(story, { ...now, shut: new Set() }, at).flatMap((step) => {
    if (
      !step.another ||
      !now.shut.has(step.id) ||
      step.final ||
      step.ends ||
      !step.roll ||
      !("dv" in step.roll)
    )
      return [];
    const tried = moves.filter((m) => m.day === today && m.missed?.includes(step.id));
    if (tried.length !== 1) return [];
    const methods = availableMethods(step, means, now).filter((a) => a.via !== tried[0]?.via);
    return methods.length ? [{ step, methods }] : [];
  });
}
