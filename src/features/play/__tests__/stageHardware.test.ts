import { describe, expect, it } from "vitest";
import { interiorPropPoint } from "../courtyard/interiorPropArt";
import { PLACE_LOOKS } from "../courtyard/placeLook";
import { PROP_CANVAS, PROP_PIXELS_PER_METRE } from "../courtyard/sceneArtMetrics";
import { stageHardware, type Equipment } from "../courtyard/stageHardware";
import type { FurnitureKit } from "../courtyard/roomFurniture";

describe("power on the stage", () => {
  // The same footprint at the two orientations and each damage state.
  const trace = (kind: Equipment, rotation: 0 | 90, damaged: boolean, lit: boolean) => {
    const pieces: number[][] = [];
    const ink: string[] = [];
    const ctx = {
      fillStyle: "",
      strokeStyle: "",
      save() {},
      restore() {},
      beginPath() {},
      clip() {},
      rect() {},
      lineTo() {},
      arc() {},
      transform(...args: number[]) {
        pieces.push(args);
      },
      stroke() {
        ink.push(this.strokeStyle);
      },
      fillRect() {
        ink.push(this.fillStyle);
      },
    };
    stageHardware(
      {
        ctx: ctx as unknown as CanvasRenderingContext2D,
        rotation,
        point: (x, y, z = 0) => interiorPropPoint(x, y, (z * PROP_PIXELS_PER_METRE) / 50, rotation),
        poly: () => {},
        slab: () => {},
        wood: [],
        metal: [],
        seat: [],
      } satisfies FurnitureKit,
      kind,
      PLACE_LOOKS["d4"],
      damaged,
      lit,
    );
    return { pieces, ink };
  };
  it.each(["speaker", "dj", "server"] as const)(
    "keeps %s lights on their face and loses some with damage",
    (kind) => {
      for (const turn of [0, 90] as const) {
        const base = trace(kind, turn, false, false);
        const bright = trace(kind, turn, false, true);
        const dim = trace(kind, turn, true, true);
        expect(bright.ink.length).toBeGreaterThan(dim.ink.length);
        for (const face of bright.pieces) expect(base.pieces).toContainEqual(face);
        for (const [a, b, c, d, x, y] of base.pieces) {
          for (const s of [0, 1])
            for (const t of [0, 1]) {
              const u = x! + s * a! + t * c!,
                v = y! + s * b! + t * d!;
              expect(u >= 0 && u <= PROP_CANVAS.width && v >= 0 && v <= PROP_CANVAS.height).toBe(
                true,
              );
            }
        }
      }
    },
  );
});
