import { describe, it, expect } from "vitest";
import { directory } from "../directory";
import { mapPins, plot, routePath } from "../mapPins";
import { cameraView } from "../scene/camera";
import { frameTarget } from "../scene/framing";

const entries = directory({
  clinicOpen: true,
  signals: [
    {
      placeKey: "d4",
      placeName: "Totentanz",
      kind: "meeting",
      label: "Rooftop meeting",
      icon: "+",
      districtKey: "the_hot_zone",
      source: "test",
    },
  ],
});
const frame = { width: 820, height: 620, flat: false };
const trace = { points: [], spans: [] };
describe("map pins", () => {
  it("prioritizes the clinic and the earned signal once each", () => {
    const v = cameraView(frameTarget({ kind: "city" }, frame, "s1"), frame);
    const pins = mapPins(entries, "s1", [], trace, undefined, null, v, frame);
    expect(pins.filter((p) => p.kind === "clinic").map((p) => p.label)).toEqual([
      "Stackside Clinic",
    ]);
    expect(pins.filter((p) => p.kind === "signal").map((p) => p.label)).toEqual([
      "Rooftop meeting",
    ]);
  });
  it("filters the map without dropping the current position or the planned stop", () => {
    const v = cameraView(frameTarget({ kind: "city" }, frame, "s1"), frame);
    const pins = mapPins(entries, "s1", ["g6"], trace, undefined, new Set(["t10"]), v, frame);
    expect(pins.map((p) => p.key)).toEqual(["s1", "g6", "t10"]);
    expect(plot(pins, v, frame, false).map((p) => p.key)).toEqual(["s1", "g6"]);
  });
  it("keeps route guides finite while passing the near plane", () => {
    const v = cameraView(
      { ...frameTarget({ kind: "city" }, frame, "s1"), x: 0, z: 0, el: 21, dist: 1 },
      frame,
    );
    expect(
      routePath(
        [
          { x: 2, z: 5 },
          { x: 0, z: 6 },
        ],
        v,
      ),
    ).toBe("");
    expect(
      routePath(
        [
          { x: 0, z: 0 },
          { x: 0, z: 5 },
        ],
        v,
      ),
    ).toMatch(/^M410,310 L410,\d+$/);
  });
});
