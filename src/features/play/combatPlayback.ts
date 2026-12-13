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
export type PlaybackFrame = CombatFrame & {
  sequence: number;
  /** Keep a single composition for the arrival and its radio reply. */
  approach?: Point[];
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

export function frameDuration(frame: CombatFrame) {
  if (frame.timing) return frame.timing.duration;
  if (frame.beat?.kind === "recover") return 1950;
  if (frame.beat && frame.kind !== "move") return frame.beat.speech ? 1650 : 1100;
  if (frame.kind !== "move") return frame.kind === "turn" ? 450 : 850;
  const path = frame.path ?? [];
  const metres = path
    .slice(1)
    .reduce((sum, point, i) => sum + Math.hypot(point.x - path[i]!.x, point.y - path[i]!.y), 0);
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
  const crowded = frames.filter((f) => !f.handover && f.kind !== "turn").length >= 5;
  return frames.map((frame, i) => {
    const prev = frames[i - 1];
    const next = frames[i + 1];
    const arrives =
      frame.kind === "move" && next?.actorId === frame.actorId && next?.beat?.kind === "escape";
    const approach =
      frame.beat?.kind === "escape" && prev?.kind === "move" && frame.actorId === prev.actorId
        ? prev.path
        : undefined;
    const shot = approach ? { ...frame, approach } : frame;
    if (pace !== "Quick") return shot;
    const delay = leadIn(frame) ? 240 : 0;
    const walking = frameDuration(frame) - leadIn(frame);
    const duration =
      frame.kind === "move"
        ? delay +
          Math.max(
            frame.beat?.speech ? 1120 : 440,
            Math.round(walking * (arrives ? 0.39 : crowded ? 0.48 : 0.62)),
          )
        : frame.beat?.kind === "recover"
          ? 1750
          : frame.beat?.speech
            ? approach && crowded
              ? 1030
              : 1380
            : frame.beat
              ? 850
              : frame.kind === "turn"
                ? 120
                : frame.handover
                  ? 0
                  : frame.kind === "attack" || frame.kind === "cover"
                    ? 690
                    : 650;
    return { ...shot, timing: { duration, delay } };
  });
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
      if (pace === "Instant" || reducedMotion) {
        // Never flash one reduced-motion frame per combatant.
        frame = { ...frames.at(-1)!, animate: false };
        onChange({ frame, playing: false });
        return;
      }
      queue.push(...paceExchange(frames, pace).filter((f) => frameDuration(f) > 0));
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
