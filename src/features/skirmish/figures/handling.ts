import type { HeldKind } from "../../play/people/figureParts";
import { grabOf, holdIt, type Move, type Hold } from "./moves";
import type { Stand } from "./pose";

/** The same switch point as the attack director. Reach for the outgoing
 * weapon's mount, cross to the new grip and catch its weight. */
const carry: Record<Hold, Stand> = {
  none: { right: [0.25, 0.14, 1.18], aim: [0, 1, 0] },
  pistol: { right: [0.24, 0.045, 1.02], aim: [0.12, -0.2, -1], rightElbow: [1, -1, -0.2] },
  light: { right: [0.28, -0.06, 1.28], aim: [-0.23, 0.13, -0.92], rightElbow: [1, -0.75, 0.4] },
  long: { right: [0.255, -0.1, 1.47], aim: [-0.42, -0.23, -0.92], rightElbow: [1, -0.45, 0.48] },
  slung: {
    right: [0.32, 0.025, 1.25],
    left: [-0.06, 0.22, 1.09],
    aim: [-0.69, 0.4, -0.66],
    both: 1,
  },
  melee: { right: [-0.155, 0.04, 1.045], aim: [-0.12, -0.55, -0.83], rightElbow: [1, 0.6, -1] },
};
export const EXCHANGE = 135;
export function changeHands(old: HeldKind | null, next: HeldKind | null): Move {
  const from = holdIt(old);
  const to = holdIt(next);
  const draw: Record<Hold, Stand> = {
    none: { right: [0.26, 0.31, 1.28], left: [-0.11, 0.43, 1.38], aim: [-0.15, 0.8, 0.44] },
    pistol: { right: [0.2, 0.38, 1.26], aim: [0.06, 0.99, 0.08], both: 0.72 },
    light: { right: [0.18, 0.29, 1.26], aim: [-0.38, 0.82, 0.15], both: 1 },
    long: { right: [0.19, 0.23, 1.24], aim: [-0.65, 0.77, 0.24], both: 1 },
    slung: { right: [0.26, 0.21, 1.08], aim: [-0.44, 0.91, -0.18], both: 1 },
    melee: { right: [0.37, 0.34, 1.21], left: [-0.2, 0.1, 1.04], aim: [0.52, 0.87, 0.48] },
  };
  const mount = (hold: Hold): Stand => ({
    yaw: hold === "melee" ? 22 : hold === "long" ? -25 : -12,
    head: [hold === "melee" ? -5 : 9, 12],
    left: [-0.18, 0.25, 1.18],
    lean: 10,
    both: 0,
    ...carry[hold],
  });
  return {
    firm: 40,
    keys: [
      [0, { ...mount(from), right: [0.23, 0.19, 1.185] }],
      [68, mount(from)],
      [EXCHANGE, mount(to)],
      [
        189,
        {
          yaw: to === "melee" ? 15 : -14,
          head: [6, 3],
          roll: -3,
          grab: grabOf(next),
          right: to === "long" ? [0.34, 0.18, 1.51] : [0.16, 0.25, 1.18],
          aim: to === "long" ? [-0.3, 0.8, 0.4] : [0, 0.8, -0.3],
          both: 0,
        },
      ],
      [281, { ...draw[to], yaw: to === "melee" ? -22 : 7, head: [-6, 0], lean: 6, roll: 0 }],
    ],
  };
}
