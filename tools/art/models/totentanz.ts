/** The two close-ups in Two Fingers of Chrome. Bind in the same millimetres
 * and facial coordinates as the normal portraits, including their expressions.
 * Each actor goes into a single pack. No work here runs in the player's browser. */
import { add, cross, mul, sub, unit, type V } from "@/features/play/people/frames";
import { Sculpt, bell, clamp, lerp, noise, section, smooth, TAU, type Vertex } from "./mesh";
import { sitting } from "./sittings";
import { eyes } from "./eyes";
import { ports } from "./ports";
import { tiedHair } from "./totentanzHair";

type Surface = (angle: number, row: number) => V;

// The cheek rolls back into the ear. Preserve the profile of the lips,
// then return under the jaw instead of continuing the chin outwards.
function finishHead(v: Vertex, heavy: boolean): Vertex {
  const [x, y, z] = v.p;
  const d = Math.abs(x);
  const face = smooth(10, 71, y);
  const jaw = bell(z - 1570, 39) * face;
  const cheek = bell(d - 43, 23) * bell(z - 1642, 23) * face;
  const chin = bell(z - 1550, 47) * face;
  const cupid = bell(z - 1600, 11) * bell(x, 18) * face;
  const ridge = bell(z - 1638, 28) * bell(x, 12) * face;
  return {
    ...v,
    p: [
      x *
        (1 +
          (heavy ? 0.127 : 0.057) * jaw -
          0.025 * cheek +
          (heavy ? 0.044 : 0) * smooth(20, 55, y)),
      y - (heavy ? 10.1 : 3.2) * chin + (heavy ? 1.19 : 2.16) * cheek - 0.92 * ridge + 0.91 * cupid,
      z + (heavy ? 7.9 : 2.4) * chin - (heavy ? 6.87 : 0) * smooth(1708, 1789, z),
    ],
  };
}

// The same shading channels ride each curve from root to tip. The last
// coordinate distinguishes the clipped base, guard hairs and brows.
const nap = 1000,
  thread = 1001,
  brow = 1002;
function hair(
  m: Sculpt,
  path: (t: number) => V,
  out: V,
  width: number,
  pigment: number,
  kind: number,
  n = 5,
) {
  const axis = unit(cross(out, sub(path(1), path(0))));
  m.patch("scruff", 1, n, (u, t) => ({
    p: add(path(t), mul(axis, (u - 0.5) * width * (1 - 0.97 * t * t))),
    normal: out,
    uv: [u, t, pigment * 256, kind, 0],
    occlusion: 0.746 + 0.225 * Math.sin(t * 2.28),
  }));
}

function beard(m: Sculpt, surface: Surface) {
  const roll = noise(361373);
  for (const lip of [false, true]) {
    m.part = lip ? "beard-mustache" : "beard-full";
    const arc = lip ? 0.542 : 1.51;
    const form = (a: number, t: number, h: number): V => {
      const s = Math.abs(a);
      const at = lip
        ? 545 + 92 * s * s + 6.5 * bell(a, 0.053) + 13 * smooth(0.38, 0.535, s)
        : section(
            [
              [0, 644],
              [0.142, 655],
              [0.297, 669],
              [0.48, 619],
              [0.68, 584],
              [0.98, 551],
              [1.29, 506],
              [1.54, 437],
            ],
            s,
            1,
          );
      const end = lip
        ? 578 + 126 * s * s - 7 * bell(a, 0.046) + 15 * smooth(0.37, 0.526, s)
        : 757 - 97 * smooth(0.24, 1.56, s);
      const trim =
        Math.sin(a * 68 + Math.sin(a * 17)) +
        (1.73 * Math.cos(a * 39.8) + 0.74 * Math.sin(a * 101.6));
      const y = lerp(at + trim * (lip ? 1.27 : 2.52), end, t);
      const p = surface(a, clamp(y, 395, 765));
      const turn = smooth(0.4, 1.5, s);
      const down = lip ? 0.22 : 0.84 * smooth(516, 707, y);
      const mass = lip
        ? 1.72 + 1.16 * bell(s - 0.235, 0.157)
        : 3.91 + 1.64 * bell(s - 0.44, 0.401) - 1.18 * turn;
      const d =
        mass * smooth(-0.06, 0.27, t) * smooth(1.12, 0.79, t) * smooth(1.063, 0.864, s / arc) + h;
      return add(p, [d * Math.sin(a), d * Math.cos(a), -down * d]);
    };
    // The undercoat disappears into the skin at both edges. A longer
    // silver guard hair can break the silhouette without opening a hole.
    m.patch("scruff", lip ? 54 : 106, lip ? 11 : 28, (u, t) => {
      const a = arc * (2 * u - 1);
      return {
        p: form(a, t, -0.71),
        uv: [a * 102, t * 107, t * 256, nap, 0],
        occlusion: 0.81 + 0.142 * t,
      };
    });
    const hairs = m.room ? (lip ? 78 : 311) : lip ? 580 : 3310;
    for (let i = 0; i < hairs; i++) {
      const a = arc * ((2 * (i + roll())) / hairs - 1);
      const s = Math.abs(a),
        sign = Math.sign(a);
      const start = roll() * (lip ? 0.783 : 1.06) - (lip ? 0.057 : 0.161);
      const salt = lip ? 0.103 : 0.231 + 0.345 * bell(s - 0.324, 0.56) * smooth(0.239, 0.86, start);
      const grey = roll() < salt;
      const tone = grey ? 0.379 + 0.578 * roll() : 0.023 + 0.389 * roll();
      const width = (grey ? 0.228 : 0.303) + 0.205 * roll();
      const flow = lip ? sign * (0.058 + 0.097 * roll()) : -0.017 * sign + 0.147 * (roll() - 0.5);
      const extent = lip ? 0.271 + roll() * 0.457 : 0.115 + 0.166 * roll();
      const height = roll() * 2.36;
      const phase = TAU * roll();
      const turns = (lip ? 5.1 : 7.4) + 4 * roll();
      const radius = (lip ? 0.3 : 1.46) * (0.88 + roll());
      const startLift = roll() * 0.97 - 0.68;
      const path = (t: number) => {
        // The grain changes around the jaw. Curl in a plane across the cheek
        // as well as around the head, so a three-quarter view still shows it.
        const turn = phase + t * turns;
        const coil = (lip ? 0.017 : 0.027) * Math.sin(turn) * (0.39 + t * 0.66);
        const root = form(
          a + t * flow + coil,
          Math.min(1.071, start + t * extent),
          startLift + height * t + Math.sin(t * 2.3),
        );
        const bend = radius * (0.38 + t * 0.87);
        return add(root, [
          bend * Math.cos(turn) * sign,
          bend * Math.sin(turn),
          -t * (lip ? 1.58 : 3.73) - bend * Math.sin(turn + 0.83),
        ]);
      };
      hair(m, path, unit([Math.sin(a), Math.cos(a), -0.17]), width, tone, thread, lip ? 6 : 9);
    }
  }
}

function eyebrows(m: Sculpt, front: Surface, heavy: boolean) {
  const random = noise(21751);
  for (const s of [-1, 1]) {
    if (s < 0 && heavy) continue;
    for (let j = 0; j < 128; j++) {
      const u = (j + random()) / 128;
      const x = 45 + 123 * u;
      const line =
        (heavy ? 357 : 355) - (heavy ? 19 : 21) * Math.sin(2.58 * u) + 5 * smooth(0.72, 1, u);
      const root = line + (random() - 0.42) * (heavy ? 20 : 17) * (1 - u * 0.66);
      const length = 8 + 11 * random();
      const rise = length * (0.71 - 0.87 * u);
      const p = (t: number) =>
        add(front(s * (x + length * t), root - rise * t - 2.61 * Math.sin(t * Math.PI)), [
          0,
          0.11 + 1.52 * Math.sin(t * 2.74),
          0,
        ]);
      hair(m, p, unit([s * 0.46, 1, 0.25]), 0.29 + 0.252 * random(), random() * 0.27, brow, 3);
    }
  }
}

export async function railPortrait(id: "rusk" | "kaia", distant: boolean) {
  const heavy = id === "rusk";
  const shape = await sitting(id);
  const side = (a: number, row: number) => finishHead(shape.side(a, row), heavy);
  const front = (x: number, row: number) => finishHead(shape.front(x, row), heavy);
  const m = new Sculpt(distant);
  m.cast = false;
  m.remount = (name) => "fitted-" + id + "-" + name;
  m.part = "base";
  const rows = [
    [0, 24],
    [0.19, 249],
    [0.4, 393],
    [0.62, 517],
    [0.8, 612],
    [0.94, 723],
    [1, 767],
  ];
  m.ring("head", 176, 158, (a, t) => side(a - 0.37 * Math.sin(a), section(rows, t, 1)));
  eyes(m, id, front, heavy ? 1.24 : 1.98);
  if (!distant) eyebrows(m, (x, y) => front(x, y).p, heavy);
  m.remount = (name) =>
    name === "opticR" || name === "eyeR" ? "fitted-" + id + "-" + name : undefined;
  ports(m, front, undefined, (a, row) => side(a, row).p);
  m.remount = (name) => "fitted-" + id + "-" + name;
  m.cast = false;
  if (heavy) beard(m, (a, row) => side(a, row).p);
  else {
    // The six cap screws on the far-side audio implant are outside the
    // luminous insert. A backing ring seats them at the edge of the shell.
    m.part = "eyeR";
    m.ring("frame", 48, 4, (a, t) => {
      const r = lerp(15.9, 23.4, t);
      return {
        p: [-93.55 + 1.9 * t, -18 + r * Math.cos(a), 1653 + r * Math.sin(a)],
        normal: [-1, 0, 0],
      };
    });
    tiedHair(m, (a, row) => side(a, row).p);
  }
  return m;
}
