import { FINISH, STRIDE, type Model, type Piece } from "./format";

// One sample per 15 degrees around the skull. A bare or buzzed head has
// no overhang. Stubble and hats already have their own surface shading.
export const SECTORS = 24;
export const castsFringe = (part: string) =>
  part === "vex" || (part !== "hair-buzz" && (part.includes("hair-") || part.endsWith("-fringe")));

/** Trace the lower edge of a cut once while its mesh is in memory. Use
 * the original indices even when the GPU uses rebased, 16-bit blocks.
 * Count each vertex once so extra triangles on one side of a lock don't
 * make it look denser. Ignore jewelry, stray wisps and the hanging ends. */
export function fringeOf({ vertices, indices }: Model, { first, count }: Piece) {
  const read = new DataView(vertices.buffer, vertices.byteOffset, vertices.byteLength);
  const seen = new Uint8Array(vertices.length / STRIDE);
  const bins = 40;
  const heights = new Uint32Array(SECTORS * bins);
  const total = new Uint32Array(SECTORS);
  for (let i = first; i < first + count; i++) {
    const index = indices[i]!;
    if (seen[index]) continue;
    seen[index] = 1;
    const at = index * STRIDE;
    const kind = vertices[at + 22];
    if (kind !== FINISH.hair && kind !== FINISH.strand && kind !== FINISH.roots) continue;
    // Mesh positions use sixteenths of a millimetre. Use the same
    // elliptical head frame as the fitted portrait, zero facing forward.
    const x = (1.17 * read.getInt16(at, true)) / 16;
    const y = read.getInt16(at + 2, true) / 16 + 2;
    const z = read.getInt16(at + 4, true) / 16 - 1666;
    const radius = x * x + y * y;
    if (z < -48 || z >= 112 || radius < 62 * 62 || radius > 128 * 128) continue;
    const sector = (Math.round((Math.atan2(x, y) * SECTORS) / (2 * Math.PI)) + SECTORS) % SECTORS;
    total[sector]!++;
    heights[sector * bins + Math.floor((z + 48) / 4)]!++;
  }
  const edge = new Float32Array(SECTORS).fill(120);
  for (let j = 0; j < SECTORS; j++) {
    let needed = Math.max(3, total[j]! * 0.12);
    for (let k = 0; k < bins; k++) {
      needed -= heights[j * bins + k]!;
      if (needed <= 0) {
        edge[j] = 4 * k - 46;
        break;
      }
    }
  }
  // A lone dangling wisp between two high banks shouldn't cast a
  // solid wedge over the temple. Preserve the wider sweep of a bob.
  return edge.map((height, i) => {
    const bank = Math.min(edge[(i + SECTORS - 1) % SECTORS]!, edge[(i + 1) % SECTORS]!);
    return Math.max(height, bank - 24);
  });
}
