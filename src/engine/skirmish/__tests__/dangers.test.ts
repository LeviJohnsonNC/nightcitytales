import { describe, expect, it } from "vitest";
import { seededRng } from "../../dice";
import { tileKey, tilesFor, type Tile } from "../../grid";
import { readGround } from "../../outdoors";
import {
  aboutToGo,
  act,
  areaOf,
  dangerAt,
  dangersOf,
  falloutOf,
  firesIn,
  groundOf,
  metresOf,
  plans,
  reachOf,
  refusal,
  SKIRMISH,
  standing,
  startSkirmish,
  toppleFrom,
  youIn,
  type DangerKind,
  type Fighter,
  type Skirmish,
  type SkirmishAction,
  type SkirmishEvent,
} from "..";
import { fightAt } from "./anywhere";
import { anything } from "./fixtures";

const but = (s: Skirmish, id: string, with_: Partial<Fighter>): Skirmish => ({
  ...s,
  fighters: { ...s.fighters, [id]: { ...s.fighters[id]!, ...with_ } },
});
const only = <T extends SkirmishEvent["type"]>(events: SkirmishEvent[], type: T) =>
  events.filter((e): e is Extract<SkirmishEvent, { type: T }> => e.type === type);
const near = (a: Tile, b: Tile) => tileKey(a) === tileKey(b);
/** A fight in the yard with everybody else out of the way: one of them, and the player with
 * a rifle that reaches anywhere. */
function yard(seed = 3) {
  const s = startSkirmish("yard", seededRng(seed), "solo");
  const [one] = standing(s, "them");
  const rest = standing(s, "them").slice(1);
  return {
    foe: one!.id,
    s: {
      ...s,
      setup: null,
      order: s.order.filter((id) => !rest.some((r) => r.id === id)),
    } as Skirmish,
  };
}
const open = (s: Skirmish) =>
  tilesFor(s.arena).filter((t) => !groundOf(s.arena, s.cover).blocked.has(tileKey(t)));
/** The first of a kind the player could put a round into with somebody standing beside it. */
function beside(s: Skirmish, foe: string, kind: DangerKind) {
  for (const d of dangersOf(s.arena).values()) {
    if (d.kind !== kind) continue;
    const spots = open(s);
    const theirs = spots.find((t) => metresOf(t, d.pieces[0]!.tile) === 2);
    if (!theirs) continue;
    for (const mine of spots) {
      if (metresOf(mine, d.pieces[0]!.tile) < 9) continue;
      const at = but(but(s, "you", { tile: mine, gun: 0 }), foe, { tile: theirs });
      if (!refusal(at, { kind: "wreck", coverId: d.id })) return { at, id: d.id, danger: d };
    }
  }
  throw new Error(`nothing that ${kind}`);
}
const outside = (seed: number, at = "street") =>
  fightAt("g2", ["pistol", "smg"], seededRng(seed), {
    ground: readGround({ at })!,
    sheet: { guns: [{ id: "r", itemId: "assault_rifle", loaded: null, total: 14 }] },
  });

describe("what the room does", () => {
  it("goes up under whoever is beside it, takes what is near with it, and leaves fire", () => {
    const { s, foe } = yard();
    const { at, id } = beside(s, foe, "blows");
    const { state, events } = act(at, { kind: "wreck", coverId: id }, seededRng(1));
    const [boom] = only(events, "boom");
    expect(boom!.hurt.map((h) => h.id)).toContain(foe);
    expect(state.fighters[foe]!.hp).toBeLessThan(at.fighters[foe]!.hp);
    expect(boom!.cover.find((c) => c.id === id)).toBeUndefined();
    expect(dangerAt(state, id)).toBeNull();
    expect(state.fires.length).toBeGreaterThan(1);
    // One action and one round, and no die about whether it lands.
    expect(state.actions).toBeLessThanOrEqual(at.actions);
    expect(youIn(state).loaded[0]).toBe(youIn(at).loaded[0]! - 1);
    expect(only(events, "shot")).toEqual([]);
  });

  it("catches exactly who the board says it will, wherever it is", () => {
    let seen = 0;
    for (const [i, place] of ["g6", "g2", "l1", "f3", "a1", "c2", "d4", "h1"].entries()) {
      let s: Skirmish;
      try {
        s = fightAt(place, ["pistol", "smg", "fists"], seededRng(i));
      } catch {
        continue;
      }
      for (const d of dangersOf(s.arena).values()) {
        const spot = open(s).find((t) =>
          metresOf(t, d.pieces[0]!.tile) > 7
            ? !refusal(but(s, "you", { tile: t, gun: 0 }), { kind: "wreck", coverId: d.id })
            : false,
        );
        if (!spot) continue;
        const [foe] = standing(s, "them");
        const by = open(s).find((t) => metresOf(t, d.pieces[0]!.tile) === 2 && !near(t, spot));
        const at = but(but(s, "you", { tile: spot, gun: 0 }), foe!.id, by ? { tile: by } : {});
        const said = falloutOf(at, [dangerAt(at, d.id)!]);
        const { events, state } = act(at, { kind: "wreck", coverId: d.id }, seededRng(i + 9));
        const reached = new Set([
          ...only(events, "boom").flatMap((e) => e.hurt.map((h) => h.id)),
          ...only(events, "spark").flatMap((e) => e.hurt.map((h) => h.id)),
          ...only(events, "alight").map((e) => e.id),
        ]);
        seen++;
        if (d.kind === "cooks") expect(reached.size).toBe(0);
        else for (const id of reached) expect(said.people).toContain(id);
        if (d.kind !== "cooks" && !state.outcome)
          for (const id of said.people) expect([...reached], `${place} ${d.id}`).toContain(id);
        expect(new Set(state.fuses.map((f) => f.id))).toEqual(new Set(said.later.map((l) => l.id)));
      }
    }
    expect(seen).toBeGreaterThan(12);
  });

  it("sets off whatever it reaches", () => {
    const { s, foe } = yard();
    const { at, id, danger } = beside(s, foe, "blows");
    // Another of them, two squares along.
    const from = danger.pieces[0]!.tile;
    const to = open(at).find(
      (t) => metresOf(t, from) === 4 && !Object.values(at.fighters).some((f) => near(f.tile, t)),
    )!;
    const { arena } = at;
    const env = arena.environment!;
    const piece = arena.cover!.find((c) => c.id === id)!;
    const prop = env.props.find((p) => p.coverId === id)!;
    const rect = { ...piece.rect, x: to.col * 2, y: to.row * 2 };
    const two: Skirmish = {
      ...at,
      arena: {
        ...arena,
        cover: [...arena.cover!, { ...piece, id: "another", rect }],
        environment: {
          ...env,
          props: [...env.props, { ...prop, coverId: "another", clusterId: "another" }],
        },
      },
    };
    expect(falloutOf(two, [dangerAt(two, id)!]).others.map((d) => d.id)).toContain("another");
    const { state, events } = act(two, { kind: "wreck", coverId: id }, seededRng(1));
    expect(only(events, "boom").map((e) => e.coverId)).toEqual([id, "another"]);
    expect(dangerAt(state, "another")).toBeNull();
  });

  it("gives everybody a turn to get clear of a car, whoever shot it", () => {
    const s = outside(4);
    const car = [...dangersOf(s.arena).values()].find((d) => d.kind === "cooks")!;
    const [foe] = standing(s, "them");
    const spots = open(s);
    const mine = spots.find(
      (t) =>
        metresOf(t, car.pieces[0]!.tile) > 9 &&
        !refusal(but(s, "you", { tile: t, gun: 0 }), { kind: "wreck", coverId: car.id }),
    )!;
    const theirs = spots.find((t) => metresOf(t, car.pieces[0]!.tile) === 2)!;
    const at = but(but(s, "you", { tile: mine, gun: 0 }), foe!.id, { tile: theirs });
    const lit = act(at, { kind: "wreck", coverId: car.id }, seededRng(2));
    expect(only(lit.events, "fuse")[0]).toMatchObject({ coverId: car.id, side: "you" });
    expect(only(lit.events, "boom")).toEqual([]);
    // Shooting it again does nothing: it is on its way already.
    expect(refusal(lit.state, { kind: "wreck", coverId: car.id })).toBeTruthy();
    // They can see it burning, and somebody who can move does.
    const hot = aboutToGo(lit.state);
    expect(hot.has(tileKey(theirs))).toBe(true);
    const plan = plans(lit.state).find((p) => p.id === foe!.id)!;
    expect(hot.has(tileKey(plan.path.at(-1)!))).toBe(false);
    const { events, state } = act(lit.state, { kind: "end" }, seededRng(3));
    const order = events.map((e) => e.type);
    expect(order.indexOf("boom")).toBeGreaterThan(order.indexOf("turn"));
    expect(only(events, "boom")[0]!.hurt.map((h) => h.id)).not.toContain(foe!.id);
    expect(state.fuses).toEqual([]);
    for (const p of car.pieces)
      expect(only(events, "boom")[0]!.cover.map((c) => c.id)).toContain(p.id);
    // Somebody pinned where they are does not get clear of it.
    const held = but(lit.state, foe!.id, { pinnedBy: "you" });
    const caught = act(held, { kind: "end" }, seededRng(3));
    expect(only(caught.events, "boom")[0]!.hurt.map((h) => h.id)).toContain(foe!.id);
  });

  it("waits for the player when it was one of them who lit it", () => {
    const s = outside(4);
    const car = [...dangersOf(s.arena).values()].find((d) => d.kind === "cooks")!;
    const mine = open(s).find((t) => metresOf(t, car.pieces[0]!.tile) === 2)!;
    const at: Skirmish = {
      ...but(s, "you", { tile: mine }),
      fuses: [
        {
          id: car.id,
          pieces: car.pieces.map((p) => p.id),
          kind: "cooks",
          by: standing(s, "them")[0]!.id,
          side: "them",
        },
      ],
    };
    const { events } = act(at, { kind: "end" }, seededRng(1));
    const [boom] = only(events, "boom");
    expect(boom!.hurt.map((h) => h.id)).toContain("you");
    expect(events.findIndex((e) => e === boom)).toBeLessThan(
      events.findIndex((e) => e.type === "turn" && e.side === "them"),
    );
  });

  it("goes over on whoever is on the far side, with the rest of the row", () => {
    let done = 0;
    for (const place of ["g6", "g2", "l1", "f3", "c2", "d4", "a1", "h1", "b2", "e3"]) {
      let s: Skirmish;
      try {
        s = fightAt(place, ["pistol", "pistol"], seededRng(5));
      } catch {
        continue;
      }
      const [foe] = standing(s, "them");
      for (const d of dangersOf(s.arena).values()) {
        const mine = d.tips && open(s).find((t) => toppleFrom(s, t, d.id));
        if (!mine) continue;
        const over = toppleFrom(s, mine, d.id)!;
        const at = but(but(s, "you", { tile: mine }), foe!.id, { tile: over.tiles[0]! });
        expect(refusal(at, { kind: "topple", coverId: d.id })).toBeNull();
        const { events, state } = act(at, { kind: "topple", coverId: d.id }, seededRng(8));
        const [fell] = only(events, "topple");
        expect(fell!.hurt[0]!.id).toBe(foe!.id);
        expect(state.fighters[foe!.id]!.staggered || state.fighters[foe!.id]!.down).toBe(true);
        for (const id of fell!.pieces) expect(dangerAt(state, id)).toBeNull();
        // It goes over whole: nothing in it goes off in their face.
        expect(events.some((e) => e.type === "spark" || e.type === "boom")).toBe(false);
        expect(refusal(state, { kind: "topple", coverId: d.id })).toBeTruthy();
        done++;
      }
    }
    expect(done).toBeGreaterThan(5);
  });

  it("does more to metal than to flesh, and leaves flesh unable to see straight", () => {
    const inside = startSkirmish("club", seededRng(3));
    const [one] = standing(inside, "them");
    const { at, id } = beside(inside, one!.id, "sparks");
    const plain = act(but(at, one!.id, { armor: 0 }), { kind: "wreck", coverId: id }, () => 0.5);
    const chromed = act(
      but(at, one!.id, { armor: 0, role: "chromer" }),
      { kind: "wreck", coverId: id },
      () => 0.5,
    );
    const did = (r: typeof plain) =>
      only(r.events, "spark")[0]!.hurt.find((h) => h.id === one!.id)!.damage;
    expect(did(chromed)).toBe(did(plain) * SKIRMISH.dangers.sparks.metal);
    expect(plain.state.fighters[one!.id]!.dazed).toBe("blind");
    expect(chromed.state.fighters[one!.id]!.staggered).toBe(true);
  });
});

describe("fire", () => {
  const lit = (s: Skirmish, tiles: Tile[], left = 3): Skirmish => ({
    ...s,
    fires: tiles.map((tile) => ({ tile, left, by: "you" })),
  });
  it("sets light to the player when they run through it, until they put it out", () => {
    const { s } = yard();
    const you = youIn(s);
    const next = [...reachOf(s, you, 1).values()].find((r) => r.cost === 1)!.tile;
    const hot = lit(s, [next]);
    const { state, events } = act(hot, { kind: "move", to: next }, seededRng(1));
    expect(only(events, "alight").map((e) => e.id)).toEqual(["you"]);
    expect(refusal(state, { kind: "douse" })).toMatch(/standing in it/);
    const away = { ...state, fires: [] };
    const out = act(away, { kind: "douse" }, seededRng(1));
    expect(youIn(out.state).burning).toBeNull();
    expect(out.state.actions).toBe(away.actions - 1);
    const burnt = act(away, { kind: "end" }, seededRng(1));
    const [first] = only(burnt.events, "burn");
    expect(first).toMatchObject({ id: "you" });
    expect(first!.damage).toBeGreaterThanOrEqual(SKIRMISH.dangers.fire.burn[0]!);
    expect(refusal(s, { kind: "douse" })).toBeTruthy();
  });

  it("is gone round when there is a way round, and costs more to go through", () => {
    const { s } = yard();
    const you = youIn(s);
    const all = [...reachOf(s, you, 2).values()];
    const cold = all.find((r) => r.cost === 1)!.tile;
    const hot = lit(s, [cold]);
    const field = reachOf(hot, you, 2);
    expect(field.get(tileKey(cold))!.cost).toBe(1 + SKIRMISH.dangers.fire.slow);
    for (const r of field.values())
      if (r.from === tileKey(cold)) expect(r.cost).toBeGreaterThan(SKIRMISH.dangers.fire.slow);
  });

  it("costs one of them their next turn, and they come out of it", () => {
    const { s, foe } = yard();
    const at = s.fighters[foe]!.tile;
    const hot = but(lit(s, [at]), foe, { burning: "you", staggered: true });
    expect(plans(hot)[0]).toMatchObject({ kind: "douse", odds: null });
    const { state, events } = act(hot, { kind: "end" }, seededRng(4));
    expect(only(events, "burn").map((e) => e.id)).toContain(foe);
    expect(only(events, "shot").filter((e) => e.id === foe)).toEqual([]);
    const after = state.fighters[foe]!;
    expect(after.down || !after.burning).toBe(true);
    expect(after.down || !firesIn(hot).has(tileKey(after.tile))).toBe(true);
  });

  it("burns down, sooner in the rain", () => {
    const { s } = yard();
    let now = lit(s, [open(s)[0]!], 2);
    now = act(now, { kind: "end" }, seededRng(1)).state;
    expect(now.fires).toHaveLength(1);
    const { state, events } = act(now, { kind: "end" }, seededRng(1));
    if (state.outcome) return;
    expect(state.fires).toHaveLength(0);
    expect(only(events, "embers")).toHaveLength(1);
    expect(SKIRMISH.dangers.fire.wet).toBeLessThan(SKIRMISH.dangers.fire.rounds);
  });
});

describe("what they do about it", () => {
  it("never walk into fire, stop where something is about to go up, or do what was not shown", () => {
    let schemes = 0;
    for (let seed = 1; seed <= 26; seed++) {
      const rng = seededRng(seed);
      let s =
        seed % 2
          ? outside(seed, ["street", "lot", "containers", "alley", "camp"][seed % 5])
          : startSkirmish(["club", "tower", "yard"][seed % 3] as "club", rng);
      for (let i = 0; i < 26 && !s.outcome; i++) {
        const fires = firesIn(s);
        const action: SkirmishAction = i % 3 === 2 ? { kind: "end" } : anything(s, rng);
        const { state, events } = act(s, action, rng);
        if (action.kind === "end")
          for (const e of only(events, "move"))
            if (e.id !== "you")
              for (const t of e.path.slice(1)) expect(fires.has(tileKey(t))).toBe(false);
        schemes += only(events, "wreck").filter((e) => e.id !== "you").length;
        s = state;
        for (const f of s.fires)
          expect(groundOf(s.arena, s.cover).blocked.has(tileKey(f.tile))).toBe(false);
        for (const p of plans(s)) {
          if (!p.thing) continue;
          // Nobody blows up their own side, or themselves.
          const area = new Set(p.area!.map(tileKey));
          for (const f of standing(s, "them"))
            if (f.id !== p.id)
              expect(
                area.has(tileKey(f.tile)) && p.kind === "wreck" && !s.fuses.length
                  ? "caught"
                  : "clear",
              ).toBe("clear");
          expect(area.has(tileKey(youIn(s).tile))).toBe(true);
        }
      }
    }
    expect(schemes).toBeGreaterThan(0);
  });

  it("put a round into what the player is hiding beside when that is the better bet", () => {
    const { s, foe } = yard();
    const drums = [...dangersOf(s.arena).values()].filter((d) => d.kind === "blows");
    const found = drums.some((d) =>
      open(s).some((mine) => {
        if (metresOf(mine, d.pieces[0]!.tile) !== 2) return false;
        const at = but(but(s, "you", { tile: mine }), foe, {
          role: "tough",
          guns: ["service_pistol"],
          loaded: [12],
          blade: null,
          facing: null,
          marks: null,
        });
        const [plan] = plans(at);
        if (plan!.kind !== "wreck") return false;
        expect(areaOf(at.arena, d.pieces, SKIRMISH.dangers.blows.radius).size).toBeGreaterThan(4);
        const { events } = act(at, { kind: "end" }, seededRng(2));
        expect(only(events, "wreck")[0]).toMatchObject({ id: foe, coverId: plan!.thing });
        expect(only(events, "boom")[0]!.hurt.map((h) => h.id)).toContain("you");
        return true;
      }),
    );
    expect(found).toBe(true);
  });
});
