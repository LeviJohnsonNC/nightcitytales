/** What the player could do with the room: every car, drum, server and shelf that would do
 * something, what it would do, and who it would do it to. All of it is the engine's answer;
 * nothing here is a rule. */
import { tileKey, type Tile } from "@/engine";
import {
  areaOf,
  dangerAt,
  dangersOf,
  falloutOf,
  fuseArea,
  harmOf,
  metresOf,
  reachesTo,
  refusal,
  SKIRMISH,
  toppleFrom,
  upIn,
  youIn,
  type Danger,
  type Fighter,
  type Skirmish,
} from "@/engine/skirmish";

/** The two things there are to do with something: put a round into it, or a shoulder to it. */
export type RigWay = "wreck" | "topple";
export type Rig = {
  id: string;
  how: RigWay;
  danger: Danger;
  /** Why it cannot be done from here, when it cannot. */
  why: string | null;
  /** Everybody it would reach, if they were still there for it. */
  people: string[];
  tiles: Tile[];
  /** Everything it would take with it. */
  pieces: string[];
  /** It burns first, and goes up once they have had a turn to get clear. */
  late: boolean;
  /** What it would take off each of them. */
  harm: Record<string, readonly [number, number]>;
};
const byKey = (tiles: readonly Tile[]) => new Map(tiles.map((t) => [tileKey(t), t]));

function rig(state: Skirmish, danger: Danger, how: RigWay): Rig {
  const { id } = danger;
  const late = how === "wreck" && danger.kind === "cooks";
  const over = how === "topple" ? toppleFrom(state, youIn(state).tile, id) : null;
  const fall = how === "wreck" && !late ? falloutOf(state, [danger]) : null;
  const tiles = late
    ? [...areaOf(state.arena, danger.pieces, reachesTo(state.arena, "cooks")).values()]
    : (over?.tiles ?? fall?.tiles ?? []);
  const people = fall?.people ?? upIn(state, byKey(tiles)).map((f) => f.id);
  return {
    id,
    how,
    danger,
    why: refusal(state, { kind: how, coverId: id }),
    people,
    tiles,
    pieces: [
      ...(over ?? danger).pieces.map((p) => p.id),
      ...[...(fall?.others ?? []), ...(fall?.later ?? [])].flatMap((d) =>
        d.pieces.map((p) => p.id),
      ),
    ],
    late,
    harm: Object.fromEntries(
      people.flatMap((p) => {
        const range = harmOf(state.fighters[p]!, danger, how);
        return range ? [[p, range]] : [];
      }),
    ),
  };
}
/** What could be done with one of them, whatever would come of it. */
export function rigsAt(state: Skirmish, id: string): Rig[] {
  const danger = dangerAt(state, id);
  if (!danger) return [];
  return (["wreck", "topple"] as const)
    .filter((how) => (how === "wreck" ? danger.kind : danger.tips))
    .map((how) => rig(state, danger, how));
}
export const catches = (state: Skirmish, people: readonly string[], side: Fighter["side"]) =>
  people.filter((id) => id !== "you" && state.fighters[id]!.side === side);
/** What it is worth to them. The ones who are not fighting anybody count against it. */
const worth = (state: Skirmish, { people, late }: Rig) =>
  (catches(state, people, "them").length -
    catches(state, people, "nobody").length * 0.5 -
    catches(state, people, "you").length * 2) *
    (late ? 0.5 : 1) -
  (people.includes("you") ? 3 : 0);

/** Everything that could be used from where the player stands and would catch one of them, the
 * best of it first, and each car only the once. Anything else can still be clicked on. */
export function rigged(state: Skirmish): Rig[] {
  const { tile } = youIn(state);
  const seen = new Set<string>();
  return [...dangersOf(state.arena).keys()]
    .flatMap((id) =>
      rigsAt(state, id).filter((r) => !r.why && catches(state, r.people, "them").length),
    )
    .map((r) => ({
      r,
      worth: worth(state, r),
      far: metresOf(tile, r.danger.pieces.find((p) => p.id === r.id)!.tile),
    }))
    .sort((a, b) => b.worth - a.worth || a.far - b.far)
    .flatMap(({ r }) => {
      const key = r.danger.pieces.map((p) => p.id).join();
      return seen.has(key) ? [] : (seen.add(key), [r]);
    });
}
/** Whether it would hurt one of them and nobody else worth worrying about. */
export const worthIt = (state: Skirmish, r: Rig) =>
  !r.people.includes("you") && catches(state, r.people, "them").length > 0;

export const NOTHING_NEAR = "Nothing in here would catch any of them from where you stand.";

/** Everything about to go up, and when. */
export const burningDown = (state: Skirmish) =>
  state.fuses.map((fuse) => ({
    id: fuse.id,
    pieces: fuse.pieces,
    tiles: [...fuseArea(state.arena, fuse).values()],
    /** Before the player gets another turn: whatever they are going to do, they do it now. */
    now: fuse.side === "them",
  }));

/** What it is called, by how it is drawn. */
const THING: Record<string, string> = {
  drums: "oil drums",
  "fuel-pump": "fuel pump",
  generator: "generator",
  stove: "gas stove",
  "sedan-engine": "car",
  "sedan-cabin": "car",
  motorcycle: "motorbike",
  "camper-a": "camper",
  "camper-b": "camper",
  "boat-a": "boat",
  "boat-b": "boat",
  "engine-cab": "fire engine",
  "engine-pump": "fire engine",
  "engine-body": "fire engine",
  "engine-rear": "fire engine",
  "ambulance-cab": "ambulance",
  "ambulance-body": "ambulance",
  "ambulance-rear": "ambulance",
  "fire-drum": "fire drum",
  campfire: "campfire",
  backbar: "back bar",
  "food-cart": "food cart",
  tent: "tent",
  shelter: "shelter",
  "stall-tech": "stall",
  "stall-greens": "stall",
  "stall-cloth": "stall",
  stock: "stack of stock",
  furnace: "furnace",
  server: "server rack",
  "junction-box": "junction box",
  vending: "vending machine",
  console: "console",
  arcade: "arcade machine",
  dj: "decks",
  speaker: "speaker",
  tv: "wall screen",
  camera: "camera rig",
  capsule: "sleep capsule",
  "lab-bench": "lab bench",
  cooler: "cooler",
  "surgery-chair": "surgery chair",
  shelf: "shelf",
  cabinet: "cabinet",
  locker: "locker",
  wardrobe: "wardrobe",
  bookcase: "bookcase",
  "gear-rack": "gear rack",
  mailboxes: "mailboxes",
  seat: "sofa",
  desk: "desk",
  "desk-reverse": "desk",
  reception: "front desk",
  planter: "planter",
  "container-a": "container",
  "container-b": "container",
  "container-c": "container",
  cargo: "stack of crates",
};
export const thingName = (state: Pick<Skirmish, "arena">, coverId: string) => {
  const art = state.arena.environment?.props.find((p) => p.coverId === coverId)?.art;
  // A rack runs the club lights or the office network, depending on the room.
  if (art === "server") {
    const label = state.arena.cover?.find((c) => c.id === coverId)?.label;
    if (label) return label.toLowerCase();
  }
  return THING[art ?? ""] ?? "furniture";
};
const { fire, sparks } = SKIRMISH.dangers;
/** What comes of it, for somebody who has never tried. */
export const RIG: Record<RigWay, { verb: string; does: (d: Danger) => string }> = {
  wreck: {
    verb: "Shoot it",
    does: ({ kind }) =>
      kind === "blows"
        ? "Goes up right away, and leaves fire behind."
        : kind === "cooks"
          ? "Burns first. It goes up at the start of your next turn."
          : kind === "burns"
            ? `Fire all round it, for ${fire.rounds} turns.`
            : `Jumps to everybody beside it. ${sparks.metal === 2 ? "Twice" : `${sparks.metal} times`} as bad for anything made of metal.`,
  },
  topple: {
    verb: "Push it over",
    does: () => "Comes down on whoever is behind it. They lose their turn.",
  },
};
export const RIG_DOES: Record<NonNullable<Danger["kind"]>, string> = {
  blows: "Blows up",
  cooks: "Burns, then blows up",
  burns: "Catches fire",
  sparks: "Electrocutes",
};
/** Who that is, in a few words. */
export function whoIsIn(state: Skirmish, { people, how }: Rig): string {
  const [them, others] = [
    catches(state, people, "them").length,
    catches(state, people, "nobody").length + catches(state, people, "you").length,
  ];
  if (!people.length) return how === "topple" ? "Nobody under it" : "Nobody near it";
  return [
    people.includes("you") && "you",
    them && `${them} of them`,
    others && `${others} who ${others > 1 ? "aren’t" : "isn’t"} fighting you`,
  ]
    .filter(Boolean)
    .join(", ")
    .replace(/^/, "Catches ");
}
