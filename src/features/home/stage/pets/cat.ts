/** The cat: one body, and six coats for it (`home-pets.json`), each with something in it that a
 * clinic put there. */
import { mixed } from "../build";
import { chrome, plastic } from "../models/kit";
import { unit, type V3 } from "../view";
import { grown, hung, Lumps, together, type Coat, type Fur, type Lump } from "./body";
import { Rig, type BoneName, type Joints } from "./rig";

const both = (make: (side: 1 | -1, L: "L" | "R") => Lump[]) => [...make(-1, "L"), ...make(1, "R")];
/** Its bones, standing. L is its own left, which is -x of somebody looking down -y. */
const J: Joints = {
  pelvis: [0, 0.13, 0.238],
  belly: [0, 0.055, 0.236],
  back: [0, -0.015, 0.234],
  chest: [0, -0.08, 0.236],
  neck: [0, -0.142, 0.25],
  head: [0, -0.19, 0.292],
  jaw: [0, -0.235, 0.292],
  eyes: [0, -0.255, 0.318],
  earL: [-0.03, -0.213, 0.348],
  earR: [0.03, -0.213, 0.348],
  tail0: [0, 0.178, 0.252],
  tail1: [0, 0.225, 0.25],
  tail2: [0, 0.272, 0.248],
  tail3: [0, 0.318, 0.247],
  tail4: [0, 0.363, 0.246],
  tail5: [0, 0.405, 0.246],
  armL: [-0.036, -0.12, 0.208],
  foreL: [-0.041, -0.092, 0.128],
  pawL: [-0.041, -0.114, 0.038],
  toeL: [-0.041, -0.138, 0.012],
  armR: [0.036, -0.12, 0.208],
  foreR: [0.041, -0.092, 0.128],
  pawR: [0.041, -0.114, 0.038],
  toeR: [0.041, -0.138, 0.012],
  thighL: [-0.036, 0.135, 0.212],
  shinL: [-0.044, 0.088, 0.14],
  footL: [-0.043, 0.166, 0.07],
  tipL: [-0.043, 0.136, 0.012],
  thighR: [0.036, 0.135, 0.212],
  shinR: [0.044, 0.088, 0.14],
  footR: [0.043, 0.166, 0.07],
  tipR: [0.043, 0.136, 0.012],
};
export const CAT = new Rig(J);
/** How much bigger than a cat it is drawn, so that it can be seen for one. */
export const CAT_SIZE = 1.2;

const LUMPS = new Lumps([
  { bone: "pelvis", a: [0, 0.128, 0.226], b: [0, 0.07, 0.224], ra: 0.056, rb: 0.056, wide: 0.92 },
  { bone: "belly", a: [0, 0.06, 0.222], b: [0, 0.0, 0.219], ra: 0.056, rb: 0.057, wide: 0.92 },
  { bone: "back", a: [0, 0.0, 0.219], b: [0, -0.06, 0.219], ra: 0.057, rb: 0.058, wide: 0.92 },
  { bone: "chest", a: [0, -0.06, 0.22], b: [0, -0.122, 0.224], ra: 0.057, rb: 0.052, wide: 0.92 },
  { bone: "chest", a: [0, -0.142, 0.22], b: [0, -0.15, 0.235], ra: 0.036, rb: 0.036, soft: 0.03 },
  { bone: "neck", a: [0, -0.142, 0.246], b: [0, -0.196, 0.294], ra: 0.041, rb: 0.037, soft: 0.03 },
  {
    bone: "head",
    a: [0, -0.216, 0.316],
    b: [0, -0.222, 0.318],
    ra: 0.047,
    rb: 0.047,
    wide: 1.12,
    soft: 0.016,
  },
  ...both((s) => [
    {
      bone: "head",
      a: [s * 0.024, -0.234, 0.302],
      b: [s * 0.012, -0.262, 0.296],
      ra: 0.026,
      rb: 0.0135,
      soft: 0.014,
    },
  ]),
  // The bridge of its nose.
  {
    bone: "head",
    a: [0, -0.236, 0.33],
    b: [0, -0.268, 0.304],
    ra: 0.024,
    rb: 0.0105,
    soft: 0.012,
  },
  { bone: "jaw", a: [0, -0.246, 0.284], b: [0, -0.262, 0.284], ra: 0.013, rb: 0.009, soft: 0.01 },
  ...both((s, L) => [
    {
      bone: `ear${L}` as BoneName,
      a: [s * 0.0315, -0.211, 0.345],
      b: [s * 0.0405, -0.204, 0.39],
      ra: 0.0205,
      rb: 0.0025,
      deep: 0.42,
      soft: 0.008,
    },
    {
      bone: `arm${L}` as BoneName,
      a: [s * 0.033, -0.122, 0.214],
      b: [s * 0.041, -0.093, 0.132],
      ra: 0.036,
      rb: 0.0215,
      soft: 0.018,
    },
    {
      bone: `fore${L}` as BoneName,
      a: [s * 0.041, -0.093, 0.128],
      b: [s * 0.041, -0.114, 0.042],
      ra: 0.0205,
      rb: 0.0135,
      soft: 0.012,
    },
    {
      bone: `paw${L}` as BoneName,
      a: [s * 0.041, -0.114, 0.036],
      b: [s * 0.041, -0.13, 0.0165],
      ra: 0.0135,
      rb: 0.0165,
      wide: 1.12,
      soft: 0.01,
    },
    {
      bone: `thigh${L}` as BoneName,
      a: [s * 0.03, 0.13, 0.21],
      b: [s * 0.045, 0.094, 0.146],
      ra: 0.046,
      rb: 0.029,
      soft: 0.018,
    },
    {
      bone: `shin${L}` as BoneName,
      a: [s * 0.045, 0.092, 0.138],
      b: [s * 0.043, 0.163, 0.073],
      ra: 0.0255,
      rb: 0.0125,
      soft: 0.012,
    },
    {
      bone: `foot${L}` as BoneName,
      a: [s * 0.043, 0.165, 0.068],
      b: [s * 0.043, 0.145, 0.017],
      ra: 0.0125,
      rb: 0.012,
      soft: 0.008,
    },
    {
      bone: `foot${L}` as BoneName,
      a: [s * 0.043, 0.143, 0.0165],
      b: [s * 0.043, 0.127, 0.0165],
      ra: 0.0155,
      rb: 0.0165,
      wide: 1.1,
      soft: 0.008,
    },
  ]),
  ...([0, 1, 2, 3, 4, 5] as const).map((i): Lump => {
    const at = (n: number): V3 => (n < 6 ? J[`tail${n}` as BoneName] : [0, 0.452, 0.247]);
    const r = (n: number) => [0.018, 0.0165, 0.0165, 0.017, 0.017, 0.0155, 0.007][n]!;
    return {
      bone: `tail${i}` as BoneName,
      a: at(i),
      b: at(i + 1),
      ra: r(i),
      rb: r(i + 1),
      soft: i ? 0.006 : 0.016,
    };
  }),
]);

// --- what it has on ------------------------------------------------------------------------
type Ink = readonly [number, number, number];
const ink = (hex: string): Ink => {
  const n = Number.parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const mix = (a: Ink, b: Ink, t: number): Ink => {
  const k = Math.max(0, Math.min(1, t));
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
};
const step = (a: number, b: number, v: number) => {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const rough = (x: number, y: number, z: number) => {
  const h = (a: number, b: number, c: number) => {
    const n = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453;
    return n - Math.floor(n);
  };
  const [i, j, k] = [Math.floor(x), Math.floor(y), Math.floor(z)];
  const [f, g, e] = [x - i, y - j, z - k].map((v) => v * v * (3 - 2 * v)) as [
    number,
    number,
    number,
  ];
  let sum = 0;
  for (let c = 0; c < 8; c++) {
    const [a, b, d] = [c & 1, (c >> 1) & 1, c >> 2];
    sum += h(i + a, j + b, k + d) * (a ? f : 1 - f) * (b ? g : 1 - g) * (d ? e : 1 - e);
  }
  return sum;
};
/** The inside of its ears, whatever the rest of it is like. */
const inEar = ([, y]: V3, out: V3, bone: BoneName) =>
  bone.startsWith("ear") && out[1] < -0.6 && y < -0.2 ? 0.8 : 0;
/** How far down a leg somewhere is: 0 at the shoulder. */
const isLeg = (bone: BoneName) => /^(fore|paw|shin|foot)/.test(bone);
/** The white some of them have: their front, their feet and round their mouth. */
const bib = ([x, y, z]: V3, out: V3, feet: number, belly = 0) => {
  const chin = step(0.03, 0.016, Math.hypot(x * 0.9, (z - 0.29) * 1.15)) * step(-0.232, -0.25, y);
  const front = step(-0.12, -0.15, y) * step(0.036, 0.018, Math.abs(x)) * step(0.29, 0.262, z);
  const under = belly * step(-0.35, -0.8, out[2]) * step(0.16, 0.18, z);
  return Math.max(chin, front, under, step(feet + 0.008, feet - 0.004, z));
};
/** Bars across its back, rings on its legs and tail, and the letter on its forehead. */
const bars = ([x, y, z]: V3, bone: BoneName) => {
  const w = (rough(x * 30, y * 22, z * 26) - 0.5) * 2.4;
  if (bone.startsWith("tail")) return step(-0.1, 0.5, Math.sin(y * 150 + w * 0.6)) * 0.95;
  if (isLeg(bone)) return step(0.2, 0.75, Math.sin(z * 190 + w)) * 0.8;
  if (/^(head|eyes|jaw|ear)/.test(bone)) {
    if (z < 0.322) return step(0.35, 0.8, Math.sin(z * 300 + Math.abs(x) * 130)) * 0.5;
    return step(0.25, 0.8, Math.cos(x * 330)) * step(-0.262, -0.246, y) * 0.9;
  }
  // Down the spine, and round it.
  const spine = step(0.012, 0.006, Math.abs(x)) * step(0.24, 0.262, z);
  return Math.max(spine, step(0.05, 0.6, Math.sin(y * 118 + z * 26 + w)) * step(0.165, 0.2, z));
};

export type CatCoat = {
  fur: (at: V3, out: V3, bone: BoneName) => Fur;
  eyes: string;
  /** Which eye is a lens, and which ear, paw and tail are not its own. */
  lens?: 1 | -1;
};
const METAL: Omit<Fur, "color"> = { metal: 0.95, gloss: 0.84, pattern: "none" };
const STEEL = ink("#c4cdd6");
const WHITE = ink("#e9e4da");
const PINK = ink("#c98f86");
const plain = (at: V3, out: V3, bone: BoneName, color: Ink): Fur => ({
  color: mix(color, PINK, inEar(at, out, bone)),
});
export const CATS: readonly CatCoat[] = [
  {
    eyes: "#a9d24a",
    fur: (at, out, bone) => {
      if (bone === "earL" && at[2] > 0.353) return { color: STEEL, ...METAL };
      const c = mix(ink("#8f8f89"), ink("#35373b"), bars(at, bone));
      return plain(at, out, bone, mix(c, ink("#d8d2c6"), bib(at, out, 0.0, 0.8)));
    },
  },
  { eyes: "#35e0ff", fur: (at, out, bone) => ({ ...plain(at, out, bone, ink("#1c1d23")) }) },
  {
    eyes: "#e8b53a",
    fur: (at, out, bone) => {
      if (/^(paw|fore)R/.test(bone) && at[2] < 0.092) return { color: STEEL, ...METAL };
      const c = mix(ink("#d3803a"), ink("#94491b"), bars(at, bone) * 0.9);
      return plain(at, out, bone, mix(c, WHITE, bib(at, out, 0.035, 0.6)));
    },
  },
  {
    eyes: "#7fd14a",
    lens: 1,
    fur: (at, out, bone) =>
      plain(at, out, bone, mix(ink("#202126"), WHITE, bib(at, out, 0.05, 0.9))),
  },
  {
    eyes: "#e0c24a",
    fur: (at, out, bone) => {
      if (/^tail[345]/.test(bone) && at[1] > 0.325)
        return at[1] > 0.43
          ? { color: ink("#ff4fa0"), glow: 4, pattern: "none" }
          : { color: mix(STEEL, ink("#6d7680"), step(0, 0.3, Math.sin(at[1] * 420))), ...METAL };
      const [x, y, z] = at;
      const a = rough(x * 13 + 3, y * 11, z * 13),
        b = rough(x * 12 + 40, y * 10 + 9, z * 12);
      let c = mix(WHITE, ink("#cf7a34"), step(0.5, 0.54, a));
      c = mix(c, ink("#26262a"), step(0.55, 0.59, b));
      return plain(at, out, bone, mix(c, WHITE, bib(at, out, 0.045, 1)));
    },
  },
  {
    eyes: "#8fd8ff",
    fur: (at, out, bone) => {
      const k = rough(at[0] * 24, at[1] * 60, at[2] * 24);
      const c = mix(ink("#c39a8d"), ink("#8d6a66"), k * 0.8 + inEar(at, out, bone) * 0.2);
      return { color: c, gloss: 0.34, pattern: "leather" };
    },
  },
];

/** Where its skin is, coming in at it from somewhere. */
const skinAt = (from: V3, way: V3): V3 => {
  let t = 0;
  for (let i = 0; i < 60; i++) {
    const d = LUMPS.far(from[0] + way[0] * t, from[1] + way[1] * t, from[2] + way[2] * t);
    if (d < 0.0002) break;
    t += d * 0.8;
  }
  return [from[0] + way[0] * t, from[1] + way[1] * t, from[2] + way[2] * t];
};
const EYE = 0.0118;
const eyes = ({ eyes: color, lens }: CatCoat) =>
  hung("eyes", (b) => {
    for (const s of [-1, 1] as const) {
      const way = unit([s * -0.36, 1, 0.02]);
      const at = skinAt([s * 0.0235 - way[0] * 0.08, -0.255 - way[1] * 0.08, 0.3175], way);
      const o: V3 = [
        at[0] + way[0] * EYE * 0.62,
        at[1] + way[1] * EYE * 0.62,
        at[2] + way[2] * EYE * 0.62,
      ];
      const spin = (Math.atan2(-way[0], way[1]) * 180) / Math.PI;
      if (lens === s) {
        b.at(
          o[0],
          o[1],
          o[2],
          () => {
            b.at(0, -0.002, 0, () => b.drum(0, 0, 0, 0.0135, 0.011, chrome), { tip: 90 });
            b.ball(0, -0.012, 0, 0.0075, { color: "#ff3d4a", gloss: 0.9, glow: 4 });
          },
          { spin },
        );
        continue;
      }
      b.at(
        o[0],
        o[1],
        o[2],
        () => {
          b.ball(0, 0, 0, EYE, { color, gloss: 0.95, glow: 0.55 });
          // A slit, and the light in it.
          b.at(0, -EYE * 0.36, 0, () => {
            b.ball(0, 0, 0, EYE * 0.72, { color: "#07080a", gloss: 0.95 }, 1.16);
          });
          b.ball(-0.003, -EYE * 1.0, 0.005, 0.0017, { color: "#ffffff", glow: 2 });
        },
        { spin },
      );
    }
  });
const face = () => [
  hung("head", (b) => {
    const nose = skinAt([0, -0.33, 0.301], [0, 1, 0]);
    b.at(0, nose[1], 0.3015, () => b.ball(0, 0, 0, 0.0052, { color: "#b8646a", gloss: 0.6 }, 0.75));
  }),
];
/** A line laid on its skin, seen from straight out. */
const laid = (
  points: readonly V3[],
  r: number,
  skin: Parameters<typeof plastic>[0],
  glow: number,
) =>
  hung(LUMPS, (b) => {
    const on = points.map((p): V3 => {
      const out = LUMPS.out(...p);
      return skinAt(
        [p[0] + out[0] * 0.05, p[1] + out[1] * 0.05, p[2] + out[2] * 0.05],
        [-out[0], -out[1], -out[2]],
      );
    });
    b.tube(on, r, { color: skin, gloss: 0.4, glow }, { sides: 5 });
  });
const extras: Partial<Record<number, () => Coat[]>> = {
  1: () => {
    const c = "#35e0ff";
    const lines: V3[][] = [];
    for (const s of [-1, 1]) {
      const side = (y: number, z: number): V3 => [s * 0.06, y, z];
      const run = (...p: [number, number][]) => {
        // Drawn out fine enough to lie on it.
        const out: V3[] = [];
        for (let i = 1; i < p.length; i++)
          for (let k = 0; k < 6; k++) {
            const [a, b] = [p[i - 1]!, p[i]!];
            out.push(side(a[0] + ((b[0] - a[0]) * k) / 6, a[1] + ((b[1] - a[1]) * k) / 6));
          }
        out.push(side(...p.at(-1)!));
        lines.push(out);
      };
      run(
        [-0.13, 0.225],
        [-0.07, 0.232],
        [-0.04, 0.21],
        [0.03, 0.21],
        [0.06, 0.235],
        [0.13, 0.235],
      );
      run([-0.04, 0.21], [-0.055, 0.185], [-0.055, 0.17]);
      run([0.03, 0.21], [0.05, 0.19], [0.05, 0.175]);
      run([0.13, 0.235], [0.15, 0.2], [0.12, 0.16]);
      run([-0.13, 0.225], [-0.12, 0.17], [-0.1, 0.13]);
    }
    return lines.map((l) => laid(l, 0.0019, c, 3.4));
  },
  5: () =>
    [-0.09, -0.03, 0.03, 0.09, 0.14].map((y) =>
      hung(LUMPS, (b) => {
        const p = skinAt([0, y, 0.36], [0, 0, -1]);
        b.at(p[0], p[1], p[2] - 0.002, () => {
          b.drum(0, 0, 0, 0.0095, 0.006, chrome);
          b.drum(0, 0, 0.005, 0.005, 0.0022, { color: "#ffb02e", glow: 4 });
        });
      }),
    ),
};
/** Its collar: a strip of light, and a tag. */
export function catCollar(color: string): Coat {
  return hung("neck", (b) => {
    const mid: V3 = [0, -0.163, 0.264];
    const way = unit([0, -0.66, 0.75]);
    const across: V3 = [1, 0, 0];
    const up: V3 = [0, way[2], -way[1]];
    const ring: V3[] = [];
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * Math.PI * 2;
      const d: V3 = [across[0] * Math.cos(a), up[1] * Math.sin(a), up[2] * Math.sin(a)];
      const on = skinAt(
        [mid[0] + d[0] * 0.09, mid[1] + d[1] * 0.09, mid[2] + d[2] * 0.09],
        [-d[0], -d[1], -d[2]],
      );
      ring.push([on[0] + d[0] * 0.0022, on[1] + d[1] * 0.0022, on[2] + d[2] * 0.0022]);
    }
    b.tube(
      ring,
      0.0042,
      { color: mixed(color, "#ffffff", 0.1), gloss: 0.5, glow: 3 },
      { sides: 6, shut: true },
    );
    const low = ring.reduce((a, p) => (p[2] < a[2] ? p : a));
    b.at(0, low[1] - 0.004, low[2] - 0.006, () => b.drum(0, 0, -0.008, 0.008, 0.004, chrome), {
      tip: 80,
    });
  });
}
const CELL = 0.0072;
export const catMade = async (coat: number, pause?: () => Promise<void>): Promise<Coat> => {
  const c = CATS[coat]!;
  return together([
    await grown(
      LUMPS,
      [
        [-0.09, -0.3, -0.012],
        [0.09, 0.475, 0.41],
      ],
      CELL,
      c.fur,
      pause,
    ),
    eyes(c),
    ...face(),
    ...(extras[coat]?.() ?? []),
  ]);
};
