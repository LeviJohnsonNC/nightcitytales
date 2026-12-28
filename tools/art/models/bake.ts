/** bun tools/art/models/bake.ts
 * Offline garment cutting. Never tessellate a crowd on the player's phone. */
import { writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { MAGIC, STRIDE, readModel } from "@/features/likeness/models/format";
import { Sculpt, WIDTH, clamp } from "./mesh";
import { cuts } from "./cuts";
import { ports } from "./ports";
import { head } from "./head";
import { headgear } from "./headgear";
import { shades } from "./glasses";
import { outfit } from "./outfit";
import { trench } from "./trench";
import { jackets } from "./jackets";
import { protection } from "./vest";
import { legs } from "./cyberleg";
import { cargo } from "./cargo";
import { drapery } from "./drapery";
import { utility } from "./utility";
import { insignia } from "./insignia";
import { carriers } from "./carriers";
import { blades } from "./edged";
import { props } from "./props";
import { rifle } from "./rifle";

function assemble(room: boolean) {
  const m = new Sculpt(room);
  head(m);
  cuts(m);
  ports(m);
  shades(m);
  headgear(m);
  outfit(m);
  jackets(m);
  trench(m);
  cargo(m);
  legs(m);
  protection(m);
  drapery(m);
  utility(m);
  insignia(m);
  rifle(m);
  props(m);
  blades(m);
  carriers(m);
  return m;
}

/** The order and units here match the attribute pointers in Studio.
 * 0–7 position + bones, 8–11 normal + flex index, 12–19 UVs,
 * 20–23 blend, occlusion, finish + bone weight, 24–31 flex displacement. */
function pack(v: Float32Array) {
  const data = new Uint8Array((v.length / WIDTH) * STRIDE);
  const view = new DataView(data.buffer);
  for (let i = 0, k = 0; i < v.length; i += WIDTH, k += STRIDE) {
    const short = (at: number, x: number) => {
      const q = Math.round(x);
      if (q < -32768 || q > 32767 || !Number.isFinite(q))
        throw Error("Invalid 16-bit component " + q);
      view.setInt16(k + at, q, true);
    };
    for (let c = 0; c < 3; c++) {
      short(2 * c, v[i + c]! * 16);
      view.setInt8(k + 8 + c, Math.round(v[i + c + 3]! * 127));
      short(24 + 2 * c, v[i + c + 17]! * 32);
    }
    data[k + 6] = v[i + 13]!;
    data[k + 7] = v[i + 14]!;
    view.setInt8(k + 11, v[i + 16]!);
    for (let c = 0; c < 4; c++) short(12 + 2 * c, v[i + 6 + c]! * 8);
    data[k + 20] = Math.round(clamp(v[i + 10]!) * 255);
    data[k + 21] = Math.round(clamp(v[i + 11]!) * 255);
    data[k + 22] = v[i + 12]!;
    data[k + 23] = Math.round(clamp(v[i + 15]!) * 255);
  }
  return data;
}

function exportModel(m: Sculpt) {
  const surface = m.elements,
    shadows = m.silhouette;
  const packed = pack(m.vertices);
  const count = packed.length / STRIDE;
  const directory = new TextEncoder().encode(
    JSON.stringify(m.pieces.map((p) => ({ ...p, start: p.start + surface.length }))),
  );
  const offset = 16 + Math.ceil(directory.length / 4) * 4;
  const bytes = new Uint8Array(offset + packed.length + 4 * (surface.length + shadows.length));
  new Uint32Array(bytes.buffer, 0, 4).set([
    MAGIC,
    directory.length,
    count,
    surface.length + shadows.length,
  ]);
  bytes.set(directory, 16);
  for (let b = 0; b < STRIDE; b++) {
    let last = 0;
    for (let i = b, k = offset + b * count; i < packed.length; i += STRIDE) {
      bytes[k++] = packed[i]! - last;
      last = packed[i]!;
    }
  }
  const index = new Uint32Array(bytes.buffer, offset + packed.length);
  let last = 0,
    k = 0;
  for (const list of [surface, shadows]) {
    for (const i of list) {
      index[k++] = i - last;
      last = i;
    }
  }
  const decoded = readModel(bytes.buffer.slice(0));
  if (
    !packed.every((x, i) => decoded.vertices[i] === x) ||
    !surface.every((x, i) => decoded.indices[i] === x) ||
    !shadows.every((x, i) => decoded.indices[i + surface.length] === x)
  )
    throw Error("Mesh did not survive a round trip");
  return gzipSync(bytes, { level: 9 });
}

for (const small of [true, false]) {
  const id = small ? "board" : "detail";
  const m = assemble(small);
  const out = exportModel(m);
  writeFileSync("public/images/people/models/" + id + ".bin", out);
  const byName: Record<string, number> = {};
  for (const p of m.pieces) byName[p.name] = (byName[p.name] ?? 0) + p.count / 3;
  console.log(
    id,
    out.length,
    "bytes",
    m.vertices.length / WIDTH,
    "points",
    m.elements.length / 3,
    "triangles",
    JSON.stringify(byName),
  );
}
