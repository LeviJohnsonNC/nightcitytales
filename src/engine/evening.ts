/** One short, ordinary Life exchange. This never creates a Job. A challenge or
 * an attack can end in an escalation, which the server commits with the turn.
 * Every candidate is simulated on a copy before the server asks for a voice.
 * A blocked condition invalidates the whole preview, including earlier costs. */
import { advanceClock, TIME_COSTS } from "./clock";
import type { EveningPerson, EveningVenue } from "./eveningVenue";

import { eveningCues, observeEvening } from "./eveningPerception";
import {
  availableOffers,
  physicalOffer,
  cooperate,
  describeOffer,
  handleObject,
  localName,
  nextMoment,
  type Cooperation,
  type Moment,
} from "./eveningInteractions";
import {
  answerTerms,
  copyTension,
  openTerms,
  presentIn,
  tensionAt,
  walkTension,
  type Tension,
} from "./eveningTension";

export const eveningKinds = [
  "walk",
  "look",
  "wait",
  "speak",
  "quote",
  "order",
  "offer",
  "consume",
  "pastime",
  "notice",
  "recall",
  "farewell",
  "request",
  "accept",
  "decline",
  "inspect",
  "gesture",
  "show",
  "shape",
  "place",
  "challenge",
  "attack",
] as const;
/** Only the pilot reads these. The ordinary reader never offers them. */
export const pilotKinds: readonly string[] = ["challenge", "attack"];
export type EveningStep = {
  kind: (typeof eveningKinds)[number];
  // The active, player-authored delivery. Never infer this from prior prose.
  manner?: string | null | undefined;
  // One-based index of an earlier, perceivable cue in this proposal.
  requires?: number | null | undefined;
  focus?: string;
  sense?: "any" | "sight" | "sound" | "privacy";
  task?: Cooperation["task"] | "none";
  detail?: string;
  delivery?: "quoted" | "direct" | "reported" | "none";
  otherwise?: string;
  person: string;
  area: string;
  item: string;
  quantity: number;
  // -1 means no ceiling. Never project this field into a witnessed event.
  ceiling: number;
  quiet: boolean;
  words: string;
};
export type Attempt = {
  purpose: string;
  subject: string;
  method: string;
  conditions: string[];
  remaining: string;
};
export type EveningPlan = {
  attempt?: Attempt | undefined;
  mode: "act" | "consider" | "clarify" | "outside" | "drop";
  question: string;
  steps: EveningStep[];
};
export type Exchange = {
  to: string;
  heard: string[];
  words: string;
  answer: string;
  manner?: string | undefined;
};
export type Performance = { sense: "sight" | "sound"; detail: string };
export type Perception = Performance & { by: string; audience: string[] };
// A listener's knowledge and permission to discuss it are distinct. Even
// a direct witness can't repeat an act in front of a new audience.
export function sharedPerceptions(events: Perception[], audience: string[]) {
  return events
    .filter((e) => audience.length && audience.every((id) => e.audience.includes(id)))
    .map(({ by, sense, detail }) => ({ by, sense, detail }));
}
function perception(people: EveningPerson[], by: string, performance: Performance): Perception {
  return {
    ...performance,
    by,
    audience: people
      .filter(
        (p) =>
          p.name === by ||
          (performance.sense === "sound" ? p.canHear !== false : p.canSee !== false),
      )
      .map((p) => p.id),
  };
}
// Only a harmless, completed experience can be clarified in retrospect.
// Old saves remain readable, but never confer that authority by implication.
export type EveningRow = {
  perceptions?: Perception[] | undefined;
  experience?: { day: number; area: string } | undefined;
  action: string;
  attempt?: Attempt | undefined;
  reply: string;
  minutes: number;
  cost: number;
};
export type EveningMemory = {
  v: 1;
  moment?: Moment | undefined;
  tension?: Tension | undefined;
  day: number;
  area: string;
  held: string[];
  history: EveningRow[];
  witnesses: Exchange[];
};

export type EveningSnapshot = {
  location: string;
  day: number;
  minute: number;
  cash: number;
  seq: number;
  revision: number;
  seed?: string;
};
export function beginEvening(
  venue: EveningVenue,
  day: number,
  prior?: EveningMemory,
): EveningMemory {
  if (prior && prior.day === day) return prior;
  // A new day starts a new visit. Served food and drinks are local portions.
  return {
    v: 1,
    day,
    area: venue.start,
    held: [],
    moment: {
      objects: [],
      rulings: prior?.moment?.rulings.filter((r) => r.key.startsWith("label|")) ?? [],
    },
    history: prior?.history ?? [],
    witnesses: prior?.witnesses ?? [],
    ...(prior?.tension && { tension: prior.tension }),
  };
}
export function eveningRoom(venue: EveningVenue, area: string) {
  const room = venue.areas.find((x) => x.id === area);
  if (!room) throw Error("This part of the venue has changed.");
  const people = venue.people.filter((x) => x.area === room.id);
  return { room, people };
}
// The speaker may remember a private conversation. Never put it into a
// generation that will be heard by somebody outside that exchange.
export function witnessesFor(memory: EveningMemory, audience: string[]) {
  const heard = memory.witnesses.filter((e) => audience.every((id) => e.heard.includes(id)));
  return heard
    .filter((_, i) => i < 2 || i >= heard.length - 6)
    .map(({ to, words, answer, manner }) => ({ to, words, answer, ...(manner && { manner }) }));
}

export type Speech = {
  speaker: EveningPerson;
  audience: string[];
  quiet: boolean;
  words: string;
  manner?: string;
  instruction: string;
  perceived?: ReturnType<typeof sharedPerceptions>;
  decided?: string;
  closeUp?: string;
  closing?: boolean;
  /** They pushed back at whoever they are talking to, knowing what was said. */
  challenge?: boolean;
  /** The player's own description of it, when they gave no line to speak. */
  act?: boolean;
  visible: string[];
};
export type Experience = {
  index: number;
  area: string;
  kind: "notice" | "pastime" | "gesture" | "recall";
  detail: string;
  sense: string;
  minutes: number;
  partner: string;
  evidence: string;
};
export type Prepared = {
  perceptions: Perception[];
  observedAt: Record<number, string>;
  experiences: Experience[];
  ok: true;
  lines: string[];
  preview: string[];
  prices: string[];
  moment: Moment;
  visible: { to: string; line: string }[];
  minutes: number;
  cost: number;
  approval: boolean;
  /** Money or a portion changes hands. The text itself may authorize it. */
  spend: boolean;
  /** The pilot's working copy. Saved only with the turn that changed it. */
  tension?: Tension | undefined;
  escalation?: { by: "player" | "them" } | undefined;
  speech: Speech | null;
  area: string;
  held: string[];
};
export type Ruling = Prepared | { ok: false; reason: string };
function block(reason: string): Ruling {
  return { ok: false, reason };
}
const pieces = (n: number, name: string) => (n === 1 ? name : n + " × " + name);
function roomName(v: EveningVenue, area: string) {
  return eveningRoom(v, area).room.name;
}

export function prepareEvening(
  v: EveningVenue,
  s: EveningSnapshot,
  m: EveningMemory,
  plan: EveningPlan,
  enhanced = false,
): Ruling {
  if (v.location !== s.location || m.day !== s.day)
    return block("The scene has changed. Take another look.");
  if (plan.mode === "outside" && !plan.question && plan.attempt?.remaining)
    return block("Still unresolved · " + plan.attempt.remaining);
  if (plan.mode === "drop") return block("Dropped. Nothing has been said or spent.");
  if (!plan.steps.length || plan.mode === "clarify" || plan.mode === "outside")
    return block(plan.question || "Which part do you want to try first?");
  const ceiling = Math.min(
    Infinity,
    ...plan.steps.filter((s) => s.kind === "order" && s.ceiling >= 0).map((s) => s.ceiling),
  );
  const moment = nextMoment(m.moment);
  const result: Prepared = {
    moment,
    perceptions: [],
    observedAt: {},
    experiences: [],
    visible: [],
    ok: true,
    lines: [],
    preview: [],
    prices: [],
    minutes: 0,
    cost: 0,
    approval: false,
    spend: false,
    ...(enhanced && m.tension && { tension: copyTension(m.tension) }),
    speech: null,
    area: m.area,
    held: [...m.held],
  };
  const def = result.tension ? tensionAt(v.location) : null;
  // The other party to the terms on the table, or to a possible fight.
  const rival = def && result.tension && presentIn(result.tension) ? def.person.id : null;
  let quoteWithin: boolean | undefined;
  // Only positive, authored sensory observations may supply a later report.
  // General surveys (including privacy) can succeed with a negative answer.
  const facts = new Map<number, { line: string; focus: string }>();
  for (const [index, step] of plan.steps.entries()) {
    const seen = step.requires == null ? undefined : facts.get(step.requires);
    // A scoped report can use only a literal part of its own earlier
    // observation. A missing or mismatched topic cannot broaden disclosure.
    const report =
      seen && step.focus && seen.focus === step.focus
        ? v.areas.flatMap((a) => a.cues ?? []).find((c) => c.id === seen.focus)?.report
        : undefined;
    const fact = step.focus
      ? report && seen?.line.includes(report.excerpt)
        ? report.excerpt
        : undefined
      : seen?.line;
    if (
      step.requires != null &&
      (!fact ||
        step.kind !== "speak" ||
        (report && step.words !== "{observation}") ||
        step.words.split("{observation}").length !== 2 ||
        step.otherwise)
    )
      return block("I can’t verify that observation for the message. Nothing was said or spent.");
    if (enhanced && step.words.includes("{observation}") && !fact)
      return block("What should I check before saying that?");
    if (
      step.manner &&
      ((!(enhanced && step.kind === "order") &&
        !["speak", "request", "farewell", "accept", "decline", "walk", "challenge"].includes(
          step.kind,
        )) ||
        (step.kind !== "walk" && !step.words))
    )
      return block("Which part gets that delivery? Nothing has changed.");
    if (result.escalation) return block("The fight comes first. What else can wait?");
    if (
      result.speech &&
      step.kind !== "look" &&
      !(result.speech.closing && ["walk", "notice", "pastime", "gesture"].includes(step.kind))
    )
      return block(
        "Give them a chance to answer first. Which part do you want to do before they speak?",
      );
    const { room, people } = eveningRoom(v, result.area);
    const responding = step.kind === "accept" || step.kind === "decline";
    const terms = responding && def ? openTerms(def, result.tension) : null;
    const answering = terms && (step.person ? step.person === rival : !moment.offer);
    const person = v.people.find(
      (p) =>
        p.id === (step.person || (answering ? rival : responding && moment.offer?.person) || ""),
    );
    const watching = step.kind === "look" || step.kind === "wait";
    const target = v.areas.find((a) => a.id === step.area);
    const item = v.menu.find((i) => i.id === step.item);
    const { kind, words, quantity: n } = step;
    if (kind !== "wait" && kind !== "pastime" && kind !== "order" && kind !== "quote" && n !== 1)
      return block("How many did you mean? Nothing has changed.");
    if (
      !Number.isSafeInteger(n) ||
      n < 1 ||
      !Number.isSafeInteger(step.ceiling) ||
      step.ceiling < -1
    )
      return block("How much did you mean?");
    const confronting = kind === "challenge" || kind === "attack";
    const needPerson =
      kind === "speak" || kind === "offer" || kind === "request" || confronting || responding;
    if ((needPerson || !!step.person) && !person)
      return block(
        "Who do you mean? Here you can see " +
          (people.map((p) => p.name).join(", ") || "no one") +
          ".",
      );
    if (!watching && kind !== "walk" && person && person.area !== room.id)
      return block(
        person.name +
          " is in " +
          roomName(v, person.area) +
          ". You’re still in " +
          room.name +
          ". Go over there?",
      );
    if (!watching && kind !== "walk" && step.area && step.area !== room.id)
      return block(
        "From " +
          room.name +
          " you can get to " +
          room.exits.map((a) => roomName(v, a)).join(" or ") +
          ". Do you want to move first?",
      );
    const speak = (speaker: EveningPerson, said: string, instruction: string) => {
      const quiet = step.quiet || (responding && !!moment.offer?.quiet);
      const silent = (responding && !said) || (kind === "challenge" && !words.trim());
      const act = kind === "challenge";
      if (silent ? speaker.canSee === false : speaker.canHear === false)
        return block(
          speaker.name +
            (silent ? " can’t see the gesture." : " can’t hear from here.") +
            " Nothing agreed.",
        );
      const others = people.filter(
        (p) =>
          p.id !== speaker.id &&
          (silent ? p.canSee !== false : p.canHear !== false && (!quiet || p.hearsQuiet !== false)),
      );
      if (quiet && (!room.private || others.length)) {
        const quieter = v.areas.find((a) => a.private);
        const risk = others.length
          ? others.map((p) => p.name).join(", ") + " could hear you."
          : "The room is open to passersby.";
        return block(
          speaker.name +
            " is in " +
            room.name +
            ". " +
            risk +
            " Nothing said." +
            (quieter ? " " + quieter.name + " is quieter." : ""),
        );
      }
      const audience = [speaker.id, ...others.map((p) => p.id)];
      result.speech = {
        speaker,
        audience,
        quiet,
        words: fact ? said.replace("{observation}", () => fact) : said,
        ...(step.manner && { manner: step.manner }),
        ...(enhanced && { perceived: sharedPerceptions(result.perceptions, audience) }),
        instruction,
        ...(act && { challenge: true, act: silent }),
        visible: result.visible.filter((x) => !x.to || x.to === speaker.id).map((x) => x.line),
      };
      result.preview.push(
        "To " +
          speaker.name +
          (quiet ? " privately" : "") +
          (step.manner ? " · " + step.manner : "") +
          (fact
            ? " · only after observing step " + step.requires + (report ? " · " + report.topic : "")
            : "") +
          (act
            ? " · " + said
            : silent
              ? " · silently"
              : " · “" + (fact ? said.replace("{observation}", "[what you observe]") : said) + "”"),
      );
      if (others.length)
        result.preview.push(
          (silent ? "Also in sight · " : "Also within earshot · ") +
            others.map((p) => p.name).join(", ") +
            ".",
        );
      result.approval ||= quiet || !!fact || !!step.manner;
      // An order is already timed by the one service receipt.
      if (kind === "order") {
        delete moment.conversation;
        return null;
      }
      // Charge the start of a short exchange. A new audience, elapsed
      // activity or leaving the room ends the exchange. Bound the free replies.
      const last = moment.conversation;
      const continuation =
        last &&
        last.person === speaker.id &&
        last.through === s.minute + result.minutes &&
        last.lines < TIME_COSTS.conversation / TIME_COSTS.quick &&
        last.audience.join("/") === audience.join("/");
      // Ordinary mode keeps the original public-audience review even on
      // a free follow-up. Only a V2 exchange can reuse specific consent.
      // A nod may have been seen without being heard.
      // Handing over a portion, a visible challenge and an answer to terms are
      // done in front of whoever is already in view. The words are the player's.
      result.approval ||=
        others.length > 0 &&
        !(enhanced && (kind === "offer" || act || answering)) &&
        (!enhanced || kind !== "speak" || !continuation || silent || !last.audible);
      if (!continuation) result.minutes += TIME_COSTS.quick;
      moment.conversation = {
        person: speaker.id,
        audience,
        through: s.minute + result.minutes,
        audible: !silent && !quiet,
        lines: continuation ? last.lines + 1 : 1,
      };
      return null;
    };
    switch (kind) {
      case "walk": {
        const destination = target?.id ?? person?.area;
        if (
          !destination ||
          !v.areas.some((a) => a.id === destination) ||
          (step.area && step.area !== destination) ||
          (person && person.area !== destination)
        )
          return block("Where next? You’re in " + room.name + ".");
        if (destination === room.id) {
          result.lines.push("You’re already in " + room.name + ".");
          break;
        }
        if (!room.exits.includes(destination))
          return block(
            "No direct connection between " +
              room.name +
              " and " +
              roomName(v, destination) +
              ". The way leads to " +
              room.exits.map((a) => roomName(v, a)).join(" or ") +
              ".",
          );
        const next = eveningRoom(v, destination);
        result.visible = [];
        result.area = destination;
        if (moment.offer) result.lines.push("You leave the offer behind.");
        delete moment.offer;
        delete moment.conversation;
        delete moment.partner;
        result.minutes += TIME_COSTS.quick;
        if (step.manner) {
          result.approval = true;
          result.lines.push("On the way · " + step.manner + ".");
        }
        result.lines.push("You reach " + next.room.name + ". " + next.room.description);
        if (def && result.tension) {
          const seen = walkTension(def, result.tension, destination);
          if (seen) result.lines.push(seen);
        }
        break;
      }
      case "look":
      case "wait": {
        const timed = kind === "wait";
        if (timed && n > TIME_COSTS.evening) return block("How long do you want to stay here?");
        if (step.focus || step.sense === "sound" || step.sense === "privacy" || !timed || person) {
          const observation = observeEvening(v, room.id, {
            area: step.area,
            person: step.person,
            focus: step.focus ?? "",
            sense: step.sense ?? "any",
          });
          // A missing dependency link from the reader cannot license a
          // downstream effect. Independent senses can still be checked.
          if (!observation.ok && plan.steps.slice(index + 1).some((x) => x.kind !== "look"))
            return block(
              "I can’t verify that observation before the next step. Nothing has changed.",
            );
          // An obstructed view is an answer. Don't lose a second sense
          // that can reach the same subject. No time charged for a glance.
          if (
            observation.ok &&
            step.focus &&
            step.sense !== "privacy" &&
            eveningCues(v, room.id).some((c) => c.id === step.focus)
          )
            facts.set(index + 1, { line: observation.line, focus: step.focus });
          for (const cue of enhanced ? (room.cues ?? []) : [])
            if (
              observation.ok &&
              observation.line.includes(cue.evidence) &&
              !result.tension?.noticed.includes(cue.id)
            )
              result.tension?.noticed.push(cue.id);
          result.lines.push(observation.line);
        } else result.lines.push("You wait in " + room.name + ".");
        if (timed) {
          result.minutes += n;
          result.approval ||= n > TIME_COSTS.quick;
        }
        break;
      }
      case "notice":
      case "recall":
      case "gesture":
      case "pastime": {
        if (!step.detail?.trim()) return block("What do you want to do here?");
        const tasting =
          enhanced && kind === "gesture" && step.item && item && result.held.includes(item.id);
        if (
          (step.item && !tasting) ||
          words ||
          step.sense === "privacy" ||
          (step.task && step.task !== "none")
        )
          return block("Which part are you trying to do yourself? Nothing has changed.");
        const previous = m.history.at(-1);
        if (
          kind === "recall" &&
          (plan.steps.length !== 1 ||
            person ||
            step.focus ||
            previous?.experience?.day !== s.day ||
            previous.experience.area !== room.id ||
            previous.cost ||
            plan.attempt?.remaining)
        )
          return block("I can’t change what happened. What would you like to try here now?");
        const minutes = kind === "pastime" ? n : 0;
        if (minutes > TIME_COSTS.evening) return block("How long do you want to stay here?");
        result.minutes += minutes;
        result.approval ||= minutes > TIME_COSTS.quick;
        const heard = step.sense === "sound";
        const directed = kind === "gesture" || kind === "pastime";
        const reached =
          directed && person && (heard ? person.canHear !== false : person.canSee !== false);
        const partner = reached && person?.id === moment.partner ? (person?.name ?? "") : "";
        // A local impression can never turn a failed sightline into evidence.
        const cue = step.focus
          ? observeEvening(v, room.id, {
              area: "",
              person: kind === "notice" ? step.person : "",
              focus: step.focus,
              sense: step.sense ?? "any",
            })
          : null;
        if (cue && !cue.ok) return block(cue.line + " Nothing changed.");
        if (directed && person && !reached) {
          // The attempt still happened. The engine knows nobody received it.
          result.lines.push(
            "“" +
              step.detail +
              "” · " +
              person.name +
              (heard ? " can’t hear you here." : " isn’t looking your way."),
          );
          break;
        }
        result.experiences.push({
          index: result.lines.length,
          area: room.id,
          kind,
          detail: step.detail,
          sense: step.sense ?? "any",
          minutes,
          partner,
          evidence: cue?.line ?? "",
        });
        // Local fallback for supplied readings, or a concurrent conversation.
        // Never turn a bystander into a volunteer.
        result.lines.push(
          "“" +
            step.detail +
            "” · " +
            (partner ? partner + " follows your lead, then gives you a turn. " : "") +
            (cue?.line ?? room.description),
        );
        if (directed && person && reached && enhanced) {
          const event = perception(people, "Player", {
            sense: heard ? "sound" : "sight",
            detail: step.detail,
          });
          if (
            step.quiet &&
            ((heard && !room.private) || event.audience.some((id) => id !== person.id))
          )
            return block("Someone else could notice that. Nothing has changed.");
          result.perceptions.push(event);
          result.observedAt[index] =
            (heard ? "Heard by " : "Seen by ") +
            people
              .filter((p) => event.audience.includes(p.id))
              .map((p) => p.name)
              .join(", ");
          result.approval ||= event.audience.length > 1;
        } else if (directed && person && reached)
          result.visible.push({
            to: person.id,
            line: heard ? "The player makes a sound." : "The player gestures.",
          });
        break;
      }
      case "shape":
      case "place":
      case "show":
      case "inspect": {
        const props = v.areas.flatMap((a) => a.props ?? []);
        const candidates = props.filter((p) =>
          step.item
            ? p.id === step.item
            : step.detail && p.name.toLowerCase().includes(step.detail.toLowerCase()),
        );
        const prop = candidates[0];
        if (!prop || candidates.length !== 1) return block("Which local object do you mean?");
        const object = moment.objects.find(
          (o) => o.id === prop.id && (o.where === "hand" || o.area === room.id),
        );
        if (!object) return block("You don't have the " + prop.name + " here.");
        const name = localName(prop, object);
        if (kind === "inspect") {
          result.lines.push(
            name +
              " · " +
              (object.where === "hand"
                ? "in your hand"
                : object.where === "surface"
                  ? "on the surface here"
                  : "inside " + room.containers?.find((c) => c.id === object.container)?.name) +
              "." +
              (object.where === "hand" && prop.closeUp ? " " + prop.closeUp : ""),
          );
        } else if (kind === "show") {
          if (object.where !== "hand" || !person)
            return block("You need it in hand and someone to show it to.");
          result.lines.push(
            person.name +
              (person.canSee === false ? " can’t see it." : " gets a look at the " + name + ".") +
              " You keep it in hand.",
          );
          if (person.canSee !== false)
            result.visible.push({ to: person.id, line: "Shown the " + name + "." });
        } else {
          const effect = handleObject(moment, room, { ...step, item: prop.id }, prop, person);
          if (!effect.ok) return block(effect.line);
          result.lines.push(effect.line);
          result.visible.push({ to: person?.id ?? "", line: effect.line });
          result.approval ||= kind === "place";
        }
        break;
      }
      case "request":
      case "accept":
      case "decline": {
        if (!person) return block("Who are you asking?");
        if (answering) {
          const accept = kind === "accept";
          if (terms.cost + result.cost > s.cash)
            return block(terms.label + " · " + terms.cost + " eb. You can’t cover that.");
          const blocked = speak(person, words, "Terms");
          if (blocked) return blocked;
          const answer = answerTerms(def!, result.tension!, accept, result.speech!.audience);
          result.preview.push(
            (accept ? "Accept · " : "Refuse · ") +
              terms.label +
              (answer.cost ? " · " + answer.cost + " eb" : ""),
          );
          result.cost += answer.cost;
          result.approval ||= answer.cost > 0;
          result.speech!.decided = answer.line;
          if (answer.sends && answer.sends !== result.area) {
            result.area = answer.sends;
            delete moment.conversation;
            delete moment.offer;
          }
          break;
        }
        const pending = moment.offer;
        if (
          responding &&
          (!pending ||
            pending.person !== person.id ||
            (step.item && step.item !== pending.item) ||
            (step.focus && step.focus !== pending.focus) ||
            (step.detail && step.detail !== pending.detail) ||
            (step.task && step.task !== "none" && step.task !== pending.task))
        )
          return block("There’s no matching offer here.");
        if (!responding && (!step.task || step.task === "none" || !words.trim()))
          return block("What would you like them to do?");
        const request: Cooperation = responding
          ? pending!
          : {
              person: person.id,
              area: room.id,
              item: step.item,
              task: step.task as Cooperation["task"],
              focus: step.focus ?? "",
              detail: step.detail ?? "",
              quiet: step.quiet,
            };
        if (
          !responding &&
          request.task === "check" &&
          (!request.detail || !words.toLowerCase().includes(request.detail.toLowerCase()))
        )
          return block("Which name do you want them to check? Nothing said.");
        if (responding && physicalOffer(request) && !witnessedOffer(v, m))
          return block("That offer is no longer open. Ask them again.");
        const blocked = speak(person, words, "Local decision");
        if (blocked) return blocked;
        if (
          responding &&
          pending?.source &&
          result.speech!.audience.some((id) => !pending.source!.heard.includes(id))
        )
          return block("Someone new is here. Check with them again before responding.");
        delete moment.offer;
        if (kind === "decline") {
          if (physicalOffer(request)) {
            result.preview.push("Decline · " + describeOffer(v, request));
            result.approval = true;
          }
          result.speech!.decided = person.name + " lets the matter drop.";
          break;
        }
        const decision = cooperate(moment, s, room, person, request, responding);
        if (!decision.ok) return block(decision.line);
        if (decision.offer) moment.offer = decision.offer;
        if (responding) {
          result.preview.push("Accept the offer · " + describeOffer(v, request));
          result.approval ||= physicalOffer(request);
          if (request.task === "view" && decision.performed) {
            // Fine details are for the viewer. Others can witness the exchange.
            result.speech!.closeUp = decision.performed;
          }
        }
        result.speech!.decided = decision.line;
        break;
      }
      case "challenge":
      case "attack": {
        if (!enhanced || !person) return block("Who are you squaring up to?");
        const how = step.detail?.trim();
        if (kind === "attack") {
          // Only somebody the engine can put on a battlefield. Naming anyone
          // else says so plainly and changes nothing.
          if (person.id !== rival)
            return block(
              "There’s no fight to be had with " + person.name + " here. Nothing has happened.",
            );
          if (!how) return block("What are you going to do to them?");
          result.escalation = { by: "player" };
          result.tension!.drew = "player";
          result.lines.push(def!.attacked);
          break;
        }
        if (!words.trim() && !how) return block("How do you push back?");
        const blocked = speak(
          person,
          words.trim() || how!,
          "They are pushing back at you. Decide what you do about it.",
        );
        if (blocked) return blocked;
        if (moment.offer?.person !== person.id) delete moment.offer;
        break;
      }
      case "farewell": {
        if (!person || !words.trim() || /[?？]/u.test(words) || step.otherwise)
          return block("Are you waiting for a reply before going on?");
        const blocked = speak(person, words, "No reply requested.");
        if (blocked) return blocked;
        result.speech!.closing = true;
        result.speech!.decided = "No reply requested.";
        result.lines.push(
          (step.manner ? step.manner + " · " : "") +
            "You say to " +
            person.name +
            ", “" +
            words +
            "”",
        );
        break;
      }
      case "speak": {
        if (step.otherwise && quoteWithin === undefined)
          return block("Which price should I check first?");
        const said = quoteWithin === false ? step.otherwise : words;
        if (!said?.trim() || !person) return block("What would you like to say?");
        const blocked = speak(
          person,
          said,
          "Answer in character. Offer listed help only for a relevant need. Only the player can accept. No future obligations.",
        );
        if (blocked) return blocked;
        if (moment.offer?.person !== person.id && !physicalOffer(moment.offer)) delete moment.offer;
        break;
      }
      case "quote":
      case "order": {
        const server = v.people.find((p) => p.id === item?.server);
        const menu = v.menu.map((i) => i.name + " " + i.price + " eb").join(" · ");
        if (!item || !server) {
          if (kind === "quote" && !step.item) {
            result.lines.push("On offer · " + menu + ".");
            break;
          }
          return block("No price for that here. On offer · " + menu + ". Nothing ordered.");
        }
        if (person && person.id !== server.id)
          return block(server.name + " handles those orders. Ask them?");
        if (server.area !== room.id)
          return block(
            server.name + " serves that in " + roomName(v, server.area) + ". Go there first?",
          );
        const lots = Math.ceil(n / (item.units ?? 1));
        if (kind === "order" && (item.units ?? 1) !== 1)
          return block("Only whole single servings can be ordered here.");
        const amount = lots * item.price;
        if (!Number.isSafeInteger(amount)) return block("How many portions?");
        const bill = pieces(n, item.name) + " · " + amount + " eb";
        if (kind === "quote") {
          quoteWithin = step.ceiling < 0 || amount <= step.ceiling;
          result.prices.push(
            bill +
              (step.ceiling >= 0 ? (quoteWithin ? " within your limit" : " over your limit") : ""),
          );
          result.lines.push(
            server.name +
              " quotes " +
              bill +
              ". " +
              item.description +
              ((item.units ?? 1) > 1 ? " " + lots + " whole pack(s) of " + item.units + "." : "") +
              (step.ceiling >= 0
                ? quoteWithin
                  ? " Within your limit."
                  : " Over your limit."
                : "") +
              (amount > s.cash ? " You can’t cover it." : " You can cover it.") +
              " No order placed.",
          );
          break;
        }
        result.cost += amount;
        if (result.cost > ceiling) return block(bill + ". Over your limit. Nothing ordered.");
        if (result.cost > s.cash) return block(bill + ". You can’t cover that. Nothing ordered.");
        if (n + result.held.length > 12)
          return block("There’s no room to carry that order here. Try a smaller round.");
        result.held.push(...Array<string>(n).fill(item.id));
        result.minutes += TIME_COSTS.quick;
        result.spend = true;
        const served = server.name + " serves you " + bill + ".";
        if (enhanced && words) {
          if (!words.trim() || step.otherwise || /[?？]/u.test(words))
            return block("Do you want to ask first or place the order?");
          const stopped = speak(server, words, "Order");
          if (stopped) return stopped;
          // Save the paid service as the answer, without generating another
          // decision, billing again, or putting the private limit in speech.
          result.speech!.closing = true;
          result.speech!.decided = served;
          result.lines.push(
            "You" + (step.manner ? " · " + step.manner : "") + " · “" + words + "”",
          );
        }
        result.lines.push(served);
        break;
      }
      case "offer":
      case "consume": {
        if (!item || !result.held.includes(item.id) || n !== 1)
          return block("You need one matching portion on hand. Nothing handed over or consumed.");
        if (kind === "consume") {
          result.held.splice(result.held.indexOf(item.id), 1);
          result.minutes += TIME_COSTS.quick;
          result.approval = true;
          result.lines.push("You finish your " + item.name + ".");
          break;
        }
        if (!person) return block("Who is the offer for?");
        const accepts = person.likes.includes(item.id) && !person.dislikes.includes(item.id);
        const blocked = speak(
          person,
          "I’d like to offer you " + item.name + ".",
          accepts ? "Accept the offer." : "Decline the offer.",
        );
        if (blocked) return blocked;
        result.spend = true;
        result.speech!.decided = accepts ? "Thanks. I’ll take it." : "No thanks. Keep it.";
        if (accepts) result.held.splice(result.held.indexOf(item.id), 1);
        result.lines.push(
          person.name + (accepts ? " takes the " : " passes on the ") + item.name + ".",
        );
        break;
      }
    }
  }
  if (plan.attempt?.remaining) {
    result.approval = true;
    result.lines.push("Still unresolved · " + plan.attempt.remaining);
  }
  if (result.minutes > TIME_COSTS.quick && plan.steps.length > 1) {
    if (plan.steps.every((x) => ["walk", "order", "offer"].includes(x.kind))) result.spend = true;
    else result.approval = true;
  }
  if (!enhanced && result.spend) result.approval = true;
  if (result.speech === null && result.minutes > 0) delete moment.conversation;
  if (advanceClock({ day: s.day, minute: s.minute }, result.minutes).day !== s.day)
    return block("That would take you into tomorrow. Return to Life to cross midnight.");
  return result;
}

// An NPC may make a small expressive sound or gesture. The engine supplies
// the performer and actual audience. Never widen a private exchange.
export function respondWithPerformance(v: EveningVenue, r: Prepared, act: Performance) {
  const speech = r.speech;
  if (!speech || speech.decided || speech.quiet) return false;
  const event = perception(eveningRoom(v, speech.speaker.area).people, speech.speaker.name, act);
  if (!event.audience.every((id) => speech.audience.includes(id))) return false;
  r.perceptions.push(event);
  r.lines.push(speech.speaker.name + " · " + act.detail);
  return true;
}

export function finishEvening(
  memory: EveningMemory,
  r: Prepared,
  action: string,
  answer: string,
  attempt?: Attempt,
) {
  const speech = r.speech;
  if (speech && !answer.trim()) throw Error("The speaker has not replied.");
  const lines = [...r.lines];
  const witnesses = [...memory.witnesses];
  if (speech) {
    if (speech.challenge && !speech.act) lines.push("You · “" + speech.words + "”");
    if (!speech.closing && speech.manner)
      lines.push("You · " + speech.manner + " · “" + speech.words + "”");
    if (!speech.closing)
      lines.push(
        speech.decided && answer.startsWith(speech.speaker.name)
          ? answer
          : speech.speaker.name + " · “" + answer + "”",
      );
    if (speech.closeUp) lines.push(speech.closeUp);
    witnesses.push({
      to: speech.speaker.id,
      heard: speech.audience,
      words: speech.words,
      answer,
      ...(speech.manner && { manner: speech.manner }),
    });
    const offer = r.moment.offer;
    if (offer && physicalOffer(offer) && offer !== memory.moment?.offer) {
      r.moment.offer = { ...offer, source: { answer, heard: speech.audience } };
    }
  }
  const simple =
    !speech &&
    !r.cost &&
    !attempt?.remaining &&
    r.experiences.length > 0 &&
    r.experiences.length === 1 &&
    r.lines.length === 1 &&
    r.experiences[0]!.kind !== "recall";
  const row = {
    ...(r.perceptions.length && { perceptions: r.perceptions }),
    ...(simple ? { experience: { day: memory.day, area: r.area } } : {}),
    action,
    ...(attempt ? { attempt } : {}),
    reply: lines.join(" "),
    minutes: r.minutes,
    cost: r.cost,
  };
  const next: EveningMemory = {
    v: 1,
    day: memory.day,
    moment: r.moment,
    area: r.area,
    held: r.held,
    history: [...memory.history, row].slice(-40),
    witnesses: witnesses.slice(-40),
    ...((r.tension ?? memory.tension) && { tension: r.tension ?? memory.tension }),
  };
  return { next, row };
}

// Only an actual exchange heard here can create a live physical offer.
// A sentence in history (or an old save with no matching source) cannot.
export function witnessedOffer(v: EveningVenue, m: EveningMemory) {
  const o = m.moment?.offer;
  if (!o?.source || o.area !== m.area || !physicalOffer(o)) return false;
  const { heard, answer } = o.source;
  return (
    heard.includes(o.person) &&
    answer.endsWith(describeOffer(v, o)) &&
    m.witnesses.some(
      (w) => w.to === o.person && w.answer === answer && w.heard.join("/") === heard.join("/"),
    )
  );
}

export type Invitation = { effect: "pass" | "view" | "withdraw"; item: string };
/** The voice selects a supported act. Its line supplies no terms or authority. */
export function answerWithOffer(
  v: EveningVenue,
  s: EveningSnapshot,
  r: Prepared,
  choice: Invitation,
  line: string,
) {
  const speaker = r.speech?.speaker;
  if (!speaker || !r.speech || r.speech.decided) return null;
  const pending = r.moment.offer;
  const said = speaker.name + " · “" + line + "” ";
  if (choice.effect === "withdraw") {
    if (
      !pending ||
      !physicalOffer(pending) ||
      pending.person !== speaker.id ||
      pending.item !== choice.item ||
      !r.speech.audience.every((id) => pending.source?.heard.includes(id))
    )
      return null;
    delete r.moment.offer;
    return said + speaker.name + " withdraws the offer.";
  }
  const room = eveningRoom(v, r.area).room;
  const request = availableOffers(r.moment, s, room, speaker, r.speech.quiet).find(
    (o) => o.task === choice.effect && o.item === choice.item,
  );
  if (!request) return null;
  const decision = cooperate(r.moment, s, room, speaker, request, false);
  if (!decision.ok || !decision.offer) return null;
  r.moment.offer = decision.offer;
  return said + decision.line;
}

/** The same direct choice for terms somebody has put to the player. The price
 * and what it settles are on the button. Pressing it is the consent. */
export function termsResponse(
  v: EveningVenue,
  s: EveningSnapshot,
  m: EveningMemory,
  accept: boolean,
) {
  const def = m.tension && tensionAt(v.location);
  const terms = def && openTerms(def, m.tension);
  if (!terms || m.area !== def.person.area) return null;
  const result = prepareEvening(
    v,
    s,
    m,
    {
      mode: "act",
      question: "",
      steps: [
        {
          kind: accept ? "accept" : "decline",
          person: def.person.id,
          area: m.area,
          item: "",
          quantity: 1,
          ceiling: -1,
          quiet: false,
          words: "",
        },
      ],
    },
    true,
  );
  if (!result.ok || !result.speech?.decided) return null;
  return {
    result,
    terms,
    action: accept ? terms.label : "Shake your head at " + def.person.name,
  };
}

/** A direct choice is a visible nod or shake of the head. Price it and
 * compute the witnesses with exactly the same resolver as a written reply. */
export function offerResponse(
  v: EveningVenue,
  s: EveningSnapshot,
  m: EveningMemory,
  accept: boolean,
) {
  const o = m.moment?.offer;
  if (!o || !witnessedOffer(v, m)) return null;
  const result = prepareEvening(v, s, m, {
    mode: "act",
    question: "",
    steps: [
      {
        kind: accept ? "accept" : "decline",
        task: o.task,
        item: o.item,
        person: o.person,
        area: o.area,
        quantity: 1,
        ceiling: -1,
        quiet: o.quiet,
        words: "",
      },
    ],
  });
  if (!result.ok || !result.speech?.decided) return null;
  const prop = eveningRoom(v, m.area).room.props?.find((p) => p.id === o.item);
  if (!prop) return null;
  const label = accept ? (o.task === "view" ? "Look only" : "Take the " + prop.name) : "Decline";
  return {
    result,
    label,
    action:
      (accept ? "Nod to " : "Shake your head at ") + result.speech.speaker.name + " · " + label,
  };
}
