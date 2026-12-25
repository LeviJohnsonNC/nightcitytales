/** What a gun is loaded with, on its card, on the bill afterwards, and on the board. */
import { describe, expect, it, vi } from "vitest";
import { seededRng } from "@/engine";
import {
  act,
  enlist,
  gunOf,
  inGun,
  refusal,
  ROUNDS,
  SETUPS,
  SHELF,
  standing,
  startSkirmish,
  takesOf,
  youIn,
  type Fighter,
  type GunId,
  type Skirmish,
} from "@/engine/skirmish";
import { fightAt } from "@/engine/skirmish/__tests__/anywhere";
import { anything } from "@/engine/skirmish/__tests__/fixtures";
import type { LiveEncounter } from "@/features/campaign/encounterState";
import { gunsOf, pocketsOf, resume, savedOf, usedUp, type SavedFight } from "../fightState";
import { wardrobeOf } from "../skirmishCast";
import { alsoIn, inLoad, loads, shotAt, underfoot } from "../skirmishModel";
import { wordsFor } from "../skirmishWords";
import type { SkirmishSound } from "../sound/skirmishSound";
import { Director } from "../stage/director";

vi.mock("@/assets/neon-storm-front.mp3.asset.json", () => ({ default: { url: "music.mp3" } }));

const begin = (shelf: GunId, seed = 7) => startSkirmish("club", seededRng(seed), "solo", shelf);
const but = (s: Skirmish, id: string, with_: Partial<Fighter>): Skirmish => ({
  ...s,
  fighters: { ...s.fighters, [id]: { ...s.fighters[id]!, ...with_ } },
});

describe("the reload card", () => {
  it("has every kind that goes in it, and starts on what a reload would be of", () => {
    for (const gun of SHELF) {
      const s = but(begin(gun), "you", { loaded: [0, 0] });
      const offered = loads(s);
      expect(offered.map((c) => c.id).sort(), gun).toEqual([...takesOf(gun)].sort());
      const first = inLoad(s, { round: null })!;
      expect(refusal(s, { kind: "reload", with: first }), gun).toBeNull();
      for (const { id, why } of offered) {
        expect(why, `${gun} ${id}`).toBeNull();
        expect(inLoad(s, { round: id })).toBe(id);
        const after = act(s, { kind: "reload", with: id }, seededRng(1)).state;
        expect(inGun(youIn(after))).toBe(id);
      }
    }
  });
  it("says why not, and never picks one of those", () => {
    const s = begin("assault_rifle");
    const [now, ...rest] = loads(s);
    expect(now).toMatchObject({ id: "basic", why: expect.stringMatching(/full/i) });
    expect(rest.every((c) => !c.why)).toBe(true);
    expect(inLoad(s, { round: "basic" })).not.toBe("basic");
  });
});

describe("the card for a shot", () => {
  const at = (gun: GunId, foe: Partial<Fighter> = {}) => {
    const s = begin(gun);
    const [one, two, three] = standing(s, "them");
    const placed = [two!, three!].reduce(
      (all, f, i) => but(all, f.id, { tile: { col: 8 + i, row: 5 } }),
      but(s, one!.id, { tile: { col: 7, row: 5 }, ...foe }),
    );
    const here = { ...but(placed, "you", { tile: { col: 5, row: 5 } }), cover: {} };
    return { s: here, shot: shotAt(here, here.fighters[one!.id]!, "body")! };
  };
  it("says what some of them do besides", () => {
    expect(at("air_pistol").shot).toMatchObject({ besides: "Eats armor", damage: [0, 0] });
    expect(at("shrieker").shot.besides).toBe("Deafens");
    expect(at("microwaver", { guns: ["smg"], gun: 0 }).shot.besides).toBe("Jams it");
    expect(at("microwaver", { role: "chromer" }).shot.besides).toBe("Stops it");
    const bare = at("microwaver", { guns: [] });
    expect(bare.shot.besides).toBeNull();
    expect(refusal(bare.s, { kind: "shoot", targetId: bare.shot.foe.id })).toBeNull();
    expect(at("assault_rifle").shot.besides).toBeNull();
  });
  it("says who else would have some of it", () => {
    const { s, shot } = at("flamethrower");
    expect(shot.also.length).toBeGreaterThan(0);
    expect(shot.also).not.toContain(shot.foe.id);
    expect(alsoIn(s, shot.also)).toMatch(/^\d more of them/);
    const quiet = but(s, shot.also[0]!, { side: "nobody" });
    expect(alsoIn(quiet, shot.also.slice(0, 1))).toBe("1 who isn’t fighting you");
    expect(alsoIn(s, [])).toBe("");
  });
});

describe("one of theirs, lying there", () => {
  it("is only on offer from near enough", () => {
    const s = begin("assault_rifle");
    const { tile } = youIn(s);
    const by = standing(s, "them")[0]!.id;
    const lob = (col: number) => ({ id: "l", kind: "frag" as const, at: { ...tile, col }, by });
    expect(underfoot({ ...s, lobs: [lob(tile.col)] })?.id).toBe("l");
    expect(underfoot({ ...s, lobs: [lob(tile.col + 6)] })).toBeNull();
    expect(underfoot(s)).toBeNull();
  });
});

describe("any gun in the city", () => {
  const quiet = { play: () => {} } as unknown as SkirmishSound;
  it("starts every fight there is", () => {
    for (const setup of SETUPS)
      for (const gun of SHELF) {
        const s = startSkirmish(setup, seededRng(3), "solo", gun);
        expect(s.fighters["you"]!.guns).toContain(gun);
        expect(standing(s, "them").length).toBeGreaterThan(0);
      }
  });
  it("has the tube on hand whenever there is a rocket to put in it", () => {
    expect(wardrobeOf(begin("assault_rifle"))).toContain("held-launcher");
    const bare = { ...begin("assault_rifle"), grenades: { frag: 1 } };
    expect(wardrobeOf(bare)).not.toContain("held-launcher");
  });
  it.each(SHELF)(
    "tells whatever a %s does, and ends where the fight did",
    async (gun) => {
      const rng = seededRng(SHELF.indexOf(gun) + 3);
      let s = begin(gun, SHELF.indexOf(gun) + 1);
      const director = new Director(
        s,
        () => null,
        quiet,
        () => false,
      );
      let now = performance.now();
      for (let i = 0; i < 14 && !s.outcome; i++) {
        // Every other thing done is a shot, whenever there is one.
        const foe = standing(s, "them").find((f) => !refusal(s, { kind: "shoot", targetId: f.id }));
        const action =
          i % 2 === 0 && foe ? ({ kind: "shoot", targetId: foe.id } as const) : anything(s, rng);
        const { state, events } = act(s, action, rng);
        for (const line of wordsFor(events, state))
          expect(line).not.toMatch(/undefined|NaN|null|foe_|\[object/);
        let done = false;
        void director.play(events, state).then(() => (done = true));
        const started = now;
        while (!done) {
          director.frame((now += 100), { width: 1200, height: 800 });
          await Promise.resolve();
          if (now - started > 60_000) throw new Error(`${action.kind} never ends`);
        }
        const facts = (x: Skirmish) =>
          Object.values(x.fighters).map((f) => [f.id, f.hp, f.down, f.tile, f.armor]);
        expect(facts(director.told), action.kind).toEqual(facts(state));
        s = state;
      }
    },
    20_000,
  );
});

const STATS = ["int", "ref", "dex", "tech", "cool", "will", "luck", "move", "body", "emp"];
const row = (item_id: string, slot: string, quantity = 1, ammo_loaded: number | null = null) => ({
  id: `row_${item_id}`,
  item_id,
  slot,
  quantity,
  condition: "normal",
  ammo_loaded,
  notes: null,
});
/** A fight with those in it, and what they were made from. */
function owned(rounds: Record<string, number>, holds?: "ap" | "fire", weapon = "heavy_pistol") {
  const pockets = pocketsOf({
    character: {
      character: { role: "nomad", name: "Vex" },
      stats: Object.fromEntries(STATS.map((s) => [s, 6])),
      skills: [],
      gear: [],
      finance: null,
    },
    vitals: { hp_current: 40, hp_max: 40, humanity_current: 60 },
    inventory: [
      row(weapon, "weapon", 1, weapon === "heavy_pistol" ? 8 : null),
      ...Object.entries(rounds).map(([id, n]) => row(id, "ammunition", n)),
    ],
    cyberware: [],
    sp: 0,
    injury: null,
    ...(holds && { loads: { row_heavy_pistol: holds } }),
  } as unknown as Parameters<typeof pocketsOf>[0]);
  const { guns: rows, sheet, ...rest } = pockets;
  const s = fightAt("g2", ["pistol"], seededRng(3), { sheet });
  const { self, guns } = enlist({ ...sheet, tile: s.fighters["you"]!.tile });
  const from: SavedFight["from"] = {
    sp: 0,
    guns: gunsOf(rows, { self, guns }),
    was: self.guns.map((g) => g.loaded),
    injury: null,
    ...rest,
  };
  return { s, from };
}
const reload = (s: Skirmish, with_: (typeof ROUNDS)[number]) =>
  act(s, { kind: "reload", with: with_ }, seededRng(1)).state;

describe("the rounds the player owns", () => {
  it("come in by kind, with what is in the gun said once it is not the ordinary sort", () => {
    const { s } = owned({ basic_ammo: 20, ap_ammo: 10 });
    expect(s.spare!.rounds).toEqual({ basic: 20, ap: 10 });
    expect(inGun(youIn(s))).toBe("basic");
    expect(inGun(youIn(owned({ basic_ammo: 20 }, "ap").s))).toBe("ap");
  });
  it("go back in the box they came out of, and the gun remembers", () => {
    const { s, from } = owned({ basic_ammo: 20, ap_ammo: 10 });
    const { left, loads: said, loaded } = usedUp(from, reload(s, "ap"));
    const now = Object.fromEntries(left.map((r) => [r.id, r.now]));
    // Eight ordinary ones out, eight that go through armor in.
    expect(now).toEqual({ row_basic_ammo: 28, row_ap_ammo: 2 });
    expect(said).toEqual({ row_heavy_pistol: "ap" });
    // It was full before and it is full now.
    expect(loaded).toEqual([]);
    expect(usedUp(from, s)).toMatchObject({ left: [], loaded: [], loads: {} });
  });
  it("go on a bowstring too, and an arrow nobody fired goes back in the box", () => {
    const { s, from } = owned({ poison_ammo: 10, biotoxin_ammo: 3 }, undefined, "bows_crossbows");
    expect(loads(s).map((c) => c.id)).toEqual(["basic", "poison", "biotoxin"]);
    const drawn = reload(s, "biotoxin");
    expect(youIn(drawn).loaded).toEqual([2]);
    expect(usedUp(from, drawn)).toMatchObject({ left: [], loaded: [], loads: {} });
    const [foe] = standing(drawn, "them");
    const near = but(drawn, "you", { tile: { col: foe!.tile.col - 1, row: foe!.tile.row } });
    const { state } = act(near, { kind: "shoot", targetId: foe!.id }, seededRng(2));
    expect(usedUp(from, state).left).toEqual([{ id: "row_biotoxin_ammo", now: 2 }]);
  });
  it("starts with their own arrows on the string, and lends some to whoever has none", () => {
    const { s, from } = owned({ basic_ammo: 10, poison_ammo: 4 }, undefined, "bows_crossbows");
    expect(s.spare!.rounds).toEqual({ basic: 8, poison: 4 });
    expect(usedUp(from, s).left).toEqual([]);
    // Taken off again for something nastier, they are the same ten they always were.
    expect(usedUp(from, reload(s, "poison")).left).toEqual([]);
    const spent = but(s, "you", { loaded: [1] });
    expect(usedUp(from, spent).left).toEqual([{ id: "row_basic_ammo", now: 9 }]);
    const none = owned({ basic_ammo: 0, poison_ammo: 4 }, undefined, "bows_crossbows");
    expect(youIn(none.s).loaded).toEqual([2]);
    for (const now of [none.s, reload(none.s, "poison")])
      expect(usedUp(none.from, now).left).toEqual([]);
  });
  it("are nobody's to make more of: what is in the gun and out of it always adds up", () => {
    const { s, from } = owned({ basic_ammo: 20, ap_ammo: 10, incendiary_ammo: 5 });
    const rng = seededRng(9);
    let now = s;
    let fired = 0;
    for (const kind of ["ap", "fire", "basic", "fire", "ap"] as const) {
      const [foe] = standing(now, "them");
      const close = but(but(now, foe!.id, { hp: 500, hpMax: 500 }), "you", {
        tile: { col: foe!.tile.col - 1, row: foe!.tile.row },
      });
      if (!refusal(close, { kind: "shoot", targetId: foe!.id })) {
        const before = youIn(close).loaded[0]!;
        const shot = act(close, { kind: "shoot", targetId: foe!.id }, rng).state;
        fired += before - youIn(shot).loaded[0]!;
        now = { ...shot, actions: 2, outcome: null };
      }
      if (!refusal(now, { kind: "reload", with: kind })) now = { ...reload(now, kind), actions: 2 };
    }
    const per = from.guns[0]!.per;
    const { left, loaded } = usedUp(from, now);
    const at = (id: string) => left.find((r) => r.id === id)?.now;
    const loose =
      (at("row_basic_ammo") ?? 20) + (at("row_ap_ammo") ?? 10) + (at("row_incendiary_ammo") ?? 5);
    const inIt = loaded[0]?.now ?? 8;
    expect(fired).toBeGreaterThan(0);
    // Rounding is never in the player's favor, and never by more than a round a kind.
    expect(loose + inIt).toBeLessThanOrEqual(43);
    expect(loose + inIt).toBeGreaterThanOrEqual(43 - fired * per - 5);
  });
});

describe("a fight that was saved", () => {
  const again = (saved: SavedFight, s: Skirmish) =>
    resume(
      {
        layout: null,
        arena: s.arena,
        cover: {},
        data: {},
        state: { combatants: {} },
      } as never as LiveEncounter,
      JSON.parse(JSON.stringify(saved)) as SavedFight,
    );
  it("comes back with what is in every gun, what is loose, and what is on the floor", () => {
    const { s, from } = owned({ basic_ammo: 20, ap_ammo: 10 });
    const by = standing(s, "them")[0]!.id;
    const lobs = [{ id: "l", kind: "frag" as const, at: youIn(s).tile, by }];
    const now = { ...reload(s, "ap"), lobs };
    const back = again(savedOf(now, s.arena, from), s);
    expect(inGun(youIn(back))).toBe("ap");
    expect(back.spare).toEqual(now.spare);
    expect(back.lobs).toEqual(lobs);
  });
  it("comes back from when there was only one kind of round", () => {
    const { s, from } = owned({ basic_ammo: 20 });
    const saved = savedOf(s, s.arena, from);
    const old = {
      ...saved,
      state: { ...saved.state, spare: { rounds: 12.5, per: [1] } },
      from: { ...from, rounds: from.rounds.map(({ id, n }) => ({ id, n })) },
    };
    const back = again(old, s);
    expect(back.spare!.rounds).toEqual({ basic: 12.5 });
    expect(
      refusal(but(back, "you", { loaded: [gunOf("heavy_pistol").magazine - 1] }), {
        kind: "reload",
      }),
    ).toBeNull();
    expect(usedUp(old.from, back).left).toEqual([{ id: "row_basic_ammo", now: 12 }]);
  });
});
