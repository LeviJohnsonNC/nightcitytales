import { recoveryFrame, type ActingBeat } from "./combatBeat";
import type { Point, CoverDamage } from "@/engine";
import type { LiveEncounter } from "@/features/campaign/encounterState";

/** Ephemeral presentation of already-saved results. Never used as input to a command. */
export type CombatFrame = {
  live: LiveEncounter;
  kind: "move" | "attack" | "cover" | "turn" | "reload" | "status";
  text: string;
  beat?: ActingBeat | undefined;
  radio?: boolean;
  handover?: boolean;
  timing?: { duration: number; delay: number };
  actorId?: string;
  targetId?: string;
  path?: Point[];
  /** Everybody with no part in the fight, moving at the same moment. */
  crowd?: Record<string, Point[]>;
  aim?: Point;
  impact?: string;
  /** Engine snapshot before this attack; presentation never parses the impact prose. */
  targetHpBefore?: number;
  attackStyle?: "ranged" | "melee";
  hit?: boolean;
  weaponRange?: string | null;
  coverPieceId?: string;
  coverBefore?: CoverDamage;
};
/** The way one person goes in this frame, if they go anywhere. */
export const pathOf = (frame: CombatFrame | null | undefined, id: string): Point[] | undefined =>
  frame?.kind !== "move" ? undefined : frame.actorId === id ? frame.path : frame.crowd?.[id];

export type PlaybackFrame = CombatFrame & {
  sequence: number;
  /** Keep a single composition for the arrival and its radio reply. */
  approach?: Point[];
  nearby?: Point;
  animate?: boolean;
  startedAt?: number;
};
const listeners = new Map<string, Set<(frames: PlaybackFrame[]) => void>>();
let sequence = 0;
export function publishCombatFrames(campaignId: string, frames: CombatFrame[]) {
  const last = frames.at(-1);
  const closing = last && recoveryFrame(last);
  const numbered = (closing ? [...frames, closing] : frames).map((frame) => ({
    ...frame,
    sequence: ++sequence,
  }));
  for (const listener of listeners.get(campaignId) ?? []) listener(numbered);
}
export function subscribeCombatFrames(
  campaignId: string,
  listener: (frames: PlaybackFrame[]) => void,
) {
  const group = listeners.get(campaignId) ?? new Set();
  group.add(listener);
  listeners.set(campaignId, group);
  return () => {
    group.delete(listener);
    if (!group.size) listeners.delete(campaignId);
  };
}

// A reacting actor acknowledges a call before setting off. Both renderers,
// their markers and the footfalls share the very same start and stop.
export function leadIn(frame: CombatFrame) {
  if (frame.timing) return frame.timing.delay;
  return frame.kind === "move" && frame.beat && frame.beat.kind !== "carry" ? 420 : 0;
}
export function moveProgress(frame: CombatFrame, elapsed: number) {
  const delay = leadIn(frame);
  return Math.max(0, Math.min(1, (elapsed - delay) / (frameDuration(frame) - delay)));
}

/** How far a path goes, in metres. */
export const pathLength = (path: readonly Point[]) =>
  path
    .slice(1)
    .reduce((sum, point, i) => sum + Math.hypot(point.x - path[i]!.x, point.y - path[i]!.y), 0);
/** The longest way anybody goes in this frame. */
export const furthest = (frame: Pick<CombatFrame, "path" | "crowd">) =>
  Math.max(...[frame.path ?? [], ...Object.values(frame.crowd ?? {})].map(pathLength));

export function frameDuration(frame: CombatFrame) {
  if (frame.timing) return frame.timing.duration;
  if (frame.beat?.kind === "recover") return 1950;
  if (frame.beat && frame.kind !== "move") return frame.beat.speech ? 1650 : 1100;
  if (frame.kind !== "move") return frame.kind === "turn" ? 450 : 850;
  const metres = furthest(frame);
  // Short steps remain readable; long routes no longer zip across the whole map.
  return (
    leadIn(frame) +
    Math.min(frame.beat ? 2100 : 1800, Math.max(frame.beat ? 1150 : 850, metres * 120))
  );
}
export type PlaybackState = { frame: PlaybackFrame | null; playing: boolean };
/** Keep a committed frame visible until the query catches up; never reuse it for another encounter. */
export function playbackView(state: PlaybackState, canonical: LiveEncounter | null) {
  const sameEncounter = !canonical || canonical.id === state.frame?.live.id;
  const awaitingRefresh = Boolean(
    state.frame &&
    canonical?.id === state.frame.live.id &&
    canonical.version < state.frame.live.version,
  );
  const locked = sameEncounter && (state.playing || awaitingRefresh);
  return { frame: locked ? state.frame : null, locked };
}

export const PLAYBACK_PACES = ["Quick", "Full", "Instant"] as const;
export type PlaybackPace = (typeof PLAYBACK_PACES)[number];

/** Size the exchange before playback. Keep the same clock for movement,
 * gestures and audio. Preserve every impact and named reply. */
export function paceExchange(frames: PlaybackFrame[], pace: PlaybackPace) {
  // Consecutive pieces of one uneventful walk can share a clock. Never
  // merge a different actor, a pause with speech, or distinct saves.
  if (pace === "Quick")
    frames = frames.reduce<PlaybackFrame[]>((out, frame) => {
      const prev = out.at(-1);
      if (
        frame.kind === "move" &&
        prev?.kind === "move" &&
        frame.actorId &&
        frame.actorId === prev.actorId &&
        !frame.beat &&
        !prev.beat &&
        !frame.radio &&
        !prev.radio &&
        frame.live.id === prev.live.id &&
        frame.live.version === prev.live.version &&
        frame.path?.length &&
        prev.path?.length &&
        prev.path.at(-1)!.x === frame.path[0]!.x &&
        prev.path.at(-1)!.y === frame.path[0]!.y
      ) {
        out[out.length - 1] = { ...frame, path: [...prev.path, ...frame.path.slice(1)] };
      } else out.push(frame);
      return out;
    }, []);
  const crowded = frames.filter((f) => !f.handover && f.kind !== "turn").length >= 4;
  return frames.map((frame, i) => {
    const prev = frames[i - 1];
    const next = frames[i + 1];
    const arrives =
      frame.kind === "move" && next?.actorId === frame.actorId && next?.beat?.kind === "escape";
    const approach =
      frame.beat?.kind === "escape" && prev?.kind === "move" && frame.actorId === prev.actorId
        ? prev.path
        : undefined;
    // Keep nearby participants in the same composition from the walk
    // through the reply. A distant actor should never shrink the speaker.
    const following = arrives ? frames[i + 2] : next;
    const nearby = following?.actorId && (arrives || approach) ? following.path?.[0] : undefined;
    const shot = { ...frame, ...(approach ? { approach } : {}), ...(nearby ? { nearby } : {}) };
    if (pace !== "Quick") return shot;
    const delay = leadIn(frame) ? 240 : 0;
    const duration = quickDuration(frame, delay, crowded, arrives, !!approach);
    return { ...shot, timing: { duration, delay } };
  });
}

function quickDuration(
  frame: CombatFrame,
  delay: number,
  crowded: boolean,
  arrives: boolean,
  reply: boolean,
) {
  if (frame.kind === "move") {
    const walking = frameDuration(frame) - leadIn(frame);
    // In a packed sequence put time into the reply at the destination.
    // Single moves keep the gentler walk and spoken lead-in.
    const factor = crowded ? (arrives ? 0.28 : 0.32) : arrives ? 0.36 : 0.4;
    return delay + Math.max(frame.beat?.speech ? 1120 : 350, Math.round(walking * factor));
  }
  if (frame.beat?.kind === "recover") return 1750;
  if (frame.beat?.speech) return reply && crowded ? 1260 : 1380;
  if (frame.beat) return 850;
  if (frame.kind === "turn") return 0;
  if (frame.handover) return 0;
  // Allow the full 610 ms settle animation even on a crowded turn.
  if (frame.kind === "attack" || frame.kind === "cover") return crowded ? 640 : 690;
  return frame.kind === "status" ? 360 : 650;
}

/** A bounded visual queue; skipping and unmounting cannot call game code. */
export function createPlaybackQueue(
  onChange: (state: PlaybackState) => void,
  reducedMotion: boolean,
  initialPace: PlaybackPace = "Quick",
) {
  let pace = initialPace;
  let queue: PlaybackFrame[] = [];
  let frame: PlaybackFrame | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let disposed = false;
  const step = () => {
    timer = null;
    const next = queue.shift();
    if (!next) {
      onChange({ frame, playing: false });
      return;
    }
    frame = { ...next, animate: !reducedMotion, startedAt: Date.now() };
    onChange({ frame, playing: true });
    timer = setTimeout(step, frameDuration(frame));
  };
  return {
    enqueue(frames: PlaybackFrame[]) {
      if (disposed || !frames.length) return;
      // Start-of-NPC snapshots keep the original chronology available
      // for inspection. Only show the resulting move, action or reply.
      const visible = frames.filter((f) => f.kind !== "turn" || !f.actorId);
      if (!visible.length) return;
      if (pace === "Instant" || reducedMotion) {
        // Never flash one reduced-motion frame per combatant.
        frame = { ...visible.at(-1)!, animate: false };
        onChange({ frame, playing: false });
        return;
      }
      const paced = paceExchange(visible, pace).filter((f) => frameDuration(f) > 0);
      if (!paced.length) return;
      queue.push(...paced);
      // Keep the tail of an unusually large exchange; the ledger retains every result.
      if (queue.length > 80) queue = queue.slice(-80);
      if (!timer) step();
    },
    setPace(next: PlaybackPace) {
      pace = next;
      if (pace === "Instant" && timer) this.skip();
    },
    skip() {
      if (disposed) return;
      if (timer) clearTimeout(timer);
      timer = null;
      const last = queue.at(-1) ?? frame;
      frame = last ? { ...last, animate: false } : null;
      queue = [];
      onChange({ frame, playing: false });
    },
    dispose() {
      disposed = true;
      if (timer) clearTimeout(timer);
      queue = [];
    },
  };
}
