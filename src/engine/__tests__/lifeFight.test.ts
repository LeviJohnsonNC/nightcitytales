import { describe, expect, it } from "vitest";
import gameplay from "@/data/atlas/places.gameplay.json";
import {
  FIGHTER_KINDS,
  fightBalance,
  recoverAfterFight,
  composeLifeFight,
  fighterProfile,
  threatFor,
  lifeFightExit,
  lifeFightId,
  lifeFightResult,
  lifeLoss,
  nearestWithTag,
  placeScene,
  rangeMetres,
  readFighters,
  shotObstacles,
  type LifeFight,
} from "@/engine";
import { gmNotesEventData, readGmNotes } from "../ledger";

const PLACES = Object.keys(gameplay.places);
const fight = (over: Partial<LifeFight> = {}): LifeFight => ({
  against: [{ id: "bouncer", name: "Dex", kind: "fists" }],
  others: [
    { id: "keeper", name: "Olin" },
    { id: "the_man_at_the_rail", name: "the man at the rail" },
  ],
  crowd: "few",
  wants: "beat",
  ...over,
});
const full = fight({
  against: ["one", "two", "three", "four"].map((id) => ({ id, name: id, kind: "pistol" as const })),
  others: ["a", "b", "c", "d", "e", "f"].map((id) => ({ id, name: id })),
  crowd: "packed",
});
const compose = (locationKey: string, where = "", f = fight()) =>
  composeLifeFight({ id: "narration", locationKey, name: "Somewhere", where, fight: f });

describe("a fight in the place they were already in", () => {
  it.each([
    ["one bouncer", fight()],
    ["as many people as there can ever be", full],
  ])(
    "fits everywhere in the city, with %s",
    (_, f) => {
      for (const key of PLACES) {
        const { layout, actors, anchor } = compose(key, "at the bar", f);
        expect(anchor).toBe("life-fight:narration");
        const spots = [layout.arena.playerStart, ...actors.map((a) => a.position)];
        expect(new Set(spots.map((p) => `${p.x},${p.y}`)).size, key).toBe(spots.length);
        expect(actors.filter((a) => a.side === "hostile")).toHaveLength(f.against.length);
        for (const { id } of f.others) expect(actors.some((a) => a.id === id)).toBe(true);
        // Talking distance, and nobody is on the far side of a wall.
        const first = actors[0]!.position;
        expect(rangeMetres(layout.arena.playerStart, first), key).toBeLessThanOrEqual(8);
        expect(shotObstacles(layout.arena, layout.arena.playerStart, first, {}), key).toEqual([]);
      }
    },
    20_000,
  );

  it("is the same building they have been walking round", () => {
    const { walls, props } = compose("b1").layout.arena.environment as never;
    const place = placeScene("b1").layout.arena.environment as never as Record<string, unknown>;
    expect({ walls, props }).toEqual({ walls: place["walls"], props: place["props"] });
  });

  it("starts in the room they said they were in", () => {
    for (const [where, room] of [
      ["at the bar, beside Olin", "bar"],
      ["the main room", "seating"],
      ["the back room", "service"],
    ] as const) {
      const { arena } = compose("b1", where).layout;
      const { rect } = arena.environment!.zones.find((z) => z.id === room)!;
      const p = arena.playerStart;
      expect(p.x > rect.x && p.x < rect.x + rect.width, where).toBe(true);
      expect(p.y > rect.y && p.y < rect.y + rect.height, where).toBe(true);
    }
  });

  it("always has a way out, and says how far", () => {
    for (const key of PLACES) {
      const { arena } = compose(key).layout;
      const exit = lifeFightExit(arena, arena.playerStart);
      expect(exit.label).toBeTruthy();
      expect(exit.metres, key).toBeGreaterThanOrEqual(0);
    }
    const { arena } = compose("b1").layout;
    const door = arena.environment!.interior!.connections.find((c) => c.to === "outside")!;
    const { rect } = arena.environment!.zones.find((z) => z.id === door.zoneId)!;
    expect(lifeFightExit(arena, { x: rect.x + 1, y: rect.y + 1 })).toEqual({
      label: "Street door",
      reached: true,
      metres: 0,
    });
  });

  it("knows its own fights from anybody else's", () => {
    const origin = (anchor: string) => ({ source: { manifest: { scene: { anchor } } } });
    expect(lifeFightId(origin("life-fight:abc"))).toBe("abc");
    expect(lifeFightId(origin("adventure-v1:abc"))).toBeNull();
    expect(lifeFightId(null)).toBeNull();
  });
});

describe("who may come at them", () => {
  it("only ever uses printed opponents", () => {
    for (const kind of FIGHTER_KINDS)
      expect(threatFor(fighterProfile(kind)).key).toBe(fighterProfile(kind));
  });

  it("holds a crowd to a few, and to one professional", () => {
    const many = ["a", "a", "b", "c", "d", "e", "player"].map((id) => ({
      id,
      name: id,
      kind: "solo" as const,
    }));
    expect(readFighters(many)).toEqual([
      { id: "a", name: "a", kind: "solo" },
      { id: "b", name: "b", kind: "pistol" },
      { id: "c", name: "c", kind: "pistol" },
      { id: "d", name: "d", kind: "pistol" },
    ]);
  });

  it("comes back off the ledger as it went in, and as nothing when it is broken", () => {
    const notes = {
      where: "the bar",
      threat: { who: "Dex", over: "the back door" },
      fight: fight(),
    };
    expect(readGmNotes(JSON.parse(JSON.stringify(gmNotesEventData(notes))))).toEqual(notes);
    const back = (f: object) => readGmNotes({ gm_notes: { ...notes, fight: f } })?.fight;
    const outside = { ...fight(), ground: { at: "alley", light: "dark", things: ["fire"] } };
    expect(back(outside)).toEqual(outside);
    const odd = { at: "alley", light: "candles", things: ["a tank", "fire", "fire"] };
    expect(back({ ...fight(), ground: odd })).toEqual({
      ...fight(),
      ground: { at: "alley", things: ["fire"] },
    });
    const broken = { ...notes, fight: { ...fight(), wants: "eat" } };
    expect(readGmNotes({ gm_notes: broken })?.fight).toBeUndefined();
    const nobody = { ...notes, fight: { ...fight(), against: [{ id: "x", name: "x" }] } };
    expect(readGmNotes({ gm_notes: nobody })?.fight).toBeUndefined();
  });
});

describe("how it ends", () => {
  const actor = (entityId: string, over: object = {}) => ({
    id: entityId,
    entityId,
    name: entityId,
    side: "hostile" as const,
    isPlayer: false,
    hp: 20,
    woundState: "none" as const,
    position: null,
    disposition: "present" as const,
    ...over,
  });
  const you = (hp: number) => actor("player", { isPlayer: true, side: "friendly", hp });

  it("says what became of each person, and no more than that", () => {
    const result = lifeFightResult("friendlies_won", {
      actors: [
        you(12),
        actor("dead", { hp: -4, disposition: "dead" }),
        actor("floored", { hp: 0, disposition: "out_of_fight" }),
        actor("gone", { disposition: "withdrawn" }),
        actor("frozen", { side: "neutral" }),
      ],
      objects: [
        { id: "bar_1", name: "bar", destroyed: true },
        { id: "table_1", name: "table", destroyed: false },
        { id: "car_1", name: "sedan · the engine block", destroyed: true },
        { id: "car_2", name: "sedan · the cabin and doors", destroyed: true },
      ],
    });
    expect(result).toEqual({
      ending: "won",
      dead: [{ id: "dead", name: "dead" }],
      down: [{ id: "floored", name: "floored" }],
      ran: [{ id: "gone", name: "gone" }],
      standing: [],
      beside: [],
      watched: [{ id: "frozen", name: "frozen" }],
      broken: ["bar", "sedan"],
      wrecked: ["bar_1", "car_1", "car_2"],
    });
  });

  it("is lost when they are on the floor, whoever has walked off since", () => {
    const actors = [you(0), actor("thug", { disposition: "withdrawn" })];
    expect(lifeFightResult("friendlies_won", { actors, objects: [] }).ending).toBe("lost");
    const out = [you(9), actor("thug")];
    expect(lifeFightResult("resolved", { actors: out, objects: [] }).ending).toBe("left");
  });

  it("costs what the people who won it were after, and never more than they have", () => {
    const gun = [{ id: "x", name: "x", kind: "pistol" as const }];
    expect(lifeLoss(fight(), 500)).toMatchObject({ kind: "thrown out", cash: 0, to: null });
    expect(lifeLoss(fight({ against: gun }), 500)).toMatchObject({ kind: "clinic", cash: 150 });
    expect(lifeLoss(fight({ wants: "rob" }), 100)).toMatchObject({ kind: "robbed", cash: 50 });
    expect(lifeLoss(fight({ wants: "rob" }), 5000)).toMatchObject({ kind: "robbed", cash: 300 });
    expect(lifeLoss(fight({ wants: "arrest" }), 30)).toMatchObject({ kind: "arrested", cash: 30 });
    for (const wants of ["arrest", "beat"] as const) {
      const { to } = lifeLoss(fight({ wants, against: gun }), 0);
      expect(nearestWithTag("b1", to as "market").length).toBeGreaterThan(0);
    }
  });

  it("is a ride home instead, for somebody who has a person like that, but not out of a cell", () => {
    const gun = [{ id: "a", name: "A", kind: "pistol" as const }];
    for (const over of [{}, { against: gun }, { wants: "rob" as const }]) {
      const loss = lifeLoss(fight(over), 500, false, "Bern");
      expect(loss).toMatchObject({ kind: "fetched", cash: 0, to: "home" });
      expect(loss.line).toContain("Bern");
      expect(loss.line).not.toMatch(/[{}]/);
    }
    expect(lifeLoss(fight({ wants: "arrest" }), 30, false, "Bern").kind).toBe("arrested");
  });
});

it("credits both kinds of earned reward together and only restores health lost here", () => {
  const left = fightBalance(100, 0, 1, 0);
  const right = fightBalance(100, 0, 0, 1);
  const both = fightBalance(100, 0, 1, 1);
  expect(left.parts).toBeGreaterThan(0);
  expect(right.reward).toBeGreaterThan(0);
  expect(both.after).toBe(100 + left.parts + right.reward);
  expect(fightBalance(100, 20).after).toBe(80);
  expect(recoverAfterFight(10, false, 20).hp).toBeGreaterThan(10);
  expect(recoverAfterFight(10, false, 5)).toEqual({ hp: 10, sewn: 0 });
  expect(recoverAfterFight(0, true, 20)).toEqual({ hp: 1, sewn: 0 });
});
