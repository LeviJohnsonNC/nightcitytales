/** What is under the Items button, and what is always working. */
import { describe, expect, it } from "vitest";
import local from "@/data/rules/counter-finds.json";
import catalog from "@/data/rules/catalog.json";
import { coverMaxHp } from "../../cover";
import { seededRng } from "../../dice";
import { tileKey, tilesFor, type Tile } from "../../grid";
import {
  act,
  bladeOf,
  blast,
  burnOf,
  dimIn,
  enlist,
  groundOf,
  healsFor,
  itemOdds,
  shieldFrom,
  panelsLeft,
  itemOf,
  ITEMS,
  metresOf,
  nextBreach,
  notices,
  refusal,
  sees,
  shotOdds,
  SKIRMISH,
  straight,
  talkOdds,
  Turn,
  wardOf,
  whips,
  youIn,
  type Fighter,
  type ItemId,
  type Skirmish,
  type SkirmishAction,
  type SkirmishEvent,
  type TraitId,
} from "..";
import { fightAt, SHEET } from "./anywhere";

const I = SKIRMISH.items;
const T = SKIRMISH.traits;
const but = (s: Skirmish, id: string, with_: Partial<Fighter>): Skirmish => ({
  ...s,
  fighters: { ...s.fighters, [id]: { ...s.fighters[id]!, ...with_ } },
});
const dice = (...rolls: number[]) => {
  let i = 0;
  return () => ((rolls[i++] ?? 6) - 0.5) / 10;
};
const did = <X extends SkirmishEvent["type"]>(events: SkirmishEvent[], type: X) =>
  events.filter((e): e is Extract<SkirmishEvent, { type: X }> => e.type === type);
/** In the open in a park, with one of them four squares off and the other a long way away. */
const OPEN = { col: 6, row: 6 };
const at = (col: number, row = 6): Tile => ({ col, row });
/** The ground, with nothing standing on it. */
const bare = ({ arena }: Skirmish): Skirmish["arena"] => ({
  ...arena,
  extent: { width: 60, height: 60 },
  cover: [],
  environment: { ...arena.environment!, structures: [], props: [] },
});
const begin = (with_: Partial<Parameters<typeof enlist>[0]> = {}, more: Partial<Skirmish> = {}) => {
  let s = fightAt("g2", ["pistol", "pistol"], seededRng(3), { sheet: with_ });
  s = { ...s, ...more, arena: bare(s), cover: {} };
  s = but(s, "you", { tile: OPEN });
  s = but(s, "foe_0", { tile: at(10) });
  return but(s, "foe_1", { tile: at(1, 1) });
};
const having = (id: ItemId, n = 1, more: Partial<Skirmish> = {}) =>
  begin({}, { items: { [id]: n }, ...more });
const use = (what: ItemId, more: Partial<Extract<SkirmishAction, { kind: "item" }>> = {}) =>
  ({ kind: "item", what, ...more }) as const;
const me = (over: Partial<Parameters<typeof enlist>[0]>) =>
  enlist({ ...SHEET, tile: OPEN, ...over }).self;

describe("what comes along", () => {
  it("knows something real for everything it lists", () => {
    const ids = new Set(
      [...catalog.gear, ...catalog.cyberware, ...local.gear].map((i: { id: string }) => i.id),
    );
    for (const id of [...Object.keys(SKIRMISH.kit.items), ...Object.keys(SKIRMISH.kit.traits)])
      expect(ids.has(id), id).toBe(true);
    expect(new Set(Object.values(SKIRMISH.kit.items))).toEqual(new Set(ITEMS));
  });
  it("counts what is used up, and not what is not", () => {
    const { items } = me({
      gear: { airhypo: 3, road_flare: 4, vial_of_poison: 2, medtech_bag: 0, rope: 1 },
      chrome: ["popup_ranged"],
    });
    expect(items).toEqual({ hypo: 1, flare: 4, poison: 2, popgun: itemOf("popgun").uses });
  });
  it("does nothing for somebody with none of it", () => {
    expect(me({})).toMatchObject({ items: {}, traits: [], care: 0 });
    expect(begin().items).toBeUndefined();
    expect(refusal(begin(), use("hypo"))).toBe("You have nothing like that.");
  });
  it("goes further in feet with wheels on, and talks better with something listening", () => {
    expect(me({ chrome: ["skate_foot"], move: 20 }).move).toBe(SKIRMISH.kit.move.most + T.skates);
    expect(me({ chrome: ["voice_stress_analyzer"], talk: 12 }).talk).toBe(12 + T.voice);
  });
  it("looks after a wound better with the training, and with a scanner", () => {
    const cares = [9, 12, 15, 18, 30].map((care) => me({ care }).care);
    expect(cares).toEqual([0, 1, 2, 3, 3]);
    expect(me({ care: 12, gear: { medscanner: 1 } }).care).toBe(2);
  });
});

describe("under the button", () => {
  it("puts some of it back, once, and never past whole", () => {
    const s = but(having("hypo"), "you", { hp: 5 });
    const { state, events } = act(s, use("hypo"));
    expect(youIn(state).hp).toBe(5 + I.hypo.heals);
    expect(state.actions).toBe(s.actions - 1);
    expect(did(events, "patch")[0]).toMatchObject({ healed: I.hypo.heals, with: "hypo" });
    expect(refusal(state, use("hypo"))).toBe("You have used it up.");
    const whole = but(having("hypo"), "you", { hp: 40 });
    expect(refusal(whole, use("hypo"))).toBe("You're not hurt.");
    expect(youIn(act(but(s, "you", { hp: 38 }), use("hypo")).state).hp).toBe(40);
  });
  it("takes the whole turn to use a bag, and does more in better hands", () => {
    const s = but(having("bag"), "you", { hp: 5 });
    expect(refusal({ ...s, actions: 1 }, use("bag"))).toContain("whole turn");
    expect(healsFor({ ...s, care: 2 }, "bag")).toBe(I.bag.heals + 2 * I.bag.care);
    expect(healsFor({ ...s, traits: ["heals"] }, "bag")).toBe(I.bag.heals * T.heals);
    expect(act(s, use("bag")).state.actions).toBe(0);
  });
  it("lights up whoever a flare lands beside, for everybody, until it goes out", () => {
    let s = having("flare", 2);
    const foe = () => s.fighters["foe_0"]!;
    const before = shotOdds(s, youIn(s), foe())!.tenths;
    const { state } = act(s, use("flare", { at: foe().tile }));
    const lit = shotOdds(state, youIn(state), state.fighters["foe_0"]!)!;
    expect(lit.tenths).toBe(Math.min(10, before + I.flare.tenths));
    expect(state.items!.flare).toBe(1);
    // And nobody sees well out of it, at somebody who is not in it.
    const back = (x: Skirmish) => shotOdds(x, x.fighters["foe_0"]!, youIn(x))!.tenths;
    expect(back(state)).toBe(back(s) - I.flare.glare);
    s = { ...state, fighters: { you: youIn(state) }, order: ["you"] };
    const out: SkirmishEvent[] = [];
    for (let i = 0; i < I.flare.rounds; i++) {
      expect(s.flares).toHaveLength(1);
      const turn = new Turn(s, seededRng(1));
      turn.newRound();
      s = turn.state;
      out.push(...turn.events);
    }
    expect(s.flares).toHaveLength(0);
    expect(did(out, "fades")).toHaveLength(1);
  });
  it("goes up a line to anywhere it reaches, past whoever was waiting for that", () => {
    const s = but(having("grapple", 2), "foe_0", { watching: 2 });
    const to = at(6 + Math.floor(I.grapple.metres / 2));
    expect(refusal(s, use("grapple", { at: at(7 + I.grapple.metres) }))).toContain("line");
    const { state, events } = act(s, use("grapple", { at: at(9, 9) }));
    expect(youIn(state).tile).toEqual(at(9, 9));
    expect(did(events, "shot")).toHaveLength(0);
    expect(metresOf(OPEN, to)).toBeLessThanOrEqual(I.grapple.metres);
  });
  it("puts what is in a vial on an edge, and in whoever that cuts", () => {
    let s = having("poison");
    s = but(s, "foe_0", { tile: at(7), hp: 60, hpMax: 60 });
    ({ state: s } = act(s, use("poison")));
    expect(s.coat).toEqual({ round: "poison", left: I.poison.hits });
    s = but(s, "you", { blade: "knife" });
    const { state } = act({ ...s, actions: 2 }, { kind: "strike", targetId: "foe_0" }, dice(9, 5));
    expect(state.fighters["foe_0"]!.sick).toMatchObject({ kind: "poison", by: "you" });
    expect(state.coat!.left).toBe(I.poison.hits - 1);
    const fangs = act(
      but(s, "you", { blade: "vampyres" }),
      { kind: "strike", targetId: "foe_0" },
      dice(9, 5),
    );
    expect(fangs.state.coat!.left).toBe(I.poison.hits);
    const fists = act(
      but(s, "you", { blade: "fists" }),
      { kind: "strike", targetId: "foe_0" },
      dice(9, 5),
    );
    expect(fists.state.fighters["foe_0"]!.sick).toBeFalsy();
    const bare = { ...having("poison"), arms: [{ blade: "fists" as const, hand: 12 }], fitted: [] };
    expect(refusal(bare, use("poison"))).toContain("edge");
  });
  it("fires a gun out of an arm on top of everything else, once a turn", () => {
    const s = { ...having("popgun", 3, { handy: 14 }), actions: 0 };
    const you = youIn(s);
    const { state, events } = act(s, use("popgun", { targetId: "foe_0" }), dice(8, 5));
    expect(did(events, "shot")[0]).toMatchObject({ gun: "popgun", fitted: true });
    expect(state.fighters["foe_0"]!.hp).toBeLessThan(s.fighters["foe_0"]!.hp);
    // What is in their hands is as it was.
    expect(youIn(state)).toMatchObject({ guns: you.guns, gun: you.gun, loaded: you.loaded });
    expect(refusal(state, use("popgun", { targetId: "foe_0" }))).toContain("Once a turn");
    expect(itemOdds(s, "popgun", s.fighters["foe_0"]!, 1)!.tenths).toBeGreaterThanOrEqual(
      itemOdds(s, "popgun", s.fighters["foe_0"]!)!.tenths,
    );
    expect(refusal({ ...s, locked: true }, use("popgun", { targetId: "foe_0" }))).toContain(
      "locked",
    );
  });
  it("spits a dart nobody hears", () => {
    const s = having("dart", 1, { hidden: { at: at(3) }, quiet: 3 });
    const far = but(but(s, "foe_0", { tile: at(6, 13), staggered: true }), "foe_1", {
      staggered: true,
    });
    const { state, events } = act(far, use("dart", { targetId: "foe_0" }), dice(9, 5));
    expect(state.fighters["foe_0"]!.sick).toMatchObject({ kind: "poison" });
    expect(did(events, "seen")).toHaveLength(0);
  });
  it("fires one grenade out of an arm that is not out of the bag", () => {
    const s = having("tube", 1, { grenades: { frag: 1 } });
    const { state, events } = act(s, use("tube", { at: at(10) }));
    expect(did(events, "blast")[0]).toMatchObject({ kind: "frag" });
    expect(state.grenades).toEqual({ frag: 1 });
    expect(state.items!.tube).toBe(0);
  });
  it("brings somebody over", () => {
    const s = but(having("hand", 2), "foe_0", { hunkered: true, watching: 1, marks: "you" });
    const { state, events } = act(s, use("hand", { targetId: "foe_0" }));
    const foe = state.fighters["foe_0"]!;
    expect(foe).toMatchObject({ tile: at(7), hunkered: false, watching: 0, marks: null });
    expect(foe.staggered).toBe(true);
    expect(did(events, "reel")).toHaveLength(1);
    expect(refusal(state, use("hand", { targetId: "foe_0" }))).toBe("They are right here.");
  });
});

describe("always working", () => {
  const odds = (traits: TraitId[], as: Parameters<typeof shotOdds>[3] = {}, s = begin()) =>
    shotOdds({ ...s, traits }, youIn(s), s.fighters["foe_0"]!, as)!;
  const part = (o: ReturnType<typeof odds>, label: string) =>
    o.parts.find((p) => p.label === label)?.tenths;
  it("sees better, further, and through smoke", () => {
    expect(part(odds(["scope"], { how: "head" }), "Targeting Scope")).toBe(T.scope);
    expect(part(odds(["scope"]), "Targeting Scope")).toBeUndefined();
    const far = but(begin(), "foe_0", { tile: at(6 + 12) });
    expect(part(odds(["far"], {}, far), "TeleOptics")).toBeGreaterThan(0);
    const smoky = { ...begin(), clouds: [{ kind: "smoke" as const, tiles: [at(8)], left: 2 }] };
    expect(part(odds([], {}, smoky), "Smoke")).toBeLessThan(0);
    expect(part(odds(["dark"], {}, smoky), "Smoke")).toBeUndefined();
    // It does nothing for whoever is shooting back.
    const back = shotOdds({ ...smoky, traits: ["dark"] }, smoky.fighters["foe_0"]!, youIn(smoky))!;
    expect(part(back, "Smoke")).toBeLessThan(0);
  });
  it("hears them move, and knows where they are", () => {
    expect(part(odds(["hears"], { reaction: true }), "You heard them move")).toBe(T.hears);
    expect(part(odds(["hears", "radar"], { reaction: true }), "You heard them move")).toBe(T.radar);
    const s: Skirmish = { ...begin(), traits: ["radar"] };
    const at_ = shotOdds(s, s.fighters["foe_0"]!, youIn(s), { reaction: true })!;
    expect(part(at_, "You knew where they were")).toBe(-T.evade);
  });
  it("cannot see far in the dark, without something to see by", () => {
    const s = begin();
    const dark = {
      ...s,
      arena: {
        ...s.arena,
        environment: { ...s.arena.environment!, indoors: { light: "dark" } as never },
      },
    };
    expect(dimIn(dark.arena)).toBe(true);
    expect(dimIn(s.arena)).toBe(false);
    const far = but(dark, "foe_0", { tile: at(11) });
    expect(part(odds([], {}, far), "Too dark to see well")).toBe(-1);
    expect(part(odds(["dark"], {}, far), "Too dark to see well")).toBeUndefined();
    const lit = { ...far, flares: [{ tile: at(11), left: 2 }] };
    expect(part(odds([], {}, lit), "Too dark to see well")).toBeUndefined();
    // And nobody hides beside a flare.
    const near = { ...dark, quiet: 2, flares: [{ tile: OPEN, left: 2 }] };
    const foe = but(near, "foe_0", { tile: at(15) }).fighters["foe_0"]!;
    expect(notices(near, foe)).toBe(true);
    expect(notices({ ...near, flares: [] }, foe)).toBe(false);
  });
  it("breathes, sees, hears and goes on working through whatever goes off", () => {
    const after = (kind: "flash" | "gas" | "emp" | "sleep" | "poison", traits: TraitId[]) => {
      const turn = new Turn({ ...begin(), traits }, seededRng(2));
      blast(turn, at(7), "floor", kind, turn.state.fighters["foe_1"]!);
      return {
        ...turn,
        you: youIn(turn.state),
        actions: turn.state.actions,
        ok: turn.events.some((e) => e.type === "immune"),
      };
    };
    expect(after("flash", []).you.dazed).toBe("blind");
    expect(after("flash", ["flash"]).you.dazed).toBe("deaf");
    expect(after("flash", ["ears"]).you.dazed).toBe("blind");
    expect(after("flash", ["flash", "ears"])).toMatchObject({ ok: true, you: { dazed: null } });
    expect(after("gas", []).you.dazed).toBe("blind");
    expect(after("gas", ["lungs"])).toMatchObject({ ok: true, you: { dazed: null } });
    expect(after("sleep", []).actions).toBe(0);
    expect(after("sleep", ["lungs"]).actions).toBe(SKIRMISH.actions);
    expect(after("poison", ["lungs"]).you.hp).toBe(youIn(begin()).hp);
    expect(after("emp", []).state.locked).toBe(true);
    expect(after("emp", ["shielded"])).toMatchObject({ ok: true, state: { locked: false } });
  });
  it("is hard to break into, once it is shielded", () => {
    const s: Skirmish = { ...begin(), traits: ["shielded"] };
    const runner = s.fighters["foe_0"]!;
    for (let breaches = 0; breaches < 6; breaches++)
      expect(nextBreach(s, { ...runner, breaches }, youIn(s))).not.toBe("lock");
    expect(burnOf(s, youIn(s))[1]).toBeLessThan(burnOf({ ...s, traits: [] }, youIn(s))[1]);
  });
  it("keeps a shield up with an arm to spare", () => {
    const s = but(begin({ ward: true }), "you", { gun: 0, guns: ["assault_rifle"], loaded: [9] });
    expect(wardOf(s)).toMatchObject({ away: true });
    expect(wardOf({ ...s, traits: ["arms"] })).toMatchObject({ away: false });
  });
  it("strikes from where it is, with something that reaches", () => {
    let s = but(begin(), "you", { blade: "snake", hand: 14 });
    s = but(s, "foe_0", { tile: at(6 + bladeOf("snake").reach!) });
    const { state, events } = act(s, { kind: "strike", targetId: "foe_0" }, dice(9, 5));
    expect(youIn(state).tile).toEqual(OPEN);
    expect(did(events, "strike")[0]!.impact.damage).toBeGreaterThan(0);
    // The same with a knife is a run at them.
    const run = act(but(s, "you", { blade: "knife" }), { kind: "strike", targetId: "foe_0" });
    expect(youIn(run.state).tile).not.toEqual(OPEN);
  });
  it("does not reach round the corner of a wall somebody could lean out and shoot past", () => {
    const s = but(fightAt("g6", ["pistol"], seededRng(3)), "you", { blade: "snake", hand: 14 });
    const ground = groundOf(s.arena, s.cover);
    const floor = tilesFor(s.arena).filter((t) => !ground.blocked.has(tileKey(t)));
    const near = (a: Tile, b: Tile) => a !== b && metresOf(a, b) <= bladeOf("snake").reach! * 2;
    const leaning = floor
      .flatMap((a) => floor.filter((b) => near(a, b)).map((b) => [a, b] as const))
      .filter(([a, b]) => sees(ground, a, b) && !straight(ground, a, b));
    expect(leaning.length).toBeGreaterThan(0);
    for (const [a, b] of leaning.slice(0, 40)) {
      const there = but(but(s, "you", { tile: a }), "foe_0", { tile: b });
      expect(whips(there, "snake", there.fighters["foe_0"]!)).toBe(false);
    }
  });
  it("leaves every square a flare could light somewhere on the floor", () => {
    const s = having("flare");
    const can = tilesFor(s.arena).filter((t) => !refusal(s, use("flare", { at: t })));
    expect(can.length).toBeGreaterThan(20);
    expect(talkOdds({ ...s, talk: 14 }, s.fighters["foe_0"]!).tenths).toBeGreaterThan(
      talkOdds({ ...s, talk: 12 }, s.fighters["foe_0"]!).tenths,
    );
  });
});

describe("salvage from the counter", () => {
  it("puts each purchase into the fight as a consumable", () => {
    expect(me({ gear: { rabbit: 1, last_stop: 2 } }).items).toMatchObject({ rabbit: 1, panel: 2 });
  });
  it("lets the crawler clear just one pin, with no movement", () => {
    const pinned = but(having("rabbit"), "you", { pinnedBy: "foe_0" });
    const s = but(pinned, "foe_1", {
      role: "trigger",
      side: "you",
      pinnedBy: "foe_0",
      tile: at(7),
    });
    for (const targetId of ["you", "foe_1"]) {
      const { state, events } = act(s, use("rabbit", { targetId }));
      expect(state.fighters[targetId]!.pinnedBy).toBeNull();
      expect(state.fighters[targetId === "you" ? "foe_1" : "you"]!.pinnedBy).toBe("foe_0");
      expect(state.fighters[targetId]!.tile).toEqual(s.fighters[targetId]!.tile);
      expect([state.actions, state.items?.rabbit]).toEqual([s.actions - 1, 0]);
      expect(did(events, "freed")).toEqual([{ type: "freed", id: targetId, rabbit: true }]);
    }
  });
  it("refuses an unpinned target, a foe, or a companion behind a wall", () => {
    const s = having("rabbit");
    expect(refusal(s, use("rabbit"))).toBeTruthy();
    expect(refusal(s, use("rabbit", { targetId: "foe_0" }))).toBeTruthy();
    const friend = but(s, "foe_1", {
      role: "trigger",
      side: "you",
      pinnedBy: "foe_0",
      tile: at(11),
    });
    const arena = {
      ...s.arena,
      environment: {
        ...s.arena.environment!,
        structures: [
          {
            rect: { x: 17, y: 0, width: 2, height: 40 },
            blocksShots: true,
          },
        ] as NonNullable<Skirmish["arena"]["environment"]>["structures"],
      },
    };
    expect(refusal({ ...friend, arena }, use("rabbit", { targetId: "foe_1" }))).toMatch(/see/);
    expect(s.items?.rabbit).toBe(1);
  });
  it("braces a panel once with real half cover for both sides", () => {
    const s = having("panel");
    const { state, events } = act(s, use("panel", { at: at(7) }));
    expect([state.actions, state.items?.panel]).toEqual([s.actions - 1, 0]);
    const piece = state.arena.cover!.at(-1)!;
    expect(did(events, "braced")[0]?.coverId).toBe(piece.id);
    const ground = groundOf(state.arena, state.cover);
    expect(ground.blocked.has(tileKey(at(7)))).toBe(true);
    for (const [a, b] of [
      [OPEN, at(8)],
      [at(8), OPEN],
    ] as const)
      expect(shieldFrom(ground, a, b)).toEqual({ level: "half", coverId: piece.id });
    expect(panelsLeft(state)).toEqual([]);
    const won = { ...state, outcome: "won" as const };
    expect(panelsLeft(won)[0]?.damage).toBe(0);
    expect(panelsLeft({ ...won, cover: { [piece.id]: 3 } })[0]?.damage).toBe(3);
    const broken = { [piece.id]: coverMaxHp(piece) };
    expect(groundOf(state.arena, broken).blocked.has(tileKey(at(7)))).toBe(false);
    expect(panelsLeft({ ...won, cover: broken })).toEqual([]);
    expect(panelsLeft({ ...won, outcome: "lost" })).toEqual([]);
    expect(panelsLeft({ ...won, outcome: "left" })).toEqual([]);
  });
  it("protects occupied squares, exits, routes and objectives", () => {
    const s = having("panel");
    const target = use("panel", { at: at(7) });
    expect(refusal(s, use("panel", { at: at(8) }))).toBeTruthy();
    expect(refusal(but(s, "foe_1", { tile: at(7) }), target)).toBeTruthy();
    expect(
      refusal({ ...s, exit: { label: "out", tiles: [at(7)], yours: true } }, target),
    ).toBeTruthy();
    expect(refusal({ ...s, stash: at(7) }, target)).toBeTruthy();
    const wall = (n: number, y: number, h: number) => ({
      id: "wall" + n,
      label: "Wall",
      thickness: "thick" as const,
      material: "steel",
      rect: { x: 14, y, width: 2, height: h },
    });
    const arena = { ...s.arena, cover: [wall(0, 0, 12), wall(1, 14, 46)] };
    expect(refusal({ ...s, arena }, target)).toMatch(/cut off/);
    expect(s.arena.cover).toEqual([]);
  });
});
