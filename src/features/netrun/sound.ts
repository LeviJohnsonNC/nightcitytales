import { useEffect, useRef, useState } from "react";
import blackIce from "@/assets/creator/music-black-ice.m4a?url";
import type { Action, RecordOfAction } from "@/engine/netrun/afterHours";

const cues: Record<Action, string> = {
  scan: "spool",
  jack: "breach",
  worm: "hack",
  armor: "deploy",
  backdoor: "hack",
  control: "current",
  open: "cash",
  divert: "alarm",
  pathfinder: "laser",
  descend: "shriek",
  sword: "blade_out",
  slide: "rush",
  zap: "zap-1",
  identify: "cash",
  out: "spool",
  pull: "fry",
  slip: "rush",
};

/** Start the game's own score only in the sound button gesture. Effects can
 * still play on browsers without AAC. Never wait on audio to resolve a move. */
export function useSound() {
  const [enabled, setEnabled] = useState(false);
  const sound = useRef<{ music: HTMLAudioElement; cue?: HTMLAudioElement } | null>(null);
  function stop() {
    sound.current?.music.pause();
    sound.current?.cue?.pause();
    sound.current = null;
  }
  useEffect(() => stop, []);
  function play(name: string) {
    if (!sound.current) return;
    sound.current.cue?.pause();
    const cue = new Audio("/audio/skirmish/" + name + ".mp3");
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
        const music = new Audio();
        sound.current = { music };
        play("deploy");
        if (music.canPlayType("audio/mp4")) {
          music.src = blackIce;
          music.loop = true;
          music.volume = 0.22;
          void music.play().catch(() => {});
        }
      }
      setEnabled(!enabled);
    },
    cue(record: RecordOfAction) {
      play(record.damage ? "claws" : record.missed ? "fry" : cues[record.action]);
    },
  };
}
