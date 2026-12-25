/** Everything a gun can be loaded with, the guns that are not like the others, and theirs. */
import { describe, expect, it } from "vitest";
import { seededRng } from "../../dice";
import { tileKey, type Tile } from "../../grid";
import {
  act,
  backTo,
  bite,
  choices,
  gunOf,
  inGun,
  lobArea,
  metresOf,
  nextRound,
  plans,
  refill,
  refusal,
  rangeOf,
  roundsLeft,
  shotOdds,
  SKIRMISH,
  sprayOf,
  standing,
  startSkirmish,
  takesOf,
  tankShows,
  waysAt,
  youIn,
  type Fighter,
  type GunId,
  type RoundId,
  type Skirmish,
  type SkirmishAction,
  type SkirmishEvent,
} from "..";

const but = (s: Skirmish, id: string, with_: Partial<Fighter>): Skirmish => ({
  ...s,
  fighters: { ...s.fighters, [id]: { ...s.fighters[id]!, ...with_ } },
});
const did = <T extends SkirmishEvent["type"]>(events: SkirmishEvent[], type: T) =>
  events.filter((e): e is Extract<SkirmishEvent, { type: T }> => e.type === type);
/** Every die comes up this many tenths of the way through it. */
const always = (n: number) => () => n;
const GOOD = always(0.65),
  BEST = always(0.999);

/** The club with nothing in it but the player, one of these, and one of them in the open. */
function range(
  gun: GunId,
  {
    round,
    rounds = { [round ?? takesOf(gun)[0]!]: 50 },
    ...foe
  }: Partial<Fighter> & {
    round?: RoundId;
    rounds?: Partial<Record<RoundId, number>>;
  } = {},
) {
  const s = startSkirmish("club", seededRng(4), "solo");
  const [one, ...rest] = standing(s, "them");
  const empty: Skirmish = {
    ...s,
    setup: null,
    arena: { ...s.arena, cover: [] },
    cover: {},
    spare: { rounds, per: [1] },
    order: s.order.filter((id) => !rest.some((r) => r.id === id)),
    fighters: Object.fromEntries(
      Object.entries(s.fighters).filter(([id]) => !rest.some((r) => r.id === id)),
    ),
  };
  const you = but(empty, "you", {
    guns: [gun],
    gun: 0,
    loaded: [gunOf(gun).magazine],
    aims: [12],
    holds: [round ?? takesOf(gun)[0]!],
    tile: { col: 6, row: 5 },
  });
  return {
    s: but(you, one!.id, { tile: { col: 8, row: 5 }, hp: 60, hpMax: 60, armor: 4, ...foe }),
    id: one!.id,
  };
}
const shoot = (s: Skirmish, targetId: string, rng = GOOD) =>
  act(s, { kind: "shoot", targetId }, rng);
const hurt = (events: SkirmishEvent[]) =>
  did(events, "shot").flatMap((e) => e.impacts.map((i) => i.damage));

describe("what a gun is loaded with", () => {
  it("goes through armor, or is stopped by twice as much of it", () => {
    const does = (round: RoundId, armor: number) => {
      const { s, id } = range("heavy_pistol", { round, armor });
      return hurt(shoot(s, id).events)[0]!;
    };
    expect(does("ap", 6)).toBe(does("basic", 0));
    expect(does("hollow", 0)).toBeGreaterThan(does("basic", 0));
    expect(does("hollow", 7)).toBeLessThan(does("ap", 7));
    expect(does("rubber", 0)).toBeLessThan(does("basic", 0));
  });
  it("is what the card says it will be", () => {
    for (const round of takesOf("heavy_pistol"))
      for (const armor of [0, 3, 7]) {
        const { s, id } = range("heavy_pistol", { round, armor });
        const said = bite("heavy_pistol", round, s.fighters[id]!);
        const [got] = hurt(shoot(s, id).events);
        const soaked = (n: number) =>
          n && Math.max(1, n - Math.min(said.armor, Math.floor(n * SKIRMISH.armor.most)));
        expect(got, round).toBeGreaterThanOrEqual(soaked(said.range[0]));
        expect(got, round).toBeLessThanOrEqual(soaked(said.range[1]));
      }
  });
  it("sets them on fire, and leaves somebody dressed for it alone", () => {
    const { s, id } = range("heavy_pistol", { round: "fire" });
    expect(did(shoot(s, id).events, "alight")).toHaveLength(1);
    const { s: suited, id: them } = range("heavy_pistol", { round: "fire", role: "burner" });
    expect(did(shoot(suited, them).events, "alight")).toHaveLength(0);
  });
  it("puts them down without killing them, and never takes a piece off", () => {
    const { s, id } = range("heavy_pistol", { round: "rubber", hp: 3 });
    const { state, events } = shoot(s, id, BEST);
    expect(state.fighters[id]).toMatchObject({ down: true, dozing: true });
    expect(did(events, "shot")[0]!.impacts[0]!.grade).toBe("hit");
  });
  it("goes on working for three turns, past any armor", () => {
    for (const round of ["poison", "biotoxin"] as const) {
      const first = ((r) => shoot(r.s, r.id))(
        range("crossbow", { round, armor: 7, hp: 90, hpMax: 90 }),
      );
      let { state } = first;
      const id = standing(state, "them")[0]!.id;
      const took: number[] = [];
      for (let i = 0; i < 5 && !state.fighters[id]!.down; i++) {
        const next = act(but(state, "you", { hp: 200, hpMax: 200 }), { kind: "end" }, GOOD);
        took.push(...did(next.events, "sick").map((e) => e.damage));
        state = next.state;
      }
      expect(took, round).toHaveLength(3);
      const { dose } = SKIRMISH.rounds.kinds[round];
      // The same again, there and then.
      for (const n of [...hurt(first.events), ...took])
        expect(n >= dose[0]! && n <= dose[1]!, round).toBe(true);
    }
  });
  it("sends the wounded to sleep, and only makes the rest of them sway", () => {
    const well = range("crossbow", { round: "sleep" });
    const swaying = shoot(well.s, well.id);
    expect(did(swaying.events, "slept")).toHaveLength(0);
    expect(swaying.state.fighters[well.id]!.staggered).toBe(true);
    const worse = range("crossbow", { round: "sleep", hp: 40 });
    const out = shoot(worse.s, worse.id);
    expect(did(out.events, "slept")).toHaveLength(1);
    expect(out.state.fighters[worse.id]).toMatchObject({ down: true, dozing: true });
    expect(out.state.fighters[worse.id]!.beyond).toBeFalsy();
  });
  it("finds its way round what they are doing about it, up to a point", () => {
    const at = (round: RoundId, foe: Partial<Fighter>) => {
      const { s, id } = range("heavy_pistol", { round, ...foe });
      return shotOdds(s, youIn(s), s.fighters[id]!)!;
    };
    expect(at("smart", {}).tenths).toBe(at("basic", {}).tenths);
    expect(at("smart", { dodging: true }).tenths).toBeGreaterThan(
      at("basic", { dodging: true }).tenths,
    );
    const parts = at("smart", { dodging: true }).parts.map((p) => p.tenths);
    expect(Math.max(...parts.slice(1))).toBeLessThanOrEqual(3);
  });
});

describe("reloading", () => {
  const kinds = { basic: 5, ap: 4, smart: 6 };
  it("tops it up with more of the same, unless told otherwise", () => {
    const { s } = range("heavy_pistol", { rounds: kinds });
    const short = but(s, "you", { loaded: [1] });
    const { state } = act(short, { kind: "reload" }, GOOD);
    expect(inGun(youIn(state))).toBe("basic");
    expect(youIn(state).loaded[0]! - 1).toBe(5 - state.spare!.rounds.basic!);
  });
  it("puts what was in it back in the pocket when it is a different kind", () => {
    const { s } = range("heavy_pistol", { rounds: kinds });
    const before = roundsLeft(s.spare!.rounds) + youIn(s).loaded[0]!;
    const { state, events } = act(s, { kind: "reload", with: "ap" }, GOOD);
    expect(did(events, "reload")[0]!.round).toBe("ap");
    expect(inGun(youIn(state))).toBe("ap");
    expect(youIn(state).loaded[0]).toBe(Math.min(4, gunOf("heavy_pistol").magazine));
    expect(roundsLeft(state.spare!.rounds) + youIn(state).loaded[0]!).toBe(before);
    expect(state.spare!.rounds.basic).toBe(5 + youIn(s).loaded[0]!);
  });
  it("loads whatever there is when there is no more of that, and says no to the rest", () => {
    const { s } = range("heavy_pistol", { rounds: { ap: 3 } });
    expect(nextRound(s)).toBe("ap");
    const no = (action: Partial<Extract<SkirmishAction, { kind: "reload" }>>) =>
      refusal(s, { kind: "reload", ...action });
    expect(no({})).toBe("Already full.");
    expect(no({ with: "ap" })).toBeNull();
    expect(no({ with: "poison" })).toMatch(/don't go/);
    expect(no({ with: "hollow" })).toMatch(/no more/);
    const steered = { ...s, spare: { rounds: { smart: 9 }, per: [1] } };
    expect(refusal(steered, { kind: "reload", with: "smart" })).toMatch(/Scope/);
    expect(nextRound(steered)).toBeNull();
    expect(refusal({ ...steered, scope: true }, { kind: "reload", with: "smart" })).toBeNull();
  });
  it("offers what there is any of, what is in it already first", () => {
    const { s } = range("heavy_pistol", { round: "ap", rounds: kinds });
    expect(choices(s).map((c) => c.id)).toEqual(["ap", "basic", "smart"]);
    expect(refill(s, "basic")).toBe(Math.min(5, gunOf("heavy_pistol").magazine));
  });
  it("takes the whole turn with some of them", () => {
    const { s } = range("railgun");
    const empty = but(s, "you", { loaded: [0] });
    expect(act(empty, { kind: "reload" }, GOOD).state.actions).toBe(0);
    expect(refusal({ ...empty, actions: 1 }, { kind: "reload" })).toMatch(/whole turn/);
  });
});

describe("the odd ones out", () => {
  it("burns everybody down one way, whatever they are behind", () => {
    const { s, id } = range("flamethrower");
    const friend: Fighter = { ...s.fighters[id]!, id: "pal", side: "you", role: "tough" };
    const both: Skirmish = {
      ...s,
      order: [...s.order, "pal"],
      fighters: { ...s.fighters, pal: { ...friend, tile: { col: 7, row: 5 } } },
    };
    const { state, events } = shoot(both, id);
    const [burst] = did(events, "torch");
    expect(burst!.hurt.map((h) => h.id).sort()).toEqual([id, "pal"].sort());
    expect(state.fighters[id]!.burning).toBe("you");
    expect(state.fires.length).toBeGreaterThan(0);
    expect(state.fires.map((f) => tileKey(f.tile))).not.toContain(tileKey(youIn(s).tile));
  });
  it("does not reach far, and says so", () => {
    const { s, id } = range("flamethrower", { tile: { col: 12, row: 5 } });
    expect(refusal(s, { kind: "shoot", targetId: id })).toMatch(/Too far/);
  });
  it("widens as it goes", () => {
    const { s } = range("flamethrower");
    const { tiles } = sprayOf(s, { col: 6, row: 5 }, { col: 9, row: 5 }, "flamethrower");
    const across = (col: number) => tiles.filter((t) => t.col === col).length;
    expect(across(7)).toBeGreaterThan(0);
    expect(across(9)).toBeGreaterThanOrEqual(across(7));
    expect(tiles.some((t) => t.col <= 6)).toBe(false);
  });
  it("goes through them, and through whoever is behind them", () => {
    const { s, id } = range("railgun", { armor: 12 });
    const row = (n: number): [string, Fighter] => [
      `more_${n}`,
      { ...s.fighters[id]!, id: `more_${n}`, tile: { col: 8 + n, row: 5 + (n === 3 ? 3 : 0) } },
    ];
    const line: Skirmish = {
      ...s,
      order: [...s.order, "more_1", "more_2", "more_3"],
      fighters: { ...s.fighters, ...Object.fromEntries([row(1), row(2), row(3)]) },
    };
    const [shot] = did(shoot(line, id).events, "shot");
    expect(shot!.impacts[0]!.soaked).toBe(0);
    expect(shot!.through!.map((h) => h.id)).toEqual(["more_1", "more_2"]);
  });
  it("is as good the second time, and only that one is", () => {
    const again = (gun: GunId) => {
      const { s, id } = range(gun);
      const odds = (shots: number) =>
        shotOdds({ ...s, shots }, youIn(s), s.fighters[id]!, { how: "body" })!.tenths;
      return odds(0) - odds(1);
    };
    expect(again("malorian")).toBe(0);
    expect(again("very_heavy_pistol")).toBeGreaterThan(0);
  });
  it("cooks a machine, and the gun of anybody who is not one", () => {
    const { s, id } = range("microwaver", { role: "chromer" });
    const done = shoot(s, id);
    expect(hurt(done.events)[0]).toBeGreaterThan(0);
    expect(done.state.fighters[id]!.staggered).toBe(true);
    const plain = range("microwaver", { role: "tough", guns: ["service_pistol"], gun: 0 });
    const jammed = shoot(plain.s, plain.id);
    expect(hurt(jammed.events)[0]).toBeLessThan(hurt(done.events)[0]!);
    expect(did(jammed.events, "trouble")[0]!.what).toBe("jammed");
  });
  it("eats armor off them, and there has to be some", () => {
    const { s, id } = range("air_pistol", { armor: 7 });
    const { state } = shoot(s, id);
    expect(state.fighters[id]!.armor).toBe(7 - SKIRMISH.tricks.acid);
    expect(state.fighters[id]!.hp).toBe(60);
    const bare = range("air_pistol", { armor: 0 });
    expect(refusal(bare.s, { kind: "shoot", targetId: bare.id })).toMatch(/nothing on/);
  });
  it("leaves them deaf and reeling, and whoever is beside them deaf", () => {
    const { s, id } = range("shrieker");
    const more: Skirmish = {
      ...s,
      order: [...s.order, "pal"],
      fighters: {
        ...s.fighters,
        pal: { ...s.fighters[id]!, id: "pal", tile: { col: 9, row: 5 } },
      },
    };
    const { state } = shoot(more, id);
    expect(state.fighters[id]!.staggered).toBe(true);
    expect(state.fighters["pal"]!.dazed).toBe("deaf");
    expect(youIn(state).dazed ?? null).toBeNull();
  });
  it("fires a rocket in a straight line, from a long way off, for the whole turn", () => {
    const { s, id } = range("heavy_pistol", { tile: { col: 13, row: 5 } });
    const armed = { ...s, grenades: { rocket: 1, frag: 2 } };
    const at = s.fighters[id]!.tile;
    expect(rangeOf(armed, "rocket")).toBeGreaterThan(rangeOf(armed, "frag"));
    expect(refusal({ ...armed, actions: 1 }, { kind: "throw", at, what: "rocket" })).toMatch(
      /whole turn/,
    );
    const { events } = act(armed, { kind: "throw", at, what: "rocket" }, GOOD);
    expect(did(events, "blast")[0]).toMatchObject({ by: "tube", kind: "rocket" });
    const close = { col: 7, row: 5 };
    expect(refusal(armed, { kind: "throw", at: close, what: "rocket" })).toMatch(/with it/);
  });
  it("throws further out of a launcher, and one of them twice in a turn", () => {
    const { s: near, id } = range("heavy_pistol", { tile: { col: 12, row: 5 } });
    const s = but(near, "you", { tile: { col: 3, row: 5 } });
    const at = s.fighters[id]!.tile;
    const far = { ...s, grenades: { frag: 3 } };
    expect(refusal(far, { kind: "throw", at })).toMatch(/Too far/);
    expect(refusal({ ...far, launcher: {} }, { kind: "throw", at })).toBeNull();
    const twice = act({ ...far, launcher: { twice: true } }, { kind: "throw", at }, GOOD).state;
    expect(twice.actions).toBe(2);
    expect(act(twice, { kind: "throw", at }, GOOD).state.actions).toBe(1);
  });
});

describe("somebody with a tank on their back", () => {
  const burner = (facing: Tile) =>
    range("heavy_pistol", { role: "burner", guns: ["burner_gun"], gun: 0, facing });
  it("can only be shot in it from behind, and it is the end of them", () => {
    const front = burner({ col: -1, row: 0 });
    expect(tankShows(front.s.fighters[front.id]!, youIn(front.s).tile)).toBe(false);
    expect(refusal(front.s, { kind: "shoot", targetId: front.id, how: "tank" })).toMatch(/behind/);
    const back = burner({ col: 1, row: 0 });
    expect(waysAt("heavy_pistol", back.s.fighters[back.id]!, youIn(back.s).tile)).toContain("tank");
    const { state, events } = act(back.s, { kind: "shoot", targetId: back.id, how: "tank" }, BEST);
    expect(did(events, "blast")[0]).toMatchObject({ kind: "tank", by: "tank" });
    expect(state.fighters[back.id]!.down).toBe(true);
  });
  it("comes close, and says where it will burn before it does", () => {
    const { s: placed, id } = burner({ col: -1, row: 0 });
    let s = but(placed, id, { tile: { col: 13, row: 5 } });
    let burned = 0;
    for (let i = 0; i < 8 && !burned; i++) {
      const plan = plans(s).find((p) => p.id === id)!;
      const { state, events } = act(but(s, "you", { hp: 200, hpMax: 200 }), { kind: "end" }, GOOD);
      const [torch] = did(events, "torch");
      if (torch) {
        expect(plan.kind).toBe("torch");
        const said = new Set(plan.area!.map(tileKey));
        for (const t of torch.tiles) expect(said).toContain(tileKey(t));
        expect(metresOf(state.fighters[id]!.tile, youIn(state).tile)).toBeLessThanOrEqual(7.2);
        burned++;
      }
      s = state;
    }
    expect(burned).toBe(1);
  });
});

describe("their grenades", () => {
  /** Behind something, with one of them who has one and no other good idea. */
  function dugIn() {
    for (let seed = 1; seed < 60; seed++) {
      let s = startSkirmish("club_bad", seededRng(seed), "solo");
      for (let i = 0; i < 8 && !s.outcome; i++) {
        s = but(s, "you", { hp: 200, hpMax: 200 });
        s = act(s, { kind: "hunker" }, GOOD).state;
        const plan = plans(s).find((p) => p.kind === "lob");
        const done = act(s, { kind: "end" }, seededRng(seed + i));
        if (plan) return { s, plan, ...done };
        s = done.state;
      }
    }
    throw new Error("nobody ever throws one");
  }
  it("are said before they are thrown, never before the second round, and lie there", () => {
    const { s, plan, state, events } = dugIn();
    expect(s.round).toBeGreaterThanOrEqual(SKIRMISH.grenade.theirs.from);
    const [thrown] = did(events, "lob");
    expect(thrown).toMatchObject({ id: plan.id, at: plan.lob!.at });
    expect(did(events, "blast").filter((b) => b.by === "floor")).toHaveLength(0);
    expect(state.lobs).toHaveLength(1);
    const [lob] = state.lobs!;
    expect(lobArea(state, lob!).has(tileKey(youIn(state).tile))).toBe(true);
    // Every one of theirs knows better than to be there when it does.
    for (const p of plans(state)) {
      const to = p.path.at(-1)!;
      if (p.kind !== "strike" && p.path.length > 1)
        expect(lobArea(state, lob!).has(tileKey(to)), p.kind).toBe(false);
    }
  });
  it("go off as their next turn begins", () => {
    const { state } = dugIn();
    const { state: after, events } = act(state, { kind: "end" }, GOOD);
    const at = events.findIndex((e) => e.type === "blast");
    expect(events[at]).toMatchObject({ by: "floor" });
    expect(events.slice(0, at).some((e) => e.type === "shot" && e.id !== "you")).toBe(false);
    expect(after.lobs).toHaveLength(0);
    expect(youIn(after).hp).toBeLessThan(youIn(state).hp);
  });
  it("can be sent back to whoever threw them", () => {
    const { state } = dugIn();
    const [lob] = state.lobs!;
    const { at } = backTo(state, lob!.id)!;
    expect(at).toEqual(state.fighters[lob!.by]!.tile);
    const beside = but(state, "you", { tile: lob!.at });
    const why = refusal(beside, { kind: "return", lob: lob!.id });
    if (why) return expect(why).toMatch(/wall|far/);
    const { state: after, events } = act(beside, { kind: "return", lob: lob!.id }, GOOD);
    expect(did(events, "return")).toHaveLength(1);
    expect(did(events, "blast")[0]!.hurt.map((h) => h.id)).toContain(lob!.by);
    expect(after.lobs).toHaveLength(0);
    expect(after.actions).toBe(beside.actions - 1);
  });
});
