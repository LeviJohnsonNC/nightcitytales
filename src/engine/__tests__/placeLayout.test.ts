import { describe, expect, it } from "vitest";
import gameplay from "@/data/atlas/places.gameplay.json";
import layouts from "@/data/atlas/place-layouts.json";
import {
  ARENA_KEYS,
  arenaForPlace,
  blockedTiles,
  composeAdventureScene,
  placeRooms,
  placeScene,
  reachableTiles,
  roomAt,
  roomNames,
  tileOf,
} from "@/engine";
import { PLACES_WITH_ROOMS } from "../placeLayout";
import { ROOM_PLANS, roomPlanForArena } from "../roomPlans";
import { composeRoomPlan } from "../sceneComposer";
import { readBattlefieldSnapshot } from "../battlefieldSnapshot";

const PLACES = Object.keys(gameplay.places);

describe("ordinary floor plans", () => {
  it.each(ROOM_PLANS)(
    "a %s composes, saves and leaves nowhere cut off, whatever the seed",
    (key) => {
      for (const seed of [0, 1, 2, 3, 7, 41, 999, 123456, 4294967295]) {
        const { layout, actors } = composeRoomPlan(key, seed);
        expect(readBattlefieldSnapshot(JSON.parse(JSON.stringify(layout)))).toEqual(layout);
        const { arena } = layout;
        const reached = reachableTiles({
          arena,
          cover: {},
          from: tileOf(arena, arena.playerStart),
          allowance: 1000,
        });
        const tiles = (arena.extent.width / 2) * (arena.extent.height / 2);
        expect(reached.size + blockedTiles(arena, {}).size).toBe(tiles);
        // A street door and a way out the back. An engine bay has doors of its own besides.
        const out = arena.environment!.interior!.connections.filter((c) => c.to === "outside");
        expect(
          out
            .map((c) => c.from)
            .filter((id) => id !== "bay")
            .sort(),
        ).toEqual(["reception", "service"]);
        // Every room has something in it, and everybody stands somewhere.
        expect(arena.environment!.clusters.length).toBeGreaterThan(2);
        expect(actors.length).toBeGreaterThan(0);
      }
    },
  );

  it("puts nowhere to dance in a bar", () => {
    for (let seed = 0; seed < 30; seed++) {
      const { zones } = composeRoomPlan("bar", seed).layout.arena.environment!;
      expect(zones.some((z) => z.kind === "dance" || z.kind === "performance")).toBe(false);
      expect(zones.some((z) => z.id === "bar")).toBe(true);
    }
  });
});

describe("the inside of a place", () => {
  it("has a map for everywhere in the city, and the same one every time", () => {
    for (const key of PLACES) {
      const scene = placeScene(key);
      expect(scene.layout.arena.environment, key).toBeTruthy();
      expect(placeScene(key), key).toEqual(scene);
    }
  }, 20_000);

  it("hands out copies, so nobody can rearrange a place for the next visit", () => {
    placeScene("b1").layout.arena.cover!.length = 0;
    expect(placeScene("b1").layout.arena.cover!.length).toBeGreaterThan(0);
  });

  it("names a ground that exists for every place", () => {
    for (const key of PLACES) {
      const arena = arenaForPlace(key);
      const known =
        ARENA_KEYS.includes(arena) ||
        roomPlanForArena(arena) !== undefined ||
        ["club_interior", "office_interior", "residential"].includes(arena);
      expect(known, `${key} is on ${arena}`).toBe(true);
    }
    for (const key of [...Object.keys(layouts.ground), ...layouts.told])
      expect(PLACES, `${key} is not a place`).toContain(key);
  });

  it("only tells the rooms of places whose plan has names for all of them", () => {
    for (const key of PLACES_WITH_ROOMS) {
      const rooms = placeRooms(key)!;
      const names = roomNames(key);
      const spaces = placeScene(key).layout.arena.environment!.zones.filter(
        (z) => !["aisle", "doorway"].includes(z.kind),
      );
      for (const space of spaces) expect(names[space.id], `${key} ${space.id}`).toBeTruthy();
      expect(rooms.length, key).toBeGreaterThan(1);
      expect(JSON.stringify(rooms), key).not.toContain("undefined");
      expect(rooms.filter((r) => /street door/.test(r.description))).toHaveLength(1);
      expect(rooms.filter((r) => /back door/.test(r.description))).toHaveLength(1);
      // Words for a narrator: nothing in it is a number.
      expect(JSON.stringify(rooms)).not.toMatch(/\d/);
    }
  });

  it("describes everything it puts in a place it tells", () => {
    const things = layouts.things as Record<string, string>;
    for (const key of PLACES_WITH_ROOMS)
      for (const cluster of placeScene(key).layout.arena.environment!.clusters)
        expect(things[cluster.kind], `${key} has a ${cluster.kind}`).toBeTruthy();
  });

  it("says nothing where the plan is only the nearest one", () => {
    expect(placeRooms("h7")).toBeNull(); // a bar the width of a hallway
    expect(placeRooms("v5")).toBeNull(); // a beer tent
    expect(placeRooms("nowhere")).toBeNull();
  });

  it("finds the room somebody said they were in", () => {
    expect(roomAt("b1", "at the bar, beside the bouncer")).toBe("bar");
    expect(roomAt("b1", "The main room, a booth by the wall")).toBe("seating");
    expect(roomAt("b1", "the back room behind the bar")).toBe("service");
    expect(roomAt("m2", "Reception, at the desk")).toBe("reception");
    expect(roomAt("b1", "out on the pavement")).toBeNull();
    expect(roomAt("b1", "")).toBeNull();
  });

  it("gives a Job the same kind of building", () => {
    const at = (key: string) =>
      composeAdventureScene({
        identity: `job/${key}`,
        locationKey: key,
        name: "A fight",
        arena: arenaForPlace(key),
        enemies: [{ key: "one", name: "Somebody", profile: "ganger" }],
      });
    expect(at("m2")!.layout.arena.environment!.recipe).toBe("office");
    const bar = at("b1")!.layout.arena.environment!;
    expect(bar.zones.some((z) => z.id === "bar")).toBe(true);
    expect(bar.zones.some((z) => z.kind === "dance")).toBe(false);
    expect(at("g6")!.layout.arena.environment!.zones.some((z) => z.kind === "dance")).toBe(true);
  });
});
