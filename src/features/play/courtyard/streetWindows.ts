/** Low homes have no upstairs windows. Let a few privacy bays light the
 * pavement. Along a service alley only the high wired panes give off light. */
import type { SceneEnvironment, SceneStructure } from "@/engine";
import { faceOpenings, type Opening } from "./buildingFaces";
import { edgeFrame, exposedSpans, type Edge } from "./frontage";
import type { PoolLight, Rgb } from "./nightLighting";

type LitWindow = {
  structure: SceneStructure;
  edge: Edge;
  opening: Opening;
  color: Rgb;
  pool?: PoolLight;
};

export function streetWindows(env: SceneEnvironment): LitWindow[] {
  const home = env.recipe === "residential";
  if (!home && env.recipe !== "alley") return [];
  const windows: LitWindow[] = [];
  for (const structure of env.structures) {
    if (structure.style !== (home ? "residential" : "warehouse")) continue;
    for (const edge of ["north", "east"] as const) {
      const spans = exposedSpans(structure, edge, env.structures);
      const candidates = faceOpenings(structure, edge, env.entrances).filter(
        (o) =>
          o.kind === (home ? "bay" : "clerestory") &&
          spans.some(([a, b]) => o.s0 >= a && o.s1 <= b),
      );
      // Use the opening's own stable seed. Leave some short faces dark.
      const rank = (o: Opening) => (o.seed * 3109) % 1;
      const first = candidates.sort((a, b) => rank(a) - rank(b))[0];
      if (!first || rank(first) > (home ? 0.67 : 0.27)) continue;
      const color: Rgb = home
        ? first.occupancy === "nets"
          ? [0.53, 0.8, 1]
          : [1, 0.59, 0.28]
        : first.seed > 0.7
          ? [1, 0.55, 0.29]
          : [0.23, 0.76, 1];
      if (home) {
        windows.push({
          structure,
          edge,
          opening: first,
          color,
          pool: {
            kind: "pool",
            color,
            centre: edgeFrame(structure.rect, edge).world((first.s0 + first.s1) / 2, 0.1),
            radius: 3.25,
            intensity: 0.22,
            sourceZ: (first.z0 + first.z1) / 2,
          },
        });
      } else {
        // One work light can reach the next pane in the same run.
        for (const opening of candidates)
          if (opening.s0 >= first.s0 && opening.s0 <= first.s0 + 2)
            windows.push({ structure, edge, opening, color });
      }
    }
  }
  return windows;
}
