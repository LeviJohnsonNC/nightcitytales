import { atAddress, type Point, type Vec3 } from "./camera";

// A model may occupy an adjacent parcel. Buttons and paths always use atAddress.
export const SHOWPIECES = {
  d4: { offsetX: 0, offsetZ: 0, center: 0.875, top: 1.33, az: -30, el: 23, dist: 1.94 },
  g6: { offsetX: -0.132, offsetZ: -0.02, center: 0.604, top: 0.95, az: -23, el: 23, dist: 1.61 },
  t10: { offsetX: 0, offsetZ: -0.077, center: 0.443, top: 0.67, az: -18, el: 29, dist: 1.29 },
};
export type Showpiece = keyof typeof SHOWPIECES;
export function showpiece(key: string) {
  if (!Object.hasOwn(SHOWPIECES, key)) return;
  const spec = SHOWPIECES[key as Showpiece],
    point = atAddress(key)!;
  return { ...spec, x: point.x + spec.offsetX, z: point.z + spec.offsetZ };
}

// One small draw for decorations. First vec4 is xyz + material. The second
// carries sign UVs, the centre of a spinning jewel or the path of an AV.
export type Motion = [number, number, number, number];
const STATIC: Motion = [0, 0, 0, 0];
export const displayNames = [
  "TOTENTANZ",
  "ATLANTIS",
  "XANADU",
  "TRAUMA TEAM",
  "NIGHT CITY",
  "ZIGGURAT",
];
const STEEL = 70,
  LAVA = 71,
  LASER = 72,
  ICE = 73,
  GOLD = 74,
  GLASS = 75,
  MIRROR = 76,
  VIOLET = 77;
const TAU = 2 * Math.PI;

export class Props {
  readonly data: number[] = [];
  constructor(private origin: Point) {}
  private vertex(p: Vec3, mat: number, move: Motion) {
    this.data.push(this.origin.x + p[0], p[1], this.origin.z + p[2], mat, ...move);
  }
  face(a: Vec3, b: Vec3, c: Vec3, d: Vec3, mat: number, move: Motion = STATIC) {
    for (const p of [a, b, c, a, c, d]) this.vertex(p, mat, move);
  }
  // Eight corners between two parallel rectangular end caps.
  private prism(bottom: Vec3[], top: Vec3[], mat: number, move: Motion) {
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      this.face(bottom[i]!, bottom[j]!, top[j]!, top[i]!, mat, move);
    }
    for (const end of [bottom, top]) this.face(end[0]!, end[1]!, end[2]!, end[3]!, mat, move);
  }
  box(
    x: number,
    y: number,
    z: number,
    width: number,
    height: number,
    depth: number,
    mat: number,
    move: Motion = STATIC,
  ) {
    const a = x - width / 2,
      b = x + width / 2,
      c = z - depth / 2,
      d = z + depth / 2;
    const end = (h: number): Vec3[] => [
      [a, h, c],
      [b, h, c],
      [b, h, d],
      [a, h, d],
    ];
    this.prism(end(y - height / 2), end(y + height / 2), mat, move);
  }
  beam(a: Vec3, b: Vec3, size: number, mat: number) {
    const angle = Math.atan2(b[2] - a[2], b[0] - a[0]);
    const pitch = Math.atan2(b[1] - a[1], Math.hypot(b[0] - a[0], b[2] - a[2]));
    const c = Math.cos(angle),
      s = Math.sin(angle),
      h = Math.sin(pitch),
      v = Math.cos(pitch);
    const end = ([x, y, z]: Vec3) =>
      [0, 1, 2, 3].map((i): Vec3 => {
        const u = i < 2 ? size : -size,
          w = i % 3 === 0 ? size : -size;
        return [x - u * s - w * c * h, y + w * v, z + u * c - w * s * h];
      });
    this.prism(end(a), end(b), mat, STATIC);
  }
  oval(y: number, rx: number, rz: number, height: number, mat: number, cap = false) {
    const p = (i: number, h: number): Vec3 => [
      rx * Math.cos((i * TAU) / 40),
      h,
      rz * Math.sin((i * TAU) / 40),
    ];
    for (let i = 0; i < 40; i++) {
      this.face(p(i, y), p(i + 1, y), p(i + 1, y + height), p(i, y + height), mat);
      if (cap)
        this.face(
          p(i, y + height),
          p(i + 1, y + height),
          [0, y + height, 0],
          [0, y + height, 0],
          mat,
        );
    }
  }
  sign(index: number, y: number, z: number, width: number) {
    const h = width * 0.125,
      w = width * 0.5;
    this.box(0, y, z - 0.007, width + 0.009, h * 2 + 0.01, 0.012, STEEL);
    for (const [u, v] of [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 0],
      [1, 1],
      [0, 1],
    ] as const)
      this.vertex([u ? w : -w, y + (v ? -h : h), z], 80 + index, [u, v, 0, 0]);
  }
  jewel(y: number, r: number, ball: boolean) {
    const move: Motion = [this.origin.x, y, this.origin.z, ball ? 1 : 2];
    const sides = ball ? 16 : 5,
      rows = ball ? 8 : 2;
    function p(i: number, j: number): Vec3 {
      const a = (i * TAU) / sides,
        b = (j * Math.PI) / rows;
      return [
        r * Math.cos(a) * Math.sin(b),
        y + r * Math.cos(b) * (ball ? 1 : 1.55),
        r * Math.sin(a) * Math.sin(b),
      ];
    }
    for (let i = 0; i < sides; i++)
      for (let j = 0; j < rows; j++)
        this.face(p(i, j), p(i + 1, j), p(i + 1, j + 1), p(i, j + 1), MIRROR, move);
  }
  entrance(y: number, z: number, light: number) {
    // Illuminated threshold and pairs of returning strips over the walk-in.
    this.box(0, y + 0.035, z, 0.067, 0.07, 0.015, GLASS);
    for (let i = 0; i < 4; i++) {
      const dz = z + 0.01 + i * 0.015;
      const mat = i % 2 ? STEEL : light;
      this.box(0, y + 0.075, dz, 0.085, 0.006, 0.009, mat);
      for (const side of [-1, 1]) this.box(side * 0.04, y + 0.037, dz, 0.005, 0.075, 0.009, mat);
      this.box(0, y, dz, 0.085, 0.004, 0.015, mat);
    }
  }
}

function totentanz(t: Props) {
  // The damaged Burleson: broken upper girders, deep setbacks and an occupied
  // floor in the skeleton. The dance floor throws light down through the gaps.
  t.box(0, 0.209, 0, 0.28, 0.29, 0.238, STEEL);
  t.box(-0.046, 0.624, -0.035, 0.111, 0.78, 0.156, 36);
  for (let i = 0; i < 16; i++) {
    const y = 0.347 + i * 0.043;
    t.box(0, y, 0, i % 4 === 1 ? 0.156 : 0.206, 0.016, 0.187, 36);
    if (i % 3 === 0) t.box(-0.03, y + 0.008, 0.094, 0.125, 0.003, 0.003, LAVA);
  }
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      const x = 0.106 * sx,
        z = 0.1 * sz;
      t.beam([x, 0.28, z], [x, 1.17 + 0.097 * sx - 0.066 * sz, z], 0.008, STEEL);
      for (let i = 0; i < 4; i++) {
        const y = 0.335 + 0.167 * i;
        t.beam([x, y, z], [x, y + 0.167, -z], 0.005, STEEL);
        t.beam([x, y, z], [-x, y + 0.167, z], 0.004, 11);
      }
    }
  for (const y of [0.983, 1.091]) {
    t.box(0, y, 0, 0.295, 0.022, 0.253, STEEL);
    for (const side of [-1, 1]) {
      t.box(0, y + 0.009, side * 0.127, 0.299, 0.006, 0.004, LAVA);
      t.box(side * 0.148, y + 0.009, 0, 0.004, 0.006, 0.257, LAVA);
    }
  }
  t.box(0, 1.038, 0, 0.245, 0.092, 0.209, GLASS);
  for (let i = -4; i <= 4; i++)
    t.box(0.029 * i, 1.04, 0.108, 0.006, 0.09, 0.012, i % 3 ? LAVA : LASER);
  t.sign(0, 1.042, 0.138, 0.386);
  // Backlit steel mask in the shattered crown.
  t.box(0, 1.196, 0.023, 0.115, 0.102, 0.021, 36);
  t.box(0, 1.132, 0.026, 0.063, 0.04, 0.015, STEEL);
  for (let i = -2; i <= 2; i++) t.box(i * 0.012, 1.134, 0.041, 0.004, 0.042, 0.006, LAVA);
  t.entrance(0.342, 0.121, LAVA);
  for (const side of [-1, 1]) {
    t.beam([0.09 * side, 1.09, 0], [0.17 * side, 1.238, 0.032], 0.006, STEEL);
    t.beam([0.075 * side, 1.107, 0.022], [0.14 * side, 1.227, 0.046], 0.0028, LAVA);
    t.beam([0.035 * side, 1.163, 0.04], [0.055 * side, 1.176, 0.04], 0.003, LASER);
    t.beam([0.009 * side, 1.183, 0.039], [0.049 * side, 1.206, 0.039], 0.005, LAVA);
    t.beam([0.05 * side, 1.212, 0.039], [0.082 * side, 1.264, 0.039], 0.0031, LAVA);
  }
}

function atlantis(t: Props) {
  // A bevelled blue slab on each floor, staggered around the light well.
  t.box(0, 0.29, 0, 0.235, 0.39, 0.214, STEEL);
  for (let i = 0; i < 4; i++) {
    const y = 0.485 + 0.063 * i,
      x = i % 2 ? 0.023 : -0.023;
    t.box(x, y, 0, 0.233, 0.062, 0.192, GLASS);
    t.box(x, y + 0.021, 0, 0.259, 0.012, 0.207, STEEL);
    t.box(x, y + 0.028, 0, 0.262, 0.005, 0.21, ICE);
    for (let j = -3; j <= 3; j++)
      t.box(x + 0.028 * j, y - 0.012, 0.098, 0.002, 0.038, 0.003, VIOLET);
  }
  for (const side of [-1, 1]) {
    t.beam([0.166 * side, 0.358, 0.102], [0.088 * side, 0.716, 0.112], 0.008, ICE);
    t.beam([0.124 * side, 0.35, -0.097], [0.16 * side, 0.64, 0.097], 0.009, STEEL);
  }
  t.sign(1, 0.69, 0.126, 0.295);
  t.oval(0.71, 0.092, 0.092, 0.012, GLASS, true);
  t.oval(0.723, 0.082, 0.082, 0.006, ICE);
  t.jewel(0.834, 0.061, false);
  t.entrance(0.372, 0.109, ICE);
  for (let i = 0; i < 6; i++) {
    t.box(0, 0.366 - i * 0.006, 0.173 + i * 0.011, 0.096 + i * 0.008, 0.006, 0.013, STEEL);
    t.box(
      0,
      0.367 - i * 0.006,
      0.18 + i * 0.011,
      0.096 + i * 0.008,
      0.002,
      0.002,
      i % 2 ? VIOLET : ICE,
    );
  }
}

function xanadu(t: Props) {
  // A roller rink on a raised pier. Nested racing ovals surround the infield.
  for (let i = -2; i <= 2; i++)
    for (const side of [-1, 1]) t.box(i * 0.065, 0.193, 0.06 * side, 0.022, 0.28, 0.034, STEEL);
  t.oval(0.308, 0.207, 0.135, 0.104, GLASS, true);
  for (let i = 0; i < 28; i++) {
    const a = (i * TAU) / 28,
      x = Math.cos(a),
      z = Math.sin(a);
    t.beam(
      [x * 0.173, 0.302, z * 0.118],
      [x * 0.22, 0.443, z * 0.148],
      0.004,
      i % 4 === 0 ? GOLD : STEEL,
    );
  }
  for (const y of [0.314, 0.393, 0.419]) t.oval(y, 0.215, 0.144, 0.006, LASER);
  t.oval(0.415, 0.201, 0.128, 0.018, STEEL, true);
  t.oval(0.435, 0.194, 0.12, 0.002, GOLD, true);
  t.oval(0.438, 0.19, 0.116, 0.003, VIOLET, true);
  t.oval(0.442, 0.151, 0.084, 0.002, LASER, true);
  t.oval(0.445, 0.14, 0.078, 0.003, GLASS, true);
  t.beam([-0.14, 0.421, 0], [-0.077, 0.627, -0.053], 0.004, GOLD);
  t.beam([0.14, 0.421, 0], [0.077, 0.627, -0.053], 0.004, GOLD);
  t.jewel(0.567, 0.064, true);
  t.entrance(0.321, 0.139, GOLD);
  for (const side of [-1, 1]) t.box(0.045 * side, 0.313, 0.231, 0.004, 0.004, 0.108, LASER);
  t.box(0, 0.306, 0.231, 0.119, 0.009, 0.108, STEEL);
  t.sign(2, 0.462, 0.146, 0.241);
}

export function venueModels() {
  const props = [
    new Props(showpiece("d4")!),
    new Props(showpiece("g6")!),
    new Props(showpiece("t10")!),
  ] as const;
  totentanz(props[0]);
  atlantis(props[1]);
  xanadu(props[2]);
  return props.flatMap((p) => p.data);
}
