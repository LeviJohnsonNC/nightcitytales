/** What is on their arm and what is in their hand: a shield, a stun gun, and any blade they
 * brought. */
import { describe, expect, it } from "vitest";
import { seededRng } from "../../dice";
import {
  act,
  bladeOf,
  gunOf,
  refusal,
  SKIRMISH,
  standing,
  wardOf,
  wardUp,
  youIn,
  type Fighter,
  type Skirmish,
  type SkirmishAction,
  type SkirmishEvent,
} from "..";
import { fightAt } from "./anywhere";

const HP = SKIRMISH.kit.ward.hp;
const but = (s: Skirmish, id: string, with_: Partial<Fighter>): Skirmish => ({
  ...s,
  fighters: { ...s.fighters, [id]: { ...s.fighters[id]!, ...with_ } },
});
const only = <T extends SkirmishEvent["type"]>(events: SkirmishEvent[], type: T) =>
  events.filter((e): e is Extract<SkirmishEvent, { type: T }> => e.type === type);
const PISTOL = { id: "p", itemId: "heavy_pistol", loaded: 8, total: 12 };
const RIFLE = { id: "r", itemId: "assault_rifle", loaded: 25, total: 12 };
/** One gun out, somebody with a gun across the room, and a shield. */
const stand = (sheet: Parameters<typeof fightAt>[3] = {}, seed = 4) =>
  fightAt("g2", ["pistol"], seededRng(seed), sheet);
/** The same in a room with nothing in it to hide behind, or to set light to. */
const bare = (s: Skirmish): Skirmish => ({ ...s, arena: { ...s.arena, cover: [] } });
/** Everything that ever lands on the player, over a good many turns of standing there. */
function endure(s: Skirmish, turns: number, seed: number) {
  const rng = seededRng(seed);
  const events: SkirmishEvent[] = [];
  const at: Skirmish[] = [s];
  for (let i = 0; i < turns && !s.outcome; i++) {
    const done = act(s, { kind: "end" }, rng);
    events.push(...done.events);
    at.push((s = done.state));
  }
  return { s, events, at };
}
const landed = (events: SkirmishEvent[]) => [
  ...only(events, "shot").flatMap((e) => (e.targetId === "you" ? e.impacts : [])),
  ...only(events, "strike").flatMap((e) => (e.targetId === "you" ? [e.impact] : [])),
];

describe("a shield", () => {
  it("is there only for whoever brought one", () => {
    expect(wardOf(stand())).toBeNull();
    expect(wardUp(stand())).toBe(false);
    expect(wardOf(stand({ sheet: { guns: [PISTOL], ward: true } }))).toEqual({
      left: HP,
      away: false,
    });
  });
  it("is out of the way while both hands are on something, and back up after", () => {
    let s = stand({ sheet: { guns: [RIFLE, PISTOL], ward: true } });
    expect(gunOf(youIn(s).guns[0]!).kind).toBe("rifle");
    expect(wardUp(s)).toBe(false);
    s = act(s, { kind: "swap" }, seededRng(1)).state;
    expect(wardUp(s)).toBe(true);
    // A great sword in the other pocket is nobody's business until it is what they are holding.
    const big = stand({
      sheet: { guns: [], blades: [{ itemId: "very_heavy_melee", total: 12 }], ward: true },
    });
    expect(bladeOf(youIn(big).blade!).bothHands).toBe(true);
    expect(wardUp(big)).toBe(false);
    const { state } = act(big, { kind: "swap", to: "fists" }, seededRng(1));
    expect(wardUp(state)).toBe(true);
  });
  it("takes what would have hit them, all of it, until it comes apart", () => {
    let broke = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const s = stand({ sheet: { guns: [PISTOL], ward: true } }, seed);
      const { events, s: after } = endure(s, 12, seed);
      let left = HP;
      for (const i of landed(events)) {
        if (left > 0 && (i.damage || i.ward !== undefined)) {
          expect(i.ward).toBeLessThan(left);
          expect(i.damage).toBe(0);
          left = i.ward!;
        } else expect(i.ward).toBeUndefined();
      }
      expect(after.ward).toBe(left);
      if (left === 0) broke++;
    }
    expect(broke).toBeGreaterThan(4);
  });
  it("leaves them exactly as they were behind it, and spares what they are wearing", () => {
    const s = bare(stand({ sheet: { guns: [PISTOL], ward: true } }));
    for (let seed = 1; seed <= 30; seed++) {
      const { state, events } = act({ ...s, ward: 99 }, { kind: "end" }, seededRng(seed));
      if (!landed(events).some((i) => i.ward !== undefined)) continue;
      expect(youIn(state).hp).toBe(youIn(s).hp);
      expect(state.tally.struck).toBe(0);
      return;
    }
    throw new Error("Nobody ever hit it.");
  });
  it("is worth having", () => {
    const hurt = (ward: boolean) => {
      let n = 0;
      for (let seed = 1; seed <= 25; seed++) {
        const s = bare(stand({ sheet: { guns: [PISTOL], ward } }, seed));
        n += youIn(s).hp - youIn(endure(s, 4, seed).s).hp;
      }
      return n;
    };
    expect(hurt(true)).toBeLessThan(hurt(false) * 0.75);
  });
});

/** The player up close to somebody who will not take much more. */
function close(sheet: NonNullable<Parameters<typeof fightAt>[3]>["sheet"], hp: number, seed = 4) {
  let s = stand({ ...(sheet && { sheet }) }, seed);
  const [foe] = standing(s, "them");
  const { col, row } = youIn(s).tile;
  const tile = [
    { col: col + 1, row },
    { col: col - 1, row },
    { col, row: row + 1 },
    { col, row: row - 1 },
  ].find((at) => {
    const there = but(s, foe!.id, { tile: at, hp });
    return !refusal(there, { kind: "strike", targetId: foe!.id }) || youIn(s).gun >= 0;
  })!;
  s = but(s, foe!.id, { tile, hp, armor: 0 });
  return { s, id: foe!.id };
}
/** Do it until it lands. */
function until(s: Skirmish, action: SkirmishAction, id: string) {
  for (let seed = 1; seed < 60; seed++) {
    const { state } = act(s, action, seededRng(seed));
    if (state.fighters[id]!.down) return state;
  }
  throw new Error("It never landed.");
}

describe("a stun gun", () => {
  const STUN = { id: "s", itemId: "stun_gun", loaded: 8, total: 12 };
  it("is its own gun, and only good for the middle of somebody", () => {
    const s = stand({ sheet: { guns: [STUN] } });
    expect(youIn(s).guns).toEqual(["stun_gun"]);
    expect(gunOf("stun_gun").ways).toEqual(["body"]);
  });
  it("puts people out and leaves them breathing, where a pistol does not", () => {
    const shot = (gun: typeof STUN) => {
      const { s, id } = close({ guns: [gun] }, 1);
      return until(s, { kind: "shoot", targetId: id, how: "body" }, id).fighters[id]!;
    };
    expect(shot(STUN)).toMatchObject({ down: true, dozing: true });
    expect(shot(STUN).beyond).toBeFalsy();
    expect(shot(PISTOL).dozing).toBeFalsy();
  });
});

describe("what they swing", () => {
  const blades = [
    { itemId: "light_melee", total: 11 },
    { itemId: "stun_baton", total: 11 },
    { itemId: "heavy_melee", total: 11 },
  ];
  it("is the hardest thing they have, with everything else to hand", () => {
    const s = stand({ sheet: { guns: [], blades } });
    const all = s.arms!.map((a) => a.blade);
    expect(all).toContain("baton");
    expect(all).toContain("fists");
    expect(new Set(all).size).toBe(all.length);
    expect(youIn(s).blade).toBe(all[0]);
  });
  it("can be changed for nothing, for anything they brought and nothing they did not", () => {
    const s = stand({ sheet: { guns: [], blades } });
    const { state, events } = act(s, { kind: "swap", to: "baton" }, seededRng(1));
    expect(youIn(state).blade).toBe("baton");
    expect(state.actions).toBe(s.actions);
    expect(events).toEqual([expect.objectContaining({ type: "swap", id: "you", blade: "baton" })]);
    expect(refusal(state, { kind: "swap", to: "baton" })).toBeTruthy();
    expect(refusal(state, { kind: "swap", to: "claws" })).toBeTruthy();
  });
  it("decides whether whoever it finishes gets up again", () => {
    const { s, id } = close({ guns: [], blades }, 1);
    const swung = (to: "baton" | "knife") => {
      const state = youIn(s).blade === to ? s : act(s, { kind: "swap", to }, seededRng(1)).state;
      return until(state, { kind: "strike", targetId: id }, id).fighters[id]!;
    };
    expect(swung("baton").dozing).toBe(true);
    expect(swung("knife").dozing).toBeFalsy();
  });
  it("still loads from before there was a choice", () => {
    const { arms: _, ...old } = stand({ sheet: { guns: [], blades } });
    expect(refusal(old, { kind: "swap", to: "baton" })).toBeTruthy();
    expect(() => act(old, { kind: "end" }, seededRng(1))).not.toThrow();
  });
});

describe("a Pain Editor", () => {
  const brink = (numb: boolean, hp = 3) => {
    const s = bare(stand({ sheet: { guns: [PISTOL], numb } }));
    return but(s, "you", { hp });
  };
  /** The first thing to land on somebody with next to nothing left. */
  const first = (numb: boolean) => {
    for (let seed = 1; seed < 40; seed++) {
      const { s, events, at } = endure(brink(numb), 1, seed);
      if (landed(events).some((i) => i.damage >= 3)) return { s, events, at };
    }
    throw new Error("nobody ever hit them");
  };
  it("keeps them up through what should have put them down, once", () => {
    expect(first(false).s.outcome).toBe("lost");
    const { s, events } = first(true);
    expect(s.outcome).toBeNull();
    expect(youIn(s).hp).toBe(1);
    expect(only(events, "stood")).toHaveLength(1);
    // It is said after whatever did it, and what did it says how they are left.
    expect(landed(events).at(-1)!.hp).toBe(1);
    const again = endure(JSON.parse(JSON.stringify(s)) as Skirmish, 12, 3);
    expect(only(again.events, "stood")).toHaveLength(0);
    expect(again.s.outcome).toBe("lost");
  });
  it("is nothing to do with anybody else", () => {
    const s = brink(true, 30);
    const foe = standing(s, "them")[0]!;
    const near = but(s, foe.id, { hp: 1, armor: 0 });
    for (let seed = 1; seed < 20; seed++) {
      const done = act(near, { kind: "shoot", targetId: foe.id }, seededRng(seed));
      expect(only(done.events, "stood")).toHaveLength(0);
    }
  });
});
