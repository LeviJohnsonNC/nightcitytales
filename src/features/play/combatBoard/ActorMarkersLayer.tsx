import { combatantDisposition, type Point } from "@/engine";
import type { MovementOverlay } from "./useMovementOverlay";
import type { DispatchCues } from "../dispatchCues";
import { DispatchFileBadge } from "./DispatchEffects";
import { SpeakerMark } from "./ReactionShot";
import { ActorMarker } from "../ActorMarker";
import type { Box } from "../calloutPlacement";
import { actorColor, layoutMarkers, markerFor } from "../actorMarkers";
import { dispositionLabel } from "../combatDisposition";
import type { BoardActor, BoardBlocker, BoardCover, BoardSize, Project } from "./boardTypes";

/**
 * Who everybody is, in screen pixels and above everything standing (`actorMarkers.ts`
 * decides what each marker says; `layoutMarkers` keeps them on screen and apart).
 */
export function ActorMarkersLayer({
  cues,
  speaker,
  controls,
  actors,
  movement,
  lockedId,
  pointedId,
  hovered,
  focused,
  project,
  scenic,
  scenicUnitTop,
  toScreen,
  boardSize,
  blocker,
  cover,
  ui,
}: {
  speaker?: string | undefined;
  cues: DispatchCues | null;
  controls: Box[];
  actors: BoardActor[];
  movement: MovementOverlay;
  lockedId: string | null;
  pointedId: string | null;
  hovered: string | null;
  focused: string | null;
  project: Project;
  scenic: boolean;
  scenicUnitTop: number;
  toScreen: (p: Point) => Point;
  boardSize: BoardSize;
  blocker: BoardBlocker;
  cover: BoardCover[];
  ui: number;
}) {
  const attention = { locked: lockedId, pointed: pointedId, hovered, focused };
  const items = actors
    .filter(({ actor }) => !speaker || !actor.defeated || actor.id === speaker)
    .map(({ actor, data, look, departure }) => {
      const p = project(data.position);
      const head = { x: p.x, y: p.y - (scenic ? scenicUnitTop + 4 : 68) };
      const marker = markerFor(
        actor,
        attention,
        departure ??
          dispositionLabel(combatantDisposition(actor.defeated, data.exitReason), data.safeRound),
      );
      const ground = toScreen(p);
      const inView =
        ground.x >= 0 &&
        ground.x <= boardSize.width &&
        ground.y >= 0 &&
        ground.y <= boardSize.height;
      return {
        id: actor.id,
        foot: p,
        lure: cues?.diverted.get(actor.id)?.label,
        reaction: cues?.attention.get(actor.id),
        standingDown: cues?.standingDown === actor.id,
        marker,
        head,
        inView,
        look,
        color: actor.side === "neutral" && look ? look.color : actorColor(actor),
        ...toScreen(head),
      };
    });
  // the "IN THE WAY" label over the obstacle is fixed; names move clear of it
  const blockerPiece = blocker
    ? cover.find((c) => c.piece.id === blocker.id && !c.destroyed)
    : undefined;
  const obstacles = blockerPiece
    ? (() => {
        const r = blockerPiece.piece.rect;
        const top = Math.min(
          ...[
            { x: r.x, y: r.y },
            { x: r.x + r.width, y: r.y },
            { x: r.x + r.width, y: r.y + r.height },
            { x: r.x, y: r.y + r.height },
          ].map((c) => project(c).y - 22),
        );
        const c = toScreen({
          x: project({ x: r.x + r.width / 2, y: r.y + r.height / 2 }).x,
          y: top,
        });
        return [{ left: c.x - 40, right: c.x + 40, top: c.y - 18, bottom: c.y }];
      })()
    : [];
  const moving = items.find((item) => item.id === movement?.actorId);
  const placed = layoutMarkers(
    items.filter((item) => item !== moving),
    boardSize,
    obstacles,
    controls,
  );
  return (
    <g className="combat-markers" pointerEvents="none">
      {items
        .filter((item) => item.id === speaker || cues || (item === moving && !item.marker.hidden))
        .map((item) => (
          <g
            key={item.id}
            transform={item === moving ? undefined : `translate(${item.foot.x},${item.foot.y})`}
            ref={item === moving ? movement?.marker : undefined}
          >
            {item.id === speaker && (
              <SpeakerMark
                color={item.lure ? "#ff95e3" : (item.look?.color ?? item.color)}
                top={scenic ? scenicUnitTop : 54}
                ui={ui}
              />
            )}
            {cues && (
              <DispatchFileBadge
                file={cues.files.get(item.id)}
                desk={cues.desk && project(cues.desk)}
                foot={item.foot}
                ui={ui}
              />
            )}
            {item === moving && !item.marker.hidden && (
              <ActorMarker
                marker={item.marker}
                look={item.look}
                lure={item.lure}
                reaction={item.reaction}
                standingDown={item.standingDown}
                color={item.color}
                at={{ x: 0, y: -(scenic ? scenicUnitTop + 4 : 68) }}
                shift={{ dx: 0, dy: 0 }}
                ui={ui}
              />
            )}
          </g>
        ))}
      {items.map((item) =>
        !placed.has(item.id) ? null : (
          <ActorMarker
            key={item.id}
            marker={item.marker}
            look={item.look}
            lure={item.lure}
            reaction={item.reaction}
            standingDown={item.standingDown}
            color={item.color}
            at={item.head}
            shift={placed.get(item.id)!}
            ui={ui}
          />
        ),
      )}
    </g>
  );
}
