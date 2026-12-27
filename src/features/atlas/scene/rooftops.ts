import { DISTRICTS } from "@/engine/geography";
import { atAddress, type Vec3 } from "./camera";
import { Props } from "./landmarks";
import type { Relief } from "./relief";

// A detail tile is in model space. Adjacent tiles extend past the shader's
// 1.45-unit cutoff, so crossing the boundary changes no visible roof.
const tile = 1.5;
const id = (x: number, z: number) => x + z * 4096;
const steel = 70,
  red = 71,
  pink = 72,
  cyan = 73,
  amber = 74,
  glass = 75,
  purple = 77,
  fan = 78,
  beacon = 79;
type Roof = { x: number; z: number; y: number; area: number; seed: number };
const districts = DISTRICTS.map((d) => ({ key: d.key, ...atAddress(d.key)! }));

/** Anchor on horizontal building triangles. District polygons, streets,
 * windows, authored signage, navigable addresses and the water stay clear. */
function findRoofs({ vertices: v, indices: ix }: Relief) {
  const candidates = new Map<number, Roof>();
  const material = new Set([2, 3, 4, 10, 15, 23, 28, 36]);
  for (let i = 0; i < ix.length; i += 3) {
    const a = ix[i]! * 4,
      b = ix[i + 1]! * 4,
      c = ix[i + 2]! * 4;
    const y = v[a + 1]!;
    if (y < 0.31 || v[b + 1] !== y || v[c + 1] !== y || !material.has(v[a + 3]!)) continue;
    const ax = v[a]!,
      az = v[a + 2]!,
      bx = v[b]!,
      bz = v[b + 2]!,
      cx = v[c]!,
      cz = v[c + 2]!;
    const area = Math.abs((bx - ax) * (cz - az) - (bz - az) * (cx - ax));
    if (area < 0.003) continue;
    const x = (ax + bx + cx) / 3,
      z = (az + bz + cz) / 3;
    const key = id(Math.floor(x * 5), Math.floor(z * 5));
    const old = candidates.get(key);
    if (!old || old.y < y || (old.y === y && old.area < area)) {
      const seed = (Math.imul(key ^ i, 0x9e3779b1) >>> 0) % 100;
      candidates.set(key, { x, y, z, area, seed });
    }
  }
  const buckets = new Map<number, Roof[]>();
  for (const roof of candidates.values()) {
    const key = id(Math.floor(roof.x / tile), Math.floor(roof.z / tile));
    let roofs = buckets.get(key);
    if (!roofs) buckets.set(key, (roofs = []));
    roofs.push(roof);
  }
  return buckets;
}

function silhouette(p: Roof) {
  const { x, y, z, seed } = p;
  const g = new Props({ x, z });
  // A purely decorative colour palette. No new landmarks or place signals.
  let best = Infinity,
    key = "";
  for (const d of districts) {
    const distance = (x - d.x) ** 2 + (z - d.z) ** 2;
    if (distance < best) {
      best = distance;
      key = d.key;
    }
  }
  const port = key === "heywood_docks" || key === "port_of_night_city";
  const works =
    port ||
    key === "heywood_industrial_zone" ||
    key === "santo_domingo" ||
    key === "south_night_city";
  const neon = works ? amber : key === "the_hot_zone" ? red : [cyan, pink, purple][seed % 3]!;
  const size = Math.min(0.078, Math.sqrt(p.area) * 0.57);
  if (port && seed % 4 === 0) {
    // A cantilevered dock crane, suspended block and aviation beacon.
    g.box(0, y + 0.053, 0, 0.016, 0.106, 0.016, steel);
    g.box(0.032, y + 0.109, 0, 0.18, 0.013, 0.014, amber);
    g.beam([-0.052, y + 0.114, 0], [0, y + 0.152, 0], 0.002, steel);
    g.beam([0, y + 0.152, 0], [0.116, y + 0.114, 0], 0.002, steel);
    g.box(0, y + 0.132, 0, 0.009, 0.04, 0.009, steel);
    g.box(0.095, y + 0.065, 0, 0.002, 0.08, 0.002, steel);
    g.box(0.095, y + 0.025, 0, 0.024, 0.015, 0.016, glass);
    g.box(0, y + 0.154, 0, 0.008, 0.009, 0.008, beacon);
  } else if (works && seed % 2 === 0) {
    for (const k of [-1, 1]) {
      const h = k < 0 ? 0.068 : 0.094;
      g.box(0.011 * k, y + h / 2, 0, 0.016, h, 0.016, steel);
      g.box(0.011 * k, y + h - 0.018, 0, 0.017, 0.006, 0.017, red);
      g.box(0.011 * k, y + h, 0, 0.02, 0.007, 0.02, steel);
    }
  } else if (seed % 3 === 1) {
    g.box(0, y + 0.012, 0, size, 0.024, size, steel);
    g.box(0, y + 0.025, 0, size * 0.79, 0.004, size * 0.79, glass);
    for (const axis of [true, false])
      g.box(0, y + 0.029, 0, axis ? size * 0.78 : 0.006, 0.003, axis ? 0.006 : size * 0.78, fan);
    g.box(0, y + 0.03, 0, 0.009, 0.006, 0.009, neon);
    for (const k of [-1, 1]) g.box(0, y + 0.018, size * k * 0.5, size * 0.88, 0.003, 0.003, neon);
  } else if (seed % 3 === 0) {
    // Rooftop exchanges, split rails of light behind dark glass.
    g.box(0, y + 0.017, 0, size, 0.034, size * 0.76, steel);
    g.box(0, y + 0.041, 0, size * 0.82, 0.015, size * 0.62, glass);
    g.box(0, y + 0.05, 0, size * 0.85, 0.004, size * 0.65, neon);
    for (const k of [-1, 1])
      g.box(k * size * 0.36, y + 0.02, size * 0.39, 0.004, 0.023, 0.003, neon);
  } else {
    const h = 0.062 + seed * 0.00086;
    g.box(0, y + 0.009, 0, 0.033, 0.018, 0.024, steel);
    g.box(0, y + h / 2, 0, 0.005, h, 0.005, steel);
    g.box(0, y + h * 0.64, 0, 0.047, 0.004, 0.004, steel);
    for (const k of [-1, 1]) g.beam([k * 0.019, y, 0], [0, y + h * 0.57, 0], 0.0015, steel);
    g.box(0, y + h, 0, 0.006, 0.007, 0.006, beacon);
  }
  // Negative w identifies optional geometry. xyz defines its collapse pivot.
  for (let i = 4; i < g.data.length; i += 8) {
    g.data[i] = x;
    g.data[i + 1] = y;
    g.data[i + 2] = z;
    g.data[i + 3] = -1;
  }
  return g.data;
}

/** Build only the nine nearby tiles. Reuse them while the lens orbits.
 * A bounded cache and one replaceable GPU batch serve the entire city. */
export function rooftopTiles(relief: Relief) {
  const source = findRoofs(relief);
  const cache = new Map<number, Float32Array>();
  function build(key: number) {
    let mesh = cache.get(key);
    if (!mesh) {
      const rows = source.get(key) ?? [];
      const data: number[] = [];
      for (const roof of rows.sort((a, b) => b.y - a.y || b.area - a.area).slice(0, 22))
        data.push(...silhouette(roof));
      mesh = new Float32Array(data);
      if (cache.size >= 16) cache.delete(cache.keys().next().value!);
    } else cache.delete(key);
    cache.set(key, mesh);
    return mesh;
  }
  let last: number | undefined;
  return ([x, , z]: Vec3) => {
    const a = Math.floor(x / tile),
      b = Math.floor(z / tile);
    if (last === id(a, b)) return;
    last = id(a, b);
    const blocks: Float32Array[] = [];
    for (let j = b - 1; j <= b + 1; j++)
      for (let i = a - 1; i <= a + 1; i++) blocks.push(build(id(i, j)));
    const vertices = new Float32Array(blocks.reduce((sum, part) => sum + part.length, 0));
    let cursor = 0;
    for (const part of blocks) {
      vertices.set(part, cursor);
      cursor += part.length;
    }
    return vertices;
  };
}
