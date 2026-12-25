import { describe, expect, it } from "vitest";
import gameplay from "@/data/atlas/places.gameplay.json";
import { seededRng } from "../../dice";
import { tileKey, type Tile } from "../../grid";
import { FIGHTER_KINDS, type FighterKind } from "../../lifeFight";
import {
  act,
  finishable,
  GRENADES,
  ROUNDS,
  groundOf,
  leaveBy,
  plans,
  refusal,
  shaken,
  shotOdds,
  SKIRMISH,
  standing,
  youIn,
  type Fighter,
  type Skirmish,
  type SkirmishAction,
  type SkirmishEvent,
} from "..";
import { fightAt, SHEET } from "./anywhere";
import { anything } from "./fixtures";

const PLACES = Object.keys(gameplay.places);
const dice = (...rolls: number[]) => {
  let i = 0;
  return () => ((rolls[i++] ?? 6) - 0.5) / 10;
};
const but = (s: Skirmish, id: string, with_: Partial<Fighter>): Skirmish => ({
  ...s,
  fighters: { ...s.fighters, [id]: { ...s.fighters[id]!, ...with_ } },
});
const next = (s: Skirmish, id: string) => {
  const { tile } = s.fighters[id]!;
  const { blocked } = groundOf(s.arena, s.cover);
  const taken = new Set(s.order.map((o) => tileKey(s.fighters[o]!.tile)));
  return [-1, 0, 1]
    .flatMap((c) => [-1, 0, 1].map((r): Tile => ({ col: tile.col + c, row: tile.row + r })))
    .find((t) => !blocked.has(tileKey(t)) && !taken.has(tileKey(t)))!;
};
/** Everybody where a person could be, and as hurt as a person can get. */
function sound(s: Skirmish, where: string) {
  const { blocked } = groundOf(s.arena, s.cover);
  const up = s.order.map((id) => s.fighters[id]!).filter((f) => !f.down);
  expect(new Set(up.map((f) => tileKey(f.tile))).size, where).toBe(up.length);
  for (const f of up) {
    expect(blocked.has(tileKey(f.tile)), `${where}: ${f.id}`).toBe(false);
    expect(f.hp, where).toBeGreaterThan(0);
    expect(f.hp, where).toBeLessThanOrEqual(f.hpMax);
    for (const n of f.loaded) expect(n, where).toBeGreaterThanOrEqual(0);
  }
  for (const n of Object.values(s.spare?.rounds ?? {})) expect(n, where).toBeGreaterThanOrEqual(0);
}
const EXTRAS = Object.keys(SKIRMISH.kit.items);
const ALWAYS = Object.keys(SKIRMISH.kit.traits);
function play(s: Skirmish, seed: number, turns = 60) {
  const rng = seededRng(seed);
  const events: SkirmishEvent[] = [];
  for (let i = 0; i < turns && !s.outcome; i++) {
    const done = act(s, anything(s, rng), rng);
    s = done.state;
    events.push(...done.events);
  }
  return { s, events };
}

describe("a fight anywhere", () => {
  it("can be had by anybody, in every place there is, whatever is done", () => {
    const seen = new Set<string>();
    const ends = new Set<string | null>();
    PLACES.forEach((place, i) => {
      const kinds = [0, 1, 2].map((n) => FIGHTER_KINDS[(i + n * 3) % FIGHTER_KINDS.length]!);
      const { s, events } = play(
        fightAt(place, kinds, seededRng(i), {
          ...(i % 3 === 0 && { friend: "pistol" as const }),
          ...(i % 4 === 0 && { deadly: 6 }),
          sheet: {
            spare: i % 2 ? { basic: 12, [ROUNDS[i % ROUNDS.length]!]: 9 } : {},
            grenades: { [GRENADES[i % GRENADES.length]!]: 2 },
            ...(i % 2 && {
              gear: Object.fromEntries([...EXTRAS, ...ALWAYS].map((id) => [id, 1])),
              chrome: [...SHEET.chrome, ...EXTRAS, ...ALWAYS],
            }),
          },
        }),
        i,
        30,
      );
      sound(s, place);
      ends.add(s.outcome);
      for (const e of events) seen.add(e.type);
    });
    for (const type of ["scatter", "flee", "strike", "charge", "shot", "swap", "leave"])
      expect(seen, type).toContain(type);
    expect(ends).toContain("left");
  }, 60_000);

  it.each([
    ["alley", "neon"],
    ["street", "lamps"],
    ["rooftop", "dark"],
    ["waterfront", "flood"],
    ["market", "neon"],
  ] as const)("happens outside too: %s", (at, light) => {
    const s = fightAt("g2", ["smg", "pistol"], seededRng(3), {
      ground: { at, light, things: [] },
    });
    expect(s.exit!.tiles.length).toBeGreaterThan(0);
    const { s: after } = play(s, 5, 40);
    sound(after, at);
  });
});

describe("somebody with nothing but their hands", () => {
  const bar = () => {
    const s = fightAt("g2", ["fists"], seededRng(1));
    return but(s, "you", { tile: next(s, "foe_0") });
  };
  it("is not met with a gun until the player gets one out", () => {
    const s = bar();
    expect(youIn(s).gun).toBe(-1);
    expect(refusal(s, { kind: "shoot", targetId: "foe_0" })).toBe("Get a gun out first.");
    const out = act(s, { kind: "swap" }, dice()).state;
    expect(youIn(out).gun).toBe(0);
    expect(out.actions).toBe(s.actions);
  });
  it("can be hit, and does not get over being hit hard", () => {
    const { state, events } = act(bar(), { kind: "strike", targetId: "foe_0" }, dice(10, 6));
    expect(events.map((e) => e.type)).toContain("strike");
    expect(state.fighters["foe_0"]!.hp).toBeLessThan(25);
    expect(state.actions).toBe(bar().actions - 1);
  });
  it("is put out by hand, and finished off with a gun", () => {
    const hurt = but(bar(), "foe_0", { hp: 3 });
    expect(finishable(hurt, hurt.fighters["foe_0"]!)).toBe(true);
    const hands = act({ ...hurt }, { kind: "takedown", targetId: "foe_0" }, dice()).state;
    // The knife is their best thing for it, and there is no coming back from that.
    expect(hands.fighters["foe_0"]).toMatchObject({ down: true, beyond: true });
    const bare = but(hurt, "you", { blade: "fists" });
    const { state, events } = act(bare, { kind: "takedown", targetId: "foe_0" }, dice());
    expect(state.fighters["foe_0"]).toMatchObject({ down: true, beyond: false });
    expect(events[0]).toMatchObject({ type: "takedown", spares: true });
    expect(state.outcome).toBe("won");
  });
  it("runs sooner from somebody who has a gun on them", () => {
    const hurt = but(bar(), "foe_0", { hp: 14 });
    expect(shaken(hurt, hurt.fighters["foe_0"]!)).toBe(false);
    const drawn = act(hurt, { kind: "swap" }, dice()).state;
    expect(shaken(drawn, drawn.fighters["foe_0"]!)).toBe(true);
    expect(plans(drawn)[0]).toMatchObject({ kind: "flee" });
    const { state, events } = act(drawn, { kind: "end" }, dice());
    expect(events.some((e) => e.type === "flee")).toBe(true);
    // The last of them on their way out of the door is the end of it.
    expect(state).toMatchObject({ outcome: "won" });
    expect(state.fighters["foe_0"]).toMatchObject({ down: true, gone: true });
  });
});

describe("the way out", () => {
  it("is there for the player, for what it costs to get to it", () => {
    let s = fightAt("g2", ["pistol", "pistol"], seededRng(1));
    const door = s.exit!.tiles[0]!;
    s = but(s, "you", { tile: door });
    expect(leaveBy(s)).toMatchObject({ actions: 0 });
    const { state, events } = act(s, { kind: "leave" }, dice());
    expect(state.outcome).toBe("left");
    expect(events.map((e) => e.type)).toEqual(["leave", "over"]);
    expect(refusal({ ...s, exit: { ...s.exit!, yours: false } }, { kind: "leave" })).toBe(
      "There is no way out of this one.",
    );
  });
});

describe("going down", () => {
  const nearly = (deadly: number | null) => {
    const s = fightAt("g2", ["pistol"], seededRng(1), { deadly });
    return but(but(s, "you", { hp: 1, tile: next(s, "foe_0") }), "foe_0", { skill: 30 });
  };
  const until = (s: Skirmish, rng: () => number) => {
    const events: SkirmishEvent[] = [];
    const end: SkirmishAction = { kind: "end" };
    while (!s.outcome && s.round < 9) {
      const done = act(s, end, rng);
      s = done.state;
      events.push(...done.events);
    }
    return { s, events };
  };
  it("is only the end of a fight where nobody meant to kill anybody", () => {
    const { s, events } = until(nearly(null), dice(9, 9, 9, 9, 9));
    expect(s).toMatchObject({ outcome: "lost", died: false });
    expect(events.some((e) => e.type === "deathsave")).toBe(false);
  });
  it("is the book’s own roll where they did", () => {
    const seen = new Set<boolean>();
    for (let seed = 0; seed < 30; seed++) {
      const { s, events } = until(nearly(6), seededRng(seed));
      if (s.outcome !== "lost") continue;
      const save = events.find((e) => e.type === "deathsave")!;
      expect(save).toMatchObject({ died: s.died, body: 6 });
      expect(s.died).toBe((save as { roll: number }).roll >= 6);
      seen.add(s.died);
    }
    expect(seen.size).toBe(2);
  });
});

describe("somebody on the player’s side", () => {
  it("goes for the other side, and nobody else", () => {
    const kind: FighterKind = "pistol";
    const s = fightAt("g2", ["fists", "fists"], seededRng(2), { friend: kind });
    expect(s.fighters["friend"]).toMatchObject({ side: "you", role: "tough" });
    const { events } = act(s, { kind: "end" }, seededRng(4));
    const did = events.filter((e) => "id" in e && e.id === "friend");
    expect(did.length).toBeGreaterThan(0);
    for (const e of did) if (e.type === "shot") expect(e.targetId).toMatch(/^foe_/);
    // They are no use to anybody as something to shoot at.
    expect(shotOdds(s, youIn(s), s.fighters["friend"]!)).not.toBeUndefined();
    expect(refusal(s, { kind: "strike", targetId: "friend" })).toBe("Nobody there.");
    expect(standing(s, "nobody").length).toBeGreaterThan(0);
  });
});
