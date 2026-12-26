import { describe, expect, it } from "vitest";
import { DISTRICTS, positionKey, travelTrip } from "../geography";
import { getVehicle, vehicleTravelRule } from "../vehicles";
import { advanceClock } from "../clock";
import { clockDigits, confirmedLeg, nextTime, planRoute } from "../mapTravel";

const clock = { day: 4, minute: 20 * 60 + 30 };
const by = nextTime(clock, "21:00");
const start = { from: "heywood_docks", clock, by, ride: "cab" as const };
const bike = vehicleTravelRule(getVehicle("roadbike")!);

describe("an evening on the map", () => {
  it("keeps the times and bridges in the route that the game will actually bill", () => {
    const stops = [{ key: "d4" }];
    const cab = planRoute(start, stops);
    const walk = planRoute({ ...start, ride: "foot" }, stops);
    expect(cab.margin).toBe(12);
    expect(walk.margin).toBe(-12);
    expect(cab.legs[0]!.route!.spans).toEqual(["san_morro_bridge"]);
    expect(walk.minutes).toBe(42);
    expect(planRoute({ ...start, ride: "foot" }, [{ key: "s1" }]).minutes).toBeLessThan(
      planRoute(start, [{ key: "s1" }]).minutes,
    );
  });
  it("covers every venue from a precise point and preserves the requested travel mode", () => {
    const from = positionKey("heywood_docks", { x: 64, y: 42 });
    const destinations = DISTRICTS.flatMap((d) => d.locations);
    expect(destinations).toHaveLength(203);
    for (const ride of ["cab", "foot", "vehicle"] as const) {
      for (const { key } of destinations) {
        const mode = ride === "vehicle" ? bike : ride;
        const got = planRoute({ ...start, ride, from, vehicle: bike }, [{ key }]);
        const expected = travelTrip(from, key, mode);
        expect(got.legs[0]!.route).toEqual(expected.route);
        expect(got.arrival).toEqual(advanceClock(clock, expected.minutes));
        expect(confirmedLeg(got.legs[0]!.request, { from, clock, vehicle: bike })).toEqual({
          to: key,
          mode,
          minutes: expected.minutes,
        });
      }
    }
  });
  it("prices each leg from the preceding stop, with an uncharged allowance and a midnight rollover", () => {
    const late = { day: 4, minute: 23 * 60 + 50 };
    const plan = planRoute({ ...start, clock: late, by: nextTime(late, "00:45") }, [
      { key: "t2", stay: 20 },
      { key: "d4", stay: 45 },
    ]);
    const last = travelTrip("t2", "d4", "cab").minutes;
    expect(plan.legs[0]!.request.minutes).toBe(9);
    expect(plan.legs[1]!.request).toMatchObject({
      from: "t2",
      minutes: last,
      depart: { day: 5, minute: 19 },
    });
    expect(plan.travelMinutes).toBe(9 + last);
    expect(plan.minutes).toBe(29 + last);
    expect(plan.margin).toBe(26 - last);
    expect(clockDigits(advanceClock(late, 10))).toBe("00:00");
    expect(nextTime(late, "23:50")).toEqual(late);
    expect(nextTime(late, "24:00")).toBeNull();
    expect(nextTime(late, "10:60")).toBeNull();
    expect(planRoute(start, []).arrival).toEqual(clock);
  });
  it("rejects fake addresses, substituted prices and unavailable vehicles", () => {
    const trip = planRoute({ ...start, ride: "vehicle", vehicle: bike }, [{ key: "d4" }]).legs[0]!
      .request;
    expect(confirmedLeg(trip, start)).toBeNull();
    expect(
      confirmedLeg(trip, { ...start, vehicle: vehicleTravelRule(getVehicle("av_4")!) }),
    ).toBeNull();
    for (const altered of [
      { to: trip.from },
      { to: "invented" },
      { minutes: 0 },
      { from: "t10" },
      { depart: advanceClock(clock, 4) },
    ])
      expect(confirmedLeg({ ...trip, ...altered }, { ...start, vehicle: bike })).toBeNull();
    expect(() => planRoute(start, [{ key: "invented" }])).toThrow();
    expect(() => planRoute(start, [{ key: "d4", stay: -5 }])).toThrow();
    expect(() => planRoute({ ...start, ride: "vehicle" }, [{ key: "d4" }])).toThrow();
  });
});
