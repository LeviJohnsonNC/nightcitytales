/** Import format shared only with tools/atlas/build_relief.py.
 * Read the baked model on map-open. No scene library, asset requests, or
 * graphics context are needed by Life or by the directory / flat view. */
export const RELIEF_URL = "/models/atlas/relief-v1.bin";

export const districtMaterials: Readonly<Record<string, number>> = {
  charter_hill: 9,
  downtown: 13,
  exec_zone: 14,
  heywood_docks: 21,
  heywood_industrial_zone: 22,
  kabuki: 25,
  little_china: 29,
  little_europe: 32,
  new_westbrook: 33,
  norcal_military_base: 34,
  north_heywood: 35,
  old_combat_zone: 37,
  old_japantown: 38,
  pacifica_playground: 39,
  port_of_night_city: 40,
  rancho_coronado: 41,
  reclamation_zone: 42,
  santo_domingo: 43,
  south_night_city: 44,
  the_glen: 45,
  the_hot_zone: 46,
  university_district: 47,
  upper_marina: 48,
  watson_development: 49,
};

export type Relief = {
  vertices: Float32Array;
  indices: Uint32Array;
  strips: Int16Array;
};

function malformed(): never {
  throw new Error("Bad atlas relief");
}

export function decodeRelief(data: ArrayBuffer): Relief {
  if (data.byteLength < 16 || new DataView(data).getUint32(0) !== 0x4e435231) malformed(); // NCR1
  const header = new Uint32Array(data, 4, 3);
  const count = header[0]!,
    elements = header[1]!,
    segments = header[2]!;
  if (
    !count ||
    !elements ||
    !segments ||
    elements % 3 ||
    data.byteLength !== 16 + 2 * (4 * count + elements + 5 * segments) ||
    data.byteLength > 6_000_000
  )
    malformed();
  const words = new Uint16Array(data, 16);
  let cursor = 0;
  const columns = (rows: number, cols: number) => {
    const output = new Int16Array(rows * cols);
    for (let j = 0; j < cols; j++) {
      let n = 0;
      for (let i = 0; i < rows; i++) output[i * cols + j] = n += words[cursor++]!;
    }
    return output;
  };
  const source = columns(count, 4);
  const vertices = new Float32Array(source.length);
  for (let i = 0; i < vertices.length; i += 4) {
    const material = source[i]!;
    if (material < 0 || material > 56) malformed();
    vertices[i] = source[i + 1]! / 1024;
    vertices[i + 1] = source[i + 2]! / 1024;
    vertices[i + 2] = source[i + 3]! / 1024;
    vertices[i + 3] = material;
  }
  const indices = new Uint32Array(elements);
  let next = 0;
  for (let i = 0; i < elements; i++) {
    const index = next - words[cursor++]!;
    if (index < 0 || index >= count) malformed();
    indices[i] = index;
    if (index === next) next++;
  }
  if (next !== count) malformed();
  const strips = columns(segments, 5);
  for (let i = 0; i < strips.length; i += 5)
    if (![0, 50, 51, 52, 53].includes(strips[i]!)) malformed();
  return { vertices, indices, strips };
}

export async function loadRelief(signal: AbortSignal) {
  // Strict Mode can immediately discard a mount. Let its cleanup run before
  // asking the browser for the model. This URL changes with the binary ABI.
  await Promise.resolve();
  signal.throwIfAborted();
  const response = await fetch(RELIEF_URL, { signal, cache: "force-cache" });
  if (!response.ok || !response.body) throw new Error("No relief");
  const stream = response.body.pipeThrough(new DecompressionStream("gzip"));
  return decodeRelief(await new Response(stream).arrayBuffer());
}
