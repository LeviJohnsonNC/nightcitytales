import type { V } from "@/features/play/people/frames";
import { opening, upperBody } from "./armhole";
import { section, smooth, lerp, type Tex, type Sculpt, type Vertex } from "./mesh";

// Drop from the shoulder in millimetres, then the row and two half
// widths of the front and back pieces on the vest's 1774 x 887 plate.
// Follow the armhole all the way round. Pull both sides in a few pixels
// from the cut edge to keep the studio background out of the seams.
const vest = [
  [-29, 67, 108, 110],
  [-12, 98, 127, 132],
  [8, 123, 175, 175],
  [24, 153, 175, 172],
  [47, 192, 178, 171],
  [79, 242, 189, 182],
  [110, 297, 221, 215],
  [141, 356, 260, 260],
  [164, 394, 263, 263],
  [213, 469, 244, 246],
  [258, 534, 229, 230],
  [313, 617, 211, 212],
  [375, 707, 217, 217],
  [430, 797, 244, 248],
  [467, 856, 255, 258],
];

export function vestUV(a: number, d: number): Tex {
  const s = Math.sin(a),
    c = Math.cos(a);
  const edge = opening(d);
  const along = lerp(s / Math.sin(edge), Math.asin(s) / edge, 0.48);
  const row = section(vest, d, 1);
  return [
    446 - along * section(vest, d, 2),
    row,
    1331 + along * section(vest, d, 3),
    row,
    smooth(0.12, -0.12, c),
  ];
}

type Panel = (a: number, d: number, h: number) => Vertex;
type Seat = (x: number, d: number, h: number) => V;

// Pairs of traced edges. Travel from the breastplate up over the
// acromion, ending under the binding across the back.
const braces = [
  [0, 0.236, 24, 0.246, 47],
  [0.16, 0.47, 23, 0.527, 44],
  [0.27, 0.61, 17, 0.71, 36],
  [0.38, 0.756, 6, 0.886, 21],
  [0.493, 0.983, -5, 1.083, 6],
  [0.62, 1.571, -12, 1.571, -3],
  [0.741, 2.12, -6, 2.01, 6],
  [0.86, 2.38, 8, 2.26, 24],
  [1, 2.58, 24, 2.47, 45],
];

function straps(m: Sculpt, panel: Panel, side: number) {
  const at = (t: number, u: number, h = 0): V => {
    const a = lerp(section(braces, t, 1), section(braces, t, 3), u);
    const d = lerp(section(braces, t, 2), section(braces, t, 4), u);
    const p = panel(side * a, d, h + 3).p;
    return [p[0], p[1], p[2] + (2.3 + 0.56 * h) * Math.sin(a) ** 2];
  };
  m.patch(
    "belting",
    37,
    9,
    (t, u) => ({
      p: at(t, u, 1.79 * Math.sin(Math.PI * u)),
      uv: [t * 294, u * 22, 22, 23, 0.14],
      occlusion: 0.84 + 0.16 * Math.sin(Math.PI * u),
    }),
    false,
    side < 0,
  );
  for (const u of [0, 1]) m.tube("rubber", 6, 38, (t) => at(t, u, -1.22), 1.97);
  // The shoulder adjuster sits across the strap, clear of the armhole.
  const clasp = (t: number, u: number, h: number) => at(0.306 + 0.065 * t, u, h + 1.1);
  m.patch("frame", 7, 5, (t, u) => ({ p: clasp(t, u, 1) }), false, side < 0);
  for (const t of [0, 1])
    m.tube(
      "brushed",
      7,
      8,
      (u) => clasp(t, lerp(-0.044, 1.044, u), 1.8),
      2.27,
      (u) => ({ uv: [u * 29, t, 0, 0, 0.82] }),
    );
  if (m.room) return;
  for (const u of [-0.036, 1.036])
    m.tube(
      "brushed",
      8,
      9,
      (t) => clasp(t, u, 2),
      2.31,
      (t) => ({ uv: [t * 18, u, 0, 0, 0.65] }),
    );
  m.patch(
    "belting",
    6,
    6,
    (t, u) => ({
      p: clasp(0.13 + 0.72 * t, 0.085 + 0.83 * u, 2.25 + 1.6 * Math.sin(Math.PI * t)),
      uv: [t * 14, u * 18, 18, 21, 0.16],
    }),
    false,
    side < 0,
  );
  for (const u of [0.18, 0.82]) {
    m.stud("frame", at(0.227, u, 2.7), [2.25, 2.44, 2.13], {}, 7);
    m.stud("nickel", at(0.227, u, 3.9), [1.31, 1.57, 1.36], {}, 7);
  }
}

type Outline = readonly (readonly [number, number])[];

// Sweep the outside wall, two polished bevels and a recessed inner
// edge in order. Keep the eight corners even in the smaller room mesh.
function fastener(m: Sculpt, seat: Seat) {
  const rim: Outline = [
    [-49, 24],
    [49, 24],
    [64, 37],
    [59, 43],
    [33, 60],
    [-33, 60],
    [-59, 43],
    [-64, 37],
  ];
  const slot: Outline = [
    [-31, 43],
    [31, 43],
    [34, 45],
    [31, 47],
    [23, 53],
    [-23, 53],
    [-31, 47],
    [-34, 45],
  ];
  const at = (loop: Outline, u: number) => {
    const k = u * loop.length,
      index = Math.floor(k),
      f = k - index;
    const a = loop[index % loop.length]!,
      b = loop[(index + 1) % loop.length]!;
    return [lerp(a[0], b[0], f), lerp(a[1], b[1], f)] as const;
  };
  const crossSection = [
    [0, 0, 2, 0.11],
    [0.18, 0, 10, 0.22],
    [0.34, 0.105, 12, 0.96],
    [0.5, 0.23, 12.3, 0.74],
    [0.71, 0.86, 12, 0.7],
    [0.84, 1, 10, 0.53],
    [1, 1, 4, 0.17],
  ];
  m.patch(
    "brushed",
    m.room ? 20 : 32,
    m.room ? 13 : 12,
    (u, t) => {
      const v = section(crossSection, t, 1, 0);
      const a = at(rim, u),
        b = at(slot, u);
      const x = lerp(a[0], b[0], v),
        y = lerp(a[1], b[1], v);
      return {
        p: seat(x, y, section(crossSection, t, 2, 0)),
        uv: [x, y, 0, 0, section(crossSection, t, 3, 0)],
        occlusion: 0.94 - 0.25 * t * t,
      };
    },
    true,
  );
  m.patch("rubber", 12, 4, (u, t) => ({ p: seat(lerp(-36, 36, u), lerp(31, 55, t), 4) }));
  if (m.room) return;
  // Inset centre plate, dark engraved line, two side screws and a
  // small return bar in the open lower jaw.
  const plate: Outline = [
    [-39, 27],
    [39, 27],
    [41, 29],
    [40, 32],
    [33, 39],
    [-33, 39],
    [-40, 32],
    [-41, 29],
  ];
  m.tube(
    "ink",
    6,
    32,
    (t) => {
      const [x, d] = at(plate, t);
      return seat(x, d, 12.1);
    },
    0.82,
  );
  m.patch("brushed", 22, 6, (u, t) => {
    const x = (2 * u - 1) * lerp(39, 32, t),
      d = lerp(28.1, 38.17, t);
    const bevel = Math.min(u, 1 - u, t * 0.15, (1 - t) * 0.15);
    return { p: seat(x, d, 12.32 + 0.81 * smooth(0, 0.048, bevel)), uv: [x, d, 0, 0, 0.83] };
  });
  m.tube(
    "brushed",
    8,
    12,
    (t) => seat(lerp(-29, 29, t), 50.9, 9.7),
    1.36,
    (t) => ({ uv: [t * 58, 0, 0, 0, 0.83] }),
  );
  // The slider catches the end of the painted teeth under the plate.
  m.stud("frame", seat(0, 63, 3), [6.1, 4, 6.4], {}, 10);
  m.tube(
    "brushed",
    7,
    22,
    (t) => {
      const a = t * 2 * Math.PI;
      return seat(4.3 * Math.sin(a), 69 - 6.1 * Math.cos(a), 6.7);
    },
    1.33,
    (t) => ({ uv: [t * 33, 0, 0, 0, 0.73] }),
  );
  m.tube("frame", 7, 6, (t) => seat(0, 60 + 7 * t, 7), 2.28);
  for (const side of [-1, 1]) {
    const x = side * 51;
    m.stud("frame", seat(x, 37, 12.6), [3.31, 2.12, 3.19], {}, 10);
    m.stud("nickel", seat(x, 37, 13.2), [2.32, 2.04, 2.32], {}, 8);
    m.tube("ink", 5, 3, (t) => seat(x - 1.51 + 3.02 * t, 36 + t * 1.84, 15), 0.43);
    m.tube("rubber", 5, 8, (t) => seat(side * (44 - 10 * t), 27 + 16 * t, 12.1), 0.7);
  }
}

export function clubberFinish(m: Sculpt, panel: Panel) {
  const old = m.cast;
  m.cast = false;
  m.joint = "chest";
  const seat: Seat = (x, d, h) => {
    const radius = upperBody(Math.PI / 2, d)[0];
    const p = panel(Math.asin(x / radius), d, 0).p;
    return [x, p[1] + h, p[2]];
  };
  for (const side of [1, -1]) straps(m, panel, side);
  const back = (u: number, v: number, h: number) => {
    const d = lerp(27, 51, v) - 9 * Math.abs(u - 0.5);
    return panel(Math.PI + (u - 0.5) * 1.437, d, 7 + h).p;
  };
  m.patch("belting", 36, 7, (u, v) => ({
    p: back(u, v, 1.76 * Math.sin(Math.PI * v)),
    uv: [u * 271, v * 24, 24, 22, 0.2],
  }));
  for (const v of [0, 1]) {
    // Bind the cut edges into the vest so light cannot come through
    // the underside when the wearer turns in profile.
    m.patch(
      "rubber",
      36,
      2,
      (u, t) => ({ p: back(u, v, -9 * t), occlusion: 0.72 - 0.41 * t }),
      false,
      v === 0,
    );
    m.tube("rubber", 7, 36, (t) => back(t, v, -0.27), 1.87);
  }
  for (const side of [-1, 1]) {
    const end = 0.5 + side * 0.5;
    m.tube("rubber", 6, 6, (t) => back(end, t, -3), 4.26);
    m.stud("frame", back(0.5 + side * 0.445, 0.48, 2), [3.12, 3.1, 3.31], {}, 9);
  }
  fastener(m, seat);
  m.cast = old;
}
