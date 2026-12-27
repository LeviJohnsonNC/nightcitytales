import { useEffect, useRef, useState } from "react";
import type { PlaybackFrame } from "./combatPlayback";
import { holdMusic, releaseMusic } from "@/features/music/musicDirector";
import { createCombatAudio } from "./combatSound";
import { scheduleCombatCues, feedbackOffset } from "./combatFeedback";
import combatMusic from "@/assets/neon-storm-front.mp3.asset.json";

/**
 * The fight's backing track rides under the effects, not over them: a shot or
 * a body hit must always be the loudest thing the player hears.
 */
/** What the player says is holding the playlist. */
const COMBAT_TRACK_NAME = "Neon Storm Front";
const MUSIC_LEVEL = 0.3;

export function useCombatFeedback(frame?: PlaybackFrame | null, covered = false) {
  const [muted, setMuted] = useState(false);
  const [volume, setVolume] = useState(0.45);
  const silent = useRef(covered);
  useEffect(() => {
    silent.current = covered || muted;
  }, [covered, muted]);
  const [reduced, setReduced] = useState(false);
  const [shake, setShake] = useState({ x: 0, y: 0, age: 0, sequence: -1 });
  const audio = useRef<ReturnType<typeof createCombatAudio> | null>(null);
  const music = useRef<HTMLAudioElement | null>(null);
  const played = useRef({ sequence: -1, cues: new Set<number>() });
  useEffect(() => {
    try {
      setMuted(localStorage.getItem("combat-muted") === "true");
      const saved = Number(localStorage.getItem("combat-volume") ?? 0.45);
      if (Number.isFinite(saved)) setVolume(Math.max(0, Math.min(1, saved)));
    } catch {
      /* Private storage is optional. */
    }
    const controller = createCombatAudio();
    audio.current = controller;
    const track = new Audio(combatMusic.url);
    track.loop = true;
    track.preload = "auto";
    music.current = track;
    const unlock = () => {
      controller.unlock();
      if (!silent.current) {
        void track.play().catch(() => {});
      }
    };
    const hide = () => {
      if (document.hidden) {
        controller.stop();
        track.pause();
      } else if (!silent.current) {
        void track.play().catch(() => {});
      }
    };
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(motion.matches);
    update();
    window.addEventListener("pointerdown", unlock, { capture: true });
    window.addEventListener("keydown", unlock, { capture: true });
    document.addEventListener("visibilitychange", hide);
    motion.addEventListener("change", update);
    return () => {
      controller.dispose();
      audio.current = null;
      track.pause();
      track.src = "";
      music.current = null;
      window.removeEventListener("pointerdown", unlock, true);
      window.removeEventListener("keydown", unlock, true);
      document.removeEventListener("visibilitychange", hide);
      motion.removeEventListener("change", update);
    };
  }, []);
  // The track answers the same volume knob and mute switch as the effects.
  useEffect(() => {
    const track = music.current;
    if (!track) return;
    track.volume = volume * MUSIC_LEVEL;
    if (muted || covered || document.hidden) track.pause();
    else void track.play().catch(() => {});
  }, [muted, volume, covered]);
  // The fight is scored by its own track, so the playlist steps aside for as
  // long as that is audible and comes back when it is not (muted, or over).
  useEffect(() => {
    if (muted) return;
    holdMusic(COMBAT_TRACK_NAME);
    return () => releaseMusic();
  }, [muted]);
  useEffect(() => {
    setShake({ x: 0, y: 0, age: 0, sequence: -1 });
    if (!frame || frame.animate === false) {
      audio.current?.stop();
      return;
    }
    if (played.current.sequence !== frame.sequence)
      played.current = { sequence: frame.sequence, cues: new Set() };
    const start = frame.startedAt ?? Date.now();
    const cancelSound = muted
      ? () => {}
      : scheduleCombatCues(frame, played.current.cues, (sound) => {
          if (!document.hidden) audio.current?.play(sound, volume);
        });
    let raf = 0;
    const tick = () => {
      const elapsed = Date.now() - start;
      setShake({
        ...feedbackOffset(frame, elapsed, reduced || document.hidden),
        age: elapsed,
        sequence: frame.sequence,
      });
      if (elapsed < 500 && !reduced) raf = requestAnimationFrame(tick);
    };
    tick();
    return () => {
      cancelSound();
      cancelAnimationFrame(raf);
      audio.current?.stop();
    };
    // A camera/selection render must not restart an effect or schedule a second shot.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [frame?.sequence, frame?.animate, muted, volume, reduced]);
  return {
    offset: !reduced && frame?.sequence === shake.sequence ? shake : { x: 0, y: 0 },
    // Use the existing feedback clock. A new cut can render once
    // before the effect starts, while the previous age is in state.
    shotAge:
      !frame || frame.animate === false || reduced
        ? null
        : shake.sequence === frame.sequence
          ? shake.age
          : 0,
    muted,
    volume,
    toggleMute: () => {
      const value = !muted;
      setMuted(value);
      if (value) audio.current?.stop();
      else audio.current?.unlock();
      try {
        localStorage.setItem("combat-muted", String(value));
      } catch {
        /* Optional. */
      }
    },
    changeVolume: (value: number) => {
      setVolume(value);
      try {
        localStorage.setItem("combat-volume", String(value));
      } catch {
        /* Optional. */
      }
    },
  };
}
