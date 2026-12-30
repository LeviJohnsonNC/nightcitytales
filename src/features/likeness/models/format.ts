/** Shared by the art tools and Studio. Each surface has its own finish,
 * each garment its own reusable ranges in the normal and shadow passes. */
export const FINISH = {
  face: 0,
  hair: 1,
  cloth: 2,
  hide: 3,
  alloy: 4,
  bright: 5,
  rubber: 6,
  lens: 7,
  frame: 8,
  brass: 9,
  nickel: 10,
  glow: 11,
  skin: 12,
  ink: 13,
  lining: 14,
  head: 15,
  neck: 16,
  jacket: 17,
  panel: 18,
  prop: 19,
  lid: 20,
  strand: 21,
  nap: 22,
  scruff: 23,
  optic: 24,
  fabric: 25,
  sleeve: 26,
  trim: 27,
  dress: 28,
  shoe: 29,
  fur: 30,
  ceramic: 31,
  faceglass: 32,
  tactical: 33,
  pilot: 34,
  hat: 35,
  hatEdge: 36,
  led: 37,
  canvas: 38,
  vest: 39,
  guard: 40,
  piping: 41,
  signal: 42,
  webbing: 43,
  titanium: 44,
  utility: 45,
  glove: 46,
  suede: 47,
  barrier: 48,
  chassis: 49,
  graphite: 50,
  decal: 51,
  diode: 52,
  iris: 53,
  stencil: 54,
  turbine: 55,
  roots: 56,
  welt: 57,
  knit: 58,
  prism: 59,
  tread: 60,
  monk: 61,
  runner: 62,
  sock: 63,
  laminate: 64,
  quilt: 65,
  aramid: 66,
  straw: 67,
  rib: 68,
  felt: 69,
  twill: 70,
  nail: 71,
  road: 72,
  reflector: 73,
  denim: 74,
  carbon: 75,
  cornea: 76,
  satin: 77,
  belting: 78,
  brushed: 79,
  zipper: 80,
  waistband: 81,
  boot: 82,
} as const;
export type Finish = keyof typeof FINISH;

// A negative flex value keeps a collar out of the facial and finger
// channels. Its two heights are in millimetres relative to the yoke.
export const COLLAR_FLEX = -2;
// Corrective shoulder shape for a reach across the chest, in mm.
export const SHOULDER_FLEX = -3;
// The armhole uses the curl bytes for its two ring parameters. Keep
// the insertion aligned with the upper arm as it twists (radians).
export const SHOULDER_TWIST = 0.94;
export const CAP_ROWS = 126;
export const CAP_PI = 120;
// Shared ear cartilage and its piercings follow the skull at two heights.
export const EAR_FLEX = -4;
// Offset from the full length trouser leg to the gathered boot cuff.
export const CUFF_FLEX = -5;
// Lip depth, signed travel (mm) and position between the lips.
// The first curl byte carries height above the bite in thirds of a mm.
export const LIP_FLEX = -6;
// On fitted foreheads the last two signed bytes store the local
// brow height and pigment instead of finger curl weights.
export const STRIDE = 32;
export const MAGIC = 0x014d434e; // NCM 1
export type Piece = {
  name: string;
  first: number;
  count: number;
  start: number;
  shadow: number;
};
export type Model = {
  vertices: Uint8Array;
  indices: Uint32Array;
  pieces: readonly Piece[];
};

const valid = (i: number, upper: number) => Number.isInteger(i) && i >= 0 && i <= upper;

/** The gzip stream holds the header, padded UTF-8 directory, consecutive
 * byte planes and delta-coded indices. A repeated model needs one upload. */
export function readModel(bytes: ArrayBuffer): Model {
  const header = new DataView(bytes);
  const size = header.getUint32(4, true);
  const points = header.getUint32(8, true);
  const length = header.getUint32(12, true);
  const offset = 16 + Math.ceil(size / 4) * 4;
  if (
    header.getUint32(0, true) !== MAGIC ||
    !points ||
    length % 3 ||
    bytes.byteLength !== offset + STRIDE * points + 4 * length
  )
    throw Error("Invalid character mesh");
  const pieces: Piece[] = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes, 16, size)));
  if (
    !Array.isArray(pieces) ||
    !pieces.length ||
    pieces.some(
      (p) =>
        !p ||
        typeof p.name !== "string" ||
        !valid(p.first, length) ||
        !valid(p.count, length - p.first) ||
        !valid(p.start, length) ||
        !valid(p.shadow, length - p.start) ||
        p.first % 3 ||
        p.count % 3 ||
        p.start % 3 ||
        p.shadow % 3,
    )
  )
    throw Error("Invalid character ranges");
  const src = new Uint8Array(bytes, offset, points * STRIDE);
  const vertices = new Uint8Array(points * STRIDE);
  for (let b = 0; b < STRIDE; b++) {
    let sum = 0;
    for (let i = b, at = b * points; i < vertices.length; i += STRIDE)
      vertices[i] = sum = (sum + src[at++]!) & 255;
  }
  const indices = new Uint32Array(bytes, offset + vertices.length);
  let index = 0;
  for (let i = 0; i < indices.length; i++) {
    index = (index + indices[i]!) >>> 0;
    if (index >= points) throw Error("Invalid character vertex");
    indices[i] = index;
  }
  return { vertices, indices, pieces };
}

/** WebGL 2 reserves 0xffff for primitive restart. Most files fit one
 * 16-bit window. On a larger mesh slide the attribute pointers at a seam
 * between pieces, sharing one vertex buffer and one element buffer.
 * Both the visible triangles and the shadow use the same origin. */
export function elementBlocks({ vertices, indices, pieces }: Model) {
  const whole = [{ base: 0, pieces }];
  const limit = 0xffff;
  if (vertices.byteLength / STRIDE <= limit)
    return { elements: new Uint16Array(indices), blocks: whole };

  const wide = { elements: indices, blocks: whole };
  const elements = new Uint16Array(indices.length);
  const blocks: Array<{ base: number; pieces: Piece[] }> = [];
  let front = 0,
    shadow = pieces[0]!.start;
  for (const piece of pieces) {
    // Only rebase the two disjoint, contiguous lists written by bake.ts.
    if (front !== piece.first || shadow !== piece.start) return wide;
    front += piece.count;
    shadow += piece.shadow;
    if (front > pieces[0]!.start) return wide;
    let low = Infinity,
      high = 0;
    for (let i = piece.first; i < front; i++) {
      low = Math.min(low, indices[i]!);
      high = Math.max(high, indices[i]!);
    }
    for (let i = piece.start; i < shadow; i++) {
      low = Math.min(low, indices[i]!);
      high = Math.max(high, indices[i]!);
    }
    if (!Number.isFinite(low) || high - low >= limit) return wide;
    let block = blocks.at(-1);
    if (!block || low < block.base || high - block.base >= limit) {
      block = { base: low, pieces: [] };
      blocks.push(block);
    }
    block.pieces.push(piece);
    for (let i = piece.first; i < front; i++) elements[i] = indices[i]! - block.base;
    for (let i = piece.start; i < shadow; i++) elements[i] = indices[i]! - block.base;
  }
  return { elements, blocks };
}
