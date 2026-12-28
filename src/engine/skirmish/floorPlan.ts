/** A floor drawn as a map in text, so that it can be tuned by eye: far wall first, the way
 * the board shows it. */
import type { Arena, CoverPiece } from "../battlefield";
import { battlefieldProp, placeProp } from "../battlefieldProps";
import { TILE_METRES, type Tile } from "../grid";
import type { EnvironmentArt, SceneEnvironment, SceneZone, ZoneKind } from "../sceneEnvironment";
import type { FoeRole } from "./rules";

export type SkirmishFloor = {
  arena: Arena;
  start: Tile;
  /** Where the first lot can be standing, by what they do. */
  posts: Partial<Record<FoeRole, Tile[]>>;
  door: Tile;
};
/** What a mark on the map is. `art` is one drawing, or one for each section of it. */
export type Thing = {
  prop: string;
  art: EnvironmentArt | readonly EnvironmentArt[];
  label: string;
  /** Turned to run up the page, or to look across the room. */
  turned?: boolean;
  /** More than anything here can shoot its way through. */
  solid?: boolean;
};
export type ZoneRow = readonly [
  id: string,
  kind: ZoneKind,
  col: number,
  row: number,
  cols: number,
  rows: number,
];
const M = TILE_METRES;

/** Reads a map drawn top down into rows counted from the bottom, which is how a floor is. */
export function mapOf(drawn: readonly string[]) {
  const map = [...drawn].reverse();
  const wide = map[0]!.length;
  if (map.some((line) => line.length !== wide)) throw new Error("A map needs even lines.");
  const found = (mark: string): Tile[] =>
    map.flatMap((line, row) => [...line].flatMap((c, col) => (c === mark ? [{ col, row }] : [])));
  return { map, found, extent: { width: wide * M, height: map.length * M } };
}
export type DrawnMap = ReturnType<typeof mapOf>;

export const zonesOf = (rows: readonly ZoneRow[]): SceneZone[] =>
  rows.map(([id, kind, col, row, cols, high]) => ({
    id,
    kind,
    rect: { x: col * M, y: row * M, width: cols * M, height: high * M },
    axis: "y",
  }));
export const postsOf = ({ found }: DrawnMap, marks: Partial<Record<FoeRole, string>>) =>
  Object.fromEntries(
    Object.entries(marks).map(([role, mark]) => [role, [...mark].flatMap(found)]),
  ) as SkirmishFloor["posts"];

/** Everything standing about, off the map. */
export function furnish(
  { found }: DrawnMap,
  things: Readonly<Record<string, Thing>>,
  zones: readonly SceneZone[],
): Pick<SceneEnvironment, "props" | "clusters"> & { cover: CoverPiece[] } {
  const cover: CoverPiece[] = [];
  const props: SceneEnvironment["props"] = [];
  const clusters: SceneEnvironment["clusters"] = [];
  for (const [mark, { prop: key, art, label, turned, solid }] of Object.entries(things)) {
    const prop = battlefieldProp(key)!;
    const arts = typeof art === "string" ? [art] : art;
    const long = prop.sections.length;
    const rotation = turned ? 90 : 0;
    const marks = found(mark);
    const used = new Set<string>();
    for (const { col, row } of marks) {
      if (used.has(`${col},${row}`)) continue;
      for (let i = 0; i < long; i++) used.add(turned ? `${col},${row + i}` : `${col + i},${row}`);
      const id = `${arts[0]}_${col}_${row}`;
      const zone = zones.find(
        ({ rect: r }) =>
          col * M >= r.x && col * M < r.x + r.width && row * M >= r.y && row * M < r.y + r.height,
      )!;
      clusters.push({ id, kind: key, zoneId: zone.id, reason: label });
      placeProp(prop, { x: col * M, y: row * M }, id, rotation).forEach((piece, i) => {
        // A thing you can hide behind is a thing in the way, even where the prop's own row says
        // it can be stepped over: a planter anybody can walk through is no cover at all.
        cover.push({ ...piece, label, blocksMovement: true, ...(solid && { maxHp: 999 }) });
        props.push({ coverId: piece.id, art: arts[i % arts.length]!, rotation, clusterId: id });
      });
    }
  }
  return { cover, props, clusters };
}
