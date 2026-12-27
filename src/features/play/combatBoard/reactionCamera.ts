import type { PlaybackFrame } from "../combatPlayback";
import { acting } from "../combatBeat";
import { SHOT_TIMING } from "../courtyard/characterAnimation";
import type { BoardSize, Project } from "./boardTypes";

/** Hold both ends of a saved attack in frame. The shooter leads for
 * the windup. A short push into the hit yields to a wider recovery.
 * Never change the selected camera or displace an objective beat. */
export function attackCamera(
  frame: PlaybackFrame | null | undefined,
  age: number | null,
  project: Project,
  { width, height }: BoardSize,
  top: number,
) {
  if (
    age === null ||
    !frame?.actorId ||
    frame.animate === false ||
    (frame.kind !== "attack" && frame.kind !== "cover") ||
    width < 260 ||
    height < 210
  )
    return null;
  const from = frame.live.data[frame.actorId]?.position;
  const to = frame.aim ?? (frame.targetId && frame.live.data[frame.targetId]?.position);
  if (!from || !to) return null;

  const a = project(from),
    b = project(to);
  const dx = b.x - a.x,
    dy = b.y - a.y;
  const base = Math.min(width / 1100, height / 680);
  const headroom = Math.min(108, height * 0.23);
  const footroom = Math.min(123, height * 0.27);
  const room = height - headroom - footroom;
  const scale = Math.min(
    (width - Math.min(width * 0.28, 174)) / (Math.abs(dx) + top * 1.36),
    room / (Math.abs(dy) + top * 1.36),
    174 / top,
  );
  const ramp = (t: number) => Math.min(1, Math.max(0, t));
  const t = ramp(age / SHOT_TIMING.impact);
  const hit = ramp((age - SHOT_TIMING.fire) / 130);
  const release = ramp((age - SHOT_TIMING.impact) / 275);
  const bias = (hit * hit * (3 - 2 * hit) - 0.5) * 0.12;
  const zoom = scale * (0.9 + 0.1 * (1 - (1 - t) ** 2) - 0.08 * (1 - (1 - release) ** 3));
  return {
    x: (a.x + b.x) / 2 - 550 + Math.min(top, Math.max(-top, dx)) * bias,
    y: (a.y + b.y) / 2 - 340 - top / 2 + (footroom - headroom) / (2 * zoom),
    zoom: zoom / base,
  };
}

/** A single cut frames the WHOLE saved path, including its first step.
 * Reserve the head, the camera bar, the speaker strip and Skip. The frame
 * never enters manual camera state or follows the cursor. */
export function reactionCamera(
  frame: PlaybackFrame | null | undefined,
  project: Project,
  { width, height }: BoardSize,
) {
  const beat = acting(frame);
  const actor = frame?.actorId && frame.live.data[frame.actorId];
  const arrival = frame?.approach;
  const approach =
    frame?.animate !== false &&
    frame?.kind === "move" &&
    frame.actorId &&
    frame.live.state.combatants[frame.actorId]?.side === "neutral" &&
    !!frame.live.sceneContext?.evacuation;
  if ((!beat && !approach) || !actor || width < 260 || height < 154) return null;
  const points = [actor.position, ...(arrival ?? frame?.path ?? [])];
  if (
    (beat?.kind === "contact" ||
      beat?.kind === "recover" ||
      beat?.kind === "handoff" ||
      beat?.kind === "intercept") &&
    beat.face
  )
    points.push(beat.face);
  if (approach || arrival) {
    const player = Object.values(frame!.live.state.combatants).find((c) => c.isPlayer);
    const runner = player && frame!.live.data[player.id]?.position;
    for (const candidate of [runner, frame?.nearby]) {
      if (candidate && points.some((p) => Math.hypot(p.x - candidate.x, p.y - candidate.y) <= 6))
        points.push(candidate);
    }
  }
  const projected = points.map(project);
  const xs = projected.map((p) => p.x),
    ys = projected.map((p) => p.y);
  const x1 = Math.min(...xs),
    x2 = Math.max(...xs),
    y1 = Math.min(...ys),
    y2 = Math.max(...ys);
  const pad = width < 600 ? 36 : 62;
  const top = height < 280 ? 30 : 54;
  const bottom =
    height < 280
      ? 60
      : beat?.kind === "intercept" && frame?.kind === "attack"
        ? Math.min(142, height * 0.36)
        : width < 600
          ? 108
          : 94;
  const base = Math.min(width / 1100, height / 680);
  const scale = Math.min(
    (width - 2 * pad) / (x2 - x1 + 74),
    (height - top - bottom) / (y2 - y1 + 104),
    base * 3.45,
  );
  return {
    x: (x1 + x2) / 2 - 550,
    y: (y1 + y2) / 2 - 340 - 32 + (bottom - top) / (2 * scale),
    zoom: scale / base,
  };
}
