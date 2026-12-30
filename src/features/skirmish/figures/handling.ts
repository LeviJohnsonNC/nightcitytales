import type { HeldKind } from "../../play/people/figureParts";
import { BEHIND_IT, holdIt, type Move, type Hold } from "./moves";
import type { Stand } from "./pose";

/** The outgoing hand stays below the shoulder while the weapon
 * rolls away. Catch the next one just clear of the coat. */
const carry: Record<Hold, Stand> = {
  none: { right: [0.205, 0.27, 1.196], aim: [0.093, 0.87, 0.42] },
  pistol: { right: [0.265, 0.098, 1.025], aim: [0.264, 0.528, -0.78] },
  light: { right: [0.286, 0.27, 1.236], aim: [-0.264, 0.786, -0.465] },
  long: { right: [0.316, 0.294, 1.315], aim: [-0.317, 0.912, -0.274] },
  slung: { right: [0.306, 0.237, 1.098], aim: [-0.283, 0.934, -0.218] },
  melee: { right: [-0.055, 0.273, 1.051], aim: [0.284, 0.751, 0.56] },
};
export const EXCHANGE = 135;
export function changeHands(old: HeldKind | null, next: HeldKind | null, behind = false): Move {
  const to = holdIt(next),
    from = holdIt(old);
  const brace = behind && { ...BEHIND_IT, yaw: -18, head: [18, 5] as const, lean: 9 };
  const mount = (hold: Hold): Stand => ({
    yaw: hold === "melee" ? 15 : hold === "long" ? -13 : -7,
    head: [hold === "melee" ? -11 : 9, 7],
    roll: hold === "melee" ? -1 : 2,
    lean: 9,
    left:
      hold === "slung" || hold === "long"
        ? [-0.152, 0.373, hold === "slung" ? 1.124 : 1.243]
        : [-0.182, 0.291, 1.243],
    leftElbow: [-0.67, -0.29, -1],
    rightElbow: [0.595, -0.446, -1],
    both: 0,
    ...carry[hold],
    ...brace,
    ...(behind && hold === "melee" && { right: [0.262, 0.224, 1.086] as const }),
  });
  return {
    swap: { at: EXCHANGE, to: next },
    firm: 35,
    keys: [
      [0, { ...mount(from), right: [0.207, 0.289, 1.186] }],
      [53, mount(from)],
      [EXCHANGE, mount(to)],
      [
        184,
        {
          lean: 7,
          yaw: to === "melee" ? -6 : -12,
          roll: 1,
          left: [-0.11, 0.362, 1.21],
          right: [0.183, 0.323, 1.188],
          ...brace,
        },
      ],
      [298, {}],
    ],
  };
}
