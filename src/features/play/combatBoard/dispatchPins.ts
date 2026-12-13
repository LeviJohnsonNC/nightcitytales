import type { EvidenceLayout, Point, Rect } from "@/engine";
import { pinBox, pinOffset, type Box } from "../calloutPlacement";
import type { BoardActor, BoardSize, Project } from "./boardTypes";
import { landmarkCenter, type Landmark } from "./landmarkModel";

/** The mastheads are screen-sized even on a zoomed-out board. Settle the
 * door and objective labels in one pass so neither chases the other. */
export function dispatchPins({
  layout,
  taken,
  desk,
  door,
  project,
  toScreen,
  actors,
  unitTop,
  scale,
  boardSize,
  reserved,
  stop,
}: {
  layout: EvidenceLayout;
  taken: boolean;
  desk: Landmark | undefined;
  door: Rect | undefined;
  project: Project;
  toScreen: Project;
  actors: BoardActor[];
  unitTop: number;
  scale: number;
  boardSize: BoardSize;
  reserved: readonly Box[];
  stop: Point | null;
}) {
  const screen = (at: Point) => toScreen(project(at));
  const avoid = [...reserved];
  for (const { actor, data } of actors) {
    const foot = screen(data.position);
    if (actor.defeated) {
      if (data.key === "dispatcher")
        avoid.push(pinBox({ x: foot.x, y: foot.y - unitTop / scale - 14 }, 124, 28));
      continue;
    }
    const height = unitTop / scale;
    const badge = actor.isPlayer || data.key === "dispatcher" ? 54 : 32;
    avoid.push(
      pinBox({ x: foot.x, y: foot.y - height / 2 }, Math.max(badge, 32 / scale), height + 20),
    );
  }
  if (stop) avoid.push(pinBox(screen(stop), 18, 18));
  const place = (at: Point, width: number) => {
    const anchor = screen(at);
    const offset = pinOffset(anchor, width, boardSize, avoid, 28);
    if (offset) avoid.push(pinBox({ x: anchor.x + offset.x, y: anchor.y + offset.y }, width, 28));
    return offset;
  };
  const doorOffset = door ? place(landmarkCenter({ areas: [door] }), 86) : null;
  const markers = taken
    ? layout.exits.map((exit, i) => ({
        key: i === 0 ? ("exit" as const) : ("service" as const),
        at: exit.squares[0]!,
        squares: exit.squares,
      }))
    : desk
      ? [{ key: "pickup" as const, at: landmarkCenter(desk), squares: layout.pickup }]
      : [];
  return {
    doorOffset,
    markers: markers.map((m) => {
      // Leave the signed file visible on top of the desk, even when sleeved.
      if (m.key === "pickup") avoid.push(pinBox(screen(m.at), 28, 52));
      return { ...m, offset: place(m.at, 126) };
    }),
  };
}
