import type { Likeness } from "@/engine/likeness";
import { shape, type Point } from "./projection";
const scanUrl = "/models/scan.bin";

/** See tools/art/scan.mjs for the packed format and public/models/scan.txt
 * for the geometry's provenance. No medical data is collected from players. */
async function readScan() {
  const response = await fetch(scanUrl);
  if (!response.ok) throw new Error("The anatomy scan could not be loaded.");
  const body = await response.arrayBuffer();
  const bytes = new Uint8Array(body);
  if (bytes[0] !== 31 || bytes[1] !== 139) return body;
  const stream = new Blob([body]).stream().pipeThrough(new DecompressionStream("gzip"));
  return new Response(stream).arrayBuffer();
}

let shared: Promise<ArrayBuffer> | undefined;
export function anatomy(look: Likeness) {
  const request = (shared ??= readScan());
  return request
    .then((buffer) => prepare(buffer, look))
    .catch((error) => {
      if (shared === request) shared = undefined;
      throw error;
    });
}

export function prepare(buffer: ArrayBuffer, look: Likeness) {
  const view = new DataView(buffer);
  const count = view.getUint32(0, true);
  const offset = 4 + count * 10;
  if (!count || offset >= buffer.byteLength || (buffer.byteLength - offset) % 6)
    throw new Error("Invalid anatomy scan.");
  const triangles = new Uint32Array((buffer.byteLength - offset) / 2);
  const vertices = new Float32Array(count * 7);
  const fit = shape(look);
  for (let i = 0; i < count; i++) {
    const p = 4 + 10 * i;
    const x = view.getInt16(p, true) / 8,
      y = view.getInt16(p + 2, true) / 8,
      z = view.getInt16(p + 4, true) / 8;
    const [u, v, w] = fit([x, y, z]);
    const nx = view.getInt8(p + 6) / 127,
      ny = view.getInt8(p + 7) / 127,
      nz = view.getInt8(p + 8) / 127;
    const [a, , b] = fit([x + nx, y, z + nz]);
    vertices.set([u, v, w, a - u, ny, b - w, view.getUint8(p + 9)], 7 * i);
  }
  let index = 0;
  for (let i = 0; i < triangles.length; i++) {
    index += view.getInt16(offset + 2 * i, true);
    if (index < 0 || index >= count) throw new Error("Invalid scan indices.");
    triangles[i] = index;
  }
  return { vertices, triangles, hair: hair(look) };
}
export type ScanModel = ReturnType<typeof prepare>;

// Each strand is a spatial curve. The head turns relative to the shoulders.
function hair(look: Likeness) {
  const cut = look.hair;
  if (cut === "bald" || cut === "buzz") return new Float32Array();
  const lines: number[] = [];
  const fit = shape(look);
  const height = look.length === "longer" ? 1.22 : look.length === "shorter" ? 0.8 : 1;
  const crest = cut === "mohawk" || cut === "spikes";
  const long = ["bob", "long", "braids", "ponytail", "bun"].includes(cut);
  const curl = cut === "curls" || cut === "afro";
  let seed = 971;
  const random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  for (let i = 0; i < (crest ? 1200 : 800); i++) {
    const angle = random() * Math.PI * 2;
    const t = random(),
      k = random() - 0.5;
    const x = crest ? k * (cut === "spikes" ? 105 : 50) : Math.sin(angle) * 73 * t;
    const z = crest ? 47 - t * 153 : Math.cos(angle) * 84 * t - 32;
    const length = (0.5 + random() * 0.7) * height;
    const phase = 6 * random();
    let previous: Point | undefined;
    for (let j = 0; j <= 12; j++) {
      const a = j / 12;
      let dx = x * (1 + a * 0.33),
        dy = 1718 - (0.007 * x * x + 0.006 * (z + 33) ** 2),
        dz = z;
      if (crest) {
        dx += a * 16 * Math.sin(phase);
        dy += Math.sin(a * 2.28) * length * (97 - 67 * t);
        dz -= a * a * length * 64 + a * (20 * t - 10);
      } else if (long) {
        const tail = cut === "ponytail",
          bun = cut === "bun";
        const drop = tail ? 205 : bun ? 34 : cut === "bob" ? 143 : 285;
        dx += Math.sin(phase + 5 * a) * a * 8;
        if (tail || bun) dx *= 1 - 0.85 * Math.sin(a * 2.8);
        dy += 29 * Math.sin(a * 4) - drop * a * a * (0.91 + length * 0.1);
        dz -= a * (tail || bun ? 142 : 82) * (1 - Math.cos(angle) * t);
      } else {
        const radius = (cut === "afro" ? 85 : curl ? 45 : cut === "crop" ? 24 : 31) * length;
        dx += Math.sin(angle) * radius * a * 0.64;
        dy += radius * Math.sin(a * 2.65);
        dz += a * (Math.cos(angle) * radius - 35);
        if (curl) {
          dy += 9 * Math.sin(phase + a * 12);
          dx += 8 * Math.cos(phase + a * 12);
        }
      }
      const next = fit([dx, dy, dz]);
      if (previous) lines.push(...previous, ...next);
      previous = next;
    }
  }
  return Float32Array.from(lines);
}
