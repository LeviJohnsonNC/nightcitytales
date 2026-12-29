/** A metre-scale practical set. Only the distant club through the two
 * openings is a painted plate. The rail, lights, stock and glass are
 * solid geometry, including in the reflection. Draw the clear shell last. */
import { add, cross, len, mul, sub, unit, type V } from "@/features/play/people/frames";
import { implant } from "./optic";
import { barTop as top } from "./actors";

type Colour = number;
export const surface = {
  socket: 17,
  emitter: 18,
  iris: 19,
  tube: 1,
  steel: 2,
  bar: 3,
  glass: 4,
  drink: 5,
  label: 6,
  rubber: 7,
  floor: 8,
  stage: 9,
  hall: 10,
  sign: 11,
  sticker: 12,
  speaker: 13,
  club: 14,
  patron: 15,
  ice: 16,
  stock: 0,
  clear: 20,
};
const {
  tube,
  steel,
  bar,
  glass,
  drink,
  label,
  rubber,
  floor,
  stage,
  hall,
  sign,
  sticker,
  speaker,
  club,
  patron,
  ice,
} = surface;
const black = 0x24202c,
  metal = 0x68646b,
  silver = 0xb0aca3,
  red = 0xff273e,
  fire = 0xff8336,
  plum = 0xd34cff;
const up: V = [0, 0, 1];
const turn = 2 * Math.PI;
export function metalwork(only?: "optic") {
  const vertices: number[] = [],
    indices: number[] = [];
  let seed = 0x192119;
  const dice = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const point = (p: V, n: V, u: number, v: number, c: Colour, mode: number) => {
    vertices.push(
      ...p,
      ...n,
      u,
      v,
      ((c >> 16) & 255) / 255,
      ((c >> 8) & 255) / 255,
      (c & 255) / 255,
      mode,
    );
  };
  function quad(a: V, b: V, c: V, d: V, color: Colour, mode: number) {
    const i = vertices.length / 12;
    const n = unit(cross(sub(b, a), sub(d, a)));
    point(a, n, 0, 1, color, mode);
    point(b, n, 1, 1, color, mode);
    point(c, n, 1, 0, color, mode);
    point(d, n, 0, 0, color, mode);
    indices.push(i, i + 1, i + 2, i + 2, i + 3, i);
  }
  function box(p: V, w: number, d: number, h: number, color: Colour, mode = steel) {
    const a = (i: number): V => [
      p[0] + (i & 1 ? w : -w) * 0.5,
      p[1] + (i & 2 ? d : -d) * 0.5,
      p[2] + (i & 4 ? h : -h) * 0.5,
    ];
    const wall = (i: number, j: number, k: number, l: number) =>
      quad(a(i), a(j), a(k), a(l), color, mode);
    wall(0, 1, 5, 4);
    wall(3, 2, 6, 7);
    wall(4, 5, 7, 6);
    wall(2, 3, 1, 0);
    wall(1, 3, 7, 5);
    wall(2, 0, 4, 6);
  }
  // Radius changes also tip the normals. Glints ride the bevel as the
  // dolly passes a rib, lip or rounded bottle shoulder.
  function lathe(
    p: V,
    dir: V,
    profile: readonly [number, number][],
    color: Colour,
    mode: number,
    n = 12,
  ) {
    const x = unit(cross(dir, Math.abs(dir[2]) > 0.91 ? [0, 1, 0] : up)),
      y = cross(dir, x);
    let index = vertices.length / 12;
    for (let l = 1; l < profile.length; l++) {
      const [a, ra] = profile[l - 1]!,
        [b, rb] = profile[l]!;
      for (let j = 0; j <= n; j++) {
        const c = (turn * j) / n;
        const radial = add(mul(x, Math.cos(c)), mul(y, Math.sin(c)));
        const normal = unit(add(mul(radial, b - a), mul(dir, ra - rb)));
        point(
          add(p, add(mul(radial, ra), mul(dir, a))),
          normal,
          j / n,
          1 - a / profile.at(-1)![0],
          color,
          mode,
        );
        point(
          add(p, add(mul(radial, rb), mul(dir, b))),
          normal,
          j / n,
          1 - b / profile.at(-1)![0],
          color,
          mode,
        );
        if (j) indices.push(index - 2, index, index + 1, index - 2, index + 1, index - 1);
        index += 2;
      }
    }
  }
  function pipe(a: V, b: V, r: number, color: Colour, mode = steel, n = 10) {
    const axis = sub(b, a);
    lathe(
      a,
      unit(axis),
      [
        [0, r],
        [len(axis), r],
      ],
      color,
      mode,
      n,
    );
  }
  function flex(a: V, b: V, sag: number, r: number, color = black) {
    let p = a;
    for (let k = 1; k <= 14; k++) {
      const f = k / 14;
      const q = add(add(a, mul(sub(b, a), f)), [
        0,
        0.084 * Math.sin(f * Math.PI),
        -sag * 4 * f * (1 - f),
      ]);
      pipe(p, q, r, color, rubber, 6);
      p = q;
    }
  }
  function hardware() {
    implant(lathe, pipe, surface.socket, surface.emitter, surface.iris);
  }
  function packed(opaque: number) {
    return { opaque, vertices: new Float32Array(vertices), indices: new Uint32Array(indices) };
  }
  if (only === "optic") {
    hardware();
    return packed(indices.length);
  }
  const white = 0xffffff;
  quad([-11, -8, -0.012], [11, -8, -0.012], [11, 6, -0.012], [-11, 6, -0.012], white, floor);
  quad([-8, -6, -0.15], [-8, 6, -0.15], [-8, 6, 7.85], [-8, -6, 7.85], white, stage);
  quad([8, 5, -0.26], [8, -7, -0.26], [8, -7, 7.74], [8, 5, 7.74], white, hall);
  quad([8, -6, -0.46], [-8, -6, -0.46], [-8, -6, 8.42], [8, -6, 8.42], white, club);
  quad([-8, 3.65, -0.32], [8, 3.65, -0.32], [8, 3.65, 7.42], [-8, 3.65, 7.42], white, club);
  // Welded booth, service rail, illuminated route to the dance floor.
  box([0, 0.683, 0.49], 9, 0.704, 0.98, 0x3b2933);
  for (let i = -5; i <= 5; i++) {
    const x = i * 0.806;
    box([x, 0.313, 0.544], 0.794, 0.033, 0.762, black, i % 3 === 1 ? speaker : sticker);
    pipe([x + 0.4, 0.296, 0.12], [x + 0.4, 0.296, 0.96], 0.026, metal);
    box([x, 0.284, 0.954], 0.735, 0.034, 0.023, i % 3 === 0 ? fire : red, tube);
    box([x, 0.283, 0.948], 0.035, 0.042, 0.052, black);
  }
  pipe([-4.46, 0.107, 0.202], [4.46, 0.107, 0.202], 0.037, silver);
  box([0, 0.654, top - 0.035], 9, 0.828, 0.068, metal);
  for (let i = -4; i <= 4; i++) {
    const x = 1.0 * i + 0.15;
    quad(
      [x - 0.499, 0.247, top],
      [x + 0.499, 0.247, top],
      [x + 0.499, 1.058, top],
      [x - 0.499, 1.058, top],
      white,
      bar,
    );
    for (const j of [-0.469, 0.469])
      lathe(
        [x + j, 0.28, top],
        up,
        [
          [0.0004, 0.009],
          [0.002, 0.007],
          [0.0023, 0],
        ],
        silver,
        steel,
        6,
      );
    pipe(
      [x - 0.485, 0.237, top - 0.018],
      [x + 0.485, 0.237, top - 0.018],
      0.018,
      silver,
      steel,
      16,
    );
    pipe([x - 0.485, 0.236, top - 0.052], [x + 0.485, 0.236, top - 0.052], 0.0065, 0xca3647, tube);
  }
  pipe([-4.48, 1.043, top], [4.48, 1.043, top], 0.022, silver);
  quad(
    [-2.082, 2.32, 1.924],
    [2.082, 2.32, 1.924],
    [2.082, 2.32, 3.312],
    [-2.082, 2.32, 3.312],
    white,
    sign,
  );
  for (const x of [-3.44, -2.154, 2.154, 3.44]) {
    box([x, 2.52, 1.995], 0.197, 0.32, 4.09, 0x574432);
    pipe([x - 0.09, 2.301, 0.22], [x - 0.09, 2.301, 3.8], 0.071, metal);
    pipe([x + 0.052, 2.297, 0.22], [x + 0.052, 2.297, 3.8], 0.052, black);
    for (const z of [1.1, 1.89, 3.07]) box([x, 2.28, z], 0.31, 0.17, 0.067, metal);
    pipe([x, 2.18, 1.16], [x, 2.18, 2.92], 0.019, x < 0 ? plum : red, tube);
    for (let i = 0; i < 3; i++)
      flex(
        [x - 1.18, 1.73, 3.27],
        [x + 0.53, 2.04, 3.21],
        0.43 + 0.41 * dice(),
        0.016 + 0.013 * dice(),
      );
  }
  for (const x of [-5, 5]) {
    for (const j of [-1, 1]) {
      box([x, j * 1.87, 1.55], 0.75, 0.74, 3.14, black, speaker);
      for (let k = 0; k < 3; k++) {
        const y = j * 1.87 + (k - 1) * 0.15;
        pipe([x - 0.39 * Math.sign(x), y, 0.1], [x - 0.39 * Math.sign(x), y, 4.2], 0.065, metal);
        pipe(
          [x - 0.47 * Math.sign(x), y, 0.81],
          [x - 0.47 * Math.sign(x), y, 2.44],
          0.024,
          k === 2 ? red : plum,
          tube,
        );
      }
    }
    pipe([x, -3, 3.35], [x, 3, 3.35], 0.18, black);
    for (let k = 0; k < 7; k++)
      flex([x, -2.1, 3.43], [x + 0.25 * dice(), 2.3, 3.61], 0.42 + dice(), 0.037);
  }
  function bottle(x: number, y: number, z: number, n: number) {
    const h = 0.188 + dice() * 0.151,
      r = h * (0.093 + 0.063 * dice());
    const color = [0x52291c, 0x293f38, 0x6f3221, 0x432638, 0x434050][Math.floor(dice() * 5)]!;
    lathe(
      [x, y, z],
      up,
      [
        [0, r * 0.83],
        [0.05 * h, r],
        [h * 0.59, r],
        [h * 0.733, r * 0.42],
        [h * 0.91, r * 0.42],
        [h * 0.93, r * 0.51],
        [h, r * 0.51],
        [h, 0],
      ],
      color,
      glass,
      n,
    );
    if (dice() > 0.176)
      pipe(
        [x, y, z + 0.12 * h],
        [x, y, z + 0.51 * h],
        r + 0.0008,
        dice() > 0.35 ? 0xbfa889 : 0x991f27,
        label,
        n,
      );
    pipe([x, y, z + h * 0.887], [x, y, z + h], 0.54 * r, dice() < 0.4 ? fire : metal, steel, n);
  }
  for (let j = 0; j < 4; j++) {
    const z = 1.025 + 0.438 * j;
    for (let k = -2; k <= 2; k++) {
      if (j > 1 && Math.abs(k) < 2) continue;
      const x = k * 1.41;
      quad(
        [x - 0.71, 2.526, z - 0.024],
        [x + 0.71, 2.526, z - 0.024],
        [x + 0.71, 2.526, z + 0.421],
        [x - 0.71, 2.526, z + 0.421],
        white,
        surface.stock,
      );
      box([x, 2.286, z - 0.039], 1.413, 0.422, 0.072, metal);
      pipe(
        [x - 0.684, 2.342, z + 0.083],
        [x + 0.684, 2.342, z + 0.083],
        0.018,
        k % 2 === 0 ? 0xff741b : 0xe04122,
        tube,
      );
      pipe([x - 0.661, 2.064, z + 0.064], [x + 0.661, 2.064, z + 0.064], 0.012, silver);
      for (let i = -6; i <= 6; i++)
        if (dice() > 0.254) bottle(x + i * 0.103 + 0.02 * dice(), 2.15 + 0.097 * dice(), z, 7);
    }
  }
  for (const x of [-3.28, -1.644, 0.0, 1.644, 3.28]) {
    box([x, 1.556, 2.954], 0.699, 0.22, 0.16, metal);
    box([x, 1.417, 2.902], 0.56, 0.081, 0.065, 0xff5535, tube);
    for (let i = -3; i <= 3; i++) box([x + 0.085 * i, 1.389, 2.906], 0.012, 0.058, 0.117, black);
    pipe([x, 1.53, 2.969], [x, 1.53, 4], 0.053, black);
    flex([x, 1.57, 3.001], [x + 1.64, 1.57, 3.001], 0.186, 0.016);
  }
  for (const x of [-2.74, -2.53, -1.42, -1.31, 0.637, 0.766, 1.532, 1.775, 3.12])
    bottle(x, 0.691 + 0.19 * dice(), top, 16);

  // Ember's short pour. Solid heavy foot, rolled lip, meniscus and ice.
  const gx = -0.057,
    gy = 0.469;
  const g: V = [gx, gy, top];
  lathe(
    g,
    up,
    [
      [0.011, 0.037],
      [0.063, 0.04],
      [0.068, 0.038],
      [0.068, 0],
    ],
    0xf77816,
    drink,
    44,
  );
  for (let i = 0; i < 4; i++) {
    const side = Math.sin(i * 1.58),
      back = Math.cos(i * 1.58);
    lathe(
      [gx + 0.02 * side, gy + 0.02 * back, top + 0.057],
      unit([0.25 * back, -0.28 * side, 1]),
      [
        [0, 0.013],
        [0.019, 0.018],
        [0.021 + 0.008 * (i % 2), 0.016],
        [0.024 + 0.008 * (i % 2), 0],
      ],
      0xe9bf71,
      ice,
      5,
    );
  }
  for (const h of [0.013, 0.017, 0.094])
    pipe([gx, gy, top + h], [gx, gy, top + h + 0.0017], 0.0418 + 0.044 * h, silver, steel, 40);

  // Silhouettes past the opening. Keep the counter clear for the retreat.
  for (let i = 0; i < 47; i++) {
    const x = (i % 2 ? 1 : -1) * (3.68 + dice() * 3.61);
    // Leave a lane down the right wall. Neither exit should pass
    // through a patron as focus falls away from them.
    const y = -0.61 - dice() * 4.12;
    if (x > 0 && y > -2.95 && x < 6.6) continue;
    const z = 1.44 + dice() * 0.328;
    const body: V = [x, y, z];
    const turn = 6.28 * dice(),
      hair = dice();
    const local = (a: number, b: number, h: number) =>
      add(body, [
        Math.cos(turn) * a - Math.sin(turn) * b,
        Math.sin(turn) * a + Math.cos(turn) * b,
        h,
      ]);
    lathe(
      body,
      up,
      [
        [-0.95, 0.129],
        [-0.791, 0.151],
        [-0.612, 0.115],
        [-0.338, 0.173],
        [-0.23, 0.168],
        [-0.174, 0.094],
        [-0.132, 0.065],
        [-0.097, 0.063],
        [-0.073, 0.082],
        [0.052, 0.097],
        [0.112, 0.071],
        [0.139, 0],
      ],
      black,
      patron,
      9,
    );
    if (hair < 0.56) pipe(local(0, -0.083, 0.04), local(0, 0.05, 0.173), 0.039, black, patron, 5);
    else if (hair > 0.72)
      pipe(local(0, -0.025, 0.041), local(0, -0.098, -0.227), 0.095, black, patron);
    for (const s of [-1, 1]) {
      const raise = dice() < 0.36;
      const shoulder = local(s * 0.145, 0, -0.242);
      const elbow = local(s * (0.218 + 0.053 * dice()), 0.11, raise ? -0.018 : -0.536);
      const fist = local(s * 0.252, 0.153, raise ? 0.273 : -0.727);
      pipe(shoulder, elbow, 0.068, black, patron, 7);
      pipe(elbow, fist, 0.048, black, patron, 7);
      pipe(fist, add(fist, [0.018, 0, raise ? 0.082 : -0.082]), 0.057, black, patron, 7);
      const ankle = local(s * 0.132, 0.06 * s, 0.08 - z);
      lathe(
        ankle,
        unit([s * -0.041, 0.14, 1]),
        [
          [0, 0.063],
          [0.38, 0.077],
          [z - 0.844, 0.096],
        ],
        black,
        patron,
        7,
      );
    }
  }
  hardware();
  const opaque = indices.length;
  lathe(
    g,
    up,
    [
      [0, 0.036],
      [0.005, 0.041],
      [0.102, 0.046],
      [0.105, 0.045],
      [0.105, 0.042],
      [0.102, 0.041],
      [0.012, 0.037],
      [0.011, 0],
    ],
    0x94827f,
    surface.clear,
    44,
  );

  return packed(opaque);
}
