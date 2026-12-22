import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type Phaser from "phaser";
import { composeScene, getPlace, type Arena } from "@/engine";
import { placeScene } from "@/engine/placeLayout";
import atlas from "@/data/atlas/night-city.json";
import ours from "@/data/atlas/places.houserule.json";
import { battlefieldProjection } from "../battlefieldProjection";
import { createInteriorPropTextures } from "../courtyard/interiorPropArt";
import { isInteriorProp } from "../courtyard/interiorPropArt";
import { CASTER_HEIGHT } from "../courtyard/lampShadow";
import { nightclubLights } from "../courtyard/nightclubFinish";
import { nightFor } from "../courtyard/nightLighting";
import { interiorThresholds, thresholdLights } from "../courtyard/interiorThresholds";
import {
  brightness,
  COUNTER_FINISHES,
  fightPlace,
  FLOOR_FINISHES,
  LAMPS,
  lampStrength,
  lookFor,
  PLACE_LOOKS,
  PLACE_LOOKS_ARE_HOUSE_RULE,
  SIGNATURES,
  TABLE_FINISHES,
  WALL_DECOR,
  WALL_FINISHES,
  type FloorPart,
} from "../courtyard/placeLook";
import { floorFor } from "../courtyard/roomFloors";
import { roomTones } from "../courtyard/roomFurniture";
import { LAMP_HEIGHT, paintRoomLamp } from "../courtyard/roomLamps";
import { BEAR_ART, signaturesFor } from "../courtyard/roomSignatures";
import { decorAt, paintRoomWallLight, paintRoomWallPiece } from "../courtyard/roomWalls";
import type { MaterialSet } from "../courtyard/surfaceMaterials";

const placeKeys = [
  ...new Set(
    JSON.stringify([atlas, ours])
      .match(/"key":"[^"]+"/g)!
      .map((m) => m.slice(7, -1)),
  ),
].filter((key) => getPlace(key));
const arenaOf = (key: string): Arena => placeScene(key).layout.arena;
const at = (key: string) => ({
  version: 1,
  source: { manifest: { scene: { locationKey: key } } },
});
const LOOKS = Object.entries(PLACE_LOOKS);

/** Every call a painter makes, and nothing drawn. */
function recorder(check?: (x: number, y: number) => void) {
  const calls: unknown[][] = [];
  const gradient = { addColorStop: () => {} };
  const ctx = new Proxy(
    {},
    {
      get(_t, name: string) {
        if (/^create.*Gradient$/.test(name)) return () => gradient;
        return (...args: unknown[]) => {
          calls.push([name, ...args]);
          if (check && ["moveTo", "lineTo"].includes(name))
            check(args[0] as number, args[1] as number);
        };
      },
      set(_t, name: string, value) {
        calls.push(["=", name, value]);
        return true;
      },
    },
  ) as unknown as CanvasRenderingContext2D;
  return { ctx, calls };
}

describe("the look of a place", () => {
  it("is written for every bar, club and restaurant, and for nothing else", () => {
    const rooms = placeKeys.filter((key) => {
      const env = arenaOf(key).environment;
      return env?.recipe === "nightclub" && env.interior;
    });
    expect(rooms.length).toBe(44);
    expect(LOOKS.map(([key]) => key).sort()).toEqual([...rooms].sort());
    expect(PLACE_LOOKS_ARE_HOUSE_RULE).toBe(true);
    for (const [key, look] of LOOKS) {
      expect(look.name, key).toBe(getPlace(key)!.name);
      expect(look.why.length, key).toBeGreaterThan(40);
    }
  });

  it("uses only finishes somebody has drawn, and real colours", () => {
    const hex = /^#[0-9a-f]{6}$/;
    for (const [key, look] of LOOKS) {
      expect(WALL_FINISHES, key).toContain(look.walls.finish);
      for (const d of look.walls.decor) expect(WALL_DECOR, key).toContain(d);
      for (const part of Object.values(look.floor)) {
        expect(FLOOR_FINISHES, key).toContain(part.finish);
        expect(part.color, key).toMatch(hex);
        if (part.second) expect(part.second, key).toMatch(hex);
      }
      expect(TABLE_FINISHES, key).toContain(look.table);
      expect(COUNTER_FINISHES, key).toContain(look.counter);
      expect(LAMPS, key).toContain(look.lamp);
      expect(LAMP_HEIGHT[look.lamp], key).toBeGreaterThan(2);
      if (look.signature) expect(SIGNATURES, key).toContain(look.signature);
      for (const color of [
        look.walls.color,
        look.walls.lower,
        look.walls.trim,
        look.wood,
        look.metal,
        look.seat,
        look.light,
        look.door,
        look.ambient,
        ...look.bottles,
        ...(look.stage ?? []),
        ...(look.glow ? [look.glow] : []),
        ...(look.rug ? [look.rug] : []),
      ])
        expect(color, key).toMatch(hex);
    }
  });

  it("gives no two places the same room", () => {
    const seen = new Map<string, string>();
    for (const [key, look] of LOOKS) {
      const print = JSON.stringify([look.walls, look.floor, look.light]);
      expect(seen.get(print), key).toBeUndefined();
      seen.set(print, key);
    }
  });

  it("leaves people readable: never too dark to see, never a floor that burns out", () => {
    for (const [key, look] of LOOKS) {
      expect(brightness(look.ambient), key).toBeGreaterThan(0.26);
      expect(brightness(look.ambient), key).toBeLessThan(0.62);
      for (const floor of Object.values(look.floor)) {
        expect(brightness(floor.color), key).toBeLessThan(0.62);
        // The palest floor looked at on the board and still readable: Sakura's tatami.
        expect(brightness(floor.color) * lampStrength(look), key).toBeLessThan(0.45);
      }
    }
  });

  it("is decided by where the fight is, and only in the rooms it was written for", () => {
    const bar = arenaOf("g2");
    expect(lookFor(bar, at("g2"))).toBe(PLACE_LOOKS["g2"]);
    // An office job at the same address, or the street outside, keeps its own finish.
    expect(lookFor(composeScene("office", 4).layout.arena, at("g2"))).toBeUndefined();
    expect(lookFor(composeScene("intersection", 4).layout.arena, at("g2"))).toBeUndefined();
    for (const origin of [
      undefined,
      null,
      {},
      "g2",
      at("nowhere"),
      at("__proto__"),
      at("toString"),
    ])
      expect(lookFor(bar, origin)).toBeUndefined();
    expect(fightPlace({ source: { manifest: { scene: { locationKey: 7 } } } })).toBeNull();
  });
});

describe("an ordinary room with no look of its own", () => {
  it("keeps the nightclub's light exactly", () => {
    const arena = arenaOf("g2");
    const env = arena.environment!;
    expect(nightFor(env)!.ambient).toEqual([0.37, 0.32, 0.51]);
    expect(nightclubLights(env).every((l) => l.sourceZ === 2.8)).toBe(true);
    expect(thresholdLights(arena).every((l) => l.intensity === 0.51)).toBe(true);
  });
});

describe("a look changes how a room is painted and nothing about the room", () => {
  it("hangs the same lights over the same floor", () => {
    for (const [key, look] of LOOKS) {
      const arena = arenaOf(key);
      const env = arena.environment!;
      const plain = nightclubLights(env),
        own = nightclubLights(env, look);
      const place = (l: (typeof plain)[number]) => [l.id, l.centre, l.bounds, l.radius];
      expect(own.map(place), key).toEqual(plain.map(place));
      const doors = thresholdLights(arena, look);
      expect(doors.map((l) => [l.id, l.centre, l.sourceZ])).toEqual(
        thresholdLights(arena).map((l) => [l.id, l.centre, l.sourceZ]),
      );
    }
  });

  it("does not touch the saved map", () => {
    for (const [key, look] of LOOKS) {
      const arena = arenaOf(key);
      const before = JSON.stringify(arena);
      const { project, pixelsPerMetre } = battlefieldProjection(
        arena.extent.width,
        arena.extent.height,
      );
      const { ctx } = recorder();
      for (const s of arena.environment!.structures.filter((s) => s.style === "interior-wall")) {
        paintRoomWallPiece(ctx, s, project, pixelsPerMetre, look);
        paintRoomWallLight(ctx, s, project, pixelsPerMetre, look);
      }
      for (const light of nightclubLights(arena.environment!, look))
        for (const glow of [false, true])
          paintRoomLamp(ctx, project, pixelsPerMetre, light, look, glow);
      for (const z of arena.environment!.zones) floorFor(look, z);
      signaturesFor(arena, look, project, pixelsPerMetre);
      interiorThresholds(arena);
      expect(JSON.stringify(arena), key).toBe(before);
    }
  });

  it("lays each floor where it belongs", () => {
    const look = PLACE_LOOKS["g6"]!;
    const part = (id: string, kind: string) => {
      const floor = floorFor(look, { id, kind } as never);
      return (Object.keys(look.floor) as FloorPart[]).find((k) => look.floor[k] === floor);
    };
    expect(part("seating", "seating")).toBe("lounge");
    expect(part("dance", "dance")).toBe("dance");
    expect(part("performance", "performance")).toBe("stage");
    expect(part("bar", "service")).toBe("main");
    expect(part("reception", "reception")).toBe("main");
    // The store room behind the bar is nobody's idea of the place.
    expect(part("service", "service")).toBeUndefined();
  });

  it("hangs something on every other full piece of wall, and nothing on a stub", () => {
    const look = PLACE_LOOKS["g3"]!;
    expect(decorAt(look, 4, 2)).toBeUndefined();
    expect(decorAt(look, 5, 1)).toBeUndefined();
    const hung = [1, 3, 5, 7].map((section) => decorAt(look, section, 2));
    expect(new Set(hung)).toEqual(new Set(look.walls.decor));
  });

  for (const [key, look] of LOOKS)
    it(`${look.name} keeps its furniture inside each piece's own picture`, () => {
      const env = arenaOf(key).environment!;
      const wanted = new Map(
        env.props
          .filter((p) => isInteriorProp(p.art))
          .map((p) => [`${p.art}/${p.rotation}`, p] as const),
      );
      for (const { art, rotation } of wanted.values()) {
        const made: string[] = [];
        const scene = {
          textures: {
            createCanvas(name: string, width: number, height: number) {
              made.push(name);
              // A panel's own unit square is drawn in its own space, so only whole
              // canvas points are held to the canvas.
              const { ctx } = recorder((x, y) => {
                if (Math.abs(x) <= 1.5 && Math.abs(y) <= 1.5) return;
                expect(x, `${key} ${name}: x`).toBeGreaterThanOrEqual(1);
                expect(x, `${key} ${name}: x`).toBeLessThanOrEqual(width - 1);
                expect(y, `${key} ${name}: y`).toBeGreaterThanOrEqual(1);
                expect(y, `${key} ${name}: y`).toBeLessThanOrEqual(height - 1);
              });
              return { refresh() {}, context: ctx };
            },
          },
        } as unknown as Phaser.Scene;
        createInteriorPropTextures(
          scene,
          art,
          rotation === 90 ? 90 : 0,
          true,
          undefined as MaterialSet | undefined,
          false,
          true,
          undefined,
          look,
        );
        const lit = look.glow && (art === "bar" || art === "backbar") ? 2 : 0;
        expect(made.length, `${key} ${art}`).toBe(3 + lit);
      }
    });
});

describe("what is left when a thing is shot to pieces", () => {
  const fills = (kind: "seat" | "backbar", look?: (typeof PLACE_LOOKS)[string]) => {
    const { ctx, calls } = recorder();
    const scene = {
      textures: { createCanvas: () => ({ refresh() {}, context: ctx }) },
    } as unknown as Phaser.Scene;
    const wreck = (key: string) => key.includes("wrecked");
    createInteriorPropTextures(scene, kind, 0, true, undefined, false, true, wreck, look);
    return new Set(
      calls.filter(([op, name]) => op === "=" && name === "fillStyle").map((c) => c[2]),
    );
  };

  it("is still the thing it was, in this place's colours", () => {
    const look = PLACE_LOOKS["g3"]!;
    const { seat, wood } = roomTones(look);
    for (const color of seat) expect(fills("seat", look)).toContain(color);
    for (const color of wood) expect(fills("backbar", look)).toContain(color);
    // The ordinary room keeps the wreck it had.
    expect(fills("seat")).toContain("#543444");
    expect(fills("backbar")).toContain("#48565a");
  });
});

describe("the two places finished in full", () => {
  const signatures = (key: string) => {
    const arena = arenaOf(key);
    const { project, pixelsPerMetre } = battlefieldProjection(
      arena.extent.width,
      arena.extent.height,
    );
    return { arena, all: signaturesFor(arena, PLACE_LOOKS[key], project, pixelsPerMetre) };
  };

  it("are Air and Bear's, and nowhere else has a signature yet", () => {
    expect(LOOKS.filter(([, l]) => l.signature).map(([key]) => key)).toEqual(["g2", "g3"]);
    for (const [key] of LOOKS)
      expect(signatures(key).all.length > 0, key).toBe(key === "g2" || key === "g3");
  });

  it("hang over the customers' bar, above everything on it, and go when it goes", () => {
    for (const [key, art] of [
      ["g2", "bar"],
      ["g3", "backbar"],
    ] as const) {
      const { arena, all } = signatures(key);
      const room = arena.environment!.zones.find((z) => z.id === "bar")!.rect;
      const owners = all.flatMap((s) => s.owners);
      expect(owners.length).toBe(2);
      for (const id of owners) {
        const binding = arena.environment!.props.find((p) => p.coverId === id)!;
        const { rect } = arena.cover!.find((c) => c.id === id)!;
        expect(binding.art).toBe(art);
        expect(rect.y).toBeGreaterThanOrEqual(room.y);
        expect(rect.y + rect.height).toBeLessThanOrEqual(room.y + room.height);
      }
      for (const s of all) expect(s.elevation.bottom).toBeGreaterThan(CASTER_HEIGHT[art]!.height);
    }
  });

  it("have the bear from the painting, and can manage without the picture", () => {
    expect(existsSync(`public${BEAR_ART}`)).toBe(true);
    for (const key of ["g2", "g3"])
      for (const s of signatures(key).all)
        for (const pass of ["albedo", "light", "glow"] as const) {
          const { ctx, calls } = recorder();
          s.paint(ctx, pass);
          expect(calls.length).toBeGreaterThan(0);
        }
  });
});
