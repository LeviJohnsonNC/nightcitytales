/** Alleys and streets made to what somebody said about them. */
import { describe, expect, it } from "vitest";
import gameplay from "@/data/atlas/places.gameplay.json";
import {
  battlefieldProp,
  composeLifeFight,
  composeOutdoors,
  groundIn,
  groundScene,
  lifeFightExit,
  OUTDOOR_THINGS,
  outdoorMeanings,
  ownGround,
  readGround,
  sameSpot,
  spotOf,
  tagsOf,
  thingSpec,
  type FightGround,
  type LifeFight,
  type OutdoorThing,
} from "..";
import { ENVIRONMENT_ART } from "../sceneEnvironment";

const PLACES = Object.keys(gameplay.places);
const fight = (ground: FightGround): LifeFight => ({
  against: ["one", "two", "three", "four"].map((id) => ({ id, name: id, kind: "pistol" })),
  others: ["a", "b", "c", "d", "e", "f"].map((id) => ({ id, name: id })),
  crowd: "packed",
  wants: "beat",
  ground,
});

describe("the closed lists", () => {
  it("only offer things there is a piece and a picture for", () => {
    for (const thing of OUTDOOR_THINGS) {
      const { prop, art } = thingSpec(thing);
      if (!prop) continue;
      expect(battlefieldProp(prop)?.sections, thing).toHaveLength(art!.length);
      for (const a of art!) expect(ENVIRONMENT_ART).toContain(a);
    }
    expect(outdoorMeanings("walls")).toContain("brick: old brick");
  });

  it("hold on to only what they know", () => {
    expect(readGround({ at: "roof", light: "dark" })).toBeNull();
    expect(readGround({ at: "alley", walls: "gold", things: ["fire", "ghost"] })).toEqual({
      at: "alley",
      things: ["fire"],
    });
  });

  it("know outside when they hear it", () => {
    for (const where of [
      "the alley behind the bar",
      "out the back, by the bins",
      "round the back",
      "the loading dock",
    ])
      expect(groundIn(where), where).toBe("alley");
    for (const where of ["on the pavement", "outside, by the kerb", "out in the street"])
      expect(groundIn(where), where).toBe("street");
    for (const where of [
      "behind the bar",
      "the back room",
      "by the street door",
      "the bar",
      "a booth at the back",
      "the table outside the kitchen",
    ])
      expect(groundIn(where), where).toBe("here");
  });
});

describe("an alley", () => {
  const every = (things: OutdoorThing[]) =>
    Array.from(
      { length: 150 },
      (_, i) => composeOutdoors("alley", 7919 * (i + 1), { things }).layout.arena,
    );

  it("always has something to get behind and a way through", () => {
    // Composing one already checks every piece, door and tile: nothing is shut in.
    for (const arena of every([])) {
      expect(arena.cover!.length).toBeGreaterThanOrEqual(4);
      expect(lifeFightExit(arena, arena.playerStart).metres).toBeGreaterThan(4);
    }
  });

  it("has what was said to be in it", () => {
    const said: OutdoorThing[] = ["shelter", "fire", "vending", "car", "bags"];
    const missing = every(said).flatMap(({ key, environment }) => {
      const kinds = environment!.clusters.map((c) => c.kind);
      return said.filter((t) => !kinds.includes(t)).map((t) => `${key} ${t}`);
    });
    expect(missing).toEqual([]);
  });

  it("is not always the same alley", () => {
    const plans = new Set(every([]).map((a) => JSON.stringify(a.environment!.structures)));
    expect(plans.size).toBeGreaterThan(80);
  });

  it("stands a thing with a front against a wall the board can show", () => {
    for (const { environment, cover } of every(["shelter", "vending"]))
      for (const p of environment!.props.filter((p) => ["shelter", "vending"].includes(p.art))) {
        const { x, y } = cover!.find((c) => c.id === p.coverId)!.rect;
        const behind = p.rotation ? { x: x - 1, y: y + 1 } : { x: x + 1, y: y + 3 };
        const walled = environment!.structures.some(
          ({ rect: r }) =>
            behind.x > r.x &&
            behind.x < r.x + r.width &&
            behind.y > r.y &&
            behind.y < r.y + r.height,
        );
        expect(walled).toBe(true);
      }
  });
});

describe("a street", () => {
  it("has what was said near the fight, and not hidden behind whoever starts there", () => {
    const hidden: string[] = [];
    let near = 0,
      all = 0;
    for (const key of PLACES.filter((k) => !ownGround(k)).filter((_, i) => i % 2 === 0)) {
      const { arena } = groundScene(key, { at: "street", things: ["fire"] }, "night").layout;
      const env = arena.environment!;
      const { x: sx, y: sy } = arena.playerStart;
      for (const p of env.props.filter((p) => p.art === "fire-drum")) {
        const r = arena.cover!.find((c) => c.id === p.coverId)!.rect;
        const [x, y] = [r.x + 1, r.y + 1];
        all += 1;
        if (Math.hypot(x - sx, y - sy) < 14) near += 1;
        // The board looks along +x and -y, so this is the line straight behind the start.
        if (Math.abs(x + y - sx - sy) < 2 && x - y < sx - sy && x - y > sx - sy - 10)
          hidden.push(key);
      }
    }
    expect(all).toBeGreaterThan(20);
    expect(near / all).toBeGreaterThan(0.9);
    expect(hidden).toEqual([]);
  });
});

describe("a fight out there", () => {
  it.each(["alley", "street"] as const)(
    "has room for everybody in the %s by anywhere",
    (at) => {
      for (const [i, locationKey] of PLACES.entries()) {
        const things = [OUTDOOR_THINGS[i % OUTDOOR_THINGS.length]!];
        const { layout, actors } = composeLifeFight({
          id: "n",
          locationKey,
          name: "Somewhere",
          where: "the alley",
          fight: fight({ at, things }),
        });
        const spots = [layout.arena.playerStart, ...actors.map((a) => a.position)];
        expect(new Set(spots.map((p) => `${p.x},${p.y}`)).size, locationKey).toBe(spots.length);
        expect(actors.filter((a) => a.side === "hostile")).toHaveLength(4);
        expect(layout.arena.environment!.outdoors?.ground, locationKey).toBe(at);
      }
    },
    20_000,
  );

  it("knows a street from the inside of a bar", () => {
    const bar = PLACES.find((k) => tagsOf(k).includes("bar"))!;
    expect(ownGround(bar)).toBeNull();
    expect(spotOf(bar, "alley")).toBe("alley");
    const alley = PLACES.find((k) => ownGround(k) === "alley")!;
    expect(spotOf(alley, "alley")).toBe("here");
  });

  it("is the same spot under another light", () => {
    const before: FightGround = { at: "alley", walls: "brick", state: "filthy", things: ["fire"] };
    const now: FightGround = {
      at: "alley",
      light: "neon",
      walls: "metal",
      weather: "rain",
      things: ["car", "fire"],
    };
    expect(sameSpot(now, before)).toEqual({
      at: "alley",
      light: "neon",
      walls: "brick",
      state: "filthy",
      weather: "rain",
      things: ["fire", "car"],
    });
    expect(sameSpot(now, null)).toBe(now);
  });
});
