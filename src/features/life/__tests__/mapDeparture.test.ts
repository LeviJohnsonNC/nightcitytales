import { beforeEach, describe, expect, it, vi } from "vitest";
import { planRoute, type Ride } from "@/engine/mapTravel";
import { liveVehicleRule } from "@/features/play/roleAbilityModel";
import { freshDb } from "./lifeTurnHarness";
import { departInLife } from "../mapDeparture";
import { goToTheJob } from "../lifeOps";
import { storyOf } from "@/engine/stories";
import type { LifeJob } from "../lifeJob";

let db = freshDb();
vi.mock("@/lib/backend", async () => (await import("./lifeTurnHarness")).fakeBackend(() => db));
vi.mock("@/lib/backend/life", async () =>
  (await import("./lifeTurnHarness")).fakeBackend(() => db),
);
vi.mock("@/lib/backend/campaigns", async () =>
  (await import("./lifeTurnHarness")).fakeBackend(() => db),
);
vi.mock("../lifeOps", () => ({ goToTheJob: vi.fn() }));
vi.mock("../lifeJob", () => ({
  onTheJob: ({ job }: { job: LifeJob | null }) =>
    job ? { here: false, now: { inHand: false } } : null,
}));

function preview(ride: Ride) {
  const { campaign, character, vitals, events } = structuredClone(db);
  const vehicle = liveVehicleRule(campaign, character);
  const trip = planRoute({ from: campaign.location_key!, clock: campaign, ride, vehicle }, [
    { key: "d4", stay: 45 },
    { key: "t10" },
  ]);
  return {
    bundle: { campaign, character, vitals, events, job: null, story: null },
    request: trip.legs[0]!.request,
    vehicle,
  };
}
function nomad() {
  db.character.character.role = "nomad";
  db.character.roleAbility = { ...db.character.roleAbility!, rank: 7, ability_id: "moto" };
}
beforeEach(() => {
  db = freshDb({ location: "heywood_docks" });
  vi.clearAllMocks();
});

describe("travel from the city map", () => {
  it.each(["cab", "foot", "vehicle"] as const)(
    "commits just the first leg %s even with a vehicle",
    async (ride) => {
      nomad();
      const { bundle, request, vehicle } = preview(ride);
      expect(vehicle).toBeTruthy();
      await departInLife(bundle, request);
      expect(db.campaign.minute).toBe(bundle.campaign.minute + request.minutes);
      expect(db.campaign.location_key).toBe("d4");
      expect(db.campaign.known_places).toEqual(["d4"]);
      expect(db.events).toHaveLength(1);
      expect(db.events[0]).toMatchObject({
        type: "travelled",
        data: {
          from: "heywood_docks",
          to: "d4",
          minutes: request.minutes,
          mode: ride === "cab" ? "by cab" : ride === "foot" ? "on foot" : vehicle!.label,
        },
      });
      expect(goToTheJob).not.toHaveBeenCalled();
    },
  );
  it("still routes an arrival through the job card with the chosen mode", async () => {
    const { bundle, request } = preview("foot");
    const job = { file: { placeKey: "d4" } } as LifeJob;
    await departInLife({ ...bundle, job }, request);
    expect(goToTheJob).toHaveBeenCalledWith(
      expect.objectContaining({ to: "d4", mode: "foot", minutes: 42 }),
    );
    expect(db.events).toHaveLength(0);
  });
  it("arrives with a scene wherever a story has something for them", async () => {
    const { bundle } = preview("cab");
    const story = storyOf("story-staying-vigilant")!;
    db.campaign.phase = "job";
    db.campaign.current_mission_id = story.id;
    const moves = [{ missionId: story.id, day: db.campaign.day }];
    const start = { id: "s", seq: 1, type: "mission_started" } as (typeof db.events)[number];
    db.events.push(start);
    bundle.events.push(start);
    const on = {
      ...bundle,
      campaign: { ...bundle.campaign, ...db.campaign },
      story: { story, mission: { id: story.id }, seq: 1, moves },
    };
    await departInLife(on as Parameters<typeof departInLife>[0], "b1");
    expect(goToTheJob).toHaveBeenCalledWith(expect.objectContaining({ to: "b1" }));
    expect(db.events).toEqual([start]);
    const leave = () => departInLife(on as Parameters<typeof departInLife>[0], "d4");
    const trips = await Promise.allSettled([leave(), leave()]);
    expect(trips.filter((t) => t.status === "fulfilled")).toHaveLength(1);
    expect(db.events).toEqual([
      start,
      expect.objectContaining({
        type: "travelled",
        data: expect.objectContaining({
          from: "heywood_docks",
          to: "d4",
          minutes: 18,
          jobTrip: expect.any(String),
        }),
      }),
    ]);
    expect(db.campaign).toMatchObject({
      location_key: "d4",
      known_places: ["d4"],
      minute: bundle.campaign.minute + 18,
    });
  });
  it("refuses a stale route without overwriting a newer turn", async () => {
    const { bundle, request } = preview("cab");
    db.campaign.minute++;
    await expect(departInLife(bundle, request)).rejects.toThrow("trip changed");
    db.campaign.minute--;
    db.events.push({ id: "a new check" } as (typeof db.events)[number]);
    await expect(departInLife(bundle, request)).rejects.toThrow("trip changed");
    expect(db.campaign.location_key).toBe("heywood_docks");
    expect(db.events).toHaveLength(1);
  });
  it("does not fall back to a cab after losing the vehicle", async () => {
    nomad();
    const { bundle, request } = preview("vehicle");
    db.campaign.role_state = { moto: { vehicleId: "av_4" } };
    await expect(departInLife(bundle, request)).rejects.toThrow("trip changed");
    expect(db.events).toHaveLength(0);
  });
  it("rejects an old job shortcut after the next turn arrived", async () => {
    const { bundle } = preview("cab");
    db.events.push({ id: "another decision" } as (typeof db.events)[number]);
    await expect(
      departInLife({ ...bundle, job: { file: { placeKey: "d4" } } as LifeJob }, "d4"),
    ).rejects.toThrow("trip changed");
    expect(goToTheJob).not.toHaveBeenCalled();
    expect(db.campaign.location_key).toBe("heywood_docks");
  });
  it("keeps existing one-tap travel on the live clock", async () => {
    const { bundle } = preview("cab");
    db.campaign.minute += 25;
    await departInLife(bundle, "d4");
    expect(db.campaign.minute).toBe(bundle.campaign.minute + 25 + 18);
  });
});
