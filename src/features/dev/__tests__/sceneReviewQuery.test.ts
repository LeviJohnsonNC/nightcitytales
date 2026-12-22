import { expect, it } from "vitest";
import { composeScene, groundScene } from "@/engine";
import { sceneReviewEncounter } from "../sceneReviewModel";
import {
  COMPOSITION_REVIEW_SEEDS,
  REVIEW_KINDS,
  readReviewQuery,
  reviewQuery,
  reviewSeed,
} from "../sceneReviewQuery";
import {
  REFLECTION_MODE_DEFAULT,
  REFLECTION_MODES,
} from "@/features/play/courtyard/groundReflection";
it("reproduces seed, environment and gameplay/structure review settings through a URL", () => {
  const query =
    "?place=office&seed=4294967295&view=structure&actors=1&access=1&adventure=1&damage=destroyed&framing=overview&reveal=0&lights=0";
  const value = readReviewQuery(query);
  expect(value).toMatchObject({
    kind: "office",
    seed: 4294967295,
    actors: true,
    entrances: true,
    adventure: true,
    damage: "destroyed",
    structureOnly: true,
    revealActivity: false,
    lights: false,
    framing: "overview",
  });
  expect(readReviewQuery(reviewQuery(value))).toEqual(value);
});
it("lights are on unless the URL turns them off", () => {
  expect(readReviewQuery("?place=intersection&seed=7").lights).toBe(true);
  expect(readReviewQuery("?lights=0").lights).toBe(false);
});
it("opens the actual warehouse Job with characters and only supported layouts", () => {
  const value = readReviewQuery("?job=manifest&seed=5");
  expect(value).toMatchObject({ manifest: true, kind: "warehouse", actors: true, seed: 5 });
  expect(readReviewQuery(reviewQuery(value))).toEqual(value);
  expect(readReviewQuery("?job=manifest&seed=0").seed).toBe(1);
});
it("reads every reflection mode from the URL, and keeps it through a round trip", () => {
  expect(readReviewQuery("?place=intersection&seed=7").reflections).toBe(REFLECTION_MODE_DEFAULT);
  expect(readReviewQuery("?reflect=0").reflections).toBe("hidden");
  expect(readReviewQuery("?reflect=1").reflections).toBe("on");
  expect(readReviewQuery("?reflect=bogus").reflections).toBe(REFLECTION_MODE_DEFAULT);
  for (const mode of REFLECTION_MODES) {
    const value = readReviewQuery(`?place=intersection&seed=7&reflect=${mode}`);
    expect(value.reflections).toBe(mode);
    expect(readReviewQuery(reviewQuery(value)).reflections).toBe(mode);
  }
});
it("keeps malformed URL/input seeds out of generation", () => {
  for (const input of ["", "-1", "1.5", "NaN", "1e3", "4294967296"])
    expect(reviewSeed(input)).toBeNull();
  expect(reviewSeed("0")).toBe(0);
  expect(readReviewQuery("?place=unknown&seed=-1&damage=bad")).toMatchObject({
    kind: "intersection",
    seed: 1,
    damage: "intact",
  });
});

it("offers paired programs in the same family without losing seating or service capacity", () => {
  for (const kind of REVIEW_KINDS) {
    const seeds = COMPOSITION_REVIEW_SEEDS[kind];
    for (let i = 0; i < seeds.length; i += 2) {
      const reference = composeScene(kind, seeds[i]!);
      const alternative = composeScene(kind, seeds[i + 1]!);
      const a = reference.layout.arena.environment!;
      const b = alternative.layout.arena.environment!;
      expect(a.composition!.family).toBe(b.composition!.family);
      expect(a.composition!.program).not.toBe(b.composition!.program);
      const important =
        kind === "nightclub"
          ? ["seat", "seat-reverse"]
          : kind === "garage"
            ? ["sedan-engine"]
            : kind === "warehouse"
              ? ["shelf"]
              : [];
      if (important.length)
        expect(
          b.props.filter(
            (p) =>
              important.includes(p.art) &&
              (kind !== "warehouse" ||
                b.clusters.find((c) => c.id === p.clusterId)?.kind === "rack_aisle"),
          ),
        ).toHaveLength(
          a.props.filter(
            (p) =>
              important.includes(p.art) &&
              (kind !== "warehouse" ||
                a.clusters.find((c) => c.id === p.clusterId)?.kind === "rack_aisle"),
          ).length,
        );
    }
  }
});

it("preserves opt-in scene timings across refresh without changing the usual links", () => {
  const value = readReviewQuery("?place=residential&actors=1&timings=1");
  expect(value.timings).toBe(true);
  expect(readReviewQuery(reviewQuery(value))).toEqual(value);
  expect(reviewQuery(readReviewQuery(""))).not.toContain("timings");
});

it("opens one place on the map as a fight there is drawn, and nothing it does not know", () => {
  const value = readReviewQuery("?at=g2&actors=1");
  expect(value.at).toBe("g2");
  expect(readReviewQuery(reviewQuery(value))).toEqual(value);
  for (const at of ["", "nowhere", "__proto__", "toString"])
    expect(readReviewQuery(`?at=${at}`).at).toBeNull();
  expect(reviewQuery(readReviewQuery(""))).not.toContain("at=");
  // A plan or the manifest job is asked for by its own name.
  expect(readReviewQuery("?room=bar&at=g2").at).toBeNull();
  expect(readReviewQuery("?job=manifest&at=g2").at).toBeNull();
});

it("shows the alley or the street by a place, as somebody described it", () => {
  const asked =
    "?at=g2&outside=alley&light=neon&walls=brick&weather=rain&hour=day&things=fire,ghost";
  const value = readReviewQuery(asked);
  expect(value.outside).toEqual({
    at: "alley",
    light: "neon",
    walls: "brick",
    weather: "rain",
    things: ["fire"],
    hour: "day",
  });
  expect(readReviewQuery(`?${reviewQuery(value)}`).outside).toEqual(value.outside);
  expect(readReviewQuery("?outside=alley").outside).toBeNull();
  expect(readReviewQuery("?at=g2&outside=roof").outside).toBeNull();
  const { outside } = value;
  const label = sceneReviewEncounter(groundScene("g2", outside!, "day"), false, "g2").layout!.arena
    .label;
  expect(label).toBe("Alley by Air");
});
