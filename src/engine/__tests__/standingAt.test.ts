import { describe, expect, it } from "vitest";
import { composeLifeFight } from "../lifeFightScene";
import type { LifeFight } from "../lifeFight";
import { fullLook, lookFromWords, LOOK_IDS, readPersonLook } from "../personLook";
import { awayFrom, namedOn } from "../standingAt";

const fight = (over: Partial<LifeFight>): LifeFight => ({
  against: [{ id: "x", name: "A woman in coveralls", kind: "fists" }],
  others: [],
  crowd: "empty",
  wants: "beat",
  ...over,
});
const compose = (locationKey: string, where: string, said: LifeFight) =>
  composeLifeFight({ id: "n", locationKey, name: "Somewhere", where, fight: said });

describe("standing at what they were said to be at", () => {
  it("puts whoever it started with at the open cabinet, and the player across from them", () => {
    let there = 0;
    const alleys = ["a1", "b1", "g2", "g3", "h2", "l2", "n1", "c4"];
    for (const key of alleys) {
      const scene = compose(
        key,
        "the alley",
        fight({
          against: [{ id: "x", name: "A woman", kind: "fists", by: "the open utility cabinet" }],
          ground: { at: "alley", things: ["cabinet", "crates"] },
        }),
      );
      const { arena } = scene.layout;
      const box = arena.cover!.find((c) => c.id.startsWith("cabinet"))!;
      if (awayFrom(scene.actors[0]!.position, box.rect) < 1.5) there += 1;
    }
    // It is only ever given up where nobody could be faced from there.
    expect(there).toBeGreaterThanOrEqual(alleys.length - 1);
  });
  it("puts everybody else by their own things, the nearest of them", () => {
    const scene = compose(
      "l1",
      "the ward",
      fight({
        against: [{ id: "x", name: "The nurse", kind: "fists" }],
        others: [
          { id: "old", name: "An old man", by: "the beds" },
          { id: "clerk", name: "The clerk", by: "reception" },
        ],
      }),
    );
    const { arena } = scene.layout;
    const at = (id: string) => scene.actors.find((a) => a.id === id)!.position;
    const beds = namedOn(arena, "the beds", arena.playerStart);
    expect(beds.length).toBeGreaterThan(3);
    expect(Math.min(...beds.map((r) => awayFrom(at("old"), r)))).toBeLessThan(1.5);
    const front = arena.environment!.zones.find((z) => z.kind === "reception");
    const desk = namedOn(arena, "reception", arena.playerStart);
    const near = Math.min(
      ...(front ? [awayFrom(at("clerk"), front.rect)] : []),
      ...desk.map((r) => awayFrom(at("clerk"), r)),
    );
    expect(near).toBeLessThan(1.5);
  });
  it("carries what they look like onto the map, and drops where they stood", () => {
    const scene = compose(
      "g2",
      "the bar",
      fight({
        against: [
          { id: "x", name: "The guard", kind: "pistol", look: { as: "guard" }, by: "the bar" },
        ],
        others: [{ id: "y", name: "A dancer", look: { as: "clubber", color: "pink" } }],
      }),
    );
    const of = (id: string) => scene.actors.find((a) => a.id === id)!;
    expect(of("x").look).toEqual({ as: "guard" });
    expect(of("y").look).toEqual({ as: "clubber", color: "pink" });
    expect(of("x")).not.toHaveProperty("by");
  });
  it("still finds room for everybody when the words name nothing here", () => {
    const scene = compose(
      "g2",
      "the bar",
      fight({ others: [{ id: "y", name: "A dancer", by: "the ferris wheel" }] }),
    );
    expect(scene.actors).toHaveLength(2);
  });
});

describe("the board's name for it", () => {
  const label = (where: string) =>
    compose("g2", where, fight({ ground: { at: "alley", things: [] } })).layout.arena.label;
  it("is the Game Master's when it said where, and the place's when it did not", () => {
    expect(label("the alley, three blocks from Air")).toBe("The alley, three blocks from Air");
    expect(label("the alley")).toBe("Alley by Somewhere");
    expect(label("the kitchen at the back of the flat")).toBe("Alley by Somewhere");
    expect(label(`the alley ${"behind the shops and ".repeat(5)}`)).toBe("Alley by Somewhere");
  });
});

describe("reading a look off a few words", () => {
  it("hears what they do, what they have on and what is on their head", () => {
    expect(lookFromWords("the old man in the green coat")).toEqual({
      gender: "male",
      color: "green",
      old: true,
    });
    expect(lookFromWords("a woman in stained municipal coveralls")).toEqual({
      as: "worker",
      wear: "worker",
      gender: "female",
    });
    expect(lookFromWords("the bald guard")).toEqual({ as: "guard", hair: "bald" });
    expect(lookFromWords("a man in a boiler suit")).toMatchObject({ wear: "worker" });
    expect(lookFromWords("a kid with red hair")).toEqual({ dye: "red" });
    expect(lookFromWords("a woman with a tall pink mohawk")).toMatchObject({
      dye: "pink",
      hair: "mohawk",
    });
    expect(lookFromWords("the blonde in the red dress")).toMatchObject({
      dye: "blond",
      color: "red",
    });
    expect(lookFromWords("a gray-haired woman")).toMatchObject({ gender: "female", old: true });
    expect(lookFromWords("somebody")).toEqual({});
  });
  it("lets what the Game Master said win over the words, and the words over the rest", () => {
    const base = { name: "The bouncer", key: "x", otherwise: "tough" as const };
    expect(fullLook(base).as).toBe("bouncer");
    expect(fullLook({ ...base, look: { as: "suit" } }).as).toBe("suit");
    expect(fullLook({ ...base, name: "Ray" }).as).toBe("tough");
  });
  it("reads back only what is on the lists", () => {
    expect(
      readPersonLook({ as: "wizard", color: "mauve", hair: "bald", gender: "female" }),
    ).toEqual({ hair: "bald", gender: "female" });
    expect(readPersonLook({ as: "" })).toBeNull();
    expect(readPersonLook("nurse")).toBeNull();
    for (const as of LOOK_IDS) expect(readPersonLook({ as })).toEqual({ as });
  });
});
