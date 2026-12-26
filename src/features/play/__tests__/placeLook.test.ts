import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type Phaser from "phaser";
import {
  arenaForPlace,
  composeScene,
  getPlace,
  madeUpScene,
  ROOM_COLORS,
  ROOM_KINDS,
  ROOM_LIGHTS,
  ROOM_STATES,
  ROOM_WALLS,
  type Arena,
} from "@/engine";
import { ownGround, placeScene } from "@/engine/placeLayout";
import { roomPlanForArena } from "@/engine/roomPlans";
import atlas from "@/data/atlas/night-city.json";
import ours from "@/data/atlas/places.houserule.json";
import { battlefieldProjection } from "../battlefieldProjection";
import { propTexture } from "../courtyard/propPresentation";
import { boundedTextures } from "./boundedTextures";
import { createInteriorPropTextures } from "../courtyard/interiorPropArt";
import { isInteriorProp } from "../courtyard/interiorPropArt";
import { fittedGlows, indoorGlows, isFitted } from "../courtyard/indoorPropArt";
import { CASTER_HEIGHT } from "../courtyard/lampShadow";
import { nightclubLights } from "../courtyard/nightclubFinish";
import { madeUpLook } from "../courtyard/madeUpLook";
import { lightAmount, nightFor } from "../courtyard/nightLighting";
import { officeLights } from "../courtyard/officeFinish";
import { thingLights } from "../courtyard/outdoorLight";
import { givesLight } from "../courtyard/outdoorPropArt";
import { industrialLights } from "../courtyard/industrialFinish";
import { interiorThresholds, thresholdLights } from "../courtyard/interiorThresholds";
import {
  brightness,
  COUNTER_FINISHES,
  EXHIBITS,
  fightPlace,
  FLOOR_FINISHES,
  GOODS,
  LAMPS,
  lampStrength,
  lookFor,
  PLACE_LOOKS,
  PLACE_LOOKS_ARE_HOUSE_RULE,
  SIGNATURES,
  usesRoomFinish,
  TABLE_FINISHES,
  WALL_DECOR,
  WALL_FINISHES,
  type FloorPart,
} from "../courtyard/placeLook";
import { floorFor, floorGrain } from "../courtyard/roomFloors";
import { roomTones } from "../courtyard/roomFurniture";
import { LAMP_HEIGHT, paintRoomLamp, reflectedLamp } from "../courtyard/roomLamps";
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
type Look = (typeof PLACE_LOOKS)[string];
const lampsOf = (env: NonNullable<Arena["environment"]>, look?: Look) => [
  ...nightclubLights(env, look),
  ...officeLights(env, look),
  ...industrialLights(env, look),
];

/** Every call a painter makes, and nothing drawn. */
function recorder() {
  const calls: unknown[][] = [];
  const gradient = { addColorStop: () => {} };
  const ctx = new Proxy(
    {},
    {
      get(_t, name: string) {
        if (/^create.*Gradient$/.test(name)) return () => gradient;
        return (...args: unknown[]) => {
          calls.push([name, ...args]);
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
  it("is written for every place that has rooms, and for nothing else", () => {
    // A plan of rooms, or a club, an office, a warehouse or a garage from before there were plans.
    const rooms = placeKeys.filter((key) => {
      const ground = arenaForPlace(key);
      return (
        !ownGround(key) &&
        (roomPlanForArena(ground) ||
          ["club_interior", "office_interior", "warehouse", "parking_structure"].includes(ground))
      );
    });
    expect(rooms.length).toBe(157);
    expect(LOOKS.map(([key]) => key).sort()).toEqual([...rooms].sort());
    // Each is really used where the place is, and not only written down.
    for (const key of rooms) expect(lookFor(arenaOf(key), at(key)), key).toBe(PLACE_LOOKS[key]);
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
      if (look.goods) expect(GOODS, key).toContain(look.goods);
      if (look.exhibit) expect(EXHIBITS, key).toContain(look.exhibit);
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
        ...(look.linen ? [look.linen] : []),
        ...(look.workLight ? [look.workLight] : []),
      ])
        expect(color, key).toMatch(hex);
    }
  });

  it("hangs every kind of thing it can somewhere, and stocks every kind of goods", () => {
    const hung = new Set(LOOKS.flatMap(([, look]) => look.walls.decor));
    expect(WALL_DECOR.filter((d) => !hung.has(d))).toEqual([]);
    const sold = new Set(LOOKS.map(([, look]) => look.goods));
    expect(GOODS.filter((g) => !sold.has(g))).toEqual([]);
    const shown = new Set(LOOKS.map(([, look]) => look.exhibit));
    expect(EXHIBITS.filter((e) => !shown.has(e))).toEqual([]);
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
    // A clinic drawn as a clinic, and never as the office next door to one.
    expect(lookFor(arenaOf("g5"), at("g5"))).toBe(PLACE_LOOKS["g5"]);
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

describe("the look of a made-up room", () => {
  const looks = ROOM_KINDS.flatMap((kind) =>
    ROOM_COLORS.flatMap((color, c) =>
      ROOM_LIGHTS.flatMap((light) =>
        ROOM_STATES.map((state) => ({
          kind,
          color,
          light,
          state,
          walls: ROOM_WALLS[c % ROOM_WALLS.length]!,
        })),
      ),
    ),
  );

  it("can be drawn and played on, whatever words were picked", () => {
    const hex = /^#[0-9a-f]{6}$/;
    for (const said of looks) {
      const look = madeUpLook(said);
      const name = Object.values(said).join(" ");
      expect(WALL_FINISHES, name).toContain(look.walls.finish);
      expect(TABLE_FINISHES, name).toContain(look.table);
      expect(COUNTER_FINISHES, name).toContain(look.counter);
      expect(LAMPS, name).toContain(look.lamp);
      for (const d of look.walls.decor) expect(WALL_DECOR, name).toContain(d);
      expect(brightness(look.ambient), name).toBeGreaterThan(0.26);
      expect(brightness(look.ambient), name).toBeLessThan(0.62);
      for (const floor of Object.values(look.floor)) {
        expect(FLOOR_FINISHES, name).toContain(floor.finish);
        expect(floor.color, name).toMatch(hex);
        expect(brightness(floor.color) * lampStrength(look), name).toBeLessThan(0.45);
      }
      for (const color of [look.walls.color, look.seat, look.light, look.door, look.linen])
        expect(color, name).toMatch(hex);
    }
  });

  it("changes with every word", () => {
    const said = {
      kind: "flat",
      color: "green",
      light: "lamps",
      state: "worn",
      walls: "plaster",
    } as const;
    const print = (over: object) =>
      JSON.stringify({ ...madeUpLook({ ...said, ...over }), name: "" });
    for (const over of [
      { kind: "den" },
      { color: "red" },
      { light: "neon" },
      { state: "filthy" },
      { walls: "brick" },
    ])
      expect(print(over), JSON.stringify(over)).not.toBe(print({}));
  });

  it("is that room's own, wherever it is, and never the place's next door", () => {
    const room = { name: "The flat", kind: "flat", color: "green", things: [] } as const;
    const { arena } = madeUpScene("g2", { ...room, things: [] }).layout;
    expect(lookFor(arena, at("g2"))).toEqual(madeUpLook(arena.environment!.indoors!));
    expect(lookFor(arena, at("g2"))!.name).not.toBe("Air");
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
      const plain = lampsOf(env),
        own = lampsOf(env, look);
      const place = (l: (typeof plain)[number]) => [l.centre, l.bounds, l.radius];
      // A described engine bay or studio is lit too, where the plain office left it dark.
      const rest = own.filter((l) =>
        plain.some((p) => p.centre.x === l.centre.x && p.centre.y === l.centre.y),
      );
      expect(rest.map(place), key).toEqual(plain.map(place));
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
      for (const light of lampsOf(arena.environment!, look))
        for (const glow of [false, true])
          paintRoomLamp(ctx, project, pixelsPerMetre, light, look, glow);
      for (const z of arena.environment!.zones) floorFor(look, z);
      thingLights(arena);
      signaturesFor(
        arena,
        look,
        project,
        pixelsPerMetre,
        usesRoomFinish(look) ? { gallery: {} as HTMLImageElement } : {},
      );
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
      const club = env.recipe === "nightclub";
      for (const { art, rotation } of wanted.values()) {
        const { scene, made } = boundedTextures(key);
        createInteriorPropTextures(
          scene,
          art,
          rotation === 90 ? 90 : 0,
          true,
          undefined as MaterialSet | undefined,
          !club,
          club,
          undefined,
          look,
        );
        const lit = givesLight(art) || indoorGlows(art);
        const powered =
          (!club && isFitted(art) && fittedGlows(art, look)) ||
          (look.glow && (art === "bar" || art === "backbar")) ||
          (look.stage && (art === "speaker" || art === "dj" || art === "server"));
        // Check every layer by name. Powered fixtures lose their light when wrecked.
        const expected = (["intact", "damaged", "wrecked"] as const).flatMap((condition) => {
          const base = propTexture(art, condition) + (rotation === 90 ? "-90" : "");
          return lit || (powered && condition !== "wrecked") ? [base, base + ":glow"] : [base];
        });
        expect(made, `${key} ${art}`).toEqual(expected);
      }
    });
});

describe("the light things give in a room", () => {
  it("falls in the room they stand in, from a thing that is there", () => {
    let lit = 0;
    for (const key of placeKeys.filter((k) => arenaOf(k).environment?.interior)) {
      const arena = arenaOf(key);
      for (const light of thingLights(arena)) {
        lit++;
        expect(light.kind, key).toBe("pool");
        if (light.kind !== "pool") continue;
        const { bounds: b, centre } = light;
        expect(b, key).toBeTruthy();
        expect(centre.x, key).toBeGreaterThanOrEqual(b!.x);
        expect(centre.x, key).toBeLessThanOrEqual(b!.x + b!.width);
        expect(centre.y, key).toBeGreaterThanOrEqual(b!.y);
        expect(centre.y, key).toBeLessThanOrEqual(b!.y + b!.height);
      }
    }
    expect(lit).toBeGreaterThan(50);
  });

  it("is only ever from a thing drawn lit", () => {
    for (const key of placeKeys) {
      const env = arenaOf(key).environment!;
      if (!env.interior) continue;
      const shining = env.props.filter((p) => givesLight(p.art) || indoorGlows(p.art)).length;
      expect(thingLights(arenaOf(key)).length, key).toBeLessThanOrEqual(shining);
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

describe("finishes across the city", () => {
  const gallery = { naturalWidth: 640, naturalHeight: 405 } as HTMLImageElement;

  it("mounts each picture on a continuous wall and confines its spill to the room below", () => {
    for (const [key, look] of LOOKS) {
      if (!usesRoomFinish(look)) continue;
      const arena = arenaOf(key);
      const env = arena.environment!;
      expect(
        env.zones.some((z) => floorGrain(floorFor(look, z).finish)),
        key,
      ).toBe(true);
      const { project, pixelsPerMetre } = battlefieldProjection(
        arena.extent.width,
        arena.extent.height,
      );
      const all = signaturesFor(arena, look, project, pixelsPerMetre, { gallery });
      const picture = all.find((s) => s.id === "room-gallery")!;
      expect(picture, key).toBeDefined();
      expect(picture.owners).toEqual([]);
      expect(all.slice(1).map((s) => s.id)).toEqual(
        signaturesFor(arena, look, project, pixelsPerMetre).map((s) => s.id),
      );

      const r = picture.rect;
      const west = r.height > r.width;
      const walls = env.structures.filter((s) => s.style === "interior-wall").map((s) => s.rect);
      // Walk the entire sill, including joins between wall pieces. No doorway may be bridged.
      const backed = (t: number) =>
        walls.some((w) =>
          west
            ? Math.abs(w.x + w.width - r.x) < 0.1 && w.y <= t && t <= w.y + w.height
            : Math.abs(w.y - (r.y + r.height)) < 0.1 && w.x <= t && t <= w.x + w.width,
        );
      const start = west ? r.y : r.x;
      const length = west ? r.height : r.width;
      for (let t = start; t < start + length; t += 0.1)
        if (!backed(t)) throw new Error(key + " has no wall at " + t);

      expect(picture.spill?.length, key).toBeGreaterThan(0);
      for (const light of picture.spill!) {
        expect(
          env.zones.some((z) => z.rect === light.bounds && z.kind !== "doorway"),
          key,
        ).toBe(true);
        expect(lightAmount(light, light.centre)).toBeGreaterThan(0);
        expect(lightAmount(light, { ...light.centre, x: light.bounds!.x - 0.01 })).toBe(0);
      }
      const { ctx, calls } = recorder();
      for (const pass of ["albedo", "light", "glow"] as const) picture.paint(ctx, pass);
      expect(
        calls.filter(([name, image]) => name === "drawImage" && image === gallery),
      ).toHaveLength(2);
    }
  });

  it("changes reflections at the threshold while keeping the fixture", () => {
    const bar = { id: "bar", kind: "service" } as const;
    const lounge = { id: "seating", kind: "seating" } as const;
    expect(reflectedLamp(PLACE_LOOKS["g6"]!, bar)).toEqual({ finish: "glass", diffuser: "ring" });
    expect(reflectedLamp(PLACE_LOOKS["g6"]!, lounge)).toEqual({});
    expect(reflectedLamp(PLACE_LOOKS["h7"]!, bar)).toEqual({ finish: "timber" });
    expect(reflectedLamp(PLACE_LOOKS["v7"]!, bar)).toEqual({ finish: "resin", diffuser: "caged" });
  });
});

describe("bar decorations", () => {
  const signatures = (key: string) => {
    const arena = arenaOf(key);
    const { project, pixelsPerMetre } = battlefieldProjection(
      arena.extent.width,
      arena.extent.height,
    );
    return { arena, all: signaturesFor(arena, PLACE_LOOKS[key], project, pixelsPerMetre) };
  };

  it("belong to Air and Bear's", () => {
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
