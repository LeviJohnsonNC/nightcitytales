import { useLayoutEffect, useMemo } from "react";
import { battlefieldFor, type Point } from "@/engine";
import { battlefieldProjection } from "../battlefieldProjection";
import { frameDuration, type PlaybackFrame } from "../combatPlayback";
import { routePosition } from "../courtyard/courtyardPresentation";

/** Two SVG layers, one foot position. A frame owns its own refs so a late
 * render can never move the next actor or a skipped frame. Keep animation
 * out of React state and out of the saved encounter. */
export function useMovementOverlay(frame: PlaybackFrame | null | undefined, scenic: boolean) {
  const overlay = useMemo(() => movementOverlay(frame), [frame]);
  // In scenic mode Phaser supplies the actual projected position it draws.
  // Only the diagram needs a clock of its own, using the same path and epoch.
  useLayoutEffect(() => {
    if (scenic || !frame || !overlay) return;
    const { path, project, draw } = overlay;
    const start = frame.startedAt ?? Date.now();
    const duration = frameDuration(frame);
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let request = 0;
    function tick() {
      const progress = reduced.matches ? 1 : (Date.now() - start) / duration;
      const position = routePosition(path, progress);
      if (position) draw(project(position));
      if (progress < 1) request = requestAnimationFrame(tick);
    }
    tick();
    return () => cancelAnimationFrame(request);
  }, [frame, overlay, scenic]);
  return overlay;
}
export type MovementOverlay = ReturnType<typeof useMovementOverlay>;

export function movementOverlay(frame: PlaybackFrame | null | undefined) {
  if (frame?.kind !== "move" || !frame.actorId || !frame.path?.length || frame.animate === false)
    return null;
  const { width, height } = battlefieldFor(frame.live).extent;
  const { project } = battlefieldProjection(width, height);
  let unit: SVGGElement | null = null;
  let cutout: SVGGElement | null = null;
  let marker: SVGGElement | null = null;
  let foot = project(frame.path[0]!);
  function draw(position: Point) {
    foot = position;
    const transform = `translate(${foot.x},${foot.y})`;
    unit?.setAttribute("transform", transform);
    cutout?.setAttribute("transform", transform);
    marker?.setAttribute("transform", transform);
  }
  return {
    actorId: frame.actorId,
    path: frame.path,
    project,
    draw,
    unit(el: SVGGElement | null) {
      unit = el;
      if (el) draw(foot);
    },
    cutout(el: SVGGElement | null) {
      cutout = el;
      if (el) draw(foot);
    },
    marker(el: SVGGElement | null) {
      marker = el;
      if (el) draw(foot);
    },
  };
}
