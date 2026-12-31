import { useEffect, useRef, useState } from "react";
import { unlockDiceSound } from "@/features/dice/fx";
import blackIce from "@/assets/creator/music-black-ice.m4a?url";
import type { Action, RecordOfAction } from "@/engine/netrun/afterHours";

const cues = {
  scan: "scan",
  jack: "link",
  worm: "link",
  armor: "latch",
  backdoor: "link",
  control: "link",
  open: "latch",
  divert: "reject",
  pathfinder: "scan",
  descend: "hunter",
  sword: "slice",
  slide: "scan",
  zap: "cut",
  identify: "lock",
  out: "link",
  pull: "cut",
  slip: "scan",
} as const satisfies Record<Action, string>;

export type Effect = (typeof cues)[Action] | "critical" | "bite" | "shatter" | "heart" | "tick";

/** Start the game's own score only in the sound button gesture. Effects can
 * still play on browsers without AAC. Never wait on audio to resolve a move. */
export function useSound(withMusic = true) {
  const [enabled, setEnabled] = useState(false);
  const sound = useRef<{ music: HTMLAudioElement; cue?: HTMLAudioElement } | null>(null);
  function stop() {
    sound.current?.music.pause();
    sound.current?.cue?.pause();
    sound.current = null;
  }
  useEffect(() => stop, []);
  function play(name: Effect) {
    if (!sound.current) return;
    sound.current.cue?.pause();
    const cue = new Audio("/audio/netrun/" + name + ".mp3");
    sound.current.cue = cue;
    cue.volume = 0.56;
    void cue.play().catch(() => {});
  }
  return {
    enabled,
    play,
    toggle() {
      if (enabled) stop();
      else {
        unlockDiceSound();
        const music = new Audio();
        sound.current = { music };
        play("link");
        if (withMusic && music.canPlayType("audio/mp4")) {
          music.src = blackIce;
          music.loop = true;
          music.volume = 0.22;
          void music.play().catch(() => {});
        }
      }
      setEnabled(!enabled);
    },
    cue(record: RecordOfAction) {
      play(record.damage ? "bite" : record.missed ? "reject" : cues[record.action]);
    },
  };
}
