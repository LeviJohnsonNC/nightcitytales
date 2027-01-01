/** Poses in body metres. Keep the spare cup in the left hand and offer
 * it to the other person's right. Bowls go the opposite way. */
import { add, mix, type V } from "@/features/play/people/frames";
import { hold } from "@/features/skirmish/figures/acting";
import type { Stand } from "@/features/skirmish/figures/pose";
import { ACTS, type Act } from "../acts";
import { greet, help, sitClose } from "./gestures";
import type { Motion, Part } from "./plan";

export const TRANSFER = 0.82;
export const carrying = (p: Part) => p.role === "pass" || (p.role === "share" && !!p.meal);
export const occupied = (p: Part) =>
  p.role === "brew" || p.role === "pass" || p.role === "take" || carrying(p);

export function hands(p: Part) {
  const give = p.role === "pass" && (p.elapsed ?? 0) < TRANSFER;
  const take = p.role === "take" && (p.elapsed ?? 0) >= TRANSFER;
  const ours = take || p.role === "pass" || p.role === "brew" || p.role === "share";
  const second = give || (p.role === "brew" && !!p.towards);
  const dinner = p.meal === "dinner";
  return { right: dinner ? second : ours, left: dinner ? ours : second };
}

export function laden(p: Part): Stand {
  const { left, right } = hands(p);
  return {
    ...(right && {
      right: [0.24, 0.29, 1.116] as V,
      rightElbow: [0.81, -0.5, -1] as V,
      aim: [0, 1, 0] as V,
    }),
    ...(left && { left: [-0.24, 0.29, 1.116] as V, leftElbow: [-0.81, -0.5, -1] as V }),
    pocket: 0,
  };
}
const serve = (p: Part, t: number, size: number): Stand => {
  const brew = p.role === "brew";
  const lift = brew ? hold(t % 5.8, 0.15, 2.25, 0.47) : hold(p.elapsed ?? 0, 0.05, 1.55, 0.55);
  const amount = (p.role === "take" ? 1 : -1) * (p.meal === "dinner" ? -1 : 1);
  const right = amount > 0;
  const offer: V = [0.22 * amount, 0.41 / size, 1.155 / size];
  const other: V = [-0.24 * amount, 0.254, 1.144];
  const rest: V = [0.22 * amount, 0.29, 1.116];
  const reach = mix(rest, offer, lift);
  const wait = p.role === "take" ? ([-0.27 * amount, 0.12, 0.938] as V) : other;
  return {
    hip: [0.012, 0.018, 0.94],
    lean: 3 + lift * 6,
    yaw: -amount * lift * 6,
    right: right ? reach : wait,
    left: right ? wait : reach,
    rightElbow: [0.78, -0.42, -1],
    leftElbow: [-0.78, -0.42, -1],
    aim: [0, 1, -0.1],
    head: [0, brew ? 26 : 4 + lift * 12],
  };
};

const onFloor = (t: number): Stand => ({
  hip: [0, 0, 0.135],
  lean: 9 + Math.sin(t * 1.2) * 1.6,
  rightFoot: [-0.184, 0.405, 0.09],
  leftFoot: [0.187, 0.32, 0.085],
  rightKnee: [1, 0.25, 0.35],
  leftKnee: [-1, 0.25, 0.35],
  rightToe: [-1, 0.17, 0.13],
  leftToe: [1, 0.21, 0.12],
  right: [0.257, 0.255, 0.31],
  left: [-0.257, 0.255, 0.31],
  rightElbow: [0.8, -0.47, -1],
  leftElbow: [-0.8, -0.47, -1],
});

function seated(
  d: Motion,
  p: Part,
  t: number,
  z: number,
  seat: string | undefined,
  size: number,
): Stand {
  const base = d.item < 0 ? onFloor(t) : ACTS.sit.pose(t, z, seat, size);
  const hip = base.hip![2];
  const other = p.towards;
  const v = other ? { x: other.x - d.at.x, y: other.y - d.at.y } : null;
  const side = v ? Math.sign(v.x * d.face.y - v.y * d.face.x) : 0;
  const later = p.guest ? 1.1 + 0.22 * (p.mug ?? 2) : 0;
  const nod = Math.sin((t + later) * 2.1);
  const shift = Math.sin(t * 0.83 + later);
  const lean = 4 + 3 * shift;
  const turn = side * (15 + shift * 5);
  const sit: Stand = { ...base, lean, yaw: turn * 0.65, head: [turn, 4 + 2 * nod] };
  if (p.role === "doze") return { ...base, lean: -5, roll: 6, head: [-11, 24 + 1.2 * nod] };
  if (p.touch) return sitClose(sit, p, side, size);
  if (p.cards !== undefined) {
    const deal = hold((t + p.cards * 2.2) % 8.8, 0.25, 1.95, 0.41);
    return {
      ...sit,
      lean: 7 + deal * 13,
      head: [turn * 0.3, 19 + 10 * deal],
      left: [-0.155, 0.28, hip + 0.34],
      right: mix([0.13, 0.27, hip + 0.305], [0.06, 0.56, hip + 0.06], deal),
      aim: [-0.2, 0.84, 0.27],
    };
  }
  if (p.watching)
    return { ...base, lean: p.quiet ? 8 : -2, head: [p.quiet ? turn : 0, p.quiet ? 3 : -6] };
  if (p.raise) {
    const up = hold(p.elapsed ?? 0, 0.22, 4.2, 0.72);
    if (up > 0)
      return {
        ...sit,
        right: [0.18, 0.31 + up * 0.15, hip + 0.24 + up * 0.4],
        aim: [0, 1, 0],
        head: [turn * 0.4, -5 * up],
      };
  }
  if (!p.meal) {
    const speaking = hold((t + (p.guest ? 4 : 0)) % 8, 0.2, 3.9, 0.5);
    return {
      ...sit,
      lean: lean + speaking * 5,
      right: mix(base.right!, [0.211, 0.378, hip + 0.285 + 0.061 * nod], speaking),
      aim: [-0.51, 0.72, 0.26],
    };
  }
  const sipping = p.meal === "coffee";
  const bite = (sipping ? ACTS.drink : ACTS.eat).pose(t + later, 0, undefined, size);
  const lift: V = [0, 0.04, hip - 0.944];
  return {
    ...sit,
    lean: 3,
    yaw: turn * 0.35,
    head: [turn * 0.52, bite.head![1]],
    right: add(bite.right!, lift),
    left: sipping ? base.left! : add(bite.left!, lift),
    aim: bite.aim!,
    rightElbow: bite.rightElbow!,
    leftElbow: sipping ? base.leftElbow! : bite.leftElbow!,
  };
}

/** Only the director releases a paired pose. Neither person can time
 * out while the other is still walking across a big room. */
export function actFor(d: Motion): Act {
  const p = d.part;
  if (!p || p.role === "act") return ACTS[d.use];
  if (p.role === "greet")
    return {
      pose: (_t, _z, _seat, size = 1) => greet(p, size),
      fingers: () =>
        p.touch === "bump"
          ? [0.03, 0.03, 0.04, 0.05, 0.74, 0.7, 0.73, 0.68]
          : [0.45, 0.5, 0.56, 0.58, 0.62, 0.62, 0.64, 0.66],
    };
  if (p.role === "help" || p.role === "reach") return { pose: (t) => help(p, t) };
  if (p.role === "routine") {
    // The housemate finishes on their own schedule. A partner walking
    // from the other side of a big flat can still reach them.
    const { ends: _, ...ongoing } = ACTS[d.use];
    return ongoing;
  }
  if (p.role === "read") {
    // Keep the two hands on the moving page, in the seated actor's frame.
    return {
      ...ACTS.read,
      pose: (t, z, seat, size = 1) => {
        const legs = d.item < 0 ? onFloor(t) : ACTS.sit.pose(t, z, seat, size);
        const reading = ACTS.read.pose(t, z, seat, size);
        const shift = legs.hip![2] - reading.hip![2];
        return {
          ...legs,
          lean: reading.lean!,
          head: reading.head!,
          aim: reading.aim!,
          leftElbow: reading.leftElbow!,
          rightElbow: reading.rightElbow!,
          left: add(reading.left!, [0, 0, shift]),
          right: add(reading.right!, [0, 0, shift]),
        };
      },
    };
  }
  if (p.role === "wait") return { pose: ACTS.listen.pose };
  if (p.role === "share" || p.role === "doze") {
    const eat = p.meal === "coffee" ? ACTS.drink : ACTS.eat;
    return {
      pose: (t, z, seat, size = 1) => seated(d, p, t, z, seat, size),
      ...(p.meal && { fingers: eat.fingers! }),
      ...(p.role === "doze" && {
        puff: { what: "zed", every: 1.8, at: [0, 0, d.item < 0 ? 0.94 : d.at.z + 0.95] },
      }),
      ...(p.meal === "coffee" && {
        beat: { what: "sip", every: 4.2, first: p.guest ? 0.71 : 2.25 },
      }),
    };
  }
  return {
    pose: (t, _z, _seat, size = 1) => serve(p, t, size),
    fingers: () => [0.24, 0.24, 0.22, 0.32, 0.24, 0.24, 0.22, 0.32],
    ...(p.role === "brew" && {
      beat: { what: "pour", every: 1.22 },
      puff: { what: "steam", every: 0.23, at: [0, 0.37, 1.2] },
    }),
  };
}
