/** What a floor plan is written in, shared by the two files of plans. */
import type { Rect } from "./battlefield";
import type { SceneZone, ZoneKind } from "./sceneEnvironment";

/** What stands in a room, how many, and where it is tried first, from the room's own corner.
 * An axis of "x" turns the whole thing a quarter, to stand against the other far wall. */
export type Furnish = [
  cluster: string,
  count: number,
  at?: [x: number, y: number][],
  axis?: "x" | "y",
];
export type Door = [
  from: string,
  to: string,
  x: number,
  y: number,
  width?: number,
  height?: number,
];
export type RoomPlan = {
  label: string;
  extent: { width: number; height: number };
  rooms: SceneZone[];
  /** Between rooms, or to "outside". The street door and the back door are added for it. */
  doors: Door[];
  /** Runs of cell bars, each across the middle of its squares. */
  bars?: Rect[];
  /** Room by room, in the order it is tried. The first thing in each room has to fit. */
  furniture: Record<string, Furnish[]>;
};

export const room = (
  id: string,
  kind: ZoneKind,
  x: number,
  y: number,
  width: number,
  height: number,
): SceneZone => ({ id, kind, rect: { x, y, width, height }, axis: "y" });
