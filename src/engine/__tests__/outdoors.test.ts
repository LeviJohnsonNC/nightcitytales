/** Alleys, streets and open ground made to what somebody said about them. */
import { describe, expect, it } from "vitest";
import gameplay from "@/data/atlas/places.gameplay.json";
import layouts from "@/data/atlas/place-layouts.json";
import {
  battlefieldProp,
  composeLifeFight,
  composeOutdoors,
  groundIn,
  groundName,
  GROUNDS,
  groundScene,
  lifeFightExit,
  OUT_THERE,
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
const OPEN = GROUNDS.filter(
  (g): g is Exclude<(typeof GROUNDS)[number], "here" | "alley" | "street"> =>
    !["here", "alley", "street"].includes(g),
);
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
    for (const [where, at] of [
      ["up on the roof", "rooftop"],
      ["the rooftop, by the water tank", "rooftop"],
      ["at the docks", "waterfront"],
      ["in the park, under the trees", "park"],
      ["among the market stalls", "market"],
      ["between the containers", "containers"],
      ["the parking lot", "lot"],
    ])
      expect(groundIn(where!), where).toBe(at);
    for (const where of [
      "behind the bar",
      "the roof garden bar",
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

describe("open ground", () => {
  /** What makes it that and not another: there whatever anybody said. */
  const MADE_OF = {
    park: "tree",
    market: "stall-greens",
    camp: "tent",
    containers: undefined,
    waterfront: "cargo",
    rooftop: "skylight",
    lot: "sedan-engine",
  } as const;
  const some = (at: (typeof OPEN)[number], things: OutdoorThing[] = [], n = 40) =>
    Array.from(
      { length: n },
      (_, i) => composeOutdoors(at, 7919 * (i + 1), { things }).layout.arena,
    );

  it.each(OPEN)("is a %s, with cover, a way out and nobody shut in", (at) => {
    for (const arena of some(at)) {
      expect(arena.environment!.outdoors!.ground).toBe(at);
      expect(arena.cover!.length).toBeGreaterThanOrEqual(6);
      expect(lifeFightExit(arena, arena.playerStart).metres).toBeGreaterThan(4);
      const arts = arena.environment!.props.map((p) => p.art);
      if (MADE_OF[at]) expect(arts, arena.key).toContain(MADE_OF[at]);
    }
  });

  it("is never left by way of the water or the edge of a roof", () => {
    for (const at of OPEN)
      for (const arena of some(at, [], ["waterfront", "rooftop"].includes(at) ? 20 : 4)) {
        const { zones, entrances } = arena.environment!;
        const { x: sx, y: sy } = arena.playerStart;
        const exit = lifeFightExit(arena, arena.playerStart);
        expect(Number.isFinite(exit.metres), arena.key).toBe(true);
        if (at === "rooftop") {
          expect(exit.label).toBe("The stairs down");
          expect(lifeFightExit(arena, entrances![0]!.position).reached).toBe(true);
          for (const x of [1, arena.extent.width - 1])
            if (Math.abs(x - entrances![0]!.position.x) > 1)
              expect(lifeFightExit(arena, { x, y: sy }).reached, arena.key).toBe(false);
        }
        if (at === "waterfront") {
          // Straight to the water from where it starts: as near the edge as there is, and still here.
          const { width, height } = arena.extent;
          for (const p of [
            { x: 1, y: sy, past: { x: -1, y: sy } },
            { x: width - 1, y: sy, past: { x: width + 1, y: sy } },
            { x: sx, y: 1, past: { x: sx, y: -1 } },
            { x: sx, y: height - 1, past: { x: sx, y: height + 1 } },
          ]) {
            const land = zones.some(
              ({ rect: r }) =>
                p.past.x >= r.x &&
                p.past.x <= r.x + r.width &&
                p.past.y >= r.y &&
                p.past.y <= r.y + r.height,
            );
            if (!land) expect(lifeFightExit(arena, p).reached, arena.key).toBe(false);
          }
        }
      }
  });

  it.each(OPEN)("has what was said to be in the %s", (at) => {
    const said: OutdoorThing[] = ["campfire", "bench", "tank", "scrap", "car"];
    const missing = some(at, said).flatMap(({ key, environment }) => {
      const kinds = environment!.clusters.map((c) => c.kind);
      return said.filter((t) => !kinds.includes(t)).map((t) => `${key} ${t}`);
    });
    expect(missing).toEqual([]);
  });

  it.each(OPEN)("is not always the same %s", (at) => {
    const plans = new Set(some(at).map((a) => JSON.stringify(a.cover!.map((c) => c.rect))));
    expect(plans.size).toBeGreaterThan(30);
  });

  it("is what the description says, for a named place that has no roof on it", () => {
    const rows = Object.entries(layouts.outside);
    expect(rows.length).toBeGreaterThan(35);
    for (const [key, row] of rows) {
      expect(ownGround(key), key).toBe(row.at);
      const { arena } = groundScene(key).layout;
      const look = arena.environment!.outdoors!;
      expect([look.ground, look.light, look.walls, look.state], key).toEqual([
        row.at,
        row.light,
        row.walls,
        row.state,
      ]);
      if ("floor" in row) expect(look.floor, key).toBe(row.floor);
      const kinds = arena.environment!.clusters.map((c) => c.kind);
      if (row.at !== "street") for (const t of row.things) expect(kinds, key).toContain(t);
      expect(groundScene(key).layout.arena).toEqual(arena);
    }
  });

  it("has a name, and words for where it is", () => {
    for (const at of GROUNDS) {
      if (at === "here") continue;
      expect(OUT_THERE[at], at).toMatch(/^(out|up|down) /);
      expect(groundName("Air", at), at).toMatch(/ (by|of|outside) Air$/);
    }
  });
});

describe("a fight out there", () => {
  it.each(GROUNDS.filter((g) => g !== "here"))(
    "has room for everybody in the %s by anywhere",
    (at) => {
      // The first two by every place there is, and the rest by enough of them to be sure.
      const every = at === "alley" || at === "street" ? 1 : 4;
      for (const [i, locationKey] of PLACES.entries()) {
        if (i % every) continue;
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
