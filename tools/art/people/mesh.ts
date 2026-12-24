/** Somebody as a surface, for a fight that moves them for real.
 *
 * The same clothes and heads the sheets are drawn from, stood with their arms out and cut
 * into small triangles. Every corner knows what it is made of, how deep in the folds it is
 * and which bones pull on it (`people/bones.ts`), so whatever the bones do, they follow. */
import { BONES, REST, type Bone } from "@/features/play/people/bones";
import { skeleton } from "@/features/play/people/skeleton";
import { add, cross, dot, len, mul, sub, unit, type V } from "@/features/play/people/frames";
import { groupDistance, type Group, type Shape } from "./sdf";

export type Mesh = {
  /** Metres, three to a corner. */
  place: Float32Array;
  normal: Float32Array;
  made: Uint8Array;
  /** 0 in the deepest fold, 1 in the open. */
  open: Float32Array;
  bones: Uint8Array;
  pull: Float32Array;
  tris: Uint32Array;
};
/** How finely a thing is cut, in metres. */
const CELL = { most: 0.0175, least: 0.0046 };

/** Every bone as a line and how thick a person is round it, for somebody built like this. */
let rest = skeleton(REST, {});
let LINES: [Bone, V, V, number][] = [];
let CHAINS: Chain[] = [];
const linesOf = (): [Bone, V, V, number][] => [
  ["pelvis", rest.legs.l.from, rest.legs.r.from, 0.1],
  ["pelvis", rest.pelvis.o, [0, 0, REST.hip[2] + 0.09], 0.12],
  ["chest", [0, 0, REST.hip[2] + 0.24], rest.neck, 0.12],
  ["chest", rest.arms.l.from, rest.arms.r.from, 0.055],
  ["head", [0, 0.01, rest.neck[2] + 0.05], [0, 0.02, rest.neck[2] + 0.4], 0.09],
  ["armR", rest.arms.r.from, rest.arms.r.elbow, 0.05],
  ["foreR", rest.arms.r.elbow, rest.arms.r.wrist, 0.043],
  ["armL", rest.arms.l.from, rest.arms.l.elbow, 0.05],
  ["foreL", rest.arms.l.elbow, rest.arms.l.wrist, 0.043],
  ["thighR", rest.legs.r.from, rest.legs.r.knee, 0.075],
  ["shinR", rest.legs.r.knee, rest.legs.r.ankle, 0.055],
  ["thighL", rest.legs.l.from, rest.legs.l.knee, 0.075],
  ["shinL", rest.legs.l.knee, rest.legs.l.ankle, 0.055],
  ...(["R", "L"] as const).flatMap((S): [Bone, V, V, number][] => {
    const [arm, leg] = [rest.arms[S === "R" ? "r" : "l"], rest.legs[S === "R" ? "r" : "l"]];
    const fore = unit(sub(arm.wrist, arm.elbow));
    return [
      [`hand${S}`, reach(arm.wrist, fore, 0.035), reach(arm.wrist, fore, 0.12), 0.034],
      [
        `foot${S}`,
        reach(leg.ankle, [0, 0, -1], 0.035),
        reach(reach(leg.ankle, unit(leg.toe), 0.13), [0, 0, -1], 0.045),
        0.045,
      ],
    ];
  }),
];
const reach = (from: V, dir: V, by: number): V => [
  from[0] + dir[0] * by,
  from[1] + dir[1] * by,
  from[2] + dir[2] * by,
];
const off = (p: V, a: V, b: V) => {
  const ab = sub(b, a),
    ap = sub(p, a);
  const t = Math.max(0, Math.min(1, dot(ap, ab) / (dot(ab, ab) || 1)));
  return len(sub(ap, mul(ab, t)));
};

const soft = (a: number, b: number, v: number) => {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** How far along a limb a point is from one of its joints: the plane between the two halves. */
const past = (p: V, from: V, joint: V, to: V) =>
  dot(sub(p, joint), unit(add(unit(sub(joint, from)), unit(sub(to, joint)))));
/** A limb: where it leaves the trunk, then its joints, and what each length is called. */
type Chain = { root: Bone; names: Bone[]; joints: V[] };
const chainsOf = (): Chain[] =>
  (["r", "l"] as const).flatMap((s) => {
    const S = s === "r" ? "R" : "L";
    const [a, l] = [rest.arms[s], rest.legs[s]];
    const fore = unit(sub(a.wrist, a.elbow));
    return [
      {
        root: "chest",
        names: [`arm${S}`, `fore${S}`, `hand${S}`],
        joints: [a.from, a.elbow, a.wrist, reach(a.wrist, fore, 0.12)],
      },
      {
        root: "pelvis",
        names: [`thigh${S}`, `shin${S}`, `foot${S}`],
        joints: [l.from, l.knee, l.ankle, reach(l.ankle, unit(l.toe), 0.16)],
      },
    ] as Chain[];
  });

/** Which bones pull on a point, and how hard. What lies over something else is pulled just
 * as it is, however thick the two of them are, so that a coat never goes through a shirt:
 * how hard goes by how far along a limb a thing is, never by how far from the bone. */
/** One bone for all of it, or which one from where on it you are. */
type Only = Bone | ((p: V) => Bone);
function pulls(p: V, hang: number, only?: Only): [number, number][] {
  if (only) return [[BONES.indexOf(typeof only === "string" ? only : only(p)), 1]];
  const far = new Map<string, number>();
  for (const [bone, a, b, thick] of LINES) {
    const chain = CHAINS.findIndex((c) => c.names.includes(bone));
    const d = off(p, a, b) - thick;
    if (d < (far.get(`${chain}`) ?? 1e9)) far.set(`${chain}`, d);
  }
  const least = Math.min(...far.values());
  const weight = new Map<Bone, number>();
  const give = (bone: Bone, w: number) => weight.set(bone, (weight.get(bone) ?? 0) + w);
  for (const [name, d] of far) {
    const share = Math.exp(-(d - least) / 0.014);
    if (share < 0.02) continue;
    const chain = CHAINS[Number(name)];
    if (!chain) {
      const up = soft(REST.hip[2] + 0.03, REST.hip[2] + 0.3, p[2]),
        top = soft(rest.neck[2] + 0.015, rest.neck[2] + 0.075, p[2]);
      give("pelvis", share * (1 - up));
      give("chest", share * up * (1 - top));
      give("head", share * up * top);
      continue;
    }
    const [from, one, two, end] = chain.joints as [V, V, V, V];
    const leg = chain.root === "pelvis";
    const out = dot(sub(p, from), unit(sub(one, from)));
    const free = leg ? soft(-0.02, 0.1, out) : soft(-0.035, 0.06, out);
    const bent = leg
      ? soft(-0.055, 0.055, past(p, from, one, two))
      : soft(-0.04, 0.04, past(p, from, one, two));
    // An ankle bends far, and a boot does not: below the joint it is all foot.
    const last = leg
      ? soft(0.05, -0.012, p[2] - two[2])
      : soft(-0.012, 0.022, past(p, one, two, end));
    give(chain.root, share * (1 - free));
    give(chain.names[0]!, share * free * (1 - bent));
    give(chain.names[1]!, share * free * bent * (1 - last));
    give(chain.names[2]!, share * free * bent * last);
  }
  let list = [...weight].filter(([, w]) => w > 0.01);
  if (hang > 0) {
    // A hem goes with the hips and then with nobody: which quarter of it this is.
    const angle = Math.atan2(p[1], p[0]);
    const near = (at: number) => Math.max(0, Math.cos(angle - at)) ** 1.5;
    const quarters: [Bone, number][] = [
      ["hemFR", near(Math.PI / 4)],
      ["hemFL", near((3 * Math.PI) / 4)],
      ["hemBL", near((-3 * Math.PI) / 4)],
      ["hemBR", near(-Math.PI / 4)],
    ];
    const all = quarters.reduce((n, [, w]) => n + w, 0);
    const free = Math.min(1, hang * 1.5);
    const held = list.filter(([b]) => b === "pelvis" || b === "chest");
    const sum = held.reduce((n, [, v]) => n + v, 0);
    list = [
      ...(sum ? held : ([["pelvis", 1]] as [Bone, number][])).map(
        ([b, w]) => [b, (w / (sum || 1)) * (1 - free)] as [Bone, number],
      ),
      ...quarters.map(([b, w]) => [b, (w / all) * free] as [Bone, number]),
    ];
  }
  list.sort((a, b) => b[1] - a[1]);
  list = list.slice(0, 4);
  const sum = list.reduce((n, [, w]) => n + w, 0);
  return list.map(([b, w]) => [BONES.indexOf(b), w / sum]);
}

function shapeAt(g: Group, p: V): Shape {
  let best = 1e9,
    owner = g.shapes[0]!;
  for (const s of g.shapes) {
    if (s.cut) continue;
    const d = s.d(...p);
    if (d < best) [best, owner] = [d, s];
  }
  return owner;
}
const slope = (g: Group, p: V, e: number): V => {
  const f = (i: number, j: number, k: number) =>
    groupDistance(g, p[0] + i * e, p[1] + j * e, p[2] + k * e);
  const a = f(1, -1, -1),
    b = f(-1, -1, 1),
    c = f(-1, 1, -1),
    d = f(1, 1, 1);
  return [(a - b - c + d) / 4 / e, (-a - b + c + d) / 4 / e, (-a + b - c + d) / 4 / e];
};

/** The outside of one group of shapes (naive surface nets). */
function skin(g: Group, cell: number): { points: V[]; tris: [number, number, number][] } {
  const solid = g.shapes.filter((s) => !s.cut);
  const lo: number[] = [],
    n: number[] = [];
  for (const i of [0, 1, 2] as const) {
    const a = Math.min(...solid.map((s) => s.c[i] - s.r)) - cell * 2 - g.k * 0.3,
      b = Math.max(...solid.map((s) => s.c[i] + s.r)) + cell * 2 + g.k * 0.3;
    lo.push(a);
    n.push(Math.ceil((b - a) / cell) + 1);
  }
  const [nx, ny, nz] = n as [number, number, number];
  const grid = new Float32Array(nx * ny * nz).fill(1e3);
  const id = (i: number, j: number, k: number) => i + nx * (j + ny * k);
  const B = 5;
  for (let k = 0; k < nz; k += B)
    for (let j = 0; j < ny; j += B)
      for (let i = 0; i < nx; i += B) {
        const h = (B / 2) * cell;
        const middle = groupDistance(
          g,
          lo[0]! + i * cell + h,
          lo[1]! + j * cell + h,
          lo[2]! + k * cell + h,
        );
        const near = Math.abs(middle) < h * 1.9 + 0.02;
        for (let c = k; c < Math.min(nz, k + B); c++)
          for (let b = j; b < Math.min(ny, j + B); b++)
            for (let a = i; a < Math.min(nx, i + B); a++)
              grid[id(a, b, c)] = near
                ? groupDistance(g, lo[0]! + a * cell, lo[1]! + b * cell, lo[2]! + c * cell)
                : middle;
      }
  const at = new Map<number, number>();
  const points: V[] = [];
  const corners = [0, 1, 2, 3, 4, 5, 6, 7].map((c) => [c & 1, (c >> 1) & 1, c >> 2] as const);
  const edges: [number, number][] = [];
  for (let a = 0; a < 8; a++) for (const bit of [1, 2, 4]) if (!(a & bit)) edges.push([a, a | bit]);
  for (let k = 0; k < nz - 1; k++)
    for (let j = 0; j < ny - 1; j++)
      for (let i = 0; i < nx - 1; i++) {
        const v = corners.map(([a, b, c]) => grid[id(i + a, j + b, k + c)]!);
        const inside = v.filter((d) => d < 0).length;
        if (!inside || inside === 8) continue;
        let [x, y, z, m] = [0, 0, 0, 0];
        for (const [a, b] of edges) {
          if (v[a]! < 0 === v[b]! < 0) continue;
          const t = v[a]! / (v[a]! - v[b]!);
          x += corners[a]![0] + (corners[b]![0] - corners[a]![0]) * t;
          y += corners[a]![1] + (corners[b]![1] - corners[a]![1]) * t;
          z += corners[a]![2] + (corners[b]![2] - corners[a]![2]) * t;
          m++;
        }
        let p: V = [
          lo[0]! + (i + x / m) * cell,
          lo[1]! + (j + y / m) * cell,
          lo[2]! + (k + z / m) * cell,
        ];
        for (let s = 0; s < 3; s++) {
          const g0 = slope(g, p, cell * 0.2),
            l2 = dot(g0, g0) || 1;
          const step = groupDistance(g, ...p) / l2;
          p = sub(p, mul(g0, Math.max(-cell * 0.4, Math.min(cell * 0.4, step))));
        }
        at.set(id(i, j, k), points.length);
        points.push(p);
      }
  const tris: [number, number, number][] = [];
  const quad = (a: number, b: number, c: number, d: number, flip: boolean) => {
    const [p, q, r, s] = [at.get(a), at.get(b), at.get(c), at.get(d)];
    if (p === undefined || q === undefined || r === undefined || s === undefined) return;
    if (flip) tris.push([p, r, q], [p, s, r]);
    else tris.push([p, q, r], [p, r, s]);
  };
  for (let k = 1; k < nz - 1; k++)
    for (let j = 1; j < ny - 1; j++)
      for (let i = 1; i < nx - 1; i++) {
        const v = grid[id(i, j, k)]! < 0;
        if (v !== grid[id(i + 1, j, k)]! < 0)
          quad(id(i, j - 1, k - 1), id(i, j, k - 1), id(i, j, k), id(i, j - 1, k), !v);
        if (v !== grid[id(i, j + 1, k)]! < 0)
          quad(id(i - 1, j, k - 1), id(i - 1, j, k), id(i, j, k), id(i, j, k - 1), !v);
        if (v !== grid[id(i, j, k + 1)]! < 0)
          quad(id(i - 1, j - 1, k), id(i, j - 1, k), id(i, j, k), id(i - 1, j, k), !v);
      }
  return { points, tris };
}

/** Fold the shortest edges away until what is left is worth drawing: flat stretches go
 * first, anything with a corner or another material beside it stays. */
function thinOut(
  points: V[],
  normals: V[],
  made: number[],
  tris: [number, number, number][],
  cell: number,
) {
  const to = points.map((_, i) => i);
  const root = (i: number): number => {
    while (to[i] !== i) i = to[i] = to[to[i]!]!;
    return i;
  };
  const beside = points.map(() => new Set<number>());
  for (const [a, b, c] of tris) {
    beside[a]!.add(b).add(c);
    beside[b]!.add(a).add(c);
    beside[c]!.add(a).add(b);
  }
  const edgeOf = (i: number) => [...beside[i]!].some((n) => made[n] !== made[i]);
  const fixed = points.map((_, i) => edgeOf(i));
  for (const [limit, straight] of [
    [cell * 1.6, 0.985],
    [cell * 2.1, 0.975],
  ] as const) {
    const busy = new Set<number>();
    for (let i = 0; i < points.length; i++) {
      if (to[i] !== i || fixed[i] || busy.has(i)) continue;
      let best = -1,
        least = 1e9;
      for (const n of beside[i]!) {
        const j = root(n);
        if (j === i) continue;
        const d = len(sub(points[i]!, points[j]!));
        if (d < limit && d < least && dot(normals[i]!, normals[j]!) > straight)
          [best, least] = [j, d];
      }
      if (best < 0 || busy.has(best)) continue;
      // Nobody's corner may be turned inside out by it.
      let folds = false;
      const ring = [...beside[i]!].map(root).filter((n) => n !== i && n !== best);
      for (let a = 0; a < ring.length && !folds; a++)
        for (let b = a + 1; b < ring.length && !folds; b++) {
          const [p, q] = [ring[a]!, ring[b]!];
          if (p === q || !beside[p]!.has(q)) continue;
          const before = cross(sub(points[p]!, points[i]!), sub(points[q]!, points[i]!)),
            after = cross(sub(points[p]!, points[best]!), sub(points[q]!, points[best]!));
          if (dot(before, after) < 0.2 * len(before) * len(after)) folds = true;
        }
      if (folds) continue;
      to[i] = best;
      for (const n of beside[i]!) {
        const j = root(n);
        if (j === best) continue;
        beside[best]!.add(j);
        beside[j]!.add(best);
        busy.add(j);
      }
      busy.add(best);
    }
  }
  return tris
    .map((t) => t.map(root) as [number, number, number])
    .filter(([a, b, c]) => a !== b && b !== c && c !== a);
}

export function meshOf(
  groups: Group[],
  /** What else is there, which hides what it covers and keeps the light off. */
  beside: Group[] = [],
  o: {
    only?: Only;
    fine?: number;
    most?: number;
    least?: number;
    /** Whose shoulders these are. */
    built?: { woman?: boolean | undefined; build?: number | undefined };
  } = {},
): Mesh {
  rest = skeleton(REST, o.built ?? {});
  LINES = linesOf();
  CHAINS = chainsOf();
  const place: number[] = [],
    normal: number[] = [],
    made: number[] = [],
    open: number[] = [],
    bones: number[] = [],
    pull: number[] = [],
    tris: number[] = [];
  const all = [...groups, ...beside];
  const near = (p: V, but?: Group) => {
    let d = 1e9;
    for (const g of all) {
      if (g === but) continue;
      const far = len(sub(p, g.c)) - g.r;
      if (far >= d) continue;
      d = Math.min(d, far > 0.2 ? far : groupDistance(g, ...p));
    }
    return d;
  };
  for (const g of groups) {
    const solid = g.shapes.filter((s) => !s.cut);
    if (!solid.length) continue;
    const thin = Math.min(...solid.map((s) => s.thin ?? 0.03));
    const cell =
      Math.max(o.least ?? CELL.least, Math.min(o.most ?? CELL.most, thin * 0.75)) * (o.fine ?? 1);
    const { points, tris: raw } = skin(g, cell);
    const normals = points.map((p) => unit(slope(g, p, Math.min(0.003, cell * 0.4))));
    const what = points.map((p) => {
      const s = shapeAt(g, p);
      return typeof s.m === "number" ? s.m : s.m(...p);
    });
    const buried = points.map((p) => near(p, g) < -0.009);
    const kept = raw.filter((t) => !t.every((i) => buried[i]));
    const list = thinOut(points, normals, what, kept, cell);
    const at = new Map<number, number>();
    for (const t of list)
      for (const i of t) {
        let to = at.get(i);
        if (to === undefined) {
          at.set(i, (to = made.length));
          const [p, N] = [points[i]!, normals[i]!];
          place.push(...p);
          normal.push(...N);
          made.push(what[i]!);
          let dark = 0;
          for (const h of [0.015, 0.04, 0.09, 0.16])
            dark +=
              Math.max(
                0,
                h - Math.min(near([p[0] + N[0] * h, p[1] + N[1] * h, p[2] + N[2] * h]), h),
              ) / h;
          open.push(Math.max(0, 1 - dark * 0.27));
          const s = shapeAt(g, p);
          const list4 = pulls(p, s.hang ? s.hang(...p) : 0, o.only);
          for (let b = 0; b < 4; b++) {
            bones.push(list4[b]?.[0] ?? 0);
            pull.push(list4[b]?.[1] ?? 0);
          }
        }
        tris.push(to);
      }
  }
  return {
    place: new Float32Array(place),
    normal: new Float32Array(normal),
    made: new Uint8Array(made),
    open: new Float32Array(open),
    bones: new Uint8Array(bones),
    pull: new Float32Array(pull),
    tris: new Uint32Array(tris),
  };
}
/** Several of them as one. */
export function together(list: readonly Mesh[]): Mesh {
  const join = <T extends Float32Array | Uint8Array>(made: T, get: (m: Mesh) => T): T => {
    let n = 0;
    for (const m of list) {
      made.set(get(m), n);
      n += get(m).length;
    }
    return made;
  };
  const size = (get: (m: Mesh) => { length: number }) =>
    list.reduce((n, m) => n + get(m).length, 0);
  const tris = new Uint32Array(size((m) => m.tris));
  let [at, from] = [0, 0];
  for (const m of list) {
    tris.set(
      m.tris.map((i) => i + from),
      at,
    );
    at += m.tris.length;
    from += m.made.length;
  }
  return {
    place: join(new Float32Array(size((m) => m.place)), (m) => m.place),
    normal: join(new Float32Array(size((m) => m.normal)), (m) => m.normal),
    made: join(new Uint8Array(size((m) => m.made)), (m) => m.made),
    open: join(new Float32Array(size((m) => m.open)), (m) => m.open),
    bones: join(new Uint8Array(size((m) => m.bones)), (m) => m.bones),
    pull: join(new Float32Array(size((m) => m.pull)), (m) => m.pull),
    tris,
  };
}
