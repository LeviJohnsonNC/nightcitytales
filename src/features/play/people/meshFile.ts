/** How somebody's surface is kept in a file: small whole numbers, one kind after another so
 * that they squeeze well. Written by `tools/art/people/bakeMesh.ts`, read by the figures. */
export type MeshData = {
  corners: number;
  place: Int16Array;
  normal: Int8Array;
  made: Uint8Array;
  open: Uint8Array;
  bones: Uint8Array;
  pull: Uint8Array;
  tris: Uint32Array;
  /** Which feature moves, then its local displacement or hair coordinates. */
  motion?: Float32Array;
};
/** What a whole number of place is worth: a ninth of a millimetre. */
export const PLACE = 9000;
const MAGIC = 0x4e435450;
// The original mesh ends after its indices. An optional tail lets older
// assets and rigid parts keep exactly the old layout. The four channels
// compress separately. A strand needs finer coordinates than a knuckle.
const FLEX = 0x58454c46;
const precision = (feature: number) => (feature === 6 ? 4096 : 64);

export function packMesh(m: MeshData): Uint8Array {
  const n = m.corners;
  const bytes = 12 + n * (6 + 3 + 1 + 1 + 4 + 4) + m.tris.length * 3;
  const { motion } = m;
  if (motion && motion.length !== 4 * n) throw Error("Missing movement data");
  const out = new Uint8Array(bytes + (motion ? 4 + 7 * n : 0));
  const view = new DataView(out.buffer);
  view.setUint32(0, MAGIC, true);
  view.setUint32(4, n, true);
  view.setUint32(8, m.tris.length, true);
  let at = 12;
  // Each number as how far it is from the one before, low half first and then the high.
  const deltas = (get: (i: number) => number, count: number, size: 2 | 3) => {
    let last = 0;
    for (let i = 0; i < count; i++) {
      const v = get(i),
        d = v - last,
        z = d < 0 ? -2 * d - 1 : 2 * d;
      last = v;
      for (let b = 0; b < size; b++) out[at + i + count * b] = (z >> (8 * b)) & 255;
    }
    at += count * size;
  };
  for (const c of [0, 1, 2]) deltas((i) => m.place[i * 3 + c]!, n, 2);
  for (const c of [0, 1, 2]) for (let i = 0; i < n; i++) out[at++] = m.normal[i * 3 + c]! & 255;
  out.set(m.made, at);
  out.set(m.open, (at += n));
  at += n;
  for (const list of [m.bones, m.pull])
    for (const c of [0, 1, 2, 3]) for (let i = 0; i < n; i++) out[at++] = list[i * 4 + c]!;
  deltas((i) => m.tris[i]!, m.tris.length, 3);
  if (motion) {
    view.setUint32(at, FLEX, true);
    at += 4;
    for (let i = 0; i < n; i++) out[at++] = motion[i * 4]!;
    for (const c of [1, 2, 3])
      deltas(
        (i) => {
          const v = Math.round(motion[i * 4 + c]! * precision(motion[i * 4]!));
          if (!Number.isFinite(v) || Math.abs(v) > 16383)
            throw Error("Movement outside packing range");
          return v;
        },
        n,
        2,
      );
  }
  return out;
}
export function readMesh(bytes: Uint8Array): MeshData {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (view.getUint32(0, true) !== MAGIC) throw new Error("Not a figure");
  const n = view.getUint32(4, true),
    t = view.getUint32(8, true);
  let at = 12;
  const deltas = (put: (i: number, v: number) => void, count: number, size: 2 | 3) => {
    let last = 0;
    for (let i = 0; i < count; i++) {
      let z = 0;
      for (let b = 0; b < size; b++) z |= bytes[at + i + count * b]! << (8 * b);
      last += z & 1 ? -((z + 1) >> 1) : z >> 1;
      put(i, last);
    }
    at += count * size;
  };
  const end = 12 + n * 19 + t * 3;
  if (
    end !== bytes.length &&
    (end + 4 + n * 7 !== bytes.length || view.getUint32(end, true) !== FLEX)
  ) {
    throw new Error("Invalid figure data");
  }
  const place = new Int16Array(n * 3),
    normal = new Int8Array(n * 3),
    bones = new Uint8Array(n * 4),
    pull = new Uint8Array(n * 4),
    tris = new Uint32Array(t);
  for (const c of [0, 1, 2]) deltas((i, v) => (place[i * 3 + c] = v), n, 2);
  for (const c of [0, 1, 2]) for (let i = 0; i < n; i++) normal[i * 3 + c] = bytes[at++]!;
  const made = bytes.slice(at, at + n),
    open = bytes.slice(at + n, at + n * 2);
  at += n * 2;
  for (const list of [bones, pull])
    for (const c of [0, 1, 2, 3]) for (let i = 0; i < n; i++) list[i * 4 + c] = bytes[at++]!;
  deltas((i, v) => (tris[i] = v), t, 3);
  const mesh: MeshData = { corners: n, place, normal, made, open, bones, pull, tris };
  if (at < bytes.length) {
    at += 4;
    const motion = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) motion[4 * i] = bytes[at++]!;
    for (const c of [1, 2, 3])
      deltas(
        (i, v) => {
          motion[i * 4 + c] = v / precision(motion[4 * i]!);
        },
        n,
        2,
      );
    mesh.motion = motion;
  }
  return mesh;
}
