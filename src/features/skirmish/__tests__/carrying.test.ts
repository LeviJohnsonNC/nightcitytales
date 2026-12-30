/** The Items button: its card, what it does when it is used, and what it leaves. */
import { describe, expect, it, vi } from "vitest";
import { seededRng } from "@/engine";
import {
  act,
  ITEMS,
  itemsIn,
  refusal,
  standing,
  type ItemId,
  type Skirmish,
} from "@/engine/skirmish";
import { fightAt } from "@/engine/skirmish/__tests__/anywhere";
import { anything } from "@/engine/skirmish/__tests__/fixtures";
import { kindOfBlade } from "../skirmishCast";
import { itemGear } from "../skirmishGear";
import { gearAction, gearShot, handy, luckOn, wouldDo, type Pointing } from "../skirmishModel";
import { wordsFor } from "../skirmishWords";
import type { SkirmishSound } from "../sound/skirmishSound";
import { Director } from "../stage/director";

vi.mock("@/assets/neon-storm-front.mp3.asset.json", () => ({ default: { url: "music.mp3" } }));

const EVERYTHING = {
  gear: {
    airhypo: 1,
    medtech_bag: 1,
    road_flare: 3,
    grapple_gun: 1,
    rabbit: 1,
    last_stop: 1,
    vial_of_poison: 2,
    vial_of_biotoxin: 1,
  },
  chrome: [
    "popup_ranged",
    "cybereye_dartgun",
    "popup_grenade_launcher",
    "grapple_hand",
    "cybersnake",
  ],
};
const begin = (seed = 3, chrome = EVERYTHING.chrome) =>
  fightAt("g6", ["pistol", "smg"], seededRng(seed), {
    sheet: { ...EVERYTHING, chrome },
  });
const cards = (s: Skirmish) => itemsIn(s).map(({ id }) => itemGear(s, id));
const nowhere: Pointing = {
  mode: "item",
  tile: null,
  person: null,
  thing: null,
  way: "body",
  how: null,
  rig: null,
  what: null,
  item: null,
  round: null,
  luck: 0,
};

describe("the card", () => {
  it("has everything they brought, with what it does, what it costs and why not", () => {
    const s = begin();
    expect(cards(s).map((c) => c.what)).toEqual([...ITEMS]);
    for (const card of cards(s)) {
      expect(card.does, card.name).toBeTruthy();
      expect(card.cost, card.name).toMatch(/free|action|turn/i);
      expect(!!card.why, card.name).toBe(card.can.length === 0);
      for (const action of card.can) expect(refusal(s, action), card.name).toBeNull();
    }
    expect(handy(s, cards(s)).every((c) => !c.why)).toBe(true);
    const spent = { ...s, items: { ...s.items, hypo: 0 } };
    expect(itemGear(spent, "hypo")).toMatchObject({ left: 0, why: "You have used it up." });
  });
  it("offers nothing to somebody unhurt that only mends", () => {
    const as = (hp: number) => {
      const s = begin();
      return { ...s, fighters: { ...s.fighters, you: { ...s.fighters["you"]!, hp } } };
    };
    const s = as(begin().fighters["you"]!.hpMax);
    expect(itemGear(s, "hypo").why).toBe("You're not hurt.");
    expect(gearAction(itemGear(as(6), "hypo"), nowhere)).toMatchObject({ what: "hypo" });
  });
  it("says what a thing would do where it is pointed", () => {
    const s = begin();
    const you = s.fighters["you"]!.tile;
    const flare = itemGear(s, "flare");
    const tile = { ...you, col: you.col + 1 };
    expect(wouldDo(s, { ...nowhere, tile }, flare)?.[0]).toBe("Lights you up too");
    const line = itemGear(s, "grapple");
    const at = (line.can[0] as { at: typeof tile }).at;
    expect(wouldDo(s, { ...nowhere, tile: at }, line)).toEqual(["Come down here"]);
    expect(wouldDo(s, { ...nowhere, tile: you }, line)?.[0]).toBeTruthy();
  });
  it("gives the chance and the damage of what is fitted, and takes Luck", () => {
    const s = begin();
    for (const what of ["popgun", "dart"] as const) {
      const gear = itemGear(s, what);
      const id = (gear.can[0] as { targetId: string } | undefined)?.targetId;
      if (!id) continue;
      const shot = gearShot(s, s.fighters[id]!, gear, null)!;
      expect(shot.tenths, what).toBe(shot.odds!.tenths);
      expect(!!shot.lasts).toBe(what === "dart");
      const most = luckOn({ ...s, luck: 6 }, { ...nowhere, person: id }, gear);
      expect(most?.most ?? 0).toBeGreaterThanOrEqual(0);
    }
  });
});

describe("what they are holding", () => {
  it("is nothing, for an edge that is not in a hand", () => {
    expect(["vampyres", "talon", "snake"].map((b) => kindOfBlade(b as "snake"))).toEqual([
      null,
      null,
      null,
    ]);
  });
});

const BROKEN = /undefined|NaN|null|foe_|\[object/;
describe("the director, with all of it", () => {
  const quiet = { play: () => {} } as unknown as SkirmishSound;
  const tell = async (seed: number, prefer: ItemId | "snake") => {
    const rng = seededRng(seed);
    let s = begin(seed);
    const director = new Director(
      s,
      () => null,
      quiet,
      () => false,
    );
    let now = performance.now();
    let told = 0;
    for (let i = 0; i < 16 && !s.outcome; i++) {
      if (prefer === "rabbit" && i === 0) {
        const you = { ...s.fighters["you"]!, pinnedBy: standing(s, "them")[0]!.id };
        s = { ...s, fighters: { ...s.fighters, you } };
        director.told = { ...director.told, fighters: { ...director.told.fighters, you } };
      }
      if (prefer === "hypo" || prefer === "bag") {
        const you = { ...s.fighters["you"]!, hp: Math.min(9, s.fighters["you"]!.hp) };
        s = { ...s, fighters: { ...s.fighters, you } };
        director.told = { ...director.told, fighters: { ...director.told.fighters, you } };
      }
      const strikes = standing(s, "them").find(
        (f) => !refusal(s, { kind: "strike", targetId: f.id }),
      );
      const first =
        prefer === "snake"
          ? strikes && ({ kind: "strike", targetId: strikes.id } as const)
          : itemGear(s, prefer).can[Math.floor(rng() * itemGear(s, prefer).can.length)];
      if (first) told++;
      const action = first ?? anything(s, rng);
      const { state, events } = act(s, action, rng);
      for (const line of wordsFor(events, state)) expect(line).not.toMatch(BROKEN);
      let done = false;
      void director.play(events, state).then(() => (done = true));
      const started = now;
      while (!done) {
        const { people } = director.frame((now += 100), { width: 1200, height: 800 });
        for (const p of Object.values(people))
          if (!Number.isFinite(p.at.x + p.at.y)) throw new Error(`${prefer}: lost somebody`);
        await Promise.resolve();
        if (now - started > 60_000) throw new Error(`${prefer} never ends`);
      }
      const facts = (x: Skirmish) => [
        Object.values(x.fighters).map((f) => [f.id, f.hp, f.down, f.tile, f.loaded]),
        x.arena.cover?.map((c) => c.id),
        x.items,
        x.flares ?? [],
      ];
      expect(facts(director.told), prefer).toEqual(facts(state));
      s = state;
    }
    return told;
  };
  it.each([...ITEMS, "snake"] as const)(
    "tells what %s does, and ends where the fight did",
    async (what) => {
      let told = 0;
      for (const seed of [4, 9]) told += await tell(seed, what);
      expect(told).toBeGreaterThan(0);
    },
    20_000,
  );
});
