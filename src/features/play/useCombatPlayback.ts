import { combatTiming } from "./combatTiming";
import { useLayoutEffect, useEffect, useRef, useState } from "react";
import type { LiveEncounter } from "@/features/campaign/encounterState";
import {
  createPlaybackQueue,
  subscribeCombatFrames,
  playbackView,
  PLAYBACK_PACES,
  type PlaybackPace,
  type PlaybackState,
} from "./combatPlayback";

const preference = "nightcity.combat.pace";
export function useCombatPlayback(campaignId: string, canonical: LiveEncounter | null) {
  const [timing] = useState(combatTiming);
  const [pace, setPace] = useState<PlaybackPace>("Quick");
  const [state, setState] = useState<PlaybackState>({ frame: null, playing: false });
  const controller = useRef<ReturnType<typeof createPlaybackQueue> | null>(null);
  useEffect(() => {
    try {
      const saved = localStorage.getItem(preference);
      setPace(PLAYBACK_PACES.find((p) => p === saved) ?? "Quick");
    } catch {
      /* The session preference still works with storage disabled. */
    }
  }, []);
  useEffect(() => {
    setState({ frame: null, playing: false });
    const queue = createPlaybackQueue(
      setState,
      window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    );
    controller.current = queue;
    const unsubscribe = subscribeCombatFrames(campaignId, (frames) => {
      if (frames.some((f) => f.kind !== "turn")) timing.save();
      queue.enqueue(frames);
    });
    return () => {
      timing.cancel();
      unsubscribe();
      queue.dispose();
      controller.current = null;
    };
  }, [campaignId, timing]);
  useLayoutEffect(() => {
    // Instant, reduced motion and Skip all present a committed final
    // state without an animated beat. This is the React commit boundary.
    if (!state.playing && state.frame) timing.presented();
    if (!state.playing || !state.frame?.animate) return;
    // A frame callback just before paint approximates the visible onset.
    const id = requestAnimationFrame(timing.paint);
    return () => cancelAnimationFrame(id);
  }, [state.frame, state.playing, timing]);
  useEffect(() => {
    controller.current?.setPace(pace);
  }, [campaignId, pace]);
  return {
    pace,
    begin: () => timing.start(pace),
    ready: timing.ready,
    refresh: timing.refresh,
    cancelTiming: timing.cancel,
    changePace: (next: string) => {
      const value = PLAYBACK_PACES.find((p) => p === next);
      if (!value) return;
      setPace(value);
      try {
        localStorage.setItem(preference, value);
      } catch {
        /* Session only. */
      }
    },
    ...playbackView(state, canonical),
    lastFrame: state.frame,
    playing: state.playing,
    skip: () => controller.current?.skip(),
  };
}
