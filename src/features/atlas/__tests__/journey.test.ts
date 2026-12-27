import { describe, it, expect, vi, afterEach } from "vitest";
import { DISTRICTS, positionKey } from "@/engine/geography";
import { planRoute } from "@/engine/mapTravel";
import { getVehicle, vehicleTravelRule } from "@/engine/vehicles";
import { along, confirmedJourney, journeyShot, REVEAL_MS } from "../journey";
import { readMapSettings } from "../mapSettings";
import { atAddress, cameraView, MAP_WIDTH } from "../scene/camera";
import { frameTarget } from "../scene/framing";
import { MAP_PICTURE } from "../mapWarp";
import { traceRoute } from "../itinerary";

const start = { from: "heywood_docks", clock: { day: 3, minute: 1430 }, ride: "cab" as const };
const frame = { width: 390, height: 844, flat: false };

describe("presentation of a single saved map trip", () => {
  it("respects a crossing, the first receipt and midnight, ignoring later stops and pauses", () => {
    const plan = planRoute(start, [{ key: "d4", stay: 25 }, { key: "g6" }]);
    const leg = plan.legs[0]!;
    const trip = confirmedJourney(leg, 460)!;
    expect(trip.leg.arrival).toEqual({ day: 4, minute: 8 });
    const { points, spans } = traceRoute({ legs: [leg] });
    expect(trip.path.map(({ x, z }) => ({ x, z }))).toEqual(points);
    const bridge = trip.path.find((p) => p.crossing)!;
    expect(bridge.crossing).toEqual(spans[0]!.name);
    expect(along(trip, bridge.at / trip.total)).toMatchObject(spans[0]!.point);
    expect(journeyShot(trip, frame, 10).point).toMatchObject(atAddress(start.from)!);
    expect(journeyShot(trip, frame, 460 + trip.duration - REVEAL_MS).arrived).toBe(true);
    const end = journeyShot(trip, frame, 460 + trip.duration * 2);
    expect(end.point.x).toBeCloseTo(atAddress("d4")!.x, 8);
    expect(end.point.z).toBeCloseTo(atAddress("d4")!.z, 8);
    expect(end.camera.el).toBe(23);
  });
  it("reframes the destination without changing the signed landmark's perspective", () => {
    const leg = planRoute(start, [{ key: "d4" }]).legs[0]!;
    const trip = confirmedJourney(leg, 0)!;
    const wide = { width: 1360, height: 800, flat: false };
    const end = journeyShot(trip, wide, trip.duration);
    const centre = cameraView(end.camera, wide, end.shift);
    expect(centre.project(end.camera, end.camera.y).x).toBeCloseTo(wide.width * 0.265);
    const pixel = centre.project(atAddress("d4")!);
    expect(centre.ground(pixel.x, pixel.y).z).toBeCloseTo(atAddress("d4")!.z);
    expect(journeyShot(trip, frame, trip.duration).shift).toBeCloseTo(0);
    expect(journeyShot(trip, wide, trip.duration, false).shift).toBeCloseTo(0);
  });
  it("retains precise origins, the real vehicle and same-district paths", () => {
    const from = positionKey("d4", { x: 250, y: 350 });
    const leg = planRoute(
      { ...start, from, ride: "vehicle", vehicle: vehicleTravelRule(getVehicle("roadbike")!) },
      [{ key: "d2" }],
    ).legs[0]!;
    const trip = confirmedJourney(leg, 10)!;
    expect(trip.path[0]).toMatchObject(atAddress(from)!);
    expect(trip.leg.request.mode).toEqual(leg.request.mode);
    expect(trip.path).toHaveLength(2);
  });
  it("keeps the print legible in large flat views during a flight and on landing", () => {
    const f = { width: 1440, height: 900, flat: true };
    const trip = confirmedJourney(planRoute(start, [{ key: "t10" }]).legs[0]!, 0)!;
    const place = frameTarget({ kind: "place", key: "t10" }, f, start.from);
    const poses = [
      place,
      frameTarget({ kind: "here" }, f, start.from),
      ...Array.from(
        { length: 25 },
        (_, i) => journeyShot(trip, f, (i * trip.duration) / 24).camera,
      ),
    ];
    for (const pose of poses) {
      const view = cameraView(pose, f);
      const left = view.project({ x: -MAP_WIDTH / 2, z: 0 });
      const right = view.project({ x: MAP_WIDTH / 2, z: 0 });
      expect((right.x - left.x) / MAP_PICTURE.width).toBeLessThanOrEqual(3.251);
    }
    expect(cameraView(place, f).project(atAddress("t10")!)).toMatchObject({ x: 720, y: 450 });
    expect(cameraView({ ...place, dist: 1 }, f).dist).toBe(1);
  });
  it("does not play a nonexistent or stationary segment", () => {
    const leg = planRoute(start, [{ key: "d4" }]).legs[0]!;
    for (const patch of [{ minutes: 0 }, { from: "missing-key" }, { to: "missing-key" }])
      expect(confirmedJourney({ ...leg, request: { ...leg.request, ...patch } }, 2)).toBeNull();
  });
  it("keeps the cursor in the viewport on all destinations in portrait, landscape and 2D", () => {
    const bad: string[] = [];
    for (const district of DISTRICTS) {
      for (const { key } of [district, ...district.locations]) {
        const from = district.key === start.from ? "d4" : start.from;
        const leg = planRoute({ ...start, from, ride: "foot" }, [{ key }]).legs[0]!;
        const trip = confirmedJourney(leg, 0);
        if (!trip) {
          if (leg.request.minutes) bad.push(key);
          continue;
        }
        for (const f of [
          frame,
          { ...frame, flat: true },
          { width: 1280, height: 600, flat: false },
        ]) {
          let last = 0;
          for (let n = 0; n <= 24; n++) {
            const shot = journeyShot(trip, f, (n * (trip.duration - REVEAL_MS)) / 24);
            const { x, y, depth } = cameraView(shot.camera, f).project(shot.point, 0.34);
            if (!(
              depth > 0 &&
              x > 0 &&
              x < f.width &&
              y > 0 &&
              y < f.height &&
              shot.progress >= last
            ))
              bad.push(key + " at " + n);
            last = shot.progress;
          }
        }
      }
    }
    expect([...new Set(bad)].slice(0, 10)).toEqual([]);
  });
});

describe("private map preferences", () => {
  afterEach(() => vi.unstubAllGlobals());
  it("never opts a player into sound on malformed or denied storage", () => {
    for (const getItem of [
      () => {
        throw Error("denied");
      },
      () => "{",
      () => JSON.stringify({ volume: 120, sound: "true", quality: "max" }),
    ]) {
      vi.stubGlobal("localStorage", { getItem });
      expect(readMapSettings()).toEqual({
        sound: false,
        volume: 32,
        travel: true,
        quality: "auto",
        flat: false,
      });
    }
  });
  it("can remember an explicit lightweight, instant map without campaign writes", () => {
    const value = { sound: true, volume: 12, travel: false, quality: "saver", flat: true };
    vi.stubGlobal("localStorage", { getItem: () => JSON.stringify(value) });
    expect(readMapSettings()).toEqual(value);
  });
});
