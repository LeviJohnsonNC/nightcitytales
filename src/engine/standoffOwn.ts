/** What this player, in this place, could do that nobody else could.
 *
 * What they have on them that helps (`standoffEdges`), and up to three moves of their own
 * (`ownMoves`): the one their Role gives them, a friend who is there, and something that is
 * really standing in the room. Each comes out as an idea the player might have typed, so it
 * is rolled, saved and told exactly as one of those is. The figures and every word are
 * standoff.json. Pure. */
import data from "@/data/rules/standoff.json";
import { nearestPointOn, rangeMetres, type Arena } from "./battlefield";
import { catalogItem, type ItemKind } from "./catalog";
import {
  crowdSize,
  listed,
  type FighterKind,
  type FightPerson,
  type LifeFight,
  type LifeFighter,
} from "./lifeFight";
import type { IdeaEnd, IdeaFit, OwnRoll, Standoff, StandoffIdea, StandoffRoll } from "./standoff";

type Edge = { label: string; value: number };
type Group = { ids: Partial<Record<string, number>>; police?: boolean };
type Shown = { skills?: string[]; groups: Group[] };

/** What the player has on them that helps with one of these, best thing first. Two guns
 * frighten nobody more than one does, so only the best of each kind counts. */
export function standoffEdges(input: {
  move: StandoffRoll;
  skillId: string;
  /** Everything fitted and everything carried, as the campaign keeps them. */
  on: readonly { kind: ItemKind; id: string }[];
  /** Guns on show do not make a police officer back off. */
  police: boolean;
}): Edge[] {
  const { move, skillId, on, police } = input;
  const { stare, manner, run, strike }: Record<"stare" | "manner" | "run" | "strike", Shown> =
    data.shows;
  const by =
    move === "run" || move === "strike"
      ? { run, strike }[move]
      : [stare, manner].find((s) => s.skills?.includes(skillId));
  let left = data.shows.most;
  return (by?.groups ?? [])
    .filter((g) => !police || g.police !== false)
    .flatMap(({ ids }) => {
      const best = on
        .map((item) => {
          const key = Object.keys(ids).find((k) =>
            k.endsWith(":") ? item.id.startsWith(k) : item.id === k,
          );
          return { item, value: (key && ids[key]) || 0 };
        })
        .sort((a, b) => b.value - a.value)[0];
      return best?.value ? [best] : [];
    })
    .sort((a, b) => b.value - a.value)
    .flatMap(({ item, value }) => {
      const counts = Math.min(left, value);
      left -= counts;
      return counts ? [{ label: catalogItem(item.kind, item.id).name, value: counts }] : [];
    });
}

/** How somebody's own move changes what the other side brings to it. */
export type Bend = {
  crowd?: "ignored" | "helps" | undefined;
  killers?: "ignored" | undefined;
  dv?: number | undefined;
};
type Words = { name: string; says: string; said: string; win: string; lose: string };
type RoleMove = Words &
  Bend & {
    skills: string[];
    rank: number;
    end: IdeaEnd;
    fit?: IdeaFit;
    clean?: boolean;
    safe?: boolean;
    jams?: boolean;
    warms?: number;
    brings?: FighterKind | null;
    needs?: "people";
    bare?: string;
    police?: Partial<RoleMove>;
  };
const ROLE_MOVES = data.roles as unknown as Partial<Record<string, RoleMove>>;
export const STANDOFF_ROLES: readonly string[] = Object.keys(ROLE_MOVES).filter(
  (k) => k !== "note",
);

/** What a Role's move does besides work or not, against these people. */
export function roleMoveIn(
  role: string | undefined,
  against: readonly LifeFighter[],
): RoleMove | null {
  const move = role && STANDOFF_ROLES.includes(role) ? ROLE_MOVES[role] : undefined;
  if (!move) return null;
  return against.some((f) => f.kind === "cop") ? { ...move, ...move.police } : move;
}

const JAMS = data.jams as Partial<Record<FighterKind, FighterKind>>;
/** What they fight with once theirs has jammed, or null when nothing on them could. */
export const jammed = (kind: FighterKind): FighterKind | null => JAMS[kind] ?? null;

const THINGS = ["scare", "tip", "spark", "drink"] as const;
/** Something standing in the place that could settle it, and which piece of the map it is. */
export type StandoffThing = { how: (typeof THINGS)[number]; name: string; piece: string };
export const isThing = (how: unknown): how is StandoffThing["how"] => THINGS.some((t) => t === how);
export const thingBreaks = (how: StandoffThing["how"]): boolean => data.room[how].breaks;

/** The nearest thing of each kind to where the player is standing, nearest first, off the very map a fight
 * here would be on. */
export function thingsAbout(arena: Arena): StandoffThing[] {
  const at = arena.playerStart;
  const arts = new Map((arena.environment?.props ?? []).map((p) => [p.coverId, String(p.art)]));
  const near = (arena.cover ?? [])
    .map((piece) => ({ piece, away: rangeMetres(at, nearestPointOn(piece.rect, at)) }))
    .filter((p) => p.away <= data.room.reach)
    .sort((a, b) => a.away - b.away);
  return THINGS.flatMap((how) => {
    const names: Partial<Record<string, string>> = data.room[how].arts;
    const nameOf = (id: string) => names[arts.get(id) ?? ""];
    const found = near.find((p) => nameOf(p.piece.id));
    return found
      ? [{ thing: { how, name: nameOf(found.piece.id)!, piece: found.piece.id }, ...found }]
      : [];
  })
    .sort((a, b) => a.away - b.away)
    .map((t) => t.thing);
}

/** A move of the player's own, before anybody has worked out what it is rolled against. */
export type OwnMove = {
  move: OwnRoll;
  name: string;
  says: string;
  /** Whichever of these they are best at is the one it is rolled with. */
  skills: readonly string[];
  idea: Omit<StandoffIdea, "skillId">;
  bend: Bend;
  edges: Edge[];
  /** Kept with the roll, for whoever works out what came of it. */
  role?: string;
  thing?: StandoffThing;
};

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function ownMoves(input: {
  fight: LifeFight;
  now: Standoff;
  /** Their Role, the Rank they hold it at and what the ability is called. */
  role: { id: string; rank: number; ability: string } | null;
  /** Whoever is there and likes them enough to say so, and how much. */
  friend: (FightPerson & { feels: number }) | null;
  things: readonly StandoffThing[];
}): OwnMove[] {
  const { fight, now, role, friend, things } = input;
  if (now.edge || now.end) return [];
  // They have heard it once, and a thing can only be knocked over once.
  const over = (move: OwnRoll) =>
    now.tries.some((t) => t.move === move && (!t.won || move === "room"));
  const lead = listed([now.against[0]!.name]);
  const fill = (text: string, more: Record<string, string> = {}) =>
    Object.entries({ lead, ...more }).reduce(
      (line, [key, name]) =>
        line.replaceAll(`{${key}}`, name).replaceAll(`{${capital(key)}}`, capital(name)),
      text,
    );
  const made = (
    move: OwnRoll,
    from: Words & {
      skills: readonly string[];
      end: string;
      dv?: number | undefined;
      fit?: IdeaFit;
    },
    names?: Record<string, string>,
  ) => ({
    move,
    name: fill(from.name, names),
    says: fill(from.says, names),
    skills: from.skills,
    idea: {
      said: fill(from.said, names),
      win: fill(from.win, names),
      lose: fill(from.lose, names),
      end: from.end as IdeaEnd,
      resisted: from.dv === undefined,
      fit: from.fit ?? ("fair" as const),
    },
  });

  const theirs = role && !over("role") ? roleMoveIn(role.id, now.against) : null;
  const people = crowdSize(fight.crowd) + fight.others.length > 0;
  const own: OwnMove[] = [];
  if (role && theirs && (theirs.needs !== "people" || people)) {
    const bare = theirs.bare && !jammed(now.against[0]!.kind) ? { says: theirs.bare } : {};
    const worth = theirs.rank ? Math.floor(role.rank / theirs.rank) : 0;
    own.push({
      ...made("role", { ...theirs, ...bare }),
      bend: { crowd: theirs.crowd, killers: theirs.killers, dv: theirs.dv },
      edges: worth ? [{ label: role.ability, value: worth }] : [],
      role: role.id,
    });
  }
  if (friend && !over("friend"))
    own.push({
      ...made("friend", data.friend, { friend: listed([friend.name]) }),
      bend: { crowd: "ignored" },
      edges: friend.feels > 0 ? [{ label: friend.name, value: friend.feels }] : [],
    });
  // One is plenty to choose from: whatever is nearest to hand.
  // Nobody who came to kill sits down for a drink first.
  const sits = fight.wants !== "kill";
  const thing = over("room") ? undefined : things.find((t) => sits || t.how !== "drink");
  if (thing) {
    const from: Words & { skills: string[]; end: string; dv?: number } = data.room[thing.how];
    own.push({
      ...made("room", from, { thing: thing.name }),
      bend: { dv: from.dv },
      edges: [],
      thing,
    });
  }
  return own;
}
