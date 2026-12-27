import { useState } from "react";

export type Quality = "auto" | "saver" | "high";
export type MapSettings = {
  flat: boolean;
  quality: Quality;
  travel: boolean;
  sound: boolean;
  volume: number;
};

const key = "nct.map.settings.v1";
const defaults: MapSettings = {
  flat: false,
  quality: "auto",
  travel: true,
  sound: false,
  volume: 32,
};

export function readMapSettings(): MapSettings {
  try {
    const value = JSON.parse(localStorage.getItem(key) ?? "null") as MapSettings | null;
    if (value && typeof value === "object")
      return {
        flat: value.flat === true,
        travel: value.travel !== false,
        sound: value.sound === true,
        quality: value.quality === "high" || value.quality === "saver" ? value.quality : "auto",
        volume:
          Number.isInteger(value.volume) && value.volume >= 0 && value.volume <= 100
            ? value.volume
            : defaults.volume,
      };
  } catch {
    /* Private windows can deny storage. */
  }
  return defaults;
}

export function useMapSettings() {
  const [options, set] = useState(readMapSettings);
  function update(patch: Partial<MapSettings>) {
    const next = { ...options, ...patch };
    set(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {
      /* Still usable for this visit. */
    }
  }
  return { options, update };
}
