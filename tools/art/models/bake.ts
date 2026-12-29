/** bun tools/art/models/bake.ts
 * Offline garment cutting. Never tessellate a crowd on the player's phone. */
import { mkdirSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { boardFile, detailFile } from "@/features/likeness/models/packs";
import { FINISH, MAGIC, STRIDE, readModel, type Piece } from "@/features/likeness/models/format";
import { Sculpt, WIDTH, clamp, type Sections } from "./mesh";
import { cuts } from "./cuts";
import { ports } from "./ports";
import { inlays } from "./inlays";
import { aircraft } from "./airframe";
import { turret } from "./turret";
import { head } from "./head";
import { trace } from "./measure";
import { headgear } from "./headgear";
import { shades } from "./glasses";
import { outfit } from "./outfit";
import { trench } from "./trench";
import { jackets } from "./jackets";
import { protection } from "./vest";
import { legs } from "./cyberleg";
import { gaiters } from "./gaiters";
import { cargo } from "./cargo";
import { tailoredCuts } from "./signatureGarments";
import { sitting } from "./sittings";
import { SITTINGS } from "@/features/likeness/models/sittings";
import { drapery } from "./drapery";
import { loadout } from "./loadout";
import { utility } from "./utility";
import { insignia } from "./insignia";
import { carriers } from "./carriers";
import { blades } from "./edged";
import { props } from "./props";
import { rifle } from "./rifle";

function assemble(room: boolean, seam: Sections) {
  const m = new Sculpt(room);
  head(m, seam);
  cuts(m);
  ports(m);
  inlays(m);
  shades(m);
  headgear(m);
  outfit(m);
  jackets(m);
  trench(m);
  cargo(m);
  gaiters(m);
  legs(m);
  protection(m);
  drapery(m);
  utility(m);
  loadout(m);
  insignia(m);
  rifle(m);
  props(m);
  blades(m);
  carriers(m);
  tailoredCuts(m);
  return m;
}

/** The order and units here match the attribute pointers in Studio.
 * 0–7 position + bones, 8–11 normal + flex index, 12–19 UVs,
 * 20–23 blend, occlusion, finish + bone weight, 24–29 flex displacement,
 * 30–31 signed octahedral strand direction or finger radius and spread (thirds of a millimetre). */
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
    const scale = v[i + 12] === FINISH.strand ? 127 : 3;
    for (let c = 0; c < 2; c++) {
      const delta = Math.round(v[i + 20 + c]! * scale);
      if (!Number.isFinite(delta) || Math.abs(delta) > 127)
        throw Error("Signed vertex channel outside range " + delta);
      view.setInt8(k + 30 + c, delta);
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

type Surface = Pick<Sculpt, "vertices" | "elements" | "silhouette" | "pieces">;

// Patches own their vertices, even where two materials meet. Copy only
// the contiguous vertex ranges of this file and rebase both index lists.
function* divide(m: Sculpt): Generator<[string, Surface]> {
  const { vertices, elements, silhouette } = m;
  const groups = new Map<string, Array<{ p: Piece; from: number; to: number }>>();
  let end = 0;
  for (const p of m.pieces) {
    const id = m.room ? boardFile(p.name) : detailFile(p.name);
    let bucket = groups.get(id);
    if (!bucket) groups.set(id, (bucket = []));
    let from = Infinity,
      to = 0;
    for (let i = p.first; i < p.first + p.count; i++) {
      const v = elements[i]!;
      from = Math.min(from, v);
      to = Math.max(to, v + 1);
    }
    if (from !== end) throw Error("Non-contiguous patch " + p.name);
    end = to;
    bucket.push({ p, from, to });
  }
  if (end * WIDTH !== vertices.length) throw Error("Unassigned vertices");
  for (const [id, ranges] of groups) {
    const dest = {
      vertices: new Float32Array(ranges.reduce((n, r) => n + r.to - r.from, 0) * WIDTH),
      elements: new Uint32Array(ranges.reduce((n, r) => n + r.p.count, 0)),
      silhouette: new Uint32Array(ranges.reduce((n, r) => n + r.p.shadow, 0)),
      pieces: [] as Piece[],
    };
    let point = 0,
      first = 0,
      start = 0;
    for (const { p, from, to } of ranges) {
      dest.pieces.push({ ...p, first, start });
      dest.vertices.set(vertices.subarray(from * WIDTH, to * WIDTH), point * WIDTH);
      for (let i = 0; i < p.count; i++)
        dest.elements[first++] = elements[p.first + i]! - from + point;
      for (let i = 0; i < p.shadow; i++)
        dest.silhouette[start++] = silhouette[p.start + i]! - from + point;
      point += to - from;
    }
    yield [id, dest];
  }
}

function exportModel(m: Surface) {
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

function save(id: string, m: Surface) {
  const bytes = exportModel(m);
  writeFileSync("public/images/people/models/" + id + ".bin", bytes);
  console.log(
    id,
    bytes.length,
    "bytes",
    m.vertices.length / WIDTH,
    "points",
    m.elements.length / 3,
    "triangles",
  );
}
function machine(id: string, build: (m: Sculpt) => void) {
  const m = new Sculpt();
  m.part = "thing-" + id;
  build(m);
  save(detailFile(m.part), m);
}
// Batch by head. Detail buffers and whisker strands for a city of
// people never have to be resident together, even on the art machine.
const requested = process.argv.slice(2);
const all = requested.length === 0;
for (const key of requested)
  if (key !== "totentanz" && key !== "common" && !SITTINGS.some((id) => key === id))
    throw Error("Unknown pack " + key);
if (all || requested.includes("totentanz")) {
  const { railPortrait } = await import("./totentanz");
  for (const distant of [false, true]) {
    const area = distant ? "board-totentanz" : "totentanz";
    mkdirSync("public/images/people/models/" + area, { recursive: true });
    save(area + "/krail", await railPortrait("rusk", distant));
    save(area + "/ember", await railPortrait("kaia", distant));
  }
}
if (all || requested.includes("common")) {
  machine("turret", turret);
  machine("hunter", (m) => aircraft(m, true));
  machine("drone", (m) => aircraft(m, false));
  const { seam } = await trace("vex");
  for (const room of [true, false])
    for (const [id, bank] of divide(assemble(room, seam))) save(id, bank);
}
for (const id of SITTINGS) {
  if (!all && !requested.includes(id)) continue;
  const { build } = await sitting(id);
  for (const room of [true, false]) {
    const m = new Sculpt(room);
    build(m);
    for (const [name, bank] of divide(m)) save(name, bank);
  }
}
