import type { Skirmish } from "@/engine/skirmish";

/** Read playback, never a forecast. The mix and warning change on the same frame. */
export function dockLock(state: Skirmish) {
  if (state.arena.key !== "skirmish:yard" || state.outcome || state.fighters["you"]?.down) return;
  return Object.values(state.fighters).find((f) => !f.down && f.marks === "you");
}

export function dockRain(state: Skirmish) {
  if (state.arena.key !== "skirmish:yard" || state.outcome) return 0;
  return dockLock(state) ? 0.22 : 1;
}
