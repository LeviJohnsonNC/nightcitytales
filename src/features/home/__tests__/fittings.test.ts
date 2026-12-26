import { describe, expect, it } from "vitest";
import { HOME_PLANS, given, goodOf, moveIn, withGiven } from "@/engine/homeRoom";
import { Builder, STRIDE, type Mesh } from "../stage/build";
import { boxesOf, litterOf, parcels } from "../stage/litter";
import { modelOf } from "../stage/models";
import { benchPiece, WEAPON_SHAPES } from "../stage/models/guns";
import { shellOf } from "../stage/shell";
import { viewFrom, wallsSeen } from "../stage/view";
const page = { u: 0, v: 0, w: 1, h: 1 };
function points(mesh: Mesh) {
  const a = new Float32Array(mesh.data);
  return Array.from({ length: mesh.corners }, (_, i) => {
    const off = (i * STRIDE) / 4;
    return { x: a[off]!, y: a[off + 1]!, z: a[off + 2]! };
  });
}
const item = (good: string, arms: string[] = []) =>
  modelOf({ good, color: 0, second: 0, glow: 0, on: true, arms }, () => page).mesh;

describe("small fittings at home", () => {
  it("draws a square edged slat with exactly two triangles on each face", () => {
    const b = new Builder();
    b.box(0.1, 0.2, 1, 0.3, 0.4, 0.026, { color: "#fedcba" }, 0);
    const mesh = b.done(),
      p = points(mesh),
      data = new Int8Array(mesh.data);
    expect(mesh.index).toHaveLength(36);
    expect(mesh.corners).toBe(24);
    for (let i = 0; i < mesh.index.length; i += 3) {
      const [a, c, d] = Array.from(mesh.index.slice(i, i + 3), (j) => p[j]!);
      const off = mesh.index[i]! * STRIDE + 20;
      const x = (c!.y - a!.y) * (d!.z - a!.z) - (c!.z - a!.z) * (d!.y - a!.y);
      const y = (c!.z - a!.z) * (d!.x - a!.x) - (c!.x - a!.x) * (d!.z - a!.z);
      const z = (c!.x - a!.x) * (d!.y - a!.y) - (c!.y - a!.y) * (d!.x - a!.x);
      expect(x * data[off]! + y * data[off + 1]! + z * data[off + 2]!).toBeGreaterThan(0);
    }
  });
  it("keeps a visitor's present, an earned case and a moving carton distinct at the door", () => {
    const room = moveIn("container");
    const present = given({ ...room, boxes: [] }, goodOf("amp")!, "Ada");
    const earned = withGiven(present, [{ good: "r_tech", mark: { says: "Rank one." } }]);
    const carton = { ...earned.boxes[0]! };
    delete carton.mark;
    const pile = [carton, ...earned.boxes];
    expect(parcels(pile)).toEqual(["carton", "gift", "case"]);
    expect(parcels(pile.slice().reverse())).toEqual(["case", "gift", "carton"]);
    const last = parcels([...pile, ...pile, ...pile]);
    expect(last).toEqual(["carton", "gift", "case", "carton", "gift", "case"]);
    const mesh = boxesOf(last);
    const p = points(mesh);
    expect(p.every(({ x, y, z }) => Math.abs(x) < 1 && Math.abs(y) < 0.6 && z >= 0 && z < 1)).toBe(
      true,
    );
    expect(mesh.index.length / 3).toBeLessThan(4200);
    const front = (box: "gift" | "carton") => Math.min(...points(boxesOf([box])).map((p) => p.y));
    // The tied bow stands out from the face towards the viewer.
    expect(front("gift")).toBeLessThan(front("carton") - 0.021);
  });
  it("leaves the basin open to the drain", () => {
    const mesh = item("sink"),
      p = points(mesh);
    const inside = (p: { x: number; y: number; z: number }) =>
      Math.abs(p.x) < 0.14 && Math.abs(p.y) < 0.12 && p.z > 0.7 && p.z < 0.9;
    // No opaque horizontal face can span the middle of the bowl.
    for (let i = 0; i < mesh.index.length; i += 3) {
      const [a, b, c] = Array.from(mesh.index.slice(i, i + 3), (j) => p[j]!);
      if (a!.z !== b!.z || a!.z !== c!.z) continue;
      expect(inside({ x: (a!.x + b!.x + c!.x) / 3, y: (a!.y + b!.y + c!.y) / 3, z: a!.z })).toBe(
        false,
      );
    }
  });
  it("keeps the same footprint for each mess but varies a meal by its stable id", () => {
    const variants = [1, 2, 3].map((seed) => litterOf(1, seed));
    expect(new Set(variants.map((m) => m.corners)).size).toBe(3);
    for (const mesh of variants) {
      const p = points(mesh);
      expect(Math.max(...p.map((q) => Math.hypot(q.x, q.y)))).toBeLessThan(0.39);
      expect(Math.min(...p.map((q) => q.z))).toBeGreaterThanOrEqual(-0.002);
    }
  });
  it("shows a small gun the Tech owns or leaves an open chassis", () => {
    expect(benchPiece(["assault_rifle", "very_heavy_melee"])).toBeUndefined();
    expect(benchPiece(["assault_rifle", "heavy_pistol", "smg"])).toBe(
      WEAPON_SHAPES["heavy_pistol"],
    );
    expect(item("r_tech", []).corners).toBe(item("r_tech", ["assault_rifle"]).corners);
    expect(item("r_tech", ["heavy_pistol"]).corners).not.toBe(item("r_tech", []).corners);
  });
  it("stays within a static triangle budget around each cutaway", () => {
    for (const name of Object.keys(HOME_PLANS)) {
      for (const turn of [0, 1, 2, 3]) {
        const walls = wallsSeen(viewFrom((turn * Math.PI) / 2));
        const parts = shellOf({ plan: name }, walls, page, true);
        const count = parts.reduce((n, part) => n + part.mesh.index.length / 3, 0);
        expect(count, name).toBeLessThan(16000);
        // Indoor partitions borrow the wall paint below knee height.
        expect(
          parts.every(
            ({ paint, mesh }) =>
              !paint ||
              paint === "floor" ||
              walls.has(paint) ||
              points(mesh).every((p) => p.z < 0.43),
          ),
        ).toBe(true);
      }
    }
  });
});
