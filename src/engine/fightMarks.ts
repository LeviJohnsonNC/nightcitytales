/** What a fight in Life leaves behind, once the bruises are paid for.
 *
 * Who is dead, who will remember it, who wants another go, what the city heard and what is
 * lying in pieces. All of it is read off the fight's own receipts: a gunshot nobody fired
 * never reaches the police, and nobody dies because the prose said so. The figures are
 * life-fight.json. Pure: `features/life/gm/gmFightOps.ts` writes it down. */
import data from "@/data/rules/life-fight.json";
import type { Observation, ObservationReport } from "./clocks";
import { findFactionIn, type FactionId } from "./factions";
import {
  LEDGER_EVENTS,
  readSomebodySaved,
  readThingWent,
  type LifeFightMarks,
  type ThingWent,
} from "./ledger";
import { counted, isExtra, listed, type LifeFight, type LifeFightResult } from "./lifeFight";
import type { Response } from "./places";
import {
  isBlast,
  looksLikeAPerson,
  readSettlement,
  settlementAttackCounts,
  type SettlementEvent,
} from "./settlement";

export const FIGHT_SOURS: number = data.marks.sours;
export const GRUDGES_MOST: number = data.marks.grudgesMost;
/** Days before somebody with a grudge does something about it. */
export const GRUDGE_DUE_DAYS: number = data.marks.grudgeDays;
export const REPAIR_DAYS: number = data.marks.repairDays;

type Person = { id: string; name: string };

/** Whose people these were, when it is plain. Their own name for themselves says it, and a
 * police officer is one whatever anybody calls them. Never guessed from the district. */
function whoseAre(fight: LifeFight): FactionId | null {
  if (fight.against.some((f) => f.kind === "cop")) return "ncpd";
  for (const { name } of fight.against) {
    const id = findFactionIn(name);
    if (id) return id;
  }
  return null;
}

/** Whoever is dead of it that the player might have killed: nobody who stood beside them. */
const theirDead = ({ dead, beside }: LifeFightResult) =>
  dead.filter((d) => !beside.some((b) => b.id === d.id));

/** What the city noticed. A fist fight nobody died in is not police business. */
function noticedBy(
  fight: LifeFight,
  result: LifeFightResult,
  events: SettlementEvent[],
  playerName: string,
): { reports: ObservationReport[]; armed: boolean } {
  const factionId = whoseAre(fight);
  // Shooting up the furniture is as loud as shooting at people.
  const { shots, cover } = settlementAttackCounts(events);
  const armed = shots + cover > 0 || events.some(isBlast) || result.dead.length > 0;
  if (!armed && !factionId) return { reports: [], armed };
  const counts = new Map<Observation, number>([["killed", theirDead(result).length]]);
  for (const { observation, count } of readSettlement({ events, playerName }))
    if (observation === "wounded" || observation === "loud") counts.set(observation, count);
  // Somebody with no part in it got a good look, and went home to tell it.
  const fought = new Set([...fight.against, ...result.beside].map((p) => p.id));
  const saw = [...result.ran, ...result.watched].some((p) => !fought.has(p.id));
  if (armed && saw) counts.set("witness", 1);
  return {
    armed,
    reports: [...counts].flatMap(([observation, count]) =>
      Array.from({ length: Math.min(count, 4) }, () => ({ observation, factionId })),
    ),
  };
}

/** Everybody there who has a name, and the one thing they will not forget. */
function rememberedBy(
  fight: LifeFight,
  result: LifeFightResult,
  day: number,
  saved: readonly Person[],
): LifeFightMarks["remember"] {
  const has = (list: readonly Person[], id: string) => list.some((p) => p.id === id);
  const said = (who: string, fact: string) => ({ who, fact: `${fact}, day ${day}` });
  const { ending, dead, down, ran, beside } = result;
  const left = [...fight.against, ...beside, ...fight.others].filter(
    (p, i, all) => !isExtra(p.id) && !has(dead, p.id) && all.findIndex((q) => q.id === p.id) === i,
  );
  const died = dead.filter((p) => !isExtra(p.id));
  return left.map(({ id }) => {
    if (has(beside, id))
      return said(
        id,
        `took the player’s side in a fight${has(saved, id) ? ", went down bleeding, and the player got to them in time" : has(down, id) ? " and was badly hurt for it" : ""}`,
      );
    if (has(fight.against, id))
      return said(
        id,
        has(down, id)
          ? "was put on the floor by the player in a fight"
          : has(ran, id) && ending !== "lost"
            ? "fought the player and had to back off"
            : ending === "lost"
              ? "fought the player and beat them"
              : "fought the player, who got away",
      );
    if (has(down, id)) return said(id, "was badly hurt in the player’s fight, with no part in it");
    return said(
      id,
      died.length
        ? `was there when ${listed(died.map((p) => p.name))} died in the player’s fight`
        : dead.length
          ? "was there when somebody died in the player’s fight"
          : `saw the player fight ${counted(fight.against)}`,
    );
  });
}

/** What went up, caught fire or came down on somebody, off the fight's own rows. */
export function whatTheRoomDid(events: readonly SettlementEvent[]): string[] {
  const all = events.flatMap((e) =>
    e.type === LEDGER_EVENTS.coverDamage ? (readThingWent(e.data) ?? []) : [],
  );
  const did = (went: ThingWent) => [
    ...new Set(all.filter((t) => t.went === went).map((t) => `the ${t.label}`)),
  ];
  const up = did("blew up");
  const still = did("set burning").filter((t) => !up.includes(t));
  const over = did("pushed over");
  const say = (things: string[], what: string) =>
    things.length ? [`${capital(listed(things))} ${what}.`] : [];
  return [
    ...say(up, "blew up"),
    ...say(still, "had been set alight, and had not gone up when it ended"),
    ...(did("caught fire").length ? ["Part of the place was on fire. It has burned out."] : []),
    ...say(over, over.length === 1 ? "was pushed over" : "were pushed over"),
  ];
}
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Whether anybody has called it in, in words, since how long they take is not for saying. */
function calledIn(response: Response | undefined): string {
  if (!response) return "";
  const line = data.marks.calledIn[response.tier as keyof typeof data.marks.calledIn];
  return line?.replace("{who}", response.who.replace(/ \(.*\)$/, "")) ?? "";
}

/** Whoever on the player's side went down and was got to, by anybody or by the player. */
export function savedIn(
  result: Pick<LifeFightResult, "beside">,
  events: readonly SettlementEvent[],
  by?: string,
): Person[] {
  const rows = events.flatMap((e) =>
    e.type === LEDGER_EVENTS.fightGoal ? (readSomebodySaved(e.data) ?? []) : [],
  );
  return result.beside.filter((p) =>
    rows.some((r) => r.combatant === p.name && (!by || r.savedBy === by)),
  );
}

export type FightAftermath = {
  /** People who are dead for good. Strangers nobody can name are only counted. */
  deaths: Person[];
  /** Everybody dead, strangers included, but for whoever died on the player's side. */
  bodies: number;
  /** The one person who will come looking for the player over it. */
  grudge: Person | null;
  reports: ObservationReport[];
  /** What the GM is told about who is on the way. */
  police: string;
  marks: LifeFightMarks;
};

export function fightAftermath(input: {
  fight: LifeFight;
  result: LifeFightResult;
  /** The fight's own rows, from its first to its last. */
  events: SettlementEvent[];
  playerName: string;
  at: string;
  /** The made-up room it was fought in, by name, when it was not the place itself. */
  room?: string | undefined;
  day: number;
  response: Response | undefined;
}): FightAftermath {
  const { fight, result, day } = input;
  const saved = savedIn(result, input.events, input.playerName);
  const named = (people: readonly Person[]) => people.map((p) => p.id).filter((id) => !isExtra(id));
  const hurt = named(result.down);
  const [harm, caught] = [
    hurt.filter((id) => fight.against.some((p) => p.id === id)),
    hurt.filter(
      (id) => fight.others.some((p) => p.id === id) && !result.beside.some((p) => p.id === id),
    ),
  ];
  const { reports, armed } = noticedBy(fight, result, input.events, input.playerName);
  const deaths = result.dead.filter((p) => !isExtra(p.id));
  const alive = (p: Person) => !result.dead.some((d) => d.id === p.id);
  const count = (what: Observation) => reports.filter((r) => r.observation === what).length;
  return {
    deaths,
    bodies: theirDead(result).length,
    // Whoever won has nothing to settle, and a grudge needs somebody to have it.
    grudge:
      result.ending === "won"
        ? (fight.against.find(
            (p) => alive(p) && looksLikeAPerson(p.name) && !/^(the|an?|some|your) /i.test(p.name),
          ) ?? null)
        : null,
    reports,
    police: armed && result.ending !== "lost" ? calledIn(input.response) : "",
    marks: {
      at: input.at,
      remember: rememberedBy(fight, result, day, saved),
      warmer: [
        ...fight.against
          .filter((p) => !isExtra(p.id) && alive(p))
          .map((p) => ({ who: p.id, by: FIGHT_SOURS })),
        // Nobody forgets who came back for them.
        ...saved.filter(alive).map((p) => ({ who: p.id, by: 1 })),
      ],
      killed: count("killed"),
      loud: count("loud") > 0,
      seen: count("witness") > 0,
      broken: result.broken,
      wrecked: result.wrecked,
      ground: fight.ground?.at ?? "here",
      ...(input.room && { room: input.room }),
      ...(result.ending === "won" && { stayed: true }),
      ...(result.beside.length && { beside: result.beside.map((p) => p.id) }),
      ...(saved.length && { saved: named(saved) }),
      ...(harm.length && { harm }),
      ...(caught.length && { caught }),
    },
  };
}
