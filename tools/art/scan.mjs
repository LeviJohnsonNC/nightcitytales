// Run from the project root with the path to the mirror's public/models directory.
// Only BodyParts3D 4.0 bones and the silhouette go into the hologram.
// See public/models/scan.txt for the source revision and attribution.
import { readFileSync, writeFileSync } from "node:fs";
import { gzipSync, gunzipSync } from "node:zlib";
import { join } from "node:path";

const root = process.argv[2];
if (!root) throw new Error("Usage: bun tools/art/scan.mjs path/to/public/models");
const { parts, chunks, version } = JSON.parse(readFileSync(join(root, "atlas.json"), "utf8"));
if (version !== "BodyParts3D 4.0") throw new Error("Unexpected anatomy reference");

const files = new Map();
const vertices = [];
const indices = [];
let previous = 0;
// Cluster within individual bones only. Preserve thin ribs, finger bones and
// the cervical vertebrae at inspection distance. Keep the outer contour smooth.
for (const part of parts) {
  const skin = part.name === "Skin";
  if (!skin && part.system !== "skeletal") continue;
  if (/tibialis|fibularis|tract|levator|subscapularis|gingiva|disk|tooth/i.test(part.name))
    continue;
  const { chunk, vertexCount, indexCount } = part;
  if (!files.has(chunk)) {
    files.set(chunk, gunzipSync(readFileSync(join(root, chunks[chunk].gzip.split("/").pop()))));
  }
  const file = files.get(chunk);
  const positions = new Float32Array(
    file.buffer,
    file.byteOffset + part.positions,
    vertexCount * 3,
  );
  const normals = new Int16Array(file.buffer, file.byteOffset + part.normals, vertexCount * 3);
  const triangles = new Uint32Array(file.buffer, file.byteOffset + part.indices, indexCount);
  const cells = new Map();
  const step = skin ? 2 : /vertebra|finger|rib|atlas|axis/i.test(part.name) ? 2.5 : 4;
  const ids = [];
  for (let i = 0; i < vertexCount; i++) {
    const offset = 3 * i;
    const point = [0, 1, 2].map((d) => positions[offset + d] * 1000);
    const key = point.map((v) => Math.round(v / step)).join(",");
    if (!cells.has(key)) {
      cells.set(key, vertices.length);
      vertices.push({ p: [0, 0, 0], n: [0, 0, 0], count: 0, skin });
    }
    const id = cells.get(key);
    ids.push(id);
    const cell = vertices[id];
    for (let d = 0; d < 3; d++) {
      cell.p[d] += point[d];
      cell.n[d] += normals[offset + d];
    }
    cell.count++;
  }
  for (let i = 0; i < indexCount; i += 3) {
    const a = ids[triangles[i]];
    const b = ids[triangles[i + 1]];
    const c = ids[triangles[i + 2]];
    if (a === b || a === c || b === c) continue;
    for (const index of [a, b, c]) {
      const delta = index - previous;
      if (Math.abs(delta) > 32767) throw new Error("Overflow");
      indices.push(delta);
      previous = index;
    }
  }
}

const raw = Buffer.alloc(4 + vertices.length * 10 + indices.length * 2);
raw.writeUInt32LE(vertices.length, 0);
vertices.forEach(({ p, n, count, skin }, i) => {
  const start = 4 + i * 10;
  const length = Math.hypot(...n) || 1;
  for (let k = 0; k < 3; k++) {
    raw.writeInt16LE(Math.round((p[k] * 8) / count), start + k * 2);
    raw.writeInt8(Math.round((n[k] * 127) / length), start + 6 + k);
  }
  raw.writeUInt8(skin ? 1 : 0, start + 9);
});
indices.forEach((v, i) => raw.writeInt16LE(v, 4 + vertices.length * 10 + i * 2));
const packed = gzipSync(raw, { level: 9 });
writeFileSync("public/models/scan.bin", packed);
console.log(vertices.length, "points,", indices.length / 3, "triangles,", packed.length, "bytes");
