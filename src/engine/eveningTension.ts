/** One pressure running through an evening, and what the engine lets it do.
 *
 * The GM picks what somebody does from the moves legal right now and supplies
 * the words. This module owns which moves those are, what each one changes,
 * who perceived it and what is left behind afterwards. Nothing in a generated
 * line is read back into state. Pure, like the rest of the evening. */
import data from "@/data/atlas/evening-tensions.json";
import catalog from "@/data/rules/catalog.json";
import type { EveningCue, EveningPerson, EveningVenue } from "./eveningVenue";
import { COMBAT_GOALS, type CombatGoal } from "./combatGoal";
import type { SceneFacts } from "./sceneFacts";
import { isThreatKey } from "./threats";

/** Something particular people saw or heard. Never recounted to anyone who didn't. */
export type Sighting = { day: number; detail: string; audience: string[] };
export type FightEnding = "won" | "lost" | "left";
export type Tension = {
  id: string;
  day: number;
  /** The minute of that day when it comes to a head, with or without the player. */
  until: number;
  stage: "open" | "warned" | "fight" | "settled";
  ending?: string | undefined;
  /** Terms on the table, and everyone who heard them. */
  terms?: { id: string; heard: string[] } | undefined;
  noticed: string[];
  /** Somebody has made up their mind, whatever else happens. */
  swayed?: string | undefined;
  drew?: "player" | "them" | undefined;
  /** The evening request that opened the fight. Its receipt is read by this. */
  fight?: string | undefined;
  /** How it came out. Set once. */
  outcome?: string | undefined;
  absent: string[];
  seen: Sighting[];
};

type Terms = {
  id: string;
  label: string;
  line: string;
  accepted: string;
  ending: string;
  cost: number;
  sends?: string | undefined;
};
type Helper = {
  id: string;
  person: string;
  means: string;
  line: string;
  cue?: string | undefined;
  after?: number | undefined;
  ending?: string | undefined;
  sways?: string | undefined;
};
type Outcome = {
  line: string;
  seen: string;
  knows: Record<string, string[]>;
  /** What the rooms look like for the rest of that night, when it emptied them. */
  rooms?: Record<string, string> | undefined;
};
export type TensionDef = {
  id: string;
  location: string;
  minutes: number;
  threat: string;
  goal: CombatGoal;
  person: EveningPerson;
  details: Record<string, string>;
  cues: (EveningCue & { area: string })[];
  knows: Record<string, string[]>;
  terms: Terms[];
  helpers: Helper[];
  warned: string;
  reopened: string;
  backsDown: string;
  draws: string;
  attacked: string;
  clear: string;
  scene: {
    recipe: NonNullable<SceneFacts["locationType"]>;
    zone: string;
    label: string;
    narration: string;
    objects: SceneFacts["objects"];
    entrance: SceneFacts["entrances"][number];
  };
  result: Record<string, string>;
  outcomes: Record<string, Outcome>;
  fight: { action: string; killed: string } & Record<FightEnding, string>;
};

const bands = catalog._rules.priceCategoryLadder.bands as {
  category: string;
  maxCost: number | null;
}[];
function categoryCost(category: string | undefined) {
  if (category === undefined) return 0;
  const cost = bands.find((b) => b.category === category)?.maxCost;
  if (!cost) throw Error(`Unknown price category ${category}`);
  return cost;
}

type Raw = (typeof data.tensions)[number];
/** Check every cross-reference before any of it can reach a save. */
export function readTension(raw: Raw): TensionDef {
  const terms = raw.terms.map(
    ({ price, ...t }: Raw["terms"][number] & { price?: string }): Terms => ({
      ...t,
      cost: categoryCost(price),
    }),
  );
  const helpers = raw.helpers as Helper[];
  const cues = raw.cues.map((c) => {
    if (c.sense !== "sight" && c.sense !== "sound") throw Error(`Invalid cue ${c.id}`);
    return { ...c, sense: c.sense } as EveningCue & { area: string };
  });
  const goal = raw.goal as CombatGoal;
  const outcomes = raw.outcomes as unknown as Record<string, Outcome>;
  const result = raw.result as Record<string, string>;
  const endings = [
    "none",
    "stood_down",
    "won",
    "lost",
    "left",
    ...terms.map((t) => t.ending),
    ...helpers.flatMap((h) => h.ending ?? []),
  ];
  if (
    !isThreatKey(raw.threat) ||
    !COMBAT_GOALS.includes(goal) ||
    endings.some((e) => !outcomes[result[e] ?? ""]) ||
    helpers.some(
      (h) =>
        (!h.ending && !outcomes[h.sways ?? ""]) || (h.cue && !cues.some((c) => c.id === h.cue)),
    ) ||
    new Set([...terms, ...helpers].map((x) => x.id)).size !== terms.length + helpers.length
  )
    throw Error(`${raw.id} has an invalid ending, helper or threat`);
  return {
    ...raw,
    goal,
    cues,
    terms,
    helpers,
    outcomes,
    result,
    details: raw.details,
    knows: raw.knows,
    scene: raw.scene as TensionDef["scene"],
    fight: raw.fight,
  };
}
const defs = data.tensions.map(readTension);
export function tensionAt(location: string): TensionDef | null {
  return defs.find((d) => d.location === location) ?? null;
}

const LAST_MINUTE = 1439;
type Clock = { day: number; minute: number };
export function startTension(def: TensionDef, clock: Clock): Tension {
  return {
    id: def.id,
    day: clock.day,
    until: Math.min(clock.minute + def.minutes, LAST_MINUTE),
    stage: "open",
    noticed: [],
    absent: [],
    seen: [],
  };
}
export const copyTension = (t: Tension): Tension => ({
  ...t,
  noticed: [...t.noticed],
  absent: [...t.absent],
  seen: t.seen.map((s) => ({ ...s, audience: [...s.audience] })),
});

/** They are at the venue until it is over, or until they leave of their own accord. */
export function presentIn(t: Tension) {
  return !t.outcome && (t.stage !== "settled" || t.ending === "agreed");
}
/** Still a live question that somebody could answer differently. */
const unsettled = (t: Tension) => !t.outcome && (t.stage === "open" || t.stage === "warned");

/** The room as it stands tonight. Never edits the authored venue. */
export function tonightVenue(v: EveningVenue, t: Tension | undefined, day: number): EveningVenue {
  const def = t && tensionAt(v.location);
  if (!def || def.id !== t.id) return v;
  const here = presentIn(t);
  const knows = t.outcome ? def.outcomes[t.outcome]!.knows : def.knows;
  const rooms = t.outcome && t.day === day ? def.outcomes[t.outcome]!.rooms : undefined;
  const people = v.people
    .filter((p) => !t.absent.includes(p.id))
    .map((p) => ({ ...p, knowledge: [...p.knowledge, ...(knows[p.id] ?? [])] }));
  return {
    ...v,
    people: here ? [...people, def.person] : people,
    areas: v.areas.map((area) => ({
      ...area,
      ...(rooms?.[area.id] && { description: rooms[area.id]! }),
      // Nothing authored about a running rink is true of an empty one.
      details: rooms
        ? []
        : !t.outcome && def.details[area.id]
          ? [...area.details, def.details[area.id]!]
          : area.details,
      cues: [
        ...(area.cues ?? []).filter((c) =>
          rooms ? c.survey : !c.person || !t.absent.includes(c.person),
        ),
        ...(here ? def.cues.filter((c) => c.area === area.id) : []),
      ],
    })),
  };
}

/** The minutes ran out. Returns the line for anyone there to see it. */
export function passTension(def: TensionDef, t: Tension, now: Clock, witnesses: string[]) {
  if (t.outcome || t.stage === "fight" || (t.day === now.day && now.minute < t.until)) return null;
  const natural = def.result[t.ending ?? "none"]!;
  t.outcome = natural === def.result["none"] && t.swayed ? t.swayed : natural;
  t.stage = "settled";
  delete t.terms;
  const { line, seen } = def.outcomes[t.outcome]!;
  t.seen.push({ day: t.day, detail: seen, audience: witnesses });
  return line || null;
}

export type Move = { id: string; means: string };
/** What this speaker may do about it, judged from state and from what the
 * player just did. An empty list means they can only talk. */
export function tensionMoves(
  def: TensionDef,
  t: Tension | undefined,
  speaker: string,
  player: { cash: number; challenge: boolean; exchanges: number },
): Move[] {
  if (!t || !unsettled(t)) return [];
  if (speaker !== def.person.id)
    return def.helpers
      .filter(
        (h) =>
          h.person === speaker &&
          (!h.sways || t.swayed !== h.sways) &&
          (h.after === undefined || player.exchanges >= h.after) &&
          (!h.cue || t.noticed.includes(h.cue) || t.stage === "warned"),
      )
      .map(({ id, means }) => ({ id, means }));
  const moves: Move[] = def.terms
    .filter((terms) => terms.cost <= player.cash && t.terms?.id !== terms.id)
    .map((terms) => ({ id: terms.id, means: "Put these terms to them. " + terms.line }));
  if (t.stage === "open")
    return [
      { id: "warn", means: "Warn them off with one specific threat. You mean it." },
      ...moves,
    ];
  moves.push({
    id: "back_down",
    means:
      "Give it up and go home. Only if they have given you a reason that matters to you, or shown you it isn't worth it.",
  });
  // Shooting takes a player who knowingly pushed back at a threat they heard.
  // No amount of ordinary conversation can end in a drawn gun.
  if (player.challenge)
    moves.push({ id: "draw", means: "You weren't bluffing. Draw the pistol. The fight starts." });
  return moves;
}

export type Moved = { line: string; draws?: true };
/** Apply one move already confirmed legal. Edits the copy it is given. */
export function applyMove(def: TensionDef, t: Tension, id: string, audience: string[]): Moved {
  const saw = (detail: string) => t.seen.push({ day: t.day, detail, audience: [...audience] });
  const { name } = def.person;
  const helper = def.helpers.find((h) => h.id === id);
  if (helper) {
    if (helper.sways) t.swayed = helper.sways;
    if (helper.ending) {
      settle(t, helper.ending);
      saw(helper.line);
    }
    return { line: helper.line };
  }
  const terms = def.terms.find((x) => x.id === id);
  if (terms) {
    t.stage = "warned";
    t.terms = { id, heard: [...audience] };
    saw(name + " put terms to the player.");
    return { line: terms.line };
  }
  if (id === "warn") {
    t.stage = "warned";
    saw(name + " threatened the player.");
    return { line: def.warned };
  }
  if (id === "back_down") {
    settle(t, "stood_down");
    saw(def.backsDown);
    return { line: def.backsDown };
  }
  if (id === "draw") {
    t.drew = "them";
    return { line: def.draws, draws: true };
  }
  throw Error("Unknown move.");
}
function settle(t: Tension, ending: string) {
  t.stage = "settled";
  t.ending = ending;
  delete t.terms;
}

export function openTerms(def: TensionDef, t: Tension | undefined): Terms | null {
  return (t?.terms && unsettled(t) && def.terms.find((x) => x.id === t.terms!.id)) || null;
}
/** The player's answer to the terms on the table. */
export function answerTerms(
  def: TensionDef,
  t: Tension,
  accept: boolean,
  audience: string[],
): { line: string; cost: number; sends?: string | undefined } {
  const terms = openTerms(def, t);
  if (!terms) throw Error("Those terms are no longer on the table.");
  if (!accept) {
    delete t.terms;
    return { line: def.person.name + " doesn't take that hand out of the raincoat.", cost: 0 };
  }
  settle(t, terms.ending);
  t.seen.push({ day: t.day, detail: terms.accepted, audience });
  return { line: terms.accepted, cost: terms.cost, sends: terms.sends };
}

/** Walking somewhere changes what is on the table. */
export function walkTension(def: TensionDef, t: Tension, to: string): string | null {
  if (!presentIn(t)) return null;
  delete t.terms;
  if (t.ending === "agreed" && to === def.person.area) {
    t.stage = "warned";
    delete t.ending;
    return def.reopened;
  }
  return null;
}

export type FightReport = {
  ending: FightEnding;
  /** Scene people no longer on their feet, by their evening id. */
  down: string[];
  /** Among them, anybody the receipt says is dead. */
  dead: string[];
};
/** Read a finished fight back into the evening. Called with an immutable
 * receipt, so opening the scene twice gives the same answer twice. */
export function returnFromFight(
  def: TensionDef,
  t: Tension,
  report: FightReport,
  witnesses: string[],
  everyone: string[],
) {
  const down = report.down.filter((id) => id !== def.person.id);
  t.stage = "settled";
  t.ending = report.ending;
  t.outcome = def.result[report.ending]!;
  t.absent = [...new Set([...t.absent, ...down])];
  const standing = (ids: string[]) => ids.filter((id) => !down.includes(id));
  const first =
    t.drew === "player"
      ? "The player went for " + def.person.name
      : def.person.name + " drew first";
  const killed = report.ending === "won" && report.dead.includes(def.person.id);
  const after = {
    won: def.person.name + (killed ? " was killed." : " lost."),
    lost: "The player went down.",
    left: "The player got out through the street door.",
  }[report.ending];
  t.seen.push(
    { day: t.day, detail: first + " at the rail. " + after, audience: standing(witnesses) },
    {
      day: t.day,
      detail: "Shots at the rail. " + def.outcomes[t.outcome]!.seen,
      audience: standing(everyone),
    },
  );
  return { action: def.fight.action, reply: killed ? def.fight.killed : def.fight[report.ending] };
}

/** Only what the speaker and everyone listening already know first-hand. */
export function sharedSightings(t: Tension | undefined, audience: string[]) {
  if (!t || !audience.length) return [];
  return t.seen
    .filter((s) => audience.every((id) => s.audience.includes(id)))
    .map((s) => s.detail)
    .slice(-6);
}
