import { renderer, sculpt } from "./renderer";
import { Body, SQUARE } from "@/features/skirmish/figures/body";
import { bearing } from "@/features/skirmish/figures/bearing";
import { unit, cross, dot, mul, add, type V, rad, at } from "@/features/play/people/frames";
import { lean } from "./pose";
import { smooth } from "./mesh";
import { IDLE } from "@/features/home/stage/acts";
import type { Stand } from "@/features/skirmish/figures/pose";

export type Motion = "still" | "idle" | "walk" | "ready" | "aim";
type RigLight = { side: number; low: V; high: V; rims: readonly [V, V] };
const lights: RigLight[] = [
  {
    side: -0.64,
    low: [0.86, 0.79, 0.96],
    high: [1.02, 0.934, 0.9],
    rims: [
      [1.17, 0.34, 0.19],
      [0.09, 0.85, 1.18],
    ],
  },
  {
    side: 0.84,
    low: [0.74, 0.52, 0.84],
    high: [0.81, 0.91, 1.09],
    rims: [
      [1.54, 0.072, 0.42],
      [0.13, 1.11, 1.32],
    ],
  },
  {
    side: -0.34,
    low: [0.9, 0.94, 1],
    high: [1.14, 1.04, 0.991],
    rims: [
      [0.91, 0.67, 0.5],
      [0.52, 0.76, 1.01],
    ],
  },
];

type Take = {
  angle?: number;
  pitch?: number;
  height?: number;
  centre?: number;
  glasses?: boolean;
  blink?: number;
  light?: number;
  relax?: boolean;
  seconds?: number;
  adjust?: Partial<Stand>;
  motion?: Motion;
  elapsedMs?: number;
  track?: number;
};

export function camera(canvas: HTMLCanvasElement, art: HTMLImageElement[], mesh = sculpt()) {
  const gl = canvas.getContext("webgl2", {
    alpha: true,
    antialias: true,
    depth: true,
    preserveDrawingBuffer: true,
  });
  if (!gl) throw Error("Requires WebGL 2");
  const sample = renderer(gl, art, mesh);
  const body = new Body({ x: 0, y: 0 }, SQUARE, { woman: false, build: 1 }, "runner", null, 1);
  body.bearing = bearing("solo");
  body.strolls = true;
  body.quiet = true;
  const neutral = (): typeof body.as => ({
    ...IDLE(0),
    hip: [0, 0, 0.936],
    head: [0, 0],
    aim: [0, 0.09, -1],
    roll: 0,
    yaw: 0,
  });
  body.as = neutral();
  body.settle();
  gl.enable(gl.DEPTH_TEST);
  let last: Motion | undefined;
  const anchor = body.bones.head.o;
  const draw = ({
    angle = 28,
    pitch = 1,
    centre = 1.64,
    height = 0.35,
    glasses = false,
    blink,
    light = 0,
    relax = false,
    seconds = 0,
    adjust = {},
    motion = "still",
    elapsedMs = 0,
    track = 0,
  }: Take = {}) => {
    const idle = motion === "idle";
    body.quiet = motion === "still";
    sample.carry = motion === "aim";
    body.kind = sample.carry ? "rifle" : null;
    body.mode = sample.carry ? "aim" : "ready";
    body.brace = sample.carry ? 1 : 0;
    body.strolls = motion !== "ready" && !sample.carry;
    body.pace = motion === "walk" ? 1.44 : 0;
    body.as = body.strolls ? { ...(relax || idle ? lean(seconds) : neutral()), ...adjust } : null;
    if (idle && body.as && !relax) {
      // Lift his chin to the portrait camera. The apartment idle looks down.
      body.as.head = [1 + Math.sin(seconds * 0.78) * 4.5, -1.3 + Math.sin(seconds * 1.56) * 1.35];
    }
    if (motion === "still" || last !== motion) body.settle();
    if (!body.quiet && elapsedMs > 0) {
      body.at.y += elapsedMs * 0.001 * body.pace;
      body.update(elapsedMs);
    }
    last = motion;
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const a = angle * rad,
      e = pitch * rad,
      c = Math.cos(e),
      s = Math.sin(e);
    const to: V = [c * Math.sin(a), c * Math.cos(a), s];
    const right: V = [-Math.cos(a), Math.sin(a), 0];
    const up = cross(to, right);
    const head = body.bones.head.o;
    const centrePoint: V = [
      head[0] * track,
      head[1] * track,
      centre + (head[2] - anchor[2]) * track,
    ];
    // Leave room for the barrel as the camera swings to a side view.
    // A tight portrait still follows the face.
    let shift = 0;
    if (sample.carry) {
      const muzzle = at(body.bones.grip, [0, 0.667, 0.05]);
      const nose = dot(right, muzzle),
        shoulder = dot(right, head);
      const front = Math.max(0.25, nose, shoulder + 0.25),
        rear = Math.min(-0.25, nose, shoulder - 0.25);
      const frame = smooth(0.59, 1.53, height);
      shift = (front + rear) * 0.5 * frame;
      const required = ((front - rear + 0.091) * canvas.height) / canvas.width;
      height += Math.max(0, required - height) * frame;
    }
    const rig = lights[light] ?? lights[0]!;
    const key = unit(add(mul(up, 0.67), add(mul(right, rig.side), mul(to, 0.64))));
    const x = (2 * canvas.height) / (canvas.width * height),
      y = 2 / height;
    const matrix = [
      right[0] * x,
      up[0] * y,
      -to[0] * 0.37,
      0,
      right[1] * x,
      up[1] * y,
      -to[1] * 0.37,
      0,
      right[2] * x,
      up[2] * y,
      -to[2] * 0.37,
      0,
      -(dot(centrePoint, right) + shift) * x,
      -dot(centrePoint, up) * y,
      0,
      1,
    ];
    sample.glasses = glasses;
    sample.rims = rig.rims;
    sample.into(
      {
        id: "study",
        parts: [],
        bones: body.bones,
        rest: body.rest,
        heading: SQUARE,
        size: 1,
        low: rig.low,
        high: rig.high,
        fingers: body.fingers,
        expression: blink === undefined ? body.expression : [blink, 0, 0, 0],
      },
      matrix,
      [0, 0, 0],
      { key, right, up, to },
    );
    // Normalized floor positions for a soft contact beneath each moving boot.
    return [body.bones.footL, body.bones.footR].map((foot) => {
      const p: V = [foot.o[0] + 0.037 * foot.y[0], foot.o[1] + 0.037 * foot.y[1], 0];
      return {
        x: 0.5 + (0.5 * dot(right, p) * x + matrix[12]! * 0.5),
        y: 0.5 - (0.5 * dot(up, p) * y + matrix[13]! * 0.5),
        lift: Math.max(0, foot.o[2] - 0.08),
      };
    });
  };
  return {
    draw,
    body,
    sample,
    check() {
      const error = gl.getError();
      if (error !== gl.NO_ERROR) throw Error("WebGL error " + error);
    },
    close() {
      sample.dispose();
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
