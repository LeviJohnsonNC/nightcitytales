import { describe, expect, it } from "vitest";
import { DISTRICTS, getLandmark, travelTrip } from "@/engine/geography";
import { advanceClock } from "@/engine/clock";
import { CLINIC_PLACE } from "@/engine/neighborhood";
import { startingState } from "@/engine/placeState";
import { shopsAt } from "@/engine/vendors";
import { planRoute, type RouteStart } from "@/engine/mapTravel";
import { directory, directoryTimes, searchDirectory, suggest, type Need } from "../directory";
import { withAddress, EMPTY_PICKER, quoteAddress, remainingStops, traceRoute } from "../itinerary";
import { atAddress, modelPoint } from "../scene/camera";

const index = directory({ practice: ["a14"], home: "g6", knownPlaces: ["a13"] });
const entries = [...index.values()];
const start: RouteStart = { from: "s1", clock: { day: 4, minute: 23 * 60 + 49 }, ride: "cab" };
const find = (query: string, need: Need | null = null) => searchDirectory(entries, { query, need });

describe("Night City directory", () => {
  it("indexes every address without conflating names shared by different districts", () => {
    const every = DISTRICTS.flatMap((d) => [d, ...d.locations]);
    expect(entries).toHaveLength(every.length);
    for (const p of every) expect(index.get(p.key)?.name).toBe(p.name);
    expect(new Set(find("Forlorn Hope").map((m) => m.district.key)).size).toBe(2);
    expect(find("TORRELL and Chiang's")[0]?.key).toBe("a13");
    expect(find("club atlantis")[0]?.key).toBe("g6");
    expect(find("T10")[0]?.name).toBe("Xanadu");
    expect(index.get("a13")?.known).toBe(true);
    expect(index.get("little_europe")?.known).toBe(true);
  });
  it("offers service leads without claiming a shop has inventory or every doc installs chrome", () => {
    const ammo = find("", "ammo");
    expect(ammo.length).toBeGreaterThan(0);
    expect(ammo.every((e) => shopsAt(e.key).some((v) => v.deals.includes("ammunition")))).toBe(
      true,
    );
    expect(find("armor repair").map((e) => e.key)).toEqual(["a13"]);
    expect(find("entertainment").map((e) => e.key)).toEqual(
      expect.arrayContaining(["d4", "g6", "t10"]),
    );
    expect(find("my home", "lodging")[0]?.key).toBe("g6");
    expect(find("accommodation").length).toBeGreaterThan(0);
    expect(
      find("cyberware")
        .filter((e) => e.practice)
        .map((e) => e.key),
    ).toEqual(["a14"]);
    expect(find("Stackside Clinic")).toHaveLength(0);
    expect(directory({ clinicOpen: true }).get(CLINIC_PLACE)?.clinic).toBe(true);
  });
  it("respects closures in a service filter but still allows inspecting the address", () => {
    const shut = directory({ states: { a13: { ...startingState("a13"), flags: ["shut"] } } });
    const here = [shut.get("a13")!];
    expect(searchDirectory(here, { query: "", need: "armor" })).toHaveLength(0);
    expect(searchDirectory(here, { query: "Torrell", need: null })).toHaveLength(1);
  });
  it("shows precisely the budgeted addresses for this departure and mode", () => {
    for (const ride of ["cab", "foot", "vehicle"] as const) {
      const vehicle = { label: "by demo bike", readyMinutes: 1, kmh: 160, spanMinutes: 1 };
      const by = advanceClock(start.clock, 16);
      const matches = directoryTimes(index, { ...start, ride, vehicle, by }, EMPTY_PICKER);
      const within = entries.filter(
        (e) =>
          e.key === "heywood_docks" ||
          travelTrip(start.from, e.key, ride === "vehicle" ? vehicle : ride).minutes <= 16,
      );
      expect(new Set(matches.map((m) => m.entry.key))).toEqual(new Set(within.map((e) => e.key)));
      const single = matches.filter((m) => m.entry.key === "t10");
      if (single.length) expect(suggest(single, start.from, () => 0)?.key).toBe("t10");
      expect(
        suggest(
          matches.filter((m) => m.entry.isDistrict),
          start.from,
        ),
      ).toBeUndefined();
    }
  });
});

describe("route preview", () => {
  it("calculates both sides of a detour with an allowance before an overnight deadline", () => {
    const picker = { stops: [{ key: "g6" }], insert: 0, stay: 20 };
    const route = withAddress(start.from, picker, "t10")!;
    expect(route).toEqual([{ key: "t10", stay: 20 }, { key: "g6" }]);
    const trip = planRoute(start, route);
    const by = advanceClock(start.clock, trip.minutes);
    expect(by.day).toBe(5);
    expect(quoteAddress({ ...start, by }, picker, "t10")?.margin).toBe(0);
    const matches = (slack: number) =>
      directoryTimes(
        index,
        { ...start, by: advanceClock(start.clock, trip.minutes + slack) },
        picker,
      );
    expect(matches(0).some((m) => m.entry.key === "t10")).toBe(true);
    expect(matches(-1).some((m) => m.entry.key === "t10")).toBe(false);
    expect(withAddress(start.from, picker, "g6")).toBeNull();
    expect(withAddress(start.from, picker, start.from)).toBeNull();
    expect(picker.stops).toEqual([{ key: "g6" }]);
  });
  it("handles inspecting an existing stop, changing the end, returning and removing a visit", () => {
    const stops = [{ key: "g6", stay: 10 }, { key: "d4" }];
    const picker = { ...EMPTY_PICKER, stops };
    expect(withAddress(start.from, picker, "g6")).toBe(stops);
    expect(withAddress(start.from, picker, "t10")?.map((s) => s.key)).toEqual(["g6", "t10"]);
    const outAndBack = withAddress(start.from, { ...picker, insert: 2 }, start.from)!;
    expect(outAndBack.map((s) => s.key)).toEqual(["g6", "d4", "s1"]);
    expect(remainingStops(start.from, [outAndBack[2]!])).toEqual([]);
    expect(remainingStops("a13", [{ key: "g6" }, { key: "g6" }, { key: "d4" }])).toEqual([
      { key: "g6" },
      { key: "d4" },
    ]);
  });
  it("preserves all crossing names, bridge centres and actual endpoints", () => {
    const route = planRoute({ ...start, from: "little_europe" }, [
      { key: "norcal_military_base" },
      { key: "s1" },
    ]);
    const spans = route.legs.flatMap((leg) => leg.route!.spans.map((k) => getLandmark(k)!));
    const trace = traceRoute(route);
    expect(spans.length).toBeGreaterThan(0);
    expect(trace.spans).toEqual(spans.map((s) => ({ name: s.name, point: modelPoint(s.map) })));
    expect(trace.points[0]).toEqual(atAddress("little_europe"));
    expect(trace.points.at(-1)).toEqual(atAddress("s1"));
  });
});
