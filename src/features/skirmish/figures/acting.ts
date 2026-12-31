/** One clock for a person's gaze, posture and hand movements.
 * All cues sample the current pose and playback time. No animation
 * state is carried across a seek, a costume change or a new encounter. */
import type { Bones } from "@/features/play/people/bones";
import { add, dot, mix, sub, type V } from "@/features/play/people/frames";
import { keyCentre, phantomKeys } from "@/features/likeness/performance/keys";
import { ease, hold } from "@/features/likeness/performance/curves";
import { roleAtRest } from "@/features/likeness/performance/roles";
import type { Bearing } from "./bearing";
import type { Mode } from "./moves";

export function rhythm(p: Bearing, time: number) {
  return time * (p.tempo ?? 1) + (p.offset ?? 0);
}

export const character = {
  steady: { cadence: 0.86, shift: 0.022, gaze: 16, twist: 8, forward: -1.5 },
  loose: { cadence: 0.96, shift: 0.042, gaze: 27, twist: -15, forward: -3 },
  restless: { cadence: 1.32, shift: 0.033, gaze: 32, twist: 8, forward: 5 },
  watchful: { cadence: 1.04, shift: 0.024, gaze: 38, twist: 14, forward: 3 },
};

export { ease, hold };

const limit = (a: number) => Math.min(1, Math.max(-1, a));

export function idleBeat(p: Bearing, seconds: number | null, quiet: boolean) {
  const time = seconds ?? 0;
  const t = quiet ? 0 : rhythm(p, time) * character[p.mood].cadence;
  const cycle = t % 17.7;
  const arrived = quiet || seconds === null ? 0 : p.offset === undefined ? 1 : ease(time / 0.72);
  const free = p.injury === "arm" ? 0 : arrived;
  const gesture = free * hold(cycle, 1.6, 4.95, 0.77);
  return { t, cycle, arrived, free, gesture };
}

// For a glance, let the eyes dart first. The head catches up, followed
// by the chest. Release in that order, too, before the next look.
export function glance(cycle: number, start: number, end: number, easeIn: number, easeOut: number) {
  const turn = (a: number, b: number) =>
    ease((cycle - a - start) / easeIn) * ease((b + end - cycle) / easeOut);
  return turn(6.2, 9.1) - turn(11.5, 14.05);
}

/** The original four channels also drive the distant figures. Close
 * views resolve vertical gaze, unilateral brow lift, lip parting (or
 * negative for compression) and near focus. Down and viewer-right
 * are positive in the front projection. */
type Face = readonly [blink: number, glance: number, brow: number, smile: number];
export type Expression =
  Face | readonly [...Face, down: number, arch: number, jaw: number, near: number];

type Attention = Pick<Bones, "head" | "handR" | "handL">;

// Take the target from the solved wrist, after arm reach and springs.
// Use the midpoint between the eyes, forward of the head pivot. A
// nearer point needs both pupils to travel slightly toward the nose.
function follow(bones: Attention, right: number, target?: V) {
  const { head, handL, handR } = bones;
  const delta = sub(
    target ?? [
      handL.o[0] + right * (handR.o[0] - handL.o[0]),
      handL.o[1] + right * (handR.o[1] - handL.o[1]),
      handL.o[2] + right * (handR.o[2] - handL.o[2]),
    ],
    head.o,
  );
  const x = -dot(head.x, delta);
  const ahead = Math.max(0.07, dot(head.y, delta) - 0.072);
  const z = -dot(head.z, delta);
  const distance = Math.hypot(x, ahead, z);
  return {
    across: limit((2.39 * x) / distance),
    down: limit((2.93 * z) / distance),
    near: Math.min(1, 0.29 / distance),
  };
}

/** Let the eyes settle on a specific contact. The head starts to turn
 * after the first glance and the eyes come back before the hands drop. */
function playerFace(
  p: Bearing,
  role: NonNullable<ReturnType<typeof roleAtRest>>,
  cycle: number,
  blink: number,
  seek: number,
  breath: number,
  bones?: Attention,
  subject?: number,
): Expression {
  const working = hold(cycle, 1.36, 4.64, 0.48);
  const beat = hold(cycle, 2.02, 4.55, 0.56);
  const answer = hold(cycle, 3.32, 4.93, 0.43);
  const survey = glance(cycle, 0, 0, 0.59, 0.7);
  let across = glance(cycle, -0.19, -0.61, 0.1, 0.14) - 0.84 * survey + 0.16 * seek * (1 - working);
  let down = 0.08 + 0.13 * survey - 0.067 * seek;
  let near = 0;
  let brow = (p.mood === "watchful" ? -0.12 : 0.055) + 0.06 * seek;
  let smile = p.mood === "loose" ? 0.14 : 0.045;
  let arch = 0.085 * seek;
  let jaw = 0.04 * breath;
  const glanceAt = (right: number, offset: V, amount = working) => {
    if (!amount || !bones) return;
    const centre = add(mix(bones.handL.o, bones.handR.o, right), offset);
    const q = follow(bones, right, centre);
    across += (q.across * 0.81 - across) * amount;
    down += (q.down * 0.82 - down) * amount;
    near = q.near * amount;
  };
  switch (role) {
    case "rockerboy":
      // An acknowledgement on the second beat.
      across += 0.36 * hold(cycle, 1.31, 2.12, 0.18);
      smile += 0.38 * beat;
      brow += 0.24 * hold(cycle, 1.6, 2.91, 0.34);
      arch += 0.29 * beat;
      jaw += 0.14 * hold(cycle, 2.2, 2.93, 0.3);
      break;
    case "solo":
      across -= 0.64 * hold(cycle, 1.28, 2.64, 0.26) + 0.17 * beat;
      across += 0.38 * hold(cycle, 3.35, 4.16, 0.21);
      brow -= 0.22 * beat;
      jaw -= 0.35 * working;
      break;
    case "tech":
      glanceAt(1, [0.029, -0.012, 0.037]);
      brow -= 0.24 * beat;
      arch += 0.26 * hold(cycle, 2.98, 3.62, 0.23);
      jaw -= 0.26 * beat;
      smile += 0.23 * answer;
      break;
    case "medtech":
      glanceAt(0, [-0.02, -0.014, 0.036], hold(cycle, 1.36, 4.14, 0.41));
      brow -= 0.15 * beat;
      jaw -= 0.18 * beat;
      smile += 0.16 * answer;
      break;
    case "media":
      glanceAt(0.5, [0, 0.061, 0.077]);
      brow -= 0.21 * hold(cycle, 2.38, 3.27, 0.31);
      arch += 0.22 * working;
      smile += 0.28 * answer;
      break;
    case "exec":
      glanceAt(
        0,
        [-0.084 + 0.066 * hold(cycle, 2.63, 4.05, 0.55), 0, 0.037],
        hold(cycle, 1.41, 3.6, 0.37),
      );
      arch -= 0.32 * answer;
      smile += 0.28 * answer;
      jaw -= 0.17 * beat;
      break;
    case "lawman":
      across -= 0.38 * hold(cycle, 1.38, 3.11, 0.25);
      down += 0.29 * beat;
      brow -= 0.17 * working;
      arch += 0.34 * hold(cycle, 2.03, 3.32, 0.34);
      jaw += 0.15 * hold(cycle, 3.32, 3.97, 0.23);
      break;
    case "fixer":
      down += 0.18 * hold(cycle, 1.66, 3.31, 0.44);
      across += 0.23 * hold(cycle, 2.88, 3.71, 0.31);
      arch -= 0.43 * beat;
      brow += 0.19 * answer;
      smile += 0.32 * answer;
      jaw -= 0.22 * hold(cycle, 2.11, 3.63, 0.34);
      break;
    case "nomad":
      down += 0.22 * beat;
      across += 0.34 * hold(cycle, 1.28, 2.63, 0.38);
      blink = Math.max(blink, 0.66 * hold(cycle, 2.73, 3.48, 0.34));
      brow -= 0.24 * beat;
      jaw -= 0.25 * beat;
      smile += 0.13 * answer;
      break;
  }
  return [
    blink,
    limit(subject ?? across),
    limit(brow - 0.4 * p.hurt),
    limit(smile * (1 - p.hurt) - p.hurt * 0.56),
    subject === undefined ? limit(down) : 0,
    limit(arch + 0.12 * (subject ?? across)),
    limit(jaw + 0.2 * p.hurt),
    subject === undefined ? near : 0,
  ];
}

/** A blink closes quickly and reopens over twice as many frames. */
export function expression(
  p: Bearing,
  time: number,
  quiet: boolean,
  asleep: boolean,
  idleAt: number | null,
  mode: Mode | "home" = idleAt === null ? "ready" : "home",
  bones?: Attention,
  subject?: number,
): Expression {
  if (asleep) return [1, 0, 0, 0];
  if (quiet) return [0, 0, 0, 0];
  const clock = rhythm(p, time);
  const blinkAt = (start: number) => {
    const t = (clock % 14.2) - start;
    return ease(t / 0.07) * (1 - ease((t - 0.084) / 0.13));
  };
  const blink = blinkAt(1.24) + blinkAt(5.9) + blinkAt(6.2) + blinkAt(10.87);
  const { mood, hurt, role } = p;
  const focus = mode === "aim" || mode === "lowAim";
  const fear = mode === "fright" || mode === "yield";
  const flinch = mode === "stagger";
  const inhale = 0.5 + 0.5 * Math.sin(clock * 2.05 - 0.63);
  // Recorded actions already own both the muzzle and the line of sight.
  if (focus) return [blink, 0, -0.94, -0.23, 0, -0.19, -0.82, 0];
  if (flinch) return [Math.max(blink, 0.73), 0, -0.97, -0.65, 0.08, 0.34, 0.35 + 0.36 * hurt, 0];
  const beat = clock % 6.43;
  const seek = hold(beat, 0.68, 1.62, 0.085) - 0.8 * hold(beat, 3.42, 4.15, 0.096);
  if (fear)
    return [
      blink,
      subject ?? 0.35 * seek,
      0.96,
      -0.42,
      -0.22,
      0.19,
      (mode === "fright" ? 0.73 : 0.42) + 0.22 * inhale,
      0,
    ];
  const home = mode === "home";
  const runner = home && idleAt !== null && phantomKeys(p);
  const { cycle, arrived, free } = idleBeat(p, home ? idleAt : null, false);
  const player = home && idleAt !== null ? roleAtRest(p) : undefined;
  if (player) return playerFace(p, player, cycle, blink, seek, inhale, bones, subject);
  const cheek = free * hold(cycle, 1.98, 4.95, 0.72);
  const lift = free * (0.62 * hold(cycle, 1.43, 2.61, 0.31) + 0.45 * hold(cycle, 1.59, 4.58, 0.59));
  const loose = mood === "loose";
  const wary = mood === "watchful";
  const restless = mood === "restless";
  const inspecting =
    role === "tech" || role === "netrunner" || role === "medtech" || role === "exec";
  const attend = free * hold(cycle, 1.39, 4.57, 0.35);
  const press = inspecting ? attend * hold(cycle, 2.1, 3.66, 0.41) : 0;
  const brow =
    (home ? -0.06 : -0.42) -
    hurt * 0.4 +
    seek * 0.095 +
    (wary ? -0.65 : 0.67) * lift -
    0.52 * press;
  const smile =
    cheek * (loose ? 0.96 : restless ? 0.47 : wary ? -0.26 : 0.24) * (1 - hurt) - hurt * 0.56;
  const arch =
    free * hold(cycle, 1.52, 3.2, 0.32) * (role === "fixer" || role === "exec" ? -0.91 : 0.78);
  const jaw =
    0.19 * hold(beat, 2.13, 4.64, 0.65) + 0.22 * hurt - 0.53 * press - 0.38 * Number(!home);
  let across = seek * (restless ? 0.34 : 0.22);
  let down = -0.133 * seek;
  let near = 0;
  if (subject !== undefined) {
    across = subject;
    down = 0;
  } else if (attend > 0 && inspecting) {
    // Look ahead to the next key in screen space. The wrist itself is
    // several inches below the projected text and to one side.
    const target =
      runner && bones
        ? add(keyCentre(bones.handL), [
            0.035 * hold(cycle, 2.06, 2.77, 0.16) -
              0.038 * hold(cycle, 2.64, 3.52, 0.14) +
              0.024 * hold(cycle, 3.54, 4.15, 0.17),
            0,
            0,
          ])
        : undefined;
    const point =
      bones && follow(bones, role === "netrunner" ? 0.52 : role === "medtech" ? 0.13 : 1, target);
    across += ((point?.across ?? 0) - across) * attend;
    down += ((point?.down ?? 1) - down) * attend;
    near = (point?.near ?? 0.87) * attend;
  } else if (arrived > 0) {
    const lead = glance(cycle, -0.19, -0.61, 0.092, 0.1);
    const head = glance(cycle, 0, 0, 0.59, 0.7);
    across += arrived * (lead - 0.84 * head);
    down += arrived * 0.22 * head;
    if (role === "fixer" || role === "media") down += attend * (0.33 + 0.34 * seek);
    if (role === "solo") across += attend * -0.6;
  }
  return [
    blink,
    limit(across),
    limit(runner ? 0.75 * brow + 0.12 * (1 - attend) : brow),
    limit(runner ? 0.64 * smile + (wary ? 0 : 0.12) * (1 - attend) * (1 - hurt) : smile),
    limit(down),
    limit(arch + 0.21 * across),
    limit(jaw),
    near,
  ];
}
