import { describe, expect, it } from "vitest";
import { seededRng } from "../../dice";
import { tileKey, tilesFor, type Tile } from "../../grid";
import {
  act,
  bagged,
  blastArea,
  caughtBy,
  grenadeOf,
  GRENADES,
  metresOf,
  plans,
  refusal,
  shotOdds,
  SKIRMISH,
  smoked,
  standing,
  startSkirmish,
  youIn,
  type Fighter,
  type GrenadeId,
  type Skirmish,
  type SkirmishEvent,
} from "..";

const but = (s: Skirmish, id: string, with_: Partial<Fighter>): Skirmish => ({
  ...s,
  fighters: { ...s.fighters, [id]: { ...s.fighters[id]!, ...with_ } },
});
const only = <T extends SkirmishEvent["type"]>(events: SkirmishEvent[], type: T) =>
  events.filter((e): e is Extract<SkirmishEvent, { type: T }> => e.type === type);

/** The yard, with one of them left and one of every kind of grenade to throw at them. */
function yard(what: GrenadeId, with_: Partial<Fighter> = {}, seed = 3) {
  const s = startSkirmish("yard", seededRng(seed), "solo");
  const [one, ...rest] = standing(s, "them");
  const alone: Skirmish = {
    ...s,
    setup: null,
    grenades: { [what]: 1 },
    order: s.order.filter((id) => !rest.some((r) => r.id === id)),
  };
  const id = one!.id;
  // Somewhere they can be thrown at, and that is nowhere near the player.
  const at = tilesFor(s.arena).find(
    (t) =>
      metresOf(t, youIn(s).tile) >= 9 &&
      metresOf(t, youIn(s).tile) <= SKIRMISH.grenade.range &&
      !refusal(alone, { kind: "throw", at: t, what }) &&
      !refusal(alone, { kind: "throw", at: { ...t, col: t.col + 1 }, what }),
  )!;
  return { s: but(alone, id, { tile: at, ...with_ }), id, at };
}
const toss = (s: Skirmish, at: Tile, what: GrenadeId, seed = 5) => {
  const done = act(s, { kind: "throw", at, what }, seededRng(seed));
  return { ...done, blast: only(done.events, "blast")[0]! };
};

describe("every kind of grenade", () => {
  it.each(GRENADES)("throws one %s, and only that one", (what) => {
    const { s, at } = yard(what);
    const both = { ...s, grenades: { ...s.grenades, [what]: 2 } };
    const other = GRENADES.find((g) => g !== what)!;
    expect(refusal(both, { kind: "throw", at, what: other })).toBeTruthy();
    const done = toss(both, at, what);
    expect(done.blast.kind).toBe(what);
    expect(bagged(done.state.grenades)).toEqual([{ id: what, n: 1 }]);
  });

  it("breaks furniture only where it blows up", () => {
    for (const what of GRENADES) {
      const { s, at } = yard(what);
      const beside = blastArea(s, at).cover.length;
      const { blast } = toss(s, at, what);
      if (what === "frag") expect(blast.cover.length).toBe(beside);
      else expect(blast.cover, what).toEqual([]);
    }
  });

  it("offers only those it would do anything to", () => {
    const thing = yard("poison", { role: "drone" });
    expect(caughtBy(thing.s, thing.at, "poison")).toEqual([]);
    expect(caughtBy(thing.s, thing.at, "emp")).toEqual([thing.id]);
    const person = yard("poison", { role: "gunner" });
    expect(caughtBy(person.s, person.at, "poison")).toEqual([person.id]);
  });
});

describe("what each kind does", () => {
  it("fire: a little at once, and the floor and whoever is on it alight", () => {
    const { s, id, at } = yard("fire", { role: "gunner", hp: 26, hpMax: 26, armor: 0 });
    const { state, blast } = toss(s, at, "fire");
    const [least, most] = grenadeOf("fire").damage!;
    expect(blast.hurt[0]!.damage).toBeLessThanOrEqual(most);
    expect(blast.hurt[0]!.damage).toBeGreaterThanOrEqual(Math.floor(least * 0.6));
    expect(state.fighters[id]!.burning).toBe("you");
    expect(state.fires.length).toBeGreaterThan(4);
  });

  it("flashbang: nobody hurt, whoever is beside it stopped, and all of them shooting blind", () => {
    const { s, id, at } = yard("flash", { role: "gunner" });
    const { state, blast } = toss(s, at, "flash");
    expect(blast.hurt).toEqual([]);
    expect(state.fighters[id]).toMatchObject({ dazed: "blind", staggered: true });
    const far = yard("flash", { role: "gunner" });
    const away = { ...far.at, col: far.at.col + 2 };
    const seen = toss(but(far.s, far.id, { tile: away }), far.at, "flash").state;
    if (seen.fighters[far.id]!.dazed) expect(seen.fighters[far.id]!.staggered).toBe(false);
  });

  it("flashbang: the player too, if they are fool enough, until they have had a turn", () => {
    const { s, id } = yard("flash", { role: "gunner" });
    const here = youIn(s).tile;
    const close = { ...s, actions: 2 };
    if (refusal(close, { kind: "throw", at: here, what: "flash" })) return;
    const { state } = toss(close, here, "flash");
    expect(youIn(state).dazed).toBe("blind");
    const clear = { ...s, order: s.order };
    const worse = shotOdds(state, youIn(state), state.fighters[id]!);
    const before = shotOdds(clear, youIn(clear), clear.fighters[id]!);
    if (worse && before) expect(worse.tenths).toBeLessThan(before.tenths);
    const next = act(state, { kind: "end" }, seededRng(4)).state;
    expect(youIn(next).dazed).toBeNull();
  });

  it("smoke: in the way of every shot into it, theirs and the player's, and then it clears", () => {
    const { s, id, at } = yard("smoke", { role: "gunner" });
    let { state } = toss(s, at, "smoke");
    expect(state.clouds).toMatchObject([{ kind: "smoke" }]);
    const you = youIn(state);
    const foe = state.fighters[id]!;
    expect(smoked(state, you.tile, foe.tile)).toBe(true);
    const clear = { ...state, clouds: [] };
    for (const [a, b] of [
      [you, foe],
      [foe, you],
    ] as const) {
      const [through, without] = [shotOdds(state, a, b), shotOdds(clear, a, b)];
      expect(!!through).toBe(!!without);
      if (!through || !without) continue;
      expect(through.tenths).toBe(Math.max(1, without.tenths - 4));
      expect(through.parts.map((p) => p.label)).toContain("Smoke");
    }
    for (let i = 0; i < 4 && state.clouds.length; i++) {
      const done = act({ ...state, outcome: null }, { kind: "end" }, seededRng(i));
      state = done.state;
      if (!state.clouds.length) expect(only(done.events, "thins")).toHaveLength(1);
    }
    expect(state.clouds).toEqual([]);
  });

  it("teargas: whoever is in it is blind, and nobody else walks in", () => {
    const { s, id, at } = yard("gas", { role: "gunner" });
    const { state } = toss(s, at, "gas");
    expect(state.fighters[id]!.dazed).toBe("blind");
    const gas = new Set(state.clouds[0]!.tiles.map(tileKey));
    // Somebody who starts out of it does not plan to end up in it.
    const out = tilesFor(s.arena).find(
      (t) => !gas.has(tileKey(t)) && metresOf(t, at) < 9 && metresOf(t, at) > 6,
    )!;
    const [plan] = plans(but(state, id, { tile: out, dazed: null }));
    expect(gas.has(tileKey(plan!.path.at(-1) ?? out))).toBe(false);
  });

  it("EMP: hurts a machine, stops a chromer and jams anybody else's gun", () => {
    const drone = yard("emp", { role: "drone", hp: 30, hpMax: 30, armor: 0 });
    expect(toss(drone.s, drone.at, "emp").blast.hurt[0]!.damage).toBeGreaterThanOrEqual(10);
    const gunner = yard("emp", { role: "gunner" });
    const { state, blast } = toss(gunner.s, gunner.at, "emp");
    expect(blast.hurt).toEqual([]);
    expect(state.fighters[gunner.id]!.trouble).toBe("jammed");
  });

  it("sleep: only once they are hurt, and nobody dies of it", () => {
    const fresh = yard("sleep", { role: "gunner", hp: 26, hpMax: 26 });
    const awake = toss(fresh.s, fresh.at, "sleep");
    expect(awake.blast.slept).toBeUndefined();
    expect(awake.state.fighters[fresh.id]).toMatchObject({ down: false, staggered: true });
    const hurt = yard("sleep", { role: "gunner", hp: 12, hpMax: 26 });
    const { state, blast } = toss(hurt.s, hurt.at, "sleep");
    expect(blast.slept).toEqual([hurt.id]);
    expect(state.fighters[hurt.id]).toMatchObject({ down: true, dozing: true });
    expect(state.fighters[hurt.id]!.beyond).toBeFalsy();
    expect(state.outcome).toBe("won");
  });

  it("poison goes past armor, and biotoxin leaves nobody to be got back up", () => {
    const plated = { role: "heavy" as const, armor: 4, hp: 46, hpMax: 46 };
    for (const what of ["poison", "biotoxin"] as const) {
      const { s, at } = yard(what, plated);
      const [least, most] = grenadeOf(what).damage!;
      const { damage } = toss(s, at, what).blast.hurt[0]!;
      expect(damage).toBeGreaterThanOrEqual(least);
      expect(damage).toBeLessThanOrEqual(most);
    }
    const weak = { role: "gunner" as const, hp: 3 };
    const [p, b] = [yard("poison", weak), yard("biotoxin", weak)];
    expect(toss(p.s, p.at, "poison").state.fighters[p.id]!.beyond).toBeFalsy();
    expect(toss(b.s, b.at, "biotoxin").state.fighters[b.id]!.beyond).toBe(true);
  });
});
