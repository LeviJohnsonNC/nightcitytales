import { turned, type Item } from "@/engine/homeRoom";
import type { Bone } from "@/features/play/people/bones";
import type { Body } from "@/features/skirmish/figures/body";
import type { Live } from "./painter";
import type { V3 } from "./view";

/** The underside of the nozzle, in the stall's own coordinates. */
export const NOZZLE: V3 = [0, 0.14, 1.958];

/** Only soft, overlapping spots in the steam. No skin, clothing, equipment
 * or silhouette mesh is drawn underneath, even looking down into the stall.
 * Use world-space joints so the arm motion and occlusion survive a turn. */
export function bather(live: Live, body: Body, soaking: boolean) {
  const tint = live.hour === "day" ? ([0.32, 0.26, 0.26] as const) : ([0.35, 0.25, 0.32] as const);
  const soft = (x: number, y: number, z: number, r: number) =>
    live.spot([x, y, z], r * body.size, [...tint, 0.66]);
  const stroke = (from: Bone, to: Bone, radius: number, steps: number) => {
    const a = body.spot(from),
      b = body.spot(to);
    for (let i = 0; i <= steps; i++) {
      const k = i / steps;
      soft(a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k, a.z + (b.z - a.z) * k, radius);
    }
  };
  stroke("head", "chest", 0.173, 3);
  stroke("armL", "armR", 0.194, 4);
  if (!soaking) stroke("chest", "pelvis", 0.284, 4);
  for (const side of ["L", "R"] as const) {
    stroke(`arm${side}`, `fore${side}`, 0.147, 3);
    stroke(`fore${side}`, `hand${side}`, 0.129, 3);
    if (soaking) continue;
    stroke(`thigh${side}`, `shin${side}`, 0.196, 4);
    stroke(`shin${side}`, `foot${side}`, 0.148, 4);
  }
  const head = body.spot("head");
  live.spot(
    [head.x, head.y, head.z + 0.1 * body.size],
    0.212 * body.size,
    [0.16, 0.13, 0.16, 0.83],
  );
}

/** Stagger the spray along a cone falling from the fixture. A moving
 * shoulder should never take the water source with it. */
export function spray(live: Live, stall: Item, seconds: number) {
  const spout = turned(NOZZLE, stall.turn);
  const { right } = live.view;
  for (let i = 0; i < 18; i++) {
    const a = (i * Math.PI * 2) / 9;
    const t = (seconds * (1.64 + (i % 4) * 0.072) + i * 0.618) % 1;
    const point = (drop: number, side: number): V3 => {
      const r = 0.075 + 0.18 * drop;
      return [
        stall.x + spout.x + r * Math.sin(a) + right[0] * side,
        stall.y + spout.y + r * Math.cos(a) + right[1] * side,
        stall.z + NOZZLE[2] - 1.835 * drop,
      ];
    };
    const end = Math.min(1, t + 0.047 + (i % 3) * 0.024);
    live.flat(
      [point(t, -0.003), point(t, 0.003), point(end, 0.006), point(end, -0.006)],
      "ink",
      [0.76, 0.9, 1, 0.55],
    );
  }
}
