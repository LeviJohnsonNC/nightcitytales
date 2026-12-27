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
    const pins = mapPins(entries, "s1", ["g6"], trace, undefined, new Map([["t10", 6]]), v, frame);
    expect(pins.map((p) => p.key)).toEqual(["s1", "g6", "t10"]);
    expect(plot(pins, v, frame, false).map((p) => p.key)).toEqual(["s1", "g6"]);
  });
  it.each([
    [490, 306],
    [471, 291],
  ])("keeps North Heywood clear of a landscape phone's zoom control (%i × %i)", (width, height) => {
    const screen = { width, height, flat: false };
    const here = "heywood_docks";
    const view = cameraView(frameTarget({ kind: "skyline" }, screen, here), screen);
    const pins = mapPins(entries, here, [], trace, undefined, null, view, screen);
    const marker = plot(pins, view, screen, true).find((p) => p.key === "north_heywood")!;
    expect(marker.x + 16).toBeLessThan(width - 47);
    expect(marker.x - marker.dx).toBeCloseTo(view.project(marker.point).x);
  });
  it("gives the shortest filtered trips priority and exposes their real quote", () => {
    const times = new Map([
      ["s1", 7],
      ["g6", 10],
      ["t10", 17],
    ]);
    const points = Array.from(times.keys(), (key) => entries.get(key)!.point);
    const v = cameraView(frameTarget({ kind: "matches", points }, frame, "s4"), frame);
    const pins = mapPins(entries, "s4", [], trace, undefined, times, v, frame);
    expect(pins.slice(1).map((p) => [p.key, p.minutes])).toEqual([...times]);
    const single = cameraView(
      frameTarget({ kind: "matches", points: [points[1]!] }, frame, "s4"),
      frame,
    );
    const hit = plot(pins, single, frame, true).find((p) => p.key === "g6");
    expect(hit).toMatchObject({ x: 410, y: 310, text: true });
  });
  it("quotes a suggested detour once and numbers the existing stop after it", () => {
    const v = cameraView(frameTarget({ kind: "city" }, frame, "s1"), frame);
    const pins = mapPins(
      entries,
      "s1",
      ["t10", "d4"],
      { ...trace, suggestion: "t10" },
      undefined,
      new Map([["t10", 38]]),
      v,
      frame,
    );
    expect(pins.filter((p) => p.key === "t10")).toMatchObject([{ minutes: 38 }]);
    expect(pins.filter((p) => p.kind === "stop")).toMatchObject([{ key: "d4", number: 2 }]);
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
    const leg = [
      { x: 0, z: 0 },
      { x: 0, z: 5 },
    ];
    const cursor = v.project(leg[0]!, 0.34);
    const path = routePath(leg, v, 0.34);
    expect(path).toMatch(/^M410,\d+ L410,\d+$/);
    expect(path.startsWith("M410," + Math.round(cursor.y) + " ")).toBe(true);
    expect(path).not.toEqual(routePath(leg, v));
  });
});
