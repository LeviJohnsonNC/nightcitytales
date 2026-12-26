import { PLACE, type MeshData } from "../../play/people/meshFile";

/** A second index list on the same vertex buffers. A blurred floor shadow
 * need not redraw individual lashes, stitches or knuckles for every lamp
 * sample. Collapse only nearby vertices with the same leading bone so that
 * a long coat still splits, and a bent arm never welds to the torso. */
export function silhouette(mesh: MeshData) {
  const { corners, place, bones, pull, tris } = mesh;
  const cell = PLACE * 0.036;
  const shared = new Map<number, number>();
  const index = new Uint32Array(corners);
  for (let i = 0; i < corners; i++) {
    const x = Math.round(place[i * 3]! / cell);
    const y = Math.round(place[i * 3 + 1]! / cell);
    const z = Math.round(place[i * 3 + 2]! / cell);
    let at = i * 4;
    for (let j = 1; j < 4; j++) if (pull[i * 4 + j]! > pull[at]!) at = i * 4 + j;
    const key = ((bones[at]! * 256 + z) * 256 + y) * 256 + x;
    const old = shared.get(key);
    if (old === undefined) shared.set(key, i);
    index[i] = old ?? i;
  }
  const result: number[] = [];
  for (let i = 0; i < tris.length; i += 3) {
    const a = index[tris[i]!]!,
      b = index[tris[i + 1]!]!,
      c = index[tris[i + 2]!]!;
    if (a !== b && b !== c && c !== a) result.push(a, b, c);
  }
  return corners < 65536 ? new Uint16Array(result) : new Uint32Array(result);
}
