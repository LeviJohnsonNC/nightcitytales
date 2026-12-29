import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { dot, unit } from "@/features/play/people/frames";
import { CAST } from "@/features/skirmish/skirmishCast";
import { design } from "../models/design";
import { readModel } from "../models/format";
import { castsFringe, fringeOf, SECTORS } from "../models/fringe";
import { needsCombatShader } from "../models/library";
import { boardFile, detailFile } from "../models/packs";
import { PANEL_COUNT, reflectors, writePanels } from "../models/reflectedLight";

const camera = {
  key: unit([0.7, -0.58, 0.34]),
  right: [-1, 0, 0],
  to: [0, 1, 0],
  up: [0, 0, 1],
} as const;
const rim = [
  [1.58, 0.045, 0.65],
  [0.16, 1.3, 1.5],
] as const;
describe("light reflected onto one person", () => {
  it("brings a reverse key forward on the same side, with a distinct half vector for highlights", () => {
    for (const sign of [-1, 1]) {
      const key = unit([sign * 0.8, -0.6, 0.08]);
      const { soft, half } = reflectors({ ...camera, key }, rim);
      expect(soft[0] * sign).toBeGreaterThan(0);
      expect(dot(soft, camera.to)).toBeGreaterThan(0);
      expect(dot(half, half)).toBeCloseTo(1);
      expect(dot(half, camera.to)).toBeGreaterThan(dot(soft, camera.to));
    }
  });
  it("keeps the two rims in ambient or neutral light and follows a saturated lamp without losing the dye", () => {
    for (const value of [0, 0.8]) {
      const neutral = reflectors(camera, rim, { way: camera.up, color: [value, value, value] });
      expect(neutral.left).toEqual(rim[0]);
      expect(neutral.side).toEqual(rim[1]);
      expect(neutral.spill).toBe(0);
      expect(neutral.lamp.every(Number.isFinite)).toBe(true);
    }
    const blue = reflectors(camera, rim, { way: camera.up, color: [0.35, 0.48, 1.25] });
    expect(blue.lamp[0]).toBeCloseTo(0.35 / 1.25);
    expect(blue.lamp[2]).toBe(1);
    expect(blue.left[2]).toBeGreaterThan(rim[0][2]);
    expect(blue.left[0]).toBeGreaterThan(blue.side[0]);
    expect(blue.ceiling[2]).toBeGreaterThan(blue.ceiling[0]);
  });
  it("replaces every reflection on a reused stage when the next sitter has no lamp", () => {
    const drawer = new Float32Array(PANEL_COUNT * 3).fill(Number.NaN);
    const flash = reflectors(camera, rim, { color: [0.02, 0.45, 1.25], way: camera.right });
    writePanels(drawer, flash);
    expect(drawer.every(Number.isFinite)).toBe(true);
    expect(drawer[19]).toBe(1);
    const still = reflectors(camera, rim);
    writePanels(drawer, still);
    const fresh = new Float32Array(drawer.length).fill(Number.NaN);
    writePanels(fresh, still);
    expect(drawer).toEqual(fresh);
    expect(Array.from(drawer.subarray(0, 3))).toEqual([0, 0, 0]);
    expect(drawer[19]).toBe(0);
    for (const rig of [flash, still]) {
      expect(dot(rig.overhead, rig.overhead)).toBeCloseTo(1);
      expect(dot(rig.glancing, rig.glancing)).toBeCloseTo(1);
      expect(dot(rig.glancing, camera.right)).toBeGreaterThan(dot(rig.half, camera.right));
    }
  });
  it("eases in the extra fill as the camera looks down from above", () => {
    const amount = (z: number) => reflectors({ ...camera, to: unit([0, 1, z]) }, rim).elevation;
    expect(amount(0)).toBe(0);
    expect(amount(0.4)).toBeGreaterThan(amount(0));
    expect(amount(0.4)).toBeLessThan(amount(1));
    expect(amount(1)).toBe(1);
  });
});

it("preserves the hunter visor mask in a portrait and the wound mask in a fight", () => {
  const sitter = new Set(["fitted-kaia", "detail"]);
  expect(needsCombatShader("portrait", sitter)).toBe(false);
  expect(needsCombatShader("room", sitter)).toBe(false);
  expect(needsCombatShader("brief", sitter)).toBe(true);
  expect(needsCombatShader("board", sitter)).toBe(true);
  const hunter = CAST.magpie.thing!;
  expect(needsCombatShader("portrait", new Set([detailFile(hunter)]))).toBe(true);
});

function trace(name: string, file: (name: string) => string) {
  const packed = readFileSync("public/images/people/models/" + file(name) + ".bin");
  const model = readModel(new Uint8Array(gunzipSync(packed)).buffer);
  const piece = model.pieces.find((p) => p.name === name)!;
  return fringeOf(model, piece);
}
describe("shadows from the worn cut", () => {
  it("uses fitted and layered pieces, clearing the previous silhouette on bald or covered heads", () => {
    expect(design(CAST.netrunner.look).hairPieces).toEqual(
      expect.arrayContaining(["hair-undercut", "fitted-nia-fringe"]),
    );
    expect(design(CAST.exec.look).hairPieces).toEqual(["fitted-ren-hair-bun"]);
    expect(design(CAST.solo.look).hairPieces).toEqual(["vex"]);
    expect(design(CAST.deacon.look).hairPieces).toEqual([]);
    expect(design(CAST.mercy.look).hairPieces).toEqual([]);
    for (const name of ["hair-buzz", "fitted-ada-base", "fitted-ren-beard-full", "hat-long"])
      expect(castsFringe(name)).toBe(false);
  });
  it.each([detailFile, boardFile])(
    "follows a side part and leaves the eyes clear under a tied cut in %s",
    (file) => {
      const bob = trace("hair-bob", file);
      const bun = trace("hair-bun", file);
      expect(bob).toHaveLength(SECTORS);
      expect(bob.every(Number.isFinite)).toBe(true);
      expect(bob[2]!).toBeLessThan(bob[SECTORS - 2]! - 25);
      expect(bun[0]).toBeGreaterThan(45);
      // The loose curl at the temple cannot create a dark wedge down
      // to the cheek just because it dips below the overhanging bank.
      expect(bun[3]).toBeGreaterThan(20);
      expect(bun[SECTORS - 3]!).toBeGreaterThan(20);
      expect(bob[SECTORS / 4]!).toBeLessThan(bun[SECTORS / 4]! - 30);
    },
  );
});
