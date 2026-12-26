/** The map of a fight in Life: the place they were already in, and everybody who was there. */
import type { AuthoredScene, SceneActor } from "./authoredScene";
import { rangeMetres, type Arena, type Point } from "./battlefield";
import { shotObstacles } from "./cover";
import { openWaysOut } from "./waysOut";
import { exitsOf } from "./skirmish/exits";
import { centreOf, gridExtent, reachableTiles, TILE_METRES, tileKey, tileOf } from "./grid";
import {
  crowdSize,
  fighterProfile,
  listed,
  type FightPerson,
  type LifeFight,
  type LifeFighter,
} from "./lifeFight";
import { groundName, type OutdoorHour } from "./outdoors";
import { readSceneManifest } from "./persistentScene";
import { roomKindSpec, type MadeUpRoom } from "./indoors";
import {
  groundScene,
  madeUpNames,
  madeUpScene,
  partAt,
  roomAt,
  roomNames,
  spotOf,
} from "./placeLayout";
import type { SceneZone } from "./sceneEnvironment";
import { squaresAt } from "./standingAt";
import { threatFor } from "./threats";

export const LIFE_FIGHT = "life-fight";
const anchorOf = (id: string) => `${LIFE_FIGHT}:${id}`;

const anchored = (origin: unknown): string => {
  const from = origin as { source?: { manifest?: { scene?: { anchor?: unknown } } } } | null;
  return String(from?.source?.manifest?.scene?.anchor ?? "");
};

/** Which narration a saved fight came out of, or null when it is some other fight. */
export const lifeFightId = (origin: unknown): string | null =>
  anchored(origin).startsWith(`${LIFE_FIGHT}:`)
    ? anchored(origin).slice(LIFE_FIGHT.length + 1)
    : null;

const within = (p: Point, { rect }: SceneZone) =>
  p.x > rect.x && p.x < rect.x + rect.width && p.y > rect.y && p.y < rect.y + rect.height;

/** How near somebody has to be to have been talking to them, in metres. */
const TALKING = { min: 4, max: 8 };

/** Put everybody who was in the scene on the map of the place it happened in.
 *
 * Every step has somewhere to fall back to. A fight the player has already read the
 * start of must never fail because a room was too full. */
export function composeLifeFight(input: {
  /** The narration it came out of. One fight each, however often it is asked for. */
  id: string;
  locationKey: string;
  name: string;
  /** Where in the place they were, in whoever's words. */
  where: string;
  fight: LifeFight;
  /** The room the Game Master made up that they were in, when it was not the place itself. */
  room?: MadeUpRoom | null;
  /** Whoever has taken the player's side (`besideNow`). */
  beside?: readonly LifeFighter[];
  /** Pieces an earlier fight here smashed, hauled out and not replaced yet. */
  gone?: readonly string[];
  /** Whether it is light out. Only somebody outside can tell. */
  hour?: OutdoorHour;
  /** They ran for it, and were caught up with on the way out. */
  nearTheDoor?: boolean;
}): AuthoredScene {
  const { fight, locationKey } = input;
  const at = spotOf(locationKey, fight.ground?.at ?? "here");
  // Out in the alley is out in the alley, whoever's flat they came down from.
  const room = at === "here" ? input.room : null;
  const scene = room
    ? madeUpScene(locationKey, room)
    : groundScene(locationKey, fight.ground, input.hour);
  const { arena } = scene.layout;
  const { gone = [] } = input;
  if (gone.length && arena.cover) {
    arena.cover = arena.cover.filter((piece) => !gone.includes(piece.id));
    if (arena.environment)
      arena.environment.props = arena.environment.props.filter((p) => !gone.includes(p.coverId));
  }
  const zones = arena.environment?.zones ?? [];
  const start = arena.playerStart;
  const floor = [
    ...reachableTiles({ arena, cover: {}, from: tileOf(arena, start), allowance: 1000 }).keys(),
  ]
    .map((key) => {
      const [col, row] = key.split(",").map(Number);
      return centreOf({ col: col!, row: row! });
    })
    .filter((p) => !zones.some((z) => z.kind === "doorway" && within(p, z)))
    .sort((a, b) => a.y - b.y || a.x - b.x);

  const said = room
    ? partAt(zones, madeUpNames(room), input.where)
    : at === "here"
      ? roomAt(locationKey, input.where)
      : null;
  const inside = !!arena.environment?.interior;
  const roomy = (z: SceneZone) => floor.filter((p) => within(p, z)).length;
  const main = room && zones.find((z) => z.id === roomKindSpec(room.kind).main);
  const part = inside
    ? (zones.find((z) => z.id === said) ??
      main ??
      zones
        .filter((z) => !["reception", "service", "corridor", "aisle", "doorway"].includes(z.kind))
        .sort((a, b) => roomy(b) - roomy(a))[0])
    : undefined;
  const hub = part
    ? { x: part.rect.x + part.rect.width / 2, y: part.rect.y + part.rect.height / 2 }
    : start;
  const near = (list: Point[], to: Point) =>
    [...list].sort((a, b) => rangeMetres(a, to) - rangeMetres(b, to));
  const here = near(
    floor.filter((p) => (part ? within(p, part) : rangeMetres(p, start) <= 16)),
    hub,
  );
  const clear = (a: Point, b: Point) => shotObstacles(arena, a, b, {}).length === 0;

  const taken: Point[] = [];
  const free = (p: Point) => !taken.some((o) => o.x === p.x && o.y === p.y);
  const take = (p: Point): Point => (taken.push(p), p);

  const names = room ? madeUpNames(room) : at === "here" ? roomNames(locationKey) : {};
  /** Where somebody was, when anybody said: beside a thing, or in one of the rooms. */
  const placeOf = ({ by }: Pick<FightPerson, "by">): Point[] => {
    const beside = squaresAt(arena, by, floor, player);
    const zone = by && !beside.length ? partAt(zones, names, by) : null;
    return zone
      ? near(floor, player).filter((p) =>
          within(
            p,
            zones.find((z) => z.id === zone)!,
          ),
        )
      : beside;
  };

  // The player and the first of them are face to face, wherever there is room to be.
  const fits = (p: Point) =>
    here.filter((q) => {
      const metres = rangeMetres(p, q);
      return metres >= TALKING.min && metres <= TALKING.max && clear(p, q);
    });
  const spots = here.length ? here : near(floor, hub);
  // Whoever it started with stays at what they were doing, and the player is across from it.
  const working = squaresAt(arena, fight.against[0]?.by, here, hub);
  const player: Point = take(
    (working.length
      ? spots.find((p) => {
          const facing = fits(p);
          return facing.length >= fight.against.length && facing.some((q) => working.includes(q));
        })
      : undefined) ??
      spots.find((p) => fits(p).length >= fight.against.length) ??
      [...spots].sort((a, b) => fits(b).length - fits(a).length)[0] ??
      start,
  );
  const face = near(fits(player), player);
  const placeFoe = (foe: FightPerson) =>
    take(
      placeOf(foe).find((p) => free(p) && face.includes(p)) ??
        face.find(free) ??
        near(floor, player).find((p) => free(p) && rangeMetres(p, player) >= TALKING.min) ??
        near(floor, player).find(free) ??
        player,
    );
  const actors: SceneActor[] = fight.against.map((foe) => ({
    id: foe.id,
    name: foe.name,
    ...(foe.look && { look: foe.look }),
    side: "hostile",
    position: placeFoe(foe),
    profile: { ...threatFor(fighterProfile(foe.kind)) },
  }));
  const foes = actors.map((a) => a.position);

  // Nobody watching is standing between them, and everybody else is spread about.
  const between = (p: Point) =>
    foes.some(
      (f) => rangeMetres(p, player) + rangeMetres(p, f) < rangeMetres(player, f) + 2 && free(p),
    );
  const spaced = (p: Point, metres: number) => taken.every((o) => rangeMetres(p, o) >= metres);
  const bystander = ({ id, name, look, by }: FightPerson, among: Point[]) => {
    const spot =
      placeOf({ ...(by && { by }) }).find((p) => free(p) && !between(p)) ??
      among.find((p) => spaced(p, 4) && !between(p)) ??
      near(floor, player).find((p) => spaced(p, 4) && !between(p)) ??
      near(floor, player).find((p) => free(p) && !between(p)) ??
      floor.find(free);
    if (spot)
      actors.push({
        id,
        name,
        ...(look && { look }),
        side: "neutral",
        position: take(spot),
        profile: null,
      });
  };
  for (const beside of input.beside ?? []) {
    const spot = near(floor, player).find((p) => free(p) && !between(p)) ?? floor.find(free);
    if (spot)
      actors.push({
        id: beside.id,
        name: beside.name,
        ...(beside.look && { look: beside.look }),
        side: "friendly",
        position: take(spot),
        profile: { ...threatFor(fighterProfile(beside.kind)) },
      });
  }
  const known = new Set(["player", ...actors.map((a) => a.id)]);
  for (const person of fight.others)
    if (!known.has(person.id)) {
      known.add(person.id);
      bystander(person, near(here, player));
    }
  // A crowd is wherever people are in a place like this, never out the back.
  const crowded = floor.filter((p) => {
    const z = zones.find((zone) => within(p, zone));
    return !z || !["service", "corridor", "road", "crosswalk", "intersection"].includes(z.kind);
  });
  for (let i = 0; i < crowdSize(fight.crowd) && crowded.length; i++) {
    const from = Math.floor((crowded.length * (i + 0.5)) / crowdSize(fight.crowd));
    bystander({ id: `crowd_${i}`, name: `Bystander ${i + 1}` }, [
      ...crowded.slice(from),
      ...crowded.slice(0, from),
    ]);
  }

  arena.playerStart = input.nearTheDoor ? byTheDoor(arena, player, floor.filter(free)) : player;
  arena.hostileSlots = foes;
  if (!room) arena.label = groundName(input.name, at, input.where);
  const { context: _, ...rest } = scene;
  return readSceneManifest({
    version: 1,
    scene: {
      ...rest,
      actors,
      locationKey,
      template: LIFE_FIGHT,
      templateVersion: 1,
      anchor: anchorOf(input.id),
      narration: `You against ${listed(actors.filter((a) => a.side === "hostile").map((a) => a.name))}.`,
    },
  });
}

/** How far from the way out somebody who ran for it was caught, in squares. */
const CAUGHT = 4;
/** As far as they got: a good turn from the nearest way out, or where they were if that is
 * nearer already. */
export function byTheDoor(arena: Arena, from: Point, free: Point[]): Point {
  const walk = (to: Point) =>
    reachableTiles({ arena, cover: {}, from: tileOf(arena, to), allowance: 1000 });
  const mine = walk(from);
  const door = exitsOf(arena)
    .tiles.filter((t) => mine.has(tileKey(t)))
    .sort((a, b) => mine.get(tileKey(a))!.cost - mine.get(tileKey(b))!.cost)[0];
  if (!door) return from;
  const left = walk(centreOf(door));
  const squares = (p: Point) => left.get(tileKey(tileOf(arena, p)))?.cost ?? Infinity;
  const off = (p: Point) => Math.abs(squares(p) - CAUGHT);
  if (squares(from) <= CAUGHT) return from;
  return (
    free
      .filter((p) => squares(p) >= CAUGHT - 1 && squares(p) < squares(from))
      .sort((a, b) => off(a) - off(b) || rangeMetres(a, from) - rangeMetres(b, from))[0] ?? from
  );
}

/** The way out of any fight that began in Life, or null where there is none to offer.
 * `life-v1` is a fight from the separate evening mode Life used to have: a save can still
 * be in the middle of one. */
export const wayOut = (arena: Arena, origin: unknown, at: Point) =>
  lifeFightId(origin) || anchored(origin).startsWith("life-v1:") ? lifeFightExit(arena, at) : null;

/** The nearest way out of a fight in Life, on foot: a street door, the edge of the street, or
 * wherever open ground carries on. */
export function lifeFightExit(
  arena: Arena,
  at: Point,
): { label: string; reached: boolean; metres: number } {
  const environment = arena.environment;
  const steps = [
    ...reachableTiles({ arena, cover: {}, from: tileOf(arena, at), allowance: 1000 }).values(),
  ];
  const doors = (environment?.interior?.connections ?? [])
    .filter((c) => c.to === "outside")
    .flatMap((c) => {
      const zone = environment!.zones.find((z) => z.id === c.zoneId);
      if (!zone) return [];
      const { x, y, width: w, height: h } = zone.rect;
      const beside = Math.max(x - at.x, 0, at.x - x - w) + Math.max(y - at.y, 0, at.y - y - h);
      const walk = steps.filter(({ tile }) => within(centreOf(tile), zone)).map((s) => s.cost);
      return [
        {
          label: c.from === "reception" ? "Street door" : "Back door",
          away: beside > 1 && walk.length ? Math.max(2, Math.min(...walk) * TILE_METRES) : beside,
        },
      ];
    });
  // Outside there is no door, only the edge of what is on the map, and walls in the way.
  const { cols, rows } = gridExtent(arena);
  const open = openWaysOut(arena);
  const edge = steps.filter(({ tile }) =>
    open
      ? open.at(centreOf(tile))
      : !tile.col || !tile.row || tile.col === cols - 1 || tile.row === rows - 1,
  );
  const exits = doors.length
    ? doors
    : [
        {
          label: open?.label ?? "Nearest way out",
          away: edge.length
            ? Math.min(...edge.map((s) => s.cost)) * TILE_METRES
            : Math.min(at.x, at.y, arena.extent.width - at.x, arena.extent.height - at.y) - 1,
        },
      ];
  const { label, away } = exits.sort((a, b) => a.away - b.away)[0]!;
  return { label, reached: away <= 1, metres: Math.max(0, Math.round(away)) };
}
