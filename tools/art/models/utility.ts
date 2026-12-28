import { type V, add } from "@/features/play/people/frames";
import {
  Sculpt,
  type Finish,
  type Joint,
  type Vertex,
  TAU,
  lerp,
  smooth,
  spow,
  bell,
} from "./mesh";
import { hinge } from "./jackets";

type Rect = readonly [number, number, number, number];
const heavy: Rect = [74, 70, 552, 590];
const trauma: Rect = [666, 88, 1211, 592];
const camera: Rect = [684, 685, 1194, 1194];
const tools: Rect = [54, 661, 563, 1220];
const buckle: Rect = [289, 83, 346, 139];

/** A rounded pouch in the rig's bind space. Keep all six sides covered
 * with the same material even when seen edge-on from a second camera. */
export function casework(
  m: Sculpt,
  center: V,
  size: V,
  rect: Rect,
  back = false,
  finish: Finish = "utility",
  roll = 0,
) {
  const [x, y, z] = center,
    [w, d, h] = size;
  const [u, v, a, b] = rect;
  m.ring(finish, 34, 20, (theta, t) => {
    const s = Math.sin(theta),
      c = Math.cos(theta),
      phi = Math.PI * (0.000000001 + t * 0.999999998);
    const r = spow(Math.sin(phi), 0.23);
    const dx = spow(s, 0.28) * r,
      dy = spow(c, 0.28) * r,
      dz = spow(Math.cos(phi), 0.23);
    const l = dx * w * 0.5,
      k = dz * h * 0.5;
    // Turn a second swatch round the narrow sides and lid. Projecting
    // only the front photograph leaves a single column of stretched
    // pixels along the entire depth of a bag or handheld device.
    const side = smooth(0.91, 0.998, Math.abs(dx));
    const lid = smooth(0.905, 0.997, Math.abs(dz));
    const edge = Math.max(side, lid);
    const cross = lerp(dz, dx, lid);
    const other =
      finish === "utility"
        ? [241 + 131 * cross, 1054 + 78 * dy]
        : finish === "prop"
          ? [1030 + 117 * cross, 126 + 29 * dy]
          : [414 + 259 * cross, 578 + 157 * dy];
    return {
      p: [
        x + l * Math.cos(roll) - k * Math.sin(roll),
        y + dy * d * 0.5,
        z + k * Math.cos(roll) + l * Math.sin(roll),
      ],
      uv: [
        lerp(u, a, 0.5 + dx * (back ? 0.5 : -0.5)),
        lerp(v, b, 0.5 - 0.5 * dz),
        other[0]!,
        other[1]!,
        edge,
      ],
      occlusion: 1 - edge * 0.24 - 0.12 * smooth(-0.75, -0.99, dz),
    };
  });
}
function pack(m: Sculpt, kind: "bag" | "backpack" | "medbag") {
  const medical = kind === "medbag",
    large = kind === "backpack";
  const w = large ? 314 : medical ? 242 : 258;
  const h = large ? 375 : medical ? 247 : 195;
  const y = large ? -210 : -180,
    z = large ? 1311 : medical ? 1254 : 1138;
  const offset = large ? 0 : medical ? -51 : 71;
  const roll = large ? 0 : medical ? 0.094 : -0.254;
  const rect = medical ? trauma : large ? heavy : ([74, 359, 552, 590] as const);
  m.part = kind;
  m.joint = "chest";
  m.cast = true;
  casework(m, [offset, y, z], [w, large ? 175 : 139, h], rect, true, "utility", roll);
  const front = y - (large ? 87 : 69);
  m.cast = false;
  const on = (s: number, t: number, r = 0): V => {
    const dx = (s - 0.5) * w,
      dz = (0.5 - t) * h;
    return [
      offset + dx * Math.cos(roll) - dz * Math.sin(roll),
      front - r,
      z + dz * Math.cos(roll) + dx * Math.sin(roll),
    ];
  };
  // Side gussets, compression straps and a retaining clip on each.
  const depth = large ? 175 : 139;
  for (const s of [1, -1]) {
    const at = (t: number, y: number, lift = 0): V =>
      on(0.5 + s * (0.5 + (lift - 16 * Math.pow(y * 2 - 1, 6)) / w), t, -depth * y);
    for (const l of large ? [0.26, 0.67] : [0.39]) {
      m.patch(
        "webbing",
        7,
        13,
        (u, t) => ({
          p: at(l + ((u - 0.5) * 31) / h, t, 3),
          uv: [u * 65, 2 * t * depth],
        }),
        false,
        s < 0,
      );
      m.tube("frame", 7, 9, (t) => at(l + ((t - 0.5) * 42) / h, 0.39, 4), 8.6);
      m.tube("nickel", 7, 6, (t) => at(l + ((t - 0.5) * 31) / h, 0.39, 8), 5.45);
      m.tube("lining", 7, 6, (t) => at(l, 0.42 + t * 0.207, 8), 5.12);
    }
    m.detail = true;
    for (const line of [0.14, 0.807]) {
      m.tube("frame", 6, 16, (t) => at(0.076 + 0.848 * t, line, 1), 3.5);
      m.tube("brass", 6, 16, (t) => at(0.086 + 0.828 * t, line, 3), 1.21);
    }
    m.detail = false;
  }
  // Give each pouch a shaped front and individual engraved closures.
  if (large) {
    for (const col of [0, 1])
      for (const row of [0, 1]) {
        const u = col ? 381 : 99,
          v = row ? 358 : 119;
        casework(
          m,
          on(col ? 0.81 : 0.194, row ? 0.764 : 0.289, 1),
          [135, 42, row ? 173 : 163],
          [u, v, u + 144, v + (row ? 213 : 202)],
          true,
        );
      }
    for (let i = 0; i < 7; i++) {
      const p = on(0.5, 0.152 + 0.12 * i, 7);
      casework(m, p, [43, 24, 30], buckle, true);
      m.tube(
        i === 0 || i === 6 ? "glow" : "frame",
        5,
        4,
        (t) => add(p, [-12 + 24 * t, -13, 2]),
        2.2,
      );
    }
  }
  if (medical) {
    casework(m, on(0.5, 0.81, 1), [170, 38, 84], [733, 416, 1136, 587], true, "utility", roll);
    for (const side of [1, -1]) {
      const at = on(0.5 + 0.43 * side, 0.41, 3);
      casework(
        m,
        at,
        [37, 28, 98],
        side > 0 ? [1097, 212, 1191, 388] : [666, 212, 764, 391],
        true,
        "utility",
        roll,
      );
    }
  }
  if (medical || large) {
    const at = (t: number) =>
      on(0.5 + 0.206 * Math.cos(Math.PI * t), -0.118 * Math.sin(Math.PI * t), large ? -65 : -44);
    m.tube("rubber", 8, 16, at, 11);
    m.tube("trim", 8, 9, (t) => at(0.27 + 0.46 * t), 12);
  }
  m.detail = true;
  for (const t of [0.06, 0.93]) m.tube("frame", 5, 18, (u) => on(u * 0.88 + 0.06, t, 2), 1.98);
  m.detail = false;
}
function cam(m: Sculpt) {
  m.part = "camera";
  m.cast = true;
  m.joint = hinge(1166);
  casework(m, [-52, 163, 1170], [162, 88, 127], camera, false, "utility", -0.156);
  m.cast = false;
  const p = (a: number, r: number, d: number): V => [
    -52 + Math.sin(a) * r,
    d,
    1170 + Math.cos(a) * r,
  ];
  for (const [y, w, r] of [
    [202, 24, 53],
    [221, 11, 56],
    [228, 21, 49],
    [244, 5, 52],
  ] as const)
    m.tube(y === 221 ? "nickel" : "frame", 22, 5, (t) => p(0, 0, y + t * w), r);
  m.ring(
    "utility",
    35,
    7,
    (a, t) => ({
      p: p(a, t * 52, 249 + 4 * (1 - t * t)),
      uv: [940 - 183 * t * Math.sin(a), 927 - 183 * t * Math.cos(a)],
    }),
    true,
  );
  m.tube("glow", 6, 6, (t) => [-114 + 16 * t, 205, 1201], 2.72);
  for (const dir of [-1, 1])
    m.tube(
      "rubber",
      6,
      20,
      (t) => [-50 + dir * (56 + 64 * t), 149 - 77 * t * t, 1210 + 252 * t],
      4.5,
      (t) => ({ joint: hinge(1210 + 252 * t) }),
    );
}
function apron(m: Sculpt) {
  m.part = "apron";
  m.cast = true;
  // split at the waist. The upper panel is attached to the jacket, the
  // lower panel is carried by the two existing coat hinges on a stride.
  const upper = (u: number, t: number): Vertex => {
    const x = 2 * u - 1,
      z = 1354 - 328 * t;
    const width = 100 + 69 * smooth(0.13, 0.55, t);
    const depth = 156 - 17 * bell(t - 0.681, 0.28);
    const r = Math.sin(x * 13) * 0.8 + Math.sin(x * 3 + t * 6) * 1.48;
    return {
      p: [x * width, depth - x * x * (24 + t * 42) + r, z],
      uv: [1160 + 330 * u, 293 + 384 * t],
      joint: hinge(z),
    };
  };
  m.patch("suede", 31, 27, upper);
  for (const t of [0.413, 0.89])
    m.tube(
      "frame",
      6,
      32,
      (u) => upper(u, t).p,
      3,
      (u) => ({ joint: upper(u, t).joint! }),
    );
  for (const u of [0, 1])
    m.tube(
      "ink",
      5,
      19,
      (t) => upper(u, t).p,
      2.5,
      (t) => ({ joint: upper(u, t).joint! }),
    );
  m.tube(
    "trim",
    5,
    17,
    (u) => upper(0.14 + u * 0.72, 0.38).p,
    3.23,
    (u) => ({ joint: upper(u, 0.38).joint! }),
  );
  for (const end of [0, 1]) {
    m.tube(
      "rubber",
      7,
      21,
      (t) => [(end ? 1 : -1) * (91 + 23 * t), 128 - 59 * t * t, 1353 + 146 * t],
      11,
    );
    m.tube("brass", 5, 14, (t) => upper(end ? 1 - 0.17 * t : 0.17 * t, 0).p, 3.1);
    m.stud("nickel", upper(end ? 0.944 : 0.056, 0.033).p, [5, 5, 5]);
  }
  m.part = "apronHem";
  const lower = (u: number, t: number): Vertex => {
    const x = u * 2 - 1;
    const fold = (7 * Math.sin(17 * x) + 4 * Math.sin(13 * x + t)) * smooth(0, 0.4, t);
    const open = smooth(0, 0.39, t);
    const z = 1038 - t * (357 - 19 * x ** 2 + 24 * x);
    const joint: Joint = ["hemFL", "hemFR", smooth(-1, 1, x)];
    return {
      p: [x * (170 + 29 * open), 137 + 54 * open - 66 * x * x + fold, z],
      uv: [1329 + 160 * x, 350 + 366 * t],
      joint,
      occlusion: 0.84 + 0.13 * open,
    };
  };
  m.patch("suede", 32, 21, lower);
  m.patch("utility", 23, 17, (u, t) => {
    const v = lower(0.133 + 0.69 * u, 0.121 + 0.73 * t);
    return {
      ...v,
      p: add(v.p, [0, 6 + Math.sin(t * Math.PI) * 6, 0]),
      uv: [557 - 492 * u, 661 + t * 546],
    };
  });
  for (const end of [0, 1])
    m.tube(
      "ink",
      6,
      24,
      (t) => lower(end, t).p,
      3.4,
      (t) => ({ joint: lower(end, t).joint! }),
    );
  m.tube(
    "frame",
    6,
    28,
    (t) => lower(t, 1).p,
    3.2,
    (t) => ({ joint: lower(t, 1).joint! }),
  );
  m.cast = false;
}
export function utility(m: Sculpt) {
  for (const kind of ["bag", "medbag", "backpack"] as const) pack(m, kind);
  apron(m);
  cam(m);
  m.part = "toolbelt";
  m.joint = "pelvis";
  m.cast = true;
  casework(m, [-127, 119, 924], [137, 83, 187], tools, false, "utility", -0.23);
  for (const [i, h] of [127, 106, 94].entries()) {
    const p = (t: number): V => [-114 - i * 26 + 9 * t, 116 + i * 3, 978 + h * t];
    m.tube("frame", 7, 9, p, 8.7);
    m.tube(i === 0 ? "trim" : "nickel", 7, 6, (t) => p(0.55 + 0.34 * t), 10.3);
  }
  m.part = "cross";
  m.joint = "chest";
  m.cast = false;
  // Orange six-point rescue pin from the front of the trauma case.
  m.ring(
    "utility",
    28,
    7,
    (a, t) => {
      const dx = t * Math.sin(a),
        dz = t * Math.cos(a);
      return {
        p: [-91 + 39 * dx, 140 + 15 * dx - 6 * dz, 1363 + 39 * dz],
        uv: [937 - 97 * dx, 284 - 99 * dz],
      };
    },
    true,
  );
}
