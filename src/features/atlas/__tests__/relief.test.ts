import { gunzipSync } from "node:zlib";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { DISTRICTS } from "@/engine/geography";
import {
  atAddress,
  anchor,
  cameraView,
  fitPoints,
  fly,
  modelPoint,
  MAP_HEIGHT,
  MAP_WIDTH,
  type Camera,
} from "../scene/camera";
import { RELIEF_URL, decodeRelief, districtMaterials } from "../scene/relief";
import { cityMesh } from "../scene/cityMesh";
import { rooftopTiles } from "../scene/rooftops";
import { mapLight } from "../scene/renderer";
import { showpiece, SHOWPIECES } from "../scene/landmarks";
import { placeOnMap } from "../mapWarp";

const packed = readFileSync("public" + RELIEF_URL);
const data = Uint8Array.from(gunzipSync(packed)).buffer;
const places = DISTRICTS.flatMap((d) => d.locations);
const all = [...DISTRICTS, ...places];
const camera: Camera = { x: -0.1, z: -0.24, y: 0.26, dist: 8, az: -28, el: 37 };

describe("Night City relief", () => {
  it("ships a compact indexed model with a unique material per district and lit roads", () => {
    const { vertices, indices, strips } = decodeRelief(data);
    expect(packed.byteLength).toBeLessThan(480_000);
    expect(vertices.length / 4).toBeLessThan(250_000);
    expect(indices.length / 3).toBeLessThan(330_000);
    const materials = new Set<number>();
    for (let i = 3; i < vertices.length; i += 4) materials.add(vertices[i]!);
    expect(new Set(Object.values(districtMaterials)).size).toEqual(DISTRICTS.length);
    for (const district of DISTRICTS)
      expect(materials.has(districtMaterials[district.key]!)).toBe(true);
    expect(new Set(strips.filter((_, i) => i % 5 === 0))).toEqual(new Set([0, 50, 51, 52, 53]));
  });
  it("builds bounded local detail on demand and reuses a tile across small pans", () => {
    const detail = rooftopTiles(decodeRelief(data));
    const origin = atAddress("d4")!;
    const close = detail([origin.x, 0.4, origin.z])!;
    expect(close.length).toBeGreaterThan(0);
    expect(detail([origin.x, 1, origin.z])).toBeUndefined();
    const kinds = new Set<number>();
    for (const d of DISTRICTS) {
      const { x, z } = atAddress(d.key)!;
      const mesh = detail([x, 0.25, z]);
      if (!mesh) continue;
      expect(mesh.length % 24).toBe(0);
      expect(mesh.length / 24).toBeLessThan(20000);
      expect(mesh.every(Number.isFinite)).toBe(true);
      for (let i = 0; i < mesh.length; i += 8) kinds.add(mesh[i + 3]!);
    }
    expect(kinds.has(78) && kinds.has(79)).toBe(true);
    const again = detail([origin.x, 0.4, origin.z])!;
    expect(Buffer.from(again.buffer).equals(Buffer.from(close.buffer))).toBe(true);
  });
  it("attaches traffic to strips and builds signs, smoke and aircraft in bounded batches", () => {
    const model = decodeRelief(data);
    const { lights, models, elements, positions } = cityMesh(model);
    const sprites = new Set(lights.filter((_, i) => i % 8 === 3));
    const material = new Set(models.filter((_, i) => i % 8 === 3));
    expect(sprites).toEqual(new Set([61, 62, 63, 64, 65, 66, 68]));
    for (const id of [76, 80, 81, 82, 83, 84, 85, 90, 91, 92]) expect(material.has(id)).toBe(true);
    expect(lights.every(Number.isFinite) && models.every(Number.isFinite)).toBe(true);
    expect(elements.every((index) => index < positions.length / 4)).toBe(true);
    expect(elements.length / 3 + models.length / 24).toBeLessThan(340000);
    expect(lights.length / 8).toBeLessThan(7000);
    for (const key of Object.keys(SHOWPIECES)) {
      const model = showpiece(key)!;
      const point = atAddress(key)!;
      expect(Math.hypot(model.x - point.x, model.z - point.z)).toBeLessThan(0.15);
    }
  });
  it("passes through dawn and dusk in campaign time", () => {
    expect(mapLight(0).daylight).toBe(0);
    expect(mapLight(12 * 60).daylight).toBe(1);
    expect(mapLight(18 * 60 + 45).sunset).toBeCloseTo(1);
    expect(mapLight(6 * 60 + 15).sunset).toBeCloseTo(1);
    expect(mapLight(23 * 60)).toEqual(mapLight(0));
  });
  it("rejects wrong versions, truncation and broken mesh indices before upload", () => {
    expect(() => decodeRelief(new ArrayBuffer(16))).toThrow();
    expect(() => decodeRelief(data.slice(0, -2))).toThrow();
    const bad = data.slice(0);
    const count = new Uint32Array(bad)[1]!;
    new Uint16Array(bad, 16 + 8 * count)[0] = 1;
    expect(() => decodeRelief(bad)).toThrow();
  });
  it("projects every district and every venue onto the flat picture", () => {
    expect(places).toHaveLength(203);
    for (const item of all) {
      // The grid can't trace the thin spit of land at Playland. Like the
      // engine, show its district approach instead of routing across the bay.
      const point =
        item.key === "w5" ? DISTRICTS.find((d) => d.key === "pacifica_playground")!.map : item.map!;
      const { left, top } = placeOnMap(point.x, point.y);
      const { x, z } = modelPoint(point);
      expect(atAddress(item.key), item.name).toEqual({ x, z });
      expect(x / MAP_WIDTH + 0.5).toBeCloseTo(left / 100);
      expect(z / MAP_HEIGHT + 0.5).toBeCloseTo(top / 100);
    }
  });
  for (const flat of [true, false])
    for (const width of [358, 1140]) {
      it(`fits all addresses and reverses ground projection at ${width}px, flat=${flat}`, () => {
        const frame = { flat, width, height: flat ? 313 : 600 };
        const points = all.map((d) => atAddress(d.key)!);
        const view = cameraView(fitPoints(points, frame, camera), frame);
        for (const p of points) {
          const { x, y, depth } = view.project(p);
          expect(depth > 0 && x > 0 && x < width && y > 0 && y < frame.height).toBe(true);
          const hit = view.ground(x, y);
          expect(hit.x).toBeCloseTo(p.x, 6);
          expect(hit.z).toBeCloseTo(p.z, 6);
        }
        const original = cameraView(camera, frame).ground(130, 100);
        const result = anchor({ ...camera, az: 20, dist: 4 }, frame, original, 156, 101);
        const target = cameraView(result, frame).project(original);
        expect(target.x).toBeCloseTo(156);
        expect(target.y).toBeCloseTo(101);
      });
    }
  it("takes the short arc and lands exactly on a camera target", () => {
    const start = { ...camera, az: 355 },
      finish = { ...camera, az: 5, x: 2 };
    expect(fly(start, finish, 0.5).az).toBe(360);
    expect(fly(start, finish, 1)).toEqual(finish);
  });
});
