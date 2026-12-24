/** The floor the test fight is fought on, drawn as a map so it can be tuned by eye.
 *
 * One room and three ways across it: behind the bar, over the dance floor, and along the
 * booths. Every way has something to hide behind and somewhere it can be got round. */
import type { Arena, CoverPiece } from "../battlefield";
import { battlefieldProp, placeProp } from "../battlefieldProps";
import { TILE_METRES, type Tile } from "../grid";
import { walls } from "../interiorRecipes";
import { compositionSelection } from "../sceneComposition";
import type { EnvironmentArt, SceneEnvironment, SceneZone, ZoneKind } from "../sceneEnvironment";
import type { SkirmishFloor } from "./fight";
import type { FoeRole } from "./rules";

/** Far wall first, the way the board shows it: up the page is away from the camera. */
const MAP = [
  "###############",
  "#A..BBBB...R..#",
  "#............h+",
  "#...CCCC...S.f#",
  "#........g....#",
  "#..P....P..J.g#",
  "#.....r....J..#",
  "+Y..S....P.S..#",
  "+.........r...#",
  "#..t.T..t.T.f.#",
  "#..t.T..t.T.V.#",
  "###############",
].reverse();
const THINGS: Record<string, [prop: string, art: EnvironmentArt, label: string]> = {
  A: ["arcade_cabinet", "arcade", "Arcade machine"],
  B: ["office_storage", "backbar", "Back bar"],
  C: ["bar_counter", "bar", "The bar"],
  P: ["planter", "planter", "Planter"],
  R: ["server_rack", "server", "Lighting rack"],
  S: ["audio_stack", "speaker", "Speaker stack"],
  J: ["dj_console", "dj", "DJ booth"],
  T: ["lounge_seat", "seat-reverse", "Booth"],
  t: ["lounge_seat", "seat", "Booth"],
  V: ["arcade_cabinet", "arcade", "Arcade machine"],
};
const ZONES: [id: string, kind: ZoneKind, col: number, row: number, cols: number, rows: number][] =
  [
    ["bar", "service", 1, 8, 9, 3],
    ["performance", "performance", 10, 3, 4, 8],
    ["reception", "reception", 1, 3, 4, 5],
    // Nothing stands on the dance floor itself: what is left there is people.
    ["dance", "dance", 5, 3, 3, 5],
    ["rail", "performance", 8, 3, 2, 5],
    ["seating", "seating", 1, 1, 13, 2],
    ["door_street", "doorway", 0, 3, 1, 2],
    ["door_back", "doorway", 14, 9, 1, 1],
  ];
const POSTS: Record<string, FoeRole> = { r: "rusher", g: "gunner", f: "flanker", h: "handler" };

const found = (mark: string): Tile[] =>
  MAP.flatMap((line, row) => [...line].flatMap((c, col) => (c === mark ? [{ col, row }] : [])));

export function clubFloor(): SkirmishFloor {
  const extent = { width: MAP[0]!.length * TILE_METRES, height: MAP.length * TILE_METRES };
  const zones: SceneZone[] = ZONES.map(([id, kind, col, row, cols, rows]) => ({
    id,
    kind,
    rect: {
      x: col * TILE_METRES,
      y: row * TILE_METRES,
      width: cols * TILE_METRES,
      height: rows * TILE_METRES,
    },
    axis: "y",
  }));
  const cover: CoverPiece[] = [];
  const props: SceneEnvironment["props"] = [];
  const clusters: SceneEnvironment["clusters"] = [];
  for (const [mark, [key, art, label]] of Object.entries(THINGS)) {
    const prop = battlefieldProp(key)!;
    const wide = prop.sections.length;
    found(mark)
      .filter((_, i) => i % wide === 0)
      .forEach(({ col, row }) => {
        const id = `${art}_${col}_${row}`;
        const zone = zones.find(
          ({ rect: r }) =>
            col * 2 >= r.x && col * 2 < r.x + r.width && row * 2 >= r.y && row * 2 < r.y + r.height,
        )!;
        // Whatever looks across the room is turned to face it.
        const rotation = art === "dj" || art === "speaker" ? 90 : 0;
        clusters.push({ id, kind: key, zoneId: zone.id, reason: label });
        for (const piece of placeProp(prop, { x: col * 2, y: row * 2 }, id, rotation)) {
          // The old fight lets people step over low things. Here a thing you can hide behind is
          // a thing in the way: a planter anybody can walk through is no cover at all.
          cover.push({ ...piece, label, blocksMovement: true });
          props.push({ coverId: piece.id, art, rotation, clusterId: id });
        }
      });
  }
  const [start] = found("Y");
  const arena: Arena = {
    key: "skirmish:club",
    label: "Totentanz",
    extent,
    playerStart: { x: start!.col * 2 + 1, y: start!.row * 2 + 1 },
    hostileSlots: [],
    cover,
    environment: {
      version: 1,
      recipe: "nightclub",
      recipeVersion: 6,
      composition: compositionSelection("nightclub", 1),
      seed: 1,
      entrances: [],
      zones,
      structures: walls(zones, extent),
      clusters,
      props,
      dressing: [],
      interior: {
        connections: [
          { zoneId: "door_street", from: "reception", to: "outside" },
          { zoneId: "door_back", from: "performance", to: "outside" },
        ],
        // Somewhere to stand in each part of the room, as every saved room must say.
        access: zones
          .filter((z) => z.kind !== "doorway")
          .flatMap(({ id, rect: r }) => {
            const free = MAP.flatMap((line, row) =>
              [...line].map((mark, col) => ({ mark, x: col * 2 + 1, y: row * 2 + 1 })),
            ).find(
              ({ mark, x, y }) =>
                !(mark in THINGS) && x > r.x && x < r.x + r.width && y > r.y && y < r.y + r.height,
            )!;
            return { id: `${id}_floor`, zoneId: id, position: { x: free.x, y: free.y }, label: id };
          }),
      },
    },
  };
  const posts = Object.fromEntries(
    Object.entries(POSTS).map(([mark, role]) => [role, found(mark)]),
  ) as Record<FoeRole, Tile[]>;
  return { arena, start: start!, posts, door: { col: 13, row: 9 } };
}
