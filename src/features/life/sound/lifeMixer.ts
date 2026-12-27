import { SceneMixer } from "@/lib/sceneMixer";
import type { Bed, Cue } from "./lifeSound";

export type LifeMix = {
  enabled: boolean;
  ambience: number;
  effects: number;
  reply: boolean;
};

// Keep existing installations quiet until the player chooses Life sound.
export const quietMix: LifeMix = { enabled: false, ambience: 28, effects: 34, reply: false };
const key = "nct.life.sound.v1";

export function savedMix(): LifeMix {
  try {
    const data = JSON.parse(localStorage.getItem(key) ?? "null") as LifeMix | null;
    if (
      data &&
      [data.ambience, data.effects].every((n) => Number.isFinite(n) && n >= 0 && n <= 100)
    )
      return {
        enabled: data.enabled === true,
        ambience: data.ambience,
        effects: data.effects,
        reply: data.reply === true,
      };
  } catch {
    // Storage may be unavailable in private browsing.
  }
  return quietMix;
}

export function saveMix(settings: LifeMix) {
  try {
    localStorage.setItem(key, JSON.stringify(settings));
  } catch {
    // Controls still work for this visit.
  }
}

export class LifeMixer extends SceneMixer<Bed, Cue> {
  constructor() {
    super((id) => `/audio/life-v1/${id}.mp3`);
  }
}
