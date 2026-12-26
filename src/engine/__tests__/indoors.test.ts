import { describe, expect, it } from "vitest";
import layouts from "@/data/atlas/place-layouts.json";
import {
  blockedTiles,
  composeLifeFight,
  isPlaceTag,
  isRoomNamed,
  madeUpNames,
  madeUpRooms,
  madeUpScene,
  readRoom,
  reachableTiles,
  ROOM_COLORS,
  ROOM_KINDS,
  ROOM_LIGHTS,
  ROOM_STATES,
  ROOM_THINGS,
  ROOM_THINGS_MOST,
  ROOM_WALLS,
  roomKey,
  roomKindSpec,
  roomLine,
  roomLook,
  roomThingSpec,
  ROOMS_ARE_HOUSE_RULE,
  sameRoom,
  tileOf,
  type LifeFight,
  type MadeUpRoom,
} from "@/engine";
import { readBattlefieldSnapshot } from "../battlefieldSnapshot";
import { isRoomPlan } from "../roomPlans";
import { CLUSTERS } from "../sceneClusters";

const flat: MadeUpRoom = {
  name: "Ines’s flat",
  kind: "flat",
  light: "dark",
  walls: "plaster",
  color: "green",
  state: "worn",
  things: ["books"],
};
const fight = (over: Partial<LifeFight> = {}): LifeFight => ({
  against: [
    { id: "a", name: "The brother", kind: "blade" },
    { id: "b", name: "His friend", kind: "pistol" },
  ],
  others: [{ id: "ines", name: "Ines" }],
  crowd: "few",
  wants: "beat",
  ...over,
});

describe("what a made-up room may be", () => {
  it("is a house rule, off lists the game can draw", () => {
    expect(ROOMS_ARE_HOUSE_RULE).toBe(true);
    for (const kind of ROOM_KINDS) {
      const { plan, main, prices } = roomKindSpec(kind);
      expect(isRoomPlan(plan), kind).toBe(true);
      expect(
        prices.filter((tag) => !isPlaceTag(tag)),
        kind,
      ).toEqual([]);
      expect(madeUpNames({ kind })[main], kind).toBeTruthy();
    }
    for (const thing of ROOM_THINGS) {
      const { cluster, same } = roomThingSpec(thing);
      for (const kind of [cluster, ...same])
        expect(CLUSTERS[kind], `${thing}: ${kind}`).toBeTruthy();
    }
  });

  it("keeps only what the lists know, and needs a name and a kind", () => {
    expect(
      readRoom({
        ...flat,
        name: "  Ines’s flat ",
        walls: "velvet",
        things: ["books", "books", "a shark", "sofa", "table", "bed", "screen"],
      }),
    ).toEqual({
      name: "Ines’s flat",
      kind: "flat",
      light: "dark",
      color: "green",
      state: "worn",
      things: ["books", "sofa", "table", "bed"],
    });
    expect(ROOM_THINGS_MOST).toBe(4);
    for (const bad of [
      null,
      [],
      "flat",
      { ...flat, name: " " },
      { ...flat, name: "The" },
      { ...flat, kind: "castle" },
    ])
      expect(readRoom(bad)).toBeNull();
  });

  it("knows a room by its name, however it is said", () => {
    expect(roomKey("The noodle counter")).toBe(roomKey("noodle counter"));
    expect(roomKey("Ines's flat")).toBe(roomKey("Ines’s flat"));
    expect(isRoomNamed("Ines’s flat", "the kitchen of Ines's flat")).toBe(true);
    expect(isRoomNamed("Ines’s flat", "the bar")).toBe(false);
    expect(isRoomNamed("", "the bar")).toBe(false);
  });

  it("stays the way it was first described, and adds what has turned up", () => {
    const now = readRoom({
      name: "ines's flat",
      kind: "bar",
      walls: "brick",
      light: "lamps",
      state: "kept",
      things: ["plants"],
    })!;
    expect(sameRoom(now, flat)).toEqual({ ...flat, light: "lamps", things: ["books", "plants"] });
    expect(sameRoom(now, null)).toBe(now);
  });

  it("is told back in words, with nothing in it that is a number", () => {
    expect(roomLine(flat)).toBe(
      "Ines’s flat: a flat with a hallway, a living room, a bedroom and a kitchen; green paint or paper; hardly any light: a bulb, a candle; lived in and a bit tired; with a wall of books",
    );
    for (const kind of ROOM_KINDS)
      expect(roomLine({ name: "Somewhere", kind, things: [...ROOM_THINGS] })).not.toMatch(/\d/);
  });

  it("fills in what nobody said, the same way every time", () => {
    const said = { kind: "bar" as const };
    for (let seed = 0; seed < 40; seed++) {
      const look = roomLook(said, seed * 7919);
      expect(look).toEqual(roomLook(said, seed * 7919));
      expect(ROOM_WALLS).toContain(look.walls);
      expect(ROOM_COLORS).toContain(look.color);
      expect([look.light, look.state]).toEqual(["lamps", "worn"]);
    }
    expect(roomLook({ ...flat }, 5)).toEqual({
      kind: "flat",
      light: "dark",
      walls: "plaster",
      color: "green",
      state: "worn",
    });
  });
});

describe("the map of a made-up room", () => {
  it.each(ROOM_KINDS)("a %s can be built, saved and walked, whatever is in it", (kind) => {
    for (let i = 0; i < 12; i++) {
      const things = [0, 1, 2, 3].map((k) => ROOM_THINGS[(i * 4 + k * 7) % ROOM_THINGS.length]!);
      const state = ROOM_STATES[i % ROOM_STATES.length]!;
      const { layout } = madeUpScene("b1", { name: `Room ${i}`, kind, state, things });
      expect(readBattlefieldSnapshot(JSON.parse(JSON.stringify(layout)))).toEqual(layout);
      const { arena } = layout;
      expect(arena.environment!.indoors).toMatchObject({ kind, state });
      const reached = reachableTiles({
        arena,
        cover: {},
        from: tileOf(arena, arena.playerStart),
        allowance: 1000,
      });
      const tiles = (arena.extent.width / 2) * (arena.extent.height / 2);
      expect(reached.size + blockedTiles(arena, {}).size).toBe(tiles);
    }
  });

  it.each(ROOM_KINDS)("has what was said to be in it: %s", (kind) => {
    const without = ROOM_THINGS.filter((thing) => {
      const { cluster, same } = roomThingSpec(thing);
      const { environment } = madeUpScene("k1", { name: "Somewhere", kind, things: [thing] }).layout
        .arena;
      return !environment!.clusters.some((c) => [cluster, ...same].includes(c.kind));
    });
    // Whatever one thing they say is there, there is room for it.
    expect(without).toEqual([]);
  });

  it("does not put a second bed beside the sofa", () => {
    const beds = (things: MadeUpRoom["things"]) =>
      madeUpScene("b1", { ...flat, things }).layout.arena.environment!.clusters.filter(
        (c) => c.kind === "bed",
      ).length;
    expect(beds(["bed"])).toBe(beds([]));
  });

  it("is the same room every time, and its neighbour is another one", () => {
    expect(madeUpScene("b1", flat)).toEqual(madeUpScene("b1", flat));
    // However its name is typed.
    const again = madeUpScene("b1", { ...flat, name: "the Ines's flat" }).layout.arena;
    expect(again.key).toBe(madeUpScene("b1", flat).layout.arena.key);
    expect(madeUpScene("b1", flat).layout.arena.key).not.toBe(
      madeUpScene("b2", flat).layout.arena.key,
    );
    expect(madeUpScene("b1", flat).layout.arena.key).not.toBe(
      madeUpScene("b1", { ...flat, name: "The flat below" }).layout.arena.key,
    );
  });

  it("only has rubbish on the floor when it was said to be a mess", () => {
    const litter = (state: MadeUpRoom["state"]) =>
      madeUpScene("b1", { ...flat, state: state! }).layout.arena.environment!.dressing.filter(
        (d) => d.kind === "litter",
      ).length;
    expect([litter("kept"), litter("worn")]).toEqual([0, 0]);
    expect(litter("filthy")).toBeGreaterThan(5);
    expect(litter("ruined")).toBeGreaterThan(5);
  });

  it("has a front door, which is not always on the street", () => {
    const said = JSON.stringify(madeUpRooms("g2", flat));
    expect(said).toContain("The front door is here.");
    expect(said).not.toMatch(/street/i);
  });

  it("has a floor plan in words, naming everything that stands in it", () => {
    const things = layouts.things as Record<string, string>;
    for (const kind of ROOM_KINDS) {
      const room = { name: "Somewhere", kind, things: [...ROOM_THINGS].slice(0, 4) };
      const names = madeUpNames(room);
      for (let i = 0; i < 6; i++) {
        const env = madeUpScene(`b${i + 1}`, room).layout.arena.environment!;
        for (const z of env.zones.filter((z) => !["aisle", "doorway"].includes(z.kind)))
          expect(names[z.id], `${kind} ${z.id}`).toBeTruthy();
        for (const c of env.clusters)
          expect(things[c.kind], `${kind} has a ${c.kind}`).toBeTruthy();
      }
      const told = madeUpRooms("b1", room);
      expect(told.length).toBeGreaterThan(1);
      expect(JSON.stringify(told)).not.toMatch(/\d|undefined/);
    }
    for (const thing of ROOM_THINGS)
      expect(things[roomThingSpec(thing).cluster], thing).toBeTruthy();
  });
});

describe("a fight in a made-up room", () => {
  const put = (over: Partial<Parameters<typeof composeLifeFight>[0]> = {}) =>
    composeLifeFight({
      id: "n1",
      locationKey: "b1",
      name: "The Place",
      where: "Ines’s flat, the kitchen",
      fight: fight(),
      room: flat,
      ...over,
    });

  it("is fought in that room, under its own name, in the part of it they were in", () => {
    const { layout, actors, locationKey } = put();
    const { arena } = layout;
    expect(arena.label).toBe("Ines’s flat");
    expect(locationKey).toBe("b1");
    expect(arena.environment!.indoors).toMatchObject({ kind: "flat", color: "green" });
    const kitchen = arena.environment!.zones.find((z) => z.id === "service")!.rect;
    const { x, y } = arena.playerStart;
    expect(x > kitchen.x && x < kitchen.x + kitchen.width).toBe(true);
    expect(y > kitchen.y && y < kitchen.y + kitchen.height).toBe(true);
    expect(actors.map((a) => a.id)).toEqual(expect.arrayContaining(["a", "b", "ines"]));
  });

  it("never fails for lack of room, in any kind of room", () => {
    const four = ["a", "b", "c", "d"].map((id) => ({ id, name: id, kind: "pistol" as const }));
    for (const kind of ROOM_KINDS)
      for (let i = 0; i < 6; i++) {
        const { layout, actors } = put({
          id: `n${i}`,
          room: { name: `Number ${i}`, kind, things: ["sofa", "crates", "drums", "bike"] },
          fight: fight({ against: four, crowd: "packed" }),
          beside: [{ id: "friend", name: "Friend", kind: "fists" }],
        });
        const spots = [layout.arena.playerStart, ...actors.map((a) => a.position)];
        expect(new Set(spots.map((p) => `${p.x},${p.y}`)).size, `${kind} ${i}`).toBe(spots.length);
        expect(actors.filter((a) => a.side === "hostile")).toHaveLength(4);
      }
  });

  it("spills out into the alley like any other", () => {
    const { layout } = put({ fight: fight({ ground: { at: "alley", things: [] } }) });
    expect(layout.arena.environment!.indoors).toBeUndefined();
    expect(layout.arena.environment!.recipe).toBe("alley");
    expect(layout.arena.label).toBe("Alley by The Place");
  });

  it("is what happens to nobody who was in the place itself", () => {
    expect(put({ room: null }).layout.arena.environment!.indoors).toBeUndefined();
    expect(put({ room: null }).layout.arena.label).toBe("The Place");
  });

  it("covers every light the lists have", () => {
    for (const light of ROOM_LIGHTS)
      expect(put({ room: { ...flat, light } }).layout.arena.environment!.indoors!.light).toBe(
        light,
      );
  });
});
