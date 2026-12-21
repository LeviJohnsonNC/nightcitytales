/** Local, non-economic objects and immediate cooperation. Never turn a
 * description or an NPC's generated words into an inventory item or a fact. */
import { seededRng } from "./dice";
import { OPEN_QUESTION, rollOracle } from "./oracle";
import type { EveningStep, EveningSnapshot } from "./evening";
import type { EveningArea, EveningPerson } from "./eveningVenue";

export const tasks = ["pass", "view", "check", "demonstrate", "join"] as const;
export type Cooperation = {
  task: (typeof tasks)[number];
  person: string;
  area: string;
  item: string;
  detail: string;
  focus: string;
  quiet: boolean;
};
export type LocalObject = {
  id: string;
  where: "hand" | "surface" | "container";
  container?: string | undefined;
  shape: string;
  area: string;
};
export type Moment = {
  offer?: (Cooperation & { source?: { answer: string; heard: string[] } | undefined }) | undefined;
  objects: LocalObject[];
  // Factual answers persist independently of the rotating transcript.
  rulings: { key: string; face: number }[];
  conversation?:
    | {
        audible?: boolean | undefined;
        person: string;
        audience: string[];
        through: number;
        lines: number;
      }
    | undefined;
  partner?: string | undefined;
  /** What the player has already leaned on somebody for tonight, win or lose. */
  asked?: string[] | undefined;
  /** An attempt that waits on the player pressing Roll. */
  check?: PendingCheck | undefined;
};
export type PendingCheck = {
  kind: "persuade" | "deceive" | "bribe" | "intimidate";
  person: string;
  area: string;
  item: string;
  task: "pass" | "view" | "none";
  detail: string;
  focus: string;
  amount: number;
  skill: string;
  chance: number;
};

export function nextMoment(previous?: Moment): Moment {
  return {
    ...previous,
    objects: previous?.objects.map((value) => ({ ...value })) ?? [],
    rulings: previous?.rulings.slice() ?? [],
    ...(previous?.asked && { asked: previous.asked.slice() }),
  };
}

// Only the existence of ordinary authored supplies and incidental lettering
// may be uncertain. The text of a question is never itself an oracle call.
function incidental(m: Moment, s: EveningSnapshot, key: string) {
  let face = m.rulings.find((entry) => entry.key === key)?.face;
  if (face === undefined) {
    // Deterministic even when two tabs try before either has committed.
    let seed = 2166136261;
    for (const ch of [s.seed, s.location, key].join("|"))
      seed = Math.imul(seed ^ ch.charCodeAt(0), 16777619);
    face = rollOracle(OPEN_QUESTION, seededRng(seed >>> 0), { now: () => new Date(0) }).face;
    if (m.rulings.length < 80) m.rulings.push({ key, face });
  }
  return OPEN_QUESTION.entries.some(
    (e) => face >= e.from && face <= e.to && e.key.startsWith("yes"),
  );
}

type Prop = NonNullable<EveningArea["props"]>[number];

function present(prop: Prop, s: EveningSnapshot, m: Moment) {
  return (
    prop.available === "yes" ||
    (prop.available === "possible" && incidental(m, s, "stock|" + s.day + "|" + prop.id))
  );
}

// A literal span selected by the reader can include its own article.
// Older saved shapes may still include one.
function shapeName(shape: string) {
  if (/^(?:an?|the) /i.test(shape)) return shape;
  return (/^[aeiou]/i.test(shape) ? "an " : "a ") + shape;
}

export function localName(prop: Prop, local: LocalObject) {
  return local.shape ? prop.name + " folded into " + shapeName(local.shape) : prop.name;
}

export function handleObject(
  m: Moment,
  room: EveningArea,
  step: EveningStep,
  prop: Prop,
  person?: EveningPerson,
) {
  const held = m.objects.find(
    (o) =>
      o.id === step.item &&
      (o.where === "hand" ||
        (o.area === room.id && o.where === "surface" && step.kind === "place")),
  );
  if (held && step.kind === "place" && step.focus) {
    const container = room.containers?.find((c) => c.id === step.focus);
    if (!container?.open)
      return {
        ok: false,
        line: container
          ? container.name + " is closed. Nothing moved."
          : "There’s no such open container here.",
      };
    held.where = "container";
    held.container = container.id;
    held.area = room.id;
    return {
      ok: true,
      line: "You put the " + localName(prop, held) + " into " + container.name + ".",
    };
  }
  if (!prop || !held) return { ok: false, line: "You need that object in hand here first." };
  if (step.kind === "shape") {
    const shape = step.detail?.trim().replace(/^an? +/i, "");
    if (prop.kind !== "paper") return { ok: false, line: "That material won't take a fold." };
    if (!shape || !shortName(shape)) return { ok: false, line: "What shape do you want to fold?" };
    held.shape = shape;
    return {
      ok: true,
      line: "You crease the " + prop.name + " into " + shapeName(shape) + ".",
    };
  }
  held.where = "surface";
  held.area = room.id;
  return {
    ok: true,
    line:
      "You set the " +
      localName(prop, held) +
      " down" +
      (person ? " in front of " + person.name : " here") +
      ".",
  };
}

const shortName = (name: string) => /^[\p{L}\p{N}][\p{L}\p{M}\p{N} ’'-]{0,39}$/u.test(name);

export function describeOffer(
  v: { areas: EveningArea[]; people: EveningPerson[] },
  offer: Cooperation,
) {
  const room = v.areas.find((r) => r.id === offer.area);
  const object = room?.props?.find((p) => p.id === offer.item)?.name;
  const person = v.people.find((p) => p.id === offer.person)?.name;
  const what =
    offer.task === "check"
      ? "check the " + object + " for “" + offer.detail + "”"
      : offer.task === "view"
        ? "show you the " + object + " up close without handing anything over"
        : offer.task === "pass"
          ? "pass you the " + object
          : offer.task === "demonstrate"
            ? "show you " + room?.cues?.find((c) => c.id === offer.focus)?.subject
            : "join in";
  return person + " offers to " + what + ".";
}

export function physicalOffer(o: Cooperation | undefined) {
  return o?.task === "pass" || o?.task === "view";
}

/** A speaker may volunteer exactly one of these. Derive stock on a copy so
 * a conversation by itself never adds a ruling about unmentioned supplies. */
export function availableOffers(
  moment: Moment,
  s: EveningSnapshot,
  room: EveningArea,
  person: EveningPerson,
  quiet: boolean,
) {
  const options: Cooperation[] = [];
  for (const prop of room.props ?? []) {
    if (prop.owner !== person.id) continue;
    for (const task of ["view", "pass"] as const) {
      const request = {
        task,
        item: prop.id,
        person: person.id,
        area: room.id,
        quiet,
        detail: "",
        focus: "",
      };
      const decision = cooperate(nextMoment(moment), s, room, person, request, false);
      if (decision.ok && decision.offer) options.push(request);
    }
  }
  return options;
}

type Decision =
  { ok: false; line: string } | { ok: true; line: string; offer?: Cooperation; performed?: string };

/** Consent is specific to one actor and one local act. Re-read availability
 * when accepting. An offer to inspect a thing must not leak the answer. */
export function cooperate(
  m: Moment,
  s: EveningSnapshot,
  room: EveningArea,
  person: EveningPerson,
  request: Cooperation,
  execute: boolean,
): Decision {
  const answer = (line: string): Decision => ({ ok: true, line: person.name + " · " + line });
  const propose = (): Decision => ({
    ok: true,
    offer: request,
    line: describeOffer({ areas: [room], people: [person] }, request),
  });
  if (person.area !== room.id || request.area !== room.id || request.person !== person.id)
    return { ok: false, line: "That person is no longer here. Nothing agreed." };
  if (request.task === "join") {
    if (!person.joining) return answer("They hold back and leave you room.");
    if (!execute)
      return { line: person.name + " · “" + person.joining + "”", ok: true, offer: request };
    m.partner = person.id;
    return answer("They join you, watching for your lead.");
  }
  if (request.task === "demonstrate") {
    const cue = room.cues?.find((c) => c.id === request.focus && c.person === person.id);
    if (!cue) return answer("They have nothing of their own to demonstrate here.");
    if (!execute) return propose();
    return answer(cue.evidence);
  }
  const prop = room.props?.find((p) => p.id === request.item);
  if (!prop || prop.owner !== person.id) return answer("That isn’t theirs to handle.");
  if (!present(prop, s, m)) return answer("There’s no " + prop.name + " to hand here.");
  if (physicalOffer(request) && m.objects.some((o) => o.id === prop.id))
    return answer("They have no second " + prop.name + " to spare.");
  if (request.task === "view") {
    if (!prop.closeUp) return answer("They can’t give you a closer look at the " + prop.name + ".");
    if (!execute) return propose();
    return {
      ok: true,
      line: person.name + " shows you the " + prop.name + " up close without letting go.",
      performed: prop.closeUp,
    };
  }
  if (request.task === "pass") {
    if (prop.kind !== "paper" && prop.kind !== "token")
      return answer("They keep the " + prop.name + " in place.");
    if (!execute) return propose();
    m.objects.push({ id: prop.id, area: room.id, where: "hand", shape: "" });
    return { ok: true, line: person.name + " puts the " + prop.name + " in your hand." };
  }
  if (request.task !== "check" || prop.kind !== "labels")
    return answer("There’s no list of labels on the " + prop.name + ".");
  if (!shortName(request.detail)) return { ok: false, line: "Which name should they look for?" };
  if (!execute) return propose();
  const name = request.detail.normalize("NFKC").trim().replace(/\s+/g, " ").toLowerCase();
  const found =
    prop.known?.some((label) => label.toLowerCase() === name) ||
    incidental(m, s, "label|" + prop.id + "|" + name);
  return answer(
    "They check the " +
      prop.name +
      " and " +
      (found
        ? "point out “" + request.detail + "” on a label."
        : "shake their head. No label reads “" + request.detail + "”."),
  );
}
