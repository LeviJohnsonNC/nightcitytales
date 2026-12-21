/** One ordinary evening turn, settled one act at a time.
 *
 * The player's message is carried out in order. An act that can't happen is
 * reported and the rest still do. This module owns what is true afterwards:
 * place, time, money, portions, who heard what, and what somebody may legally do
 * in answer. It never writes the scene and never reads one back into state. */
import { advanceClock, TIME_COSTS } from "./clock";
import type { EveningPerson, EveningVenue } from "./eveningVenue";

import { eveningCues, observeEvening } from "./eveningPerception";
import {
  approaches,
  checkSides,
  rollCheck,
  stakeKey,
  type EveningRoll,
  type Roller,
  type Stake,
} from "./eveningCheck";
import { defaultRng } from "./dice";
import type { RNG } from "./types";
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
  applyMove,
  copyTension,
  openTerms,
  presentIn,
  tensionAt,
  tensionMoves,
  tonightVenue,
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
  "attempt",
  "think",
  "leave",
  ...approaches,
] as const;
export type EveningStep = {
  kind: (typeof eveningKinds)[number];
  /** How the player wants a line or a walk to come across, in their words. */
  manner?: string | null | undefined;
  /** One-based index of an earlier look whose evidence this line reports. */
  requires?: number | null | undefined;
  focus?: string;
  sense?: "any" | "sight" | "sound" | "privacy";
  task?: Cooperation["task"] | "none";
  detail?: string;
  /** Said instead, when a price checked earlier in the turn was over the limit. */
  otherwise?: string;
  person: string;
  area: string;
  item: string;
  quantity: number;
  /** -1 means no ceiling. Never put this in anything somebody else hears. */
  ceiling: number;
  quiet: boolean;
  words: string;
  /** The player pressed Roll for this one. Never set by the reader. */
  rolled?: boolean | undefined;
};
export type EveningPlan = {
  steps: EveningStep[];
  /** The one choice only the player can make, e.g. "which drink". Asked in the scene. */
  unclear: string;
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
export type EveningRow = {
  perceptions?: Perception[] | undefined;
  /** Where it happened, and who was there for all of it. Null when some of it
   * was only the player's to know, so nobody else may be reminded of it. */
  scene?: { day: number; area: string; heard: string[] | null } | undefined;
  action: string;
  reply: string;
  minutes: number;
  cost: number;
  rolls?: EveningRoll[] | undefined;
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

/** One person being addressed, and what the game already knows about it. */
export type Speech = {
  speaker: EveningPerson;
  audience: string[];
  quiet: boolean;
  /** The player's own words. Empty when they only did something. */
  words: string;
  manner?: string;
  perceived: ReturnType<typeof sharedPerceptions>;
  /** Already settled. They can talk about it but they can't change it. */
  decided?: string;
  /** The player openly pushed back at them. */
  challenge?: boolean;
  visible: string[];
};
/** One act, in order, with what became of it. */
export type Beat = {
  kind: EveningStep["kind"];
  /** What the player visibly does. */
  act: string;
  /** What the game settled. The scene has to agree with this. */
  fact: string;
  /** It didn't happen. `fact` says why. */
  failed?: true;
  /** Only the player knows this part. */
  private?: true;
  speech?: Speech;
  /** The dice decided it. Never put the numbers in the scene. */
  roll?: { skill: string; worked: boolean };
  /** Nothing a good line could win. They say no. */
  refused?: true;
  /** It is in the air. The scene stops before anybody answers. */
  hangs?: true;
  /** Good enough to read if no scene can be written. */
  plain: string;
};
type Working = {
  moment: Moment;
  area: string;
  held: string[];
  minutes: number;
  cost: number;
  tension: Tension | undefined;
  perceptions: Perception[];
  visible: { to: string; line: string }[];
  escalation: { by: "player" | "them" } | undefined;
  /** People who have already taken an order this turn. A round is one trip. */
  served: string[];
  withinLimit: boolean | undefined;
  observed: { step: number; line: string; focus: string }[];
  rolls: EveningRoll[];
  /** Waiting on the player to press Roll. Nothing after this happens. */
  waiting?: true;
};
export type Turn = {
  authored: EveningVenue;
  s: EveningSnapshot;
  m: EveningMemory;
  now: Working;
  exchanges: Exchange[];
  roller?: Roller | undefined;
  rng: RNG;
};

export function beginTurn(
  authored: EveningVenue,
  s: EveningSnapshot,
  m: EveningMemory,
  dice: { roller?: Roller | undefined; rng?: RNG | undefined } = {},
): Turn {
  if (authored.location !== s.location || m.day !== s.day)
    throw Error("The scene has changed. Take another look.");
  return {
    authored,
    s,
    m,
    exchanges: [],
    roller: dice.roller,
    rng: dice.rng ?? defaultRng,
    now: {
      moment: nextMoment(m.moment),
      area: m.area,
      held: [...m.held],
      minutes: 0,
      cost: 0,
      tension: m.tension && copyTension(m.tension),
      perceptions: [],
      visible: [],
      escalation: undefined,
      served: [],
      withinLimit: undefined,
      observed: [],
      rolls: [],
    },
  };
}
/** The room as it stands at this point in the turn. People can have left it. */
export function venueNow(t: Turn) {
  return tonightVenue(t.authored, t.now.tension, t.s.day);
}

const pieces = (n: number, name: string) => (n === 1 ? name : n + " × " + name);
/** An act that can't happen here. Says why, in words a scene can use. */
class Unable extends Error {}
function cannot(why: string): never {
  throw new Unable(why);
}

/** The way there, one room at a time. */
function route(v: EveningVenue, from: string, to: string) {
  const paths = [[from]];
  const seen = new Set([from]);
  for (const path of paths) {
    const at = path.at(-1)!;
    if (at === to) return path.slice(1);
    for (const next of eveningRoom(v, at).room.exits)
      if (!seen.has(next)) {
        seen.add(next);
        paths.push([...path, next]);
      }
  }
  return null;
}

/** Whoever the player most plainly means when they name nobody. */
function likely(v: EveningVenue, w: Working) {
  const { people } = eveningRoom(v, w.area);
  const hears = people.filter((p) => p.canHear !== false);
  return (
    hears.find((p) => p.id === w.moment.conversation?.person) ??
    hears.find((p) => v.menu.some((i) => i.server === p.id)) ??
    hears[0]
  );
}

/** Carry out one act. The running state changes only if it happened. */
export function takeStep(t: Turn, step: EveningStep, index: number): Beat {
  const before = t.now;
  t.now = {
    ...before,
    moment: nextMoment(before.moment),
    held: [...before.held],
    tension: before.tension && copyTension(before.tension),
    perceptions: [...before.perceptions],
    visible: [...before.visible],
    served: [...before.served],
    observed: [...before.observed],
    rolls: [...before.rolls],
  };
  try {
    const beat = settle(t, step, index);
    const { day, minute } = t.s;
    if (advanceClock({ day, minute }, t.now.minutes).day !== day)
      cannot("It is too close to midnight to start that here. Tomorrow is a different night.");
    if (beat.speech === undefined && t.now.minutes > before.minutes)
      delete t.now.moment.conversation;
    return beat;
  } catch (e) {
    if (!(e instanceof Unable)) throw e;
    t.now = before;
    const who = venueNow(t).people.find((p) => p.id === step.person)?.name;
    const act = step.detail?.trim() || (step.words && "Says “" + step.words + "”") || step.kind;
    return {
      kind: step.kind,
      act: act + (who ? " · " + who : ""),
      fact: e.message,
      failed: true,
      plain: e.message,
    };
  }
}

function settle(t: Turn, step: EveningStep, index: number): Beat {
  const { s, m, now: w } = t;
  const v = venueNow(t);
  const def = w.tension ? tensionAt(v.location) : null;
  /** The other party to terms on the table, or to a possible fight. */
  const rival = def && w.tension && presentIn(w.tension) ? def.person.id : null;
  const { kind } = step;
  const detail = step.detail?.trim() ?? "";
  const manner = step.manner?.trim() ?? "";
  const beat = (act: string, fact: string, more: Partial<Beat> = {}): Beat => ({
    kind,
    act: act + (manner && !more.speech ? " · " + manner : ""),
    fact,
    plain: fact || act,
    ...more,
  });
  const room = () => eveningRoom(v, w.area).room;
  const others = () => eveningRoom(v, w.area).people;
  const named = v.people.find((p) => p.id === step.person);

  /** Going to somebody is part of talking to them. */
  const walkTo = (to: string) => {
    const path = route(v, w.area, to);
    if (!path) cannot(room().name + " has no way through to there.");
    const seen: string[] = [];
    for (const next of path) {
      w.area = next;
      w.visible = [];
      w.minutes += TIME_COSTS.quick;
      delete w.moment.offer;
      delete w.moment.conversation;
      delete w.moment.partner;
      const line = def && w.tension ? walkTension(def, w.tension, next) : null;
      if (line) seen.push(line);
    }
    return path.length
      ? "You go to " + room().name + ". " + [room().description, ...seen].join(" ")
      : "";
  };
  const meet = (p: EveningPerson | undefined, whom = "that") => {
    if (!p) cannot("There is nobody here for " + whom + ".");
    return { person: p, walked: p.area === w.area ? "" : walkTo(p.area) };
  };

  /** Address one person. Works out who else is in on it and what it costs in time. */
  const address = (speaker: EveningPerson, words: string, more: Partial<Speech> = {}): Speech => {
    const quiet = step.quiet;
    const silent = !words.trim();
    if (silent ? speaker.canSee === false : speaker.canHear === false)
      cannot(speaker.name + (silent ? " isn’t looking this way." : " can’t hear you from there."));
    const near = others().filter(
      (p) =>
        p.id !== speaker.id &&
        (silent ? p.canSee !== false : p.canHear !== false && (!quiet || p.hearsQuiet !== false)),
    );
    if (quiet && words && (!room().private || near.length)) {
      const quieter = v.areas.find((a) => a.private && a.id !== w.area);
      cannot(
        "You keep it to yourself. " +
          (near.length
            ? near.map((p) => p.name).join(" and ") + " would hear every word."
            : "Anybody walking past would hear it.") +
          (quieter ? " " + quieter.name + " is quieter." : ""),
      );
    }
    const audience = [speaker.id, ...near.map((p) => p.id)];
    const last = w.moment.conversation;
    const continuation =
      last &&
      last.person === speaker.id &&
      last.through === s.minute + w.minutes &&
      last.lines < TIME_COSTS.conversation / TIME_COSTS.quick &&
      last.audience.join("/") === audience.join("/");
    // An order is timed by the round it belongs to, and a nod takes no time.
    if (!["order", "quote", "gesture", "show"].includes(kind)) {
      if (!continuation) w.minutes += TIME_COSTS.quick;
      w.moment.conversation = {
        person: speaker.id,
        audience,
        through: s.minute + w.minutes,
        audible: !silent && !quiet,
        lines: continuation ? last.lines + 1 : 1,
      };
    }
    return {
      speaker,
      audience,
      quiet,
      words,
      ...(manner && { manner }),
      perceived: sharedPerceptions(w.perceptions, audience),
      visible: w.visible.filter((x) => !x.to || x.to === speaker.id).map((x) => x.line),
      ...more,
    };
  };
  const spoken = (speech: Speech, act: string, walked = "") => {
    const answer = speech.decided ?? speech.speaker.name + " hears you.";
    return beat(act, [walked, speech.decided].filter(Boolean).join(" "), {
      speech,
      plain: [walked, speech.words && "“" + speech.words + "”", answer].filter(Boolean).join(" "),
    });
  };

  if (!Number.isSafeInteger(step.quantity) || step.quantity < 1) cannot("That isn’t an amount.");

  switch (kind) {
    case "walk": {
      const to = v.areas.find((a) => a.id === step.area)?.id ?? named?.area;
      if (!to) cannot("There is nowhere like that in here.");
      if (to === w.area) return beat("Stays put", "You’re already at " + room().name + ".");
      return beat("Goes to " + eveningRoom(v, to).room.name, walkTo(to));
    }
    case "leave":
      return beat(
        "Gets ready to go",
        "You’re ready to head out. Back to Life takes you to the street.",
      );
    case "look": {
      const seen = observeEvening(v, w.area, {
        area: step.area,
        person: step.person,
        focus: step.focus ?? "",
        sense: step.sense ?? "any",
      });
      if (seen.ok) {
        if (step.focus && eveningCues(v, w.area).some((c) => c.id === step.focus))
          w.observed.push({ step: index + 1, line: seen.line, focus: step.focus });
        for (const cue of room().cues ?? [])
          if (seen.line.includes(cue.evidence) && w.tension && !w.tension.noticed.includes(cue.id))
            w.tension.noticed.push(cue.id);
      }
      return beat(detail || "Takes a look", seen.line, { private: true });
    }
    case "wait":
    case "pastime": {
      const minutes = Math.min(step.quantity, TIME_COSTS.evening);
      w.minutes += minutes;
      if (kind === "wait")
        return beat(detail || "Waits", "Time passes at " + room().name + ".", { private: true });
      const partner =
        named && named.id === w.moment.partner && named.area === w.area ? named.name : "";
      return beat(
        detail || "Passes the time",
        partner ? partner + " joins in and follows your lead." : "",
        {
          ...(partner ? {} : { private: true }),
          plain: "You take your time. " + room().description,
        },
      );
    }
    case "notice":
    case "think":
    case "recall":
      return beat(detail || "Takes it in", "", { private: true, plain: room().description });
    case "gesture": {
      const portion = step.item && w.held.includes(step.item);
      const act = detail || "Makes a small gesture";
      if (!named || portion) return beat(act, "", { plain: "You do. " + room().description });
      const { person, walked } = meet(named);
      const heard = step.sense === "sound";
      if (heard ? person.canHear === false : person.canSee === false)
        cannot(person.name + (heard ? " can’t hear it from there." : " isn’t looking this way."));
      w.perceptions.push(
        perception(others(), "Player", { sense: heard ? "sound" : "sight", detail: act }),
      );
      const speech = address(person, "", {
        visible: ["The player, to them · " + act],
      });
      return beat(act + " · to " + person.name, walked, {
        speech,
        plain: person.name + " catches it.",
      });
    }
    case "shape":
    case "place":
    case "show":
    case "inspect": {
      const props = v.areas.flatMap((a) => a.props ?? []);
      const wanted = (step.item || detail).toLowerCase();
      const prop = props.find((p) =>
        step.item ? p.id === step.item : wanted && p.name.toLowerCase().includes(wanted),
      );
      const object =
        prop &&
        w.moment.objects.find((o) => o.id === prop.id && (o.where === "hand" || o.area === w.area));
      if (!prop || !object) cannot("You don’t have that on you.");
      const name = localName(prop, object);
      if (kind === "inspect") {
        const where =
          object.where === "hand"
            ? "in your hand"
            : object.where === "surface"
              ? "on the surface here"
              : "inside " + room().containers?.find((c) => c.id === object.container)?.name;
        return beat(
          "Checks the " + name,
          "The " +
            name +
            " is " +
            where +
            "." +
            (object.where === "hand" && prop.closeUp ? " " + prop.closeUp : ""),
          { private: true },
        );
      }
      if (kind === "show") {
        if (object.where !== "hand") cannot("You need it in your hand first.");
        const { person, walked } = meet(named ?? likely(v, w), "that");
        if (person.canSee === false) cannot(person.name + " isn’t looking this way.");
        const speech = address(person, step.words, { visible: ["Shown the " + name + "."] });
        return spoken(
          { ...speech, decided: person.name + " gets a look at the " + name + ". You keep it." },
          "Shows " + person.name + " the " + name,
          walked,
        );
      }
      const effect = handleObject(
        w.moment,
        room(),
        { ...step, detail, item: prop.id },
        prop,
        named,
      );
      if (!effect.ok) cannot(effect.line);
      w.visible.push({ to: named?.id ?? "", line: effect.line });
      return beat(detail || kind + " · " + name, effect.line);
    }
    case "accept":
    case "decline":
    case "request": {
      const accept = kind === "accept";
      const terms = def ? openTerms(def, w.tension) : null;
      if (
        kind !== "request" &&
        terms &&
        (step.person ? step.person === rival : !w.moment.offer) &&
        def!.person.area === w.area
      ) {
        const person = v.people.find((p) => p.id === rival)!;
        if (accept && terms.cost + w.cost > s.cash)
          cannot("You don’t have the money. " + person.name + " can see that.");
        const speech = address(person, step.words);
        const answer = answerTerms(def!, w.tension!, accept, speech.audience);
        w.cost += answer.cost;
        if (answer.sends && answer.sends !== w.area) {
          w.area = answer.sends;
          delete w.moment.conversation;
          delete w.moment.offer;
        }
        return spoken(
          { ...speech, decided: answer.line },
          (accept ? "Takes the terms · " : "Turns down the terms · ") + terms.label,
        );
      }
      const pending = w.moment.offer;
      const responding = kind !== "request";
      if (responding && (!pending || (step.person && step.person !== pending.person)))
        cannot("There’s no offer on the table to answer.");
      const { person, walked } = meet(
        responding ? v.people.find((p) => p.id === pending!.person) : (named ?? likely(v, w)),
        "that",
      );
      if (responding && physicalOffer(pending) && !witnessedOffer(v, m))
        cannot("That offer has gone.");
      const request: Cooperation = responding
        ? pending!
        : {
            person: person.id,
            area: w.area,
            item: step.item,
            task: (step.task === "none" || !step.task ? "pass" : step.task) as Cooperation["task"],
            focus: step.focus ?? "",
            detail,
            quiet: step.quiet,
          };
      const speech = address(person, step.words);
      if (
        responding &&
        pending!.source &&
        speech.audience.some((id) => !pending!.source!.heard.includes(id))
      )
        cannot("Somebody new is here. " + person.name + " waits for them to move on.");
      delete w.moment.offer;
      if (kind === "decline")
        return spoken({ ...speech, decided: person.name + " lets it drop." }, "Turns it down");
      const decision = cooperate(w.moment, s, room(), person, request, responding);
      if (!decision.ok) cannot(decision.line);
      if (decision.offer) w.moment.offer = decision.offer;
      return {
        ...spoken(
          { ...speech, decided: decision.line },
          responding ? "Takes them up on it" : "Asks " + person.name,
          walked,
        ),
        ...(responding &&
          decision.performed && { fact: decision.line + " Up close: " + decision.performed }),
      };
    }
    case "attack":
    case "challenge": {
      const { person, walked } = meet(named ?? v.people.find((p) => p.id === rival), "that");
      if (kind === "attack" && person.id === rival) {
        w.escalation = { by: "player" };
        w.tension!.drew = "player";
        return beat(detail || "Goes for " + person.name, [walked, def!.attacked].join(" ").trim());
      }
      const act = detail || (kind === "attack" ? "Goes for them" : "Pushes back");
      const speech = address(person, step.words, {
        challenge: true,
        visible: ["The player, at them · " + act],
      });
      if (w.moment.offer?.person !== person.id) delete w.moment.offer;
      return kind === "attack"
        ? spoken(
            {
              ...speech,
              decided:
                "It doesn’t come to a fight. Something checks it before contact. " +
                person.name +
                " saw it coming, and nobody is hurt.",
            },
            act,
            walked,
          )
        : { ...spoken(speech, act + " · at " + person.name, walked) };
    }
    case "farewell":
    case "speak": {
      const { person, walked } = meet(named ?? likely(v, w), "that");
      const seen = step.requires == null ? null : w.observed.find((o) => o.step === step.requires);
      // A report can use only what was actually observed, and for a narrow topic
      // only the authored part of it.
      const report =
        seen && step.focus && seen.focus === step.focus
          ? v.areas.flatMap((a) => a.cues ?? []).find((c) => c.id === seen.focus)?.report
          : undefined;
      const known = step.focus ? report?.excerpt : seen?.line;
      let words = step.otherwise && w.withinLimit === false ? step.otherwise : step.words;
      if (step.requires != null || words.includes("{observation}")) {
        if (!known) cannot("You didn’t see enough to say that for certain, so you don’t.");
        words = words.replace("{observation}", () => known);
      }
      if (!words.trim()) cannot("You don’t find the words.");
      const speech = address(person, words);
      if (w.moment.offer?.person !== person.id && !physicalOffer(w.moment.offer))
        delete w.moment.offer;
      return spoken(speech, "Speaks to " + person.name, walked);
    }
    case "quote":
    case "order": {
      const item = v.menu.find((i) => i.id === step.item);
      const server = v.people.find((p) => p.id === item?.server);
      const menu = v.menu.map((i) => i.name + " " + i.price + " eb").join(", ");
      if (!item || !server) {
        if (kind === "quote" && !step.item)
          return beat("Checks the prices", "On offer: " + menu + ".");
        cannot("They don’t have that here. On offer: " + menu + ".");
      }
      const walked = server.area === w.area ? "" : walkTo(server.area);
      const n = step.quantity;
      const packs = Math.ceil(n / (item.units ?? 1));
      const amount = packs * item.price;
      const bill = pieces(n, item.name) + ", " + amount + " eb";
      if (kind === "quote") {
        w.withinLimit = step.ceiling < 0 || amount <= step.ceiling;
        const speech = address(server, step.words);
        return spoken({ ...speech, decided: bill + "." }, "Asks the price of " + item.name, walked);
      }
      if (packs * (item.units ?? 1) !== n)
        cannot(item.name + " comes in packs of " + item.units + ".");
      if (step.ceiling >= 0 && w.cost + amount > step.ceiling)
        cannot(bill + ". That’s more than you wanted to spend, so you don’t.");
      if (w.cost + amount > s.cash)
        cannot("You can’t cover " + bill + ". " + server.name + " isn’t running a tab.");
      if (w.held.length + n > 12) cannot("You can’t carry any more than you’re already holding.");
      const speech = address(server, step.words);
      if (!w.served.includes(server.id)) {
        w.served.push(server.id);
        w.minutes += TIME_COSTS.quick;
      }
      w.cost += amount;
      w.held.push(...Array<string>(n).fill(item.id));
      const served = server.name + " serves you " + pieces(n, item.name) + ".";
      return spoken({ ...speech, decided: served }, "Orders " + pieces(n, item.name), walked);
    }
    case "consume":
    case "offer": {
      const item = v.menu.find((i) => i.id === step.item);
      if (!item || !w.held.includes(item.id))
        cannot("You don’t have " + (item ? "any " + item.name : "that") + " in front of you.");
      if (kind === "consume") {
        w.held.splice(w.held.indexOf(item.id), 1);
        w.minutes += TIME_COSTS.quick;
        return beat(detail || "Finishes the " + item.name, "The " + item.name + " is gone.", {
          plain: "You finish the " + item.name + ". " + item.description,
        });
      }
      const { person, walked } = meet(named ?? likely(v, w), "that");
      const takes = person.likes.includes(item.id) && !person.dislikes.includes(item.id);
      const speech = address(person, step.words);
      if (takes) w.held.splice(w.held.indexOf(item.id), 1);
      return spoken(
        {
          ...speech,
          decided:
            person.name +
            (takes ? " takes the " + item.name : " turns down the " + item.name) +
            ".",
        },
        "Offers " + person.name + " the " + item.name,
        walked,
      );
    }
    case "persuade":
    case "deceive":
    case "bribe":
    case "intimidate":
      return lean(t, step, kind, named, { meet, address, spoken, room, def, rival });
    case "attempt":
      return beat(
        detail || "Tries something",
        "It doesn’t come off. Something here gets in the way first. Nothing is gained, broken or taken, and nobody is hurt.",
        { plain: "It doesn’t come off. Not here, not tonight." },
      );
  }
}

type Helpers = {
  meet: (
    p: EveningPerson | undefined,
    whom?: string,
  ) => { person: EveningPerson; walked: string };
  address: (speaker: EveningPerson, words: string, more?: Partial<Speech>) => Speech;
  spoken: (speech: Speech, act: string, walked?: string) => Beat;
  room: () => ReturnType<typeof eveningRoom>["room"];
  def: ReturnType<typeof tensionAt>;
  rival: string | null;
};
const LEANS = {
  persuade: "Works on",
  deceive: "Lies to",
  bribe: "Offers a bribe to",
  intimidate: "Leans on",
} as const;

/** Talk somebody into something. The engine decides what it could win, the
 * dice decide whether it does. A big ask, or the same ask twice, gets no roll. */
function lean(
  t: Turn,
  step: EveningStep,
  kind: keyof typeof LEANS,
  named: EveningPerson | undefined,
  { meet, address, spoken, room, def, rival }: Helpers,
): Beat {
  const { s, now: w } = t;
  const v = venueNow(t);
  if (!t.roller) throw Error("There is no character sheet to roll for.");
  const { person, walked } = meet(named ?? likely(v, w), "that");
  const detail = step.detail?.trim() ?? "";
  const act = LEANS[kind] + " " + person.name + (detail ? " · " + detail : "");
  const tension = w.tension;
  const live =
    !!def && !!tension && presentIn(tension) && !tension.outcome && tension.stage !== "fight";
  const here = eveningRoom(v, w.area);

  let stake: Stake | null = null;
  const food = v.menu.find((i) => i.id === step.item && i.server === person.id);
  const prop = here.room.props?.find((p) => p.id === step.item && p.owner === person.id);
  const task = step.task === "view" ? "view" : "pass";
  const request: Cooperation = {
    task,
    item: step.item,
    person: person.id,
    area: w.area,
    quiet: step.quiet,
    detail: "",
    focus: "",
  };
  if (food) stake = { kind: "free", item: food.id };
  else if (prop) {
    const d = cooperate(nextMoment(w.moment), s, here.room, person, request, false);
    if (d.ok && d.offer) stake = { kind: "prop", item: prop.id, task };
  } else if (!step.item) {
    const helper =
      live && person.id !== rival
        ? tensionMoves(def, tension, person.id, {
            cash: s.cash - w.cost,
            challenge: false,
            exchanges: [...t.m.witnesses, ...t.exchanges].filter((x) => x.to === person.id)
              .length,
          })[0]
        : undefined;
    stake =
      live && person.id === rival
        ? { kind: "move", move: "back_down" }
        : helper
          ? { kind: "move", move: helper.id }
          : { kind: "info", topic: detail || step.focus || "" };
  }
  const no = (decided: string) => ({
    ...spoken({ ...address(person, step.words), decided }, act, walked),
    refused: true as const,
  });
  if (!stake) return no(person.name + " won’t be talked into that. It isn’t on offer.");
  const key = stakeKey(person.id, stake);
  if (w.moment.asked?.includes(key))
    return no("You’ve tried that on " + person.name + " already tonight. Asking again won’t help.");

  const amount = kind === "bribe" ? step.ceiling : 0;
  if (kind === "bribe" && amount < 1) cannot("Name what you’re offering first.");
  if (amount + w.cost > s.cash) cannot("You don’t have that much on you.");
  const sides = checkSides(t.roller, kind, v.location, person, amount);
  const tense =
    kind === "bribe" ||
    stake.kind === "move" ||
    (live && !!rival && here.people.some((p) => p.id === rival));

  if (tense && !step.rolled) {
    w.moment.check = {
      kind,
      person: person.id,
      area: w.area,
      item: step.item,
      task: stake.kind === "prop" ? stake.task : "none",
      detail,
      focus: step.focus ?? "",
      amount,
      skill: sides.skill,
      chance: sides.chance,
    };
    w.waiting = true;
    return {
      ...spoken({ ...address(person, step.words), decided: "" }, act, walked),
      fact: walked,
      hangs: true,
    };
  }

  const roll = rollCheck(sides, t.rng);
  w.rolls.push(roll);
  w.moment.asked = [...(w.moment.asked ?? []), key];
  const speech = address(person, step.words);
  let decided: string;
  if (!roll.success) {
    decided =
      "It doesn’t land. " +
      person.name +
      " isn’t moved" +
      (kind === "bribe" ? " and doesn’t take your money" : "") +
      ", and won’t forget you tried.";
    if (live && person.id === rival && tension.stage === "open")
      decided += " " + applyMove(def, tension, "warn", speech.audience).line;
  } else {
    w.cost += amount;
    if (stake.kind === "free") {
      const item = v.menu.find((i) => i.id === stake.item)!;
      w.held.push(item.id);
      if (!w.served.includes(person.id)) {
        w.served.push(person.id);
        w.minutes += TIME_COSTS.quick;
      }
      decided = "It works. " + person.name + " gives you " + item.name + " on the house.";
    } else if (stake.kind === "prop") {
      const d = cooperate(w.moment, s, here.room, person, request, true);
      if (!d.ok) cannot(d.line);
      decided = "It works. " + d.line + (d.performed ? " Up close: " + d.performed : "");
    } else if (stake.kind === "move") {
      decided = "It works. " + applyMove(def!, tension!, stake.move, speech.audience).line;
    } else decided = "It works. " + person.name + " comes round and tells you what they know.";
  }
  return {
    ...spoken({ ...speech, decided }, act, walked),
    roll: { skill: roll.skill, worked: roll.success },
  };
}

/** Keep what one person said, and who was in on it. */
export function recordExchange(t: Turn, speech: Speech, answer: string) {
  if (!answer.trim()) return;
  t.exchanges.push({
    to: speech.speaker.id,
    heard: speech.audience,
    words: speech.words || speech.visible.at(-1) || "",
    answer,
    ...(speech.manner && { manner: speech.manner }),
  });
  const offer = t.now.moment.offer;
  if (offer && physicalOffer(offer) && offer.person === speech.speaker.id && !offer.source)
    t.now.moment.offer = { ...offer, source: { answer, heard: speech.audience } };
}

export function finishEvening(t: Turn, beats: Beat[], action: string, reply: string) {
  const { m, now: w } = t;
  const heard = beats.some((b) => b.private)
    ? null
    : m.day === t.s.day
      ? beats
          .flatMap((b) => (b.speech ? [b.speech.audience] : []))
          .reduce<string[] | null>(
            (all, ids) => (all ? all.filter((id) => ids.includes(id)) : ids),
            null,
          )
      : null;
  const row: EveningRow = {
    ...(w.perceptions.length && { perceptions: w.perceptions.slice(-7) }),
    ...(w.rolls.length && { rolls: w.rolls }),
    scene: { day: m.day, area: w.area, heard },
    action,
    reply,
    minutes: w.minutes,
    cost: w.cost,
  };
  const next: EveningMemory = {
    v: 1,
    day: m.day,
    moment: w.moment,
    area: w.area,
    held: w.held,
    history: [...m.history, row].slice(-40),
    witnesses: [...m.witnesses, ...t.exchanges].slice(-40),
    ...(w.tension && { tension: w.tension }),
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
/** What the player may be offered. The GM picks one; its words supply no authority.
 * Returns the line that puts the offer on the table, or null if it isn't legal. */
export function makeOffer(t: Turn, speech: Speech, choice: Invitation) {
  const { s, now: w } = t;
  const { speaker } = speech;
  const pending = w.moment.offer;
  if (choice.effect === "withdraw") {
    if (
      !pending ||
      !physicalOffer(pending) ||
      pending.person !== speaker.id ||
      pending.item !== choice.item ||
      !speech.audience.every((id) => pending.source?.heard.includes(id))
    )
      return null;
    delete w.moment.offer;
    return speaker.name + " withdraws the offer.";
  }
  const { room } = eveningRoom(venueNow(t), w.area);
  const request = availableOffers(w.moment, s, room, speaker, speech.quiet).find(
    (o) => o.task === choice.effect && o.item === choice.item,
  );
  if (!request) return null;
  const decision = cooperate(w.moment, s, room, speaker, request, false);
  if (!decision.ok || !decision.offer) return null;
  w.moment.offer = decision.offer;
  return decision.line;
}

/** The offer or the terms in front of the player, as something they can press. */
export function openChoice(v: EveningVenue, m: EveningMemory) {
  const check = m.moment?.check;
  if (check)
    return {
      person: check.person,
      line: "",
      accept: "Roll " + check.skill,
      refuse: "Let it go",
      cost: check.amount,
      chance: check.chance,
      roll: true as const,
    };
  const def = m.tension && tensionAt(v.location);
  const terms = def && openTerms(def, m.tension);
  if (terms && m.area === def.person.area)
    return {
      person: def.person.id,
      line: terms.line,
      accept: terms.label,
      refuse: "Shake your head at " + def.person.name,
      cost: terms.cost,
    };
  const o = m.moment?.offer;
  if (!o || !witnessedOffer(v, m)) return null;
  const prop = eveningRoom(v, m.area).room.props?.find((p) => p.id === o.item);
  const who = v.people.find((p) => p.id === o.person)?.name;
  if (!prop || !who) return null;
  return {
    person: o.person,
    line: describeOffer(v, o),
    accept: o.task === "view" ? "Look only" : "Take the " + prop.name,
    refuse: "Shake your head at " + who,
    cost: 0,
  };
}
