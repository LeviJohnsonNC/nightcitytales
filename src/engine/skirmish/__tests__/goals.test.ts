import { describe, expect, it } from "vitest";
import { seededRng } from "../../dice";
import { tileKey, tilesFor } from "../../grid";
import {
  act,
  barEnds,
  goalRounds,
  groundOf,
  isPuppet,
  lend,
  giveBack,
  mateIn,
  plans,
  refusal,
  setupOf,
  SETUPS,
  standing,
  startSkirmish,
  workAt,
  youIn,
  type Fighter,
  type Skirmish,
  type SkirmishAction,
  type SkirmishEvent,
} from "..";
import { metresOf } from "../odds";
import { reachOf } from "../who";
import { fightAt } from "./anywhere";
import { anything } from "./fixtures";

const ABOUT = SETUPS.filter((id) => setupOf(id).goal);
const but = (s: Skirmish, id: string, with_: Partial<Fighter>): Skirmish => ({
  ...s,
  fighters: { ...s.fighters, [id]: { ...s.fighters[id]!, ...with_ } },
});
/** The nearest open square beside another one. */
const beside = (s: Skirmish, at: { col: number; row: number }) => {
  const { blocked } = groundOf(s.arena, s.cover);
  const taken = new Set(Object.values(s.fighters).map((f) => tileKey(f.tile)));
  return tilesFor(s.arena).find(
    (t) =>
      Math.max(Math.abs(t.col - at.col), Math.abs(t.row - at.row)) === 1 &&
      !blocked.has(tileKey(t)) &&
      !taken.has(tileKey(t)),
  )!;
};
const run = (s: Skirmish, actions: SkirmishAction[], rng = seededRng(3)) => {
  const events: SkirmishEvent[] = [];
  for (const a of actions) {
    if (s.outcome) break;
    const next = act(s, a, rng);
    s = next.state;
    events.push(...next.events);
  }
  return { s, events };
};
/** Nobody after them can do them any harm. */
const safe = (s: Skirmish) => {
  const you = youIn(s);
  return but(s, "you", { hp: 9999, hpMax: 9999, armor: 99, tile: you.tile });
};
const alone = (s: Skirmish): Skirmish => ({
  ...s,
  waves: [],
  fighters: Object.fromEntries(
    Object.entries(s.fighters).map(([id, f]) => [
      id,
      f.side === "them" ? { ...f, trouble: null, turned: false, staggered: true } : f,
    ]),
  ),
});

describe("anything at all, in a fight that is about something", () => {
  it.each(ABOUT)("%s never breaks, and always ends", (id) => {
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const rng = seededRng(seed);
      let s = startSkirmish(id, rng, seed % 2 ? "solo" : "netrunner");
      let i = 0;
      for (; i < 500 && !s.outcome; i++) {
        const before = JSON.stringify(s);
        const action = anything(s, rng);
        const { state, events } = act(s, action, rng);
        expect(JSON.stringify(s)).toBe(before);
        expect(state.lent).toBeUndefined();
        for (const f of Object.values(state.fighters)) {
          expect(state.fighters[f.id]).toBe(f);
          expect(f.hp).toBeGreaterThanOrEqual(f.down && !f.gone ? 0 : f.gone ? 0 : 1);
          expect(Number.isFinite(f.hp)).toBe(true);
          if (f.boss) expect(f.hp).toBeGreaterThanOrEqual(f.down ? 0 : barEnds(f));
        }
        expect(state.fighters["you"]!.role).toBe("you");
        const there = Object.values(state.fighters).filter((f) => !f.down);
        expect(new Set(there.map((f) => tileKey(f.tile))).size).toBe(there.length);
        expect(events.length).toBeGreaterThan(0);
        // Written down and read back, it is the same fight.
        s = JSON.parse(JSON.stringify(state)) as Skirmish;
      }
      expect(s.outcome, `${id} ${seed}`).not.toBeNull();
      if (s.outcome === "won") expect(["met", "missed"]).toContain(s.goal!.now);
    }
  });
});

describe("holding out", () => {
  it("is over when the rounds are, whoever is still standing", () => {
    let s = safe(startSkirmish("hold", seededRng(4)));
    s = but(s, "mate", { hp: 9999, hpMax: 9999, armor: 99 });
    const { s: end, events } = run(s, Array(9).fill({ kind: "end" }));
    expect(end.outcome).toBe("won");
    expect(end.goal!.now).toBe("met");
    expect(standing(end, "them").length).toBeGreaterThan(0);
    expect(events.filter((e) => e.type === "arrive")).toHaveLength(6);
    expect(end.round).toBe(8);
  });
  it("counts this round among the ones to go", () => {
    expect(goalRounds(startSkirmish("hold", seededRng(4)))).toBe(7);
  });
});

describe("something to see to", () => {
  const begin = (who: "solo" | "tech" | "netrunner" = "solo") => {
    const s = alone(safe(startSkirmish("feed", seededRng(5), who)));
    const at = workAt(s)!;
    return { s, at, there: but(s, "you", { tile: beside(s, at) }) };
  };
  it("is across the room, and takes hands on it", () => {
    const { s, there } = begin();
    expect(refusal(s, { kind: "work" })).toBe("Get right beside it first.");
    expect(refusal(there, { kind: "work" })).toBeNull();
    const { s: after } = run(there, [{ kind: "work" }]);
    expect(after.goal!.work!.done).toBe(1);
    expect(after.actions).toBe(there.actions - 1);
  });
  it("is never so near that it is done before anybody has got up", () => {
    let tried = 0;
    for (const place of ["g2", "g6", "i7", "o3"])
      for (const near of [["junction-box", "cabinet"], ["terminal"], []]) {
        const s = fightAt(place, ["pistol"], seededRng(7), {
          goal: { kind: "work", rounds: 7, work: { need: 5, near } },
        });
        const at = s.goal && workAt(s);
        if (!at) continue;
        tried++;
        const you = youIn(s);
        const within = [...reachOf(s, you, 1).values()].some((r) => metresOf(r.tile, at) < 2.9);
        expect(within, `${place} ${near}`).toBe(false);
      }
    expect(tried).toBeGreaterThan(6);
  });
  it("is done twice as fast by somebody who knows how, and that is the end of it", () => {
    const { there } = begin("tech");
    const { s, events } = run(there, [{ kind: "work" }, { kind: "work" }]);
    expect(s.outcome).toBe("won");
    expect(s.goal!.now).toBe("met");
    expect(s.goal!.work!.broken).toBeUndefined();
    expect(events.some((e) => e.type === "goal" && e.now === "met")).toBe(true);
  });
  it("is too late when the rounds are gone, and the fight goes on", () => {
    const { s } = begin();
    const { s: end, events } = run(s, Array(5).fill({ kind: "end" }));
    expect(events.filter((e) => e.type === "goal")).toEqual([{ type: "goal", now: "missed" }]);
    expect(end.goal!.now).toBe("missed");
    expect(end.outcome).toBeNull();
    expect(refusal(end, { kind: "work" })).toMatch(/nothing here/);
  });
});

describe("somebody making for the door", () => {
  it("goes the same way every turn, and is gone if nobody stops them", () => {
    const s = safe(startSkirmish("runner", seededRng(6)));
    const them = Object.values(s.fighters).find((f) => f.role === "runner")!;
    const { s: end } = run(s, Array(12).fill({ kind: "end" }));
    expect(end.goal!.now).toBe("missed");
    expect(end.fighters[them.id]!.gone).toBe(true);
    // Never before there was time to do anything about it.
    expect(end.round).toBeGreaterThanOrEqual(4);
  });
  it("is what it was about, once they are down", () => {
    let s = safe(startSkirmish("runner", seededRng(6)));
    const them = Object.values(s.fighters).find((f) => f.role === "runner")!;
    s = but(s, them.id, { hp: 1, staggered: true });
    s = but(s, "you", { tile: beside(s, them.tile) });
    const { s: end } = run(s, [{ kind: "takedown", targetId: them.id }]);
    expect(end.outcome).toBe("won");
    expect(end.goal!.now).toBe("met");
  });
});

describe("somebody to get out", () => {
  const begin = () => alone(safe(startSkirmish("walkout", seededRng(7))));
  it("keeps close to whoever is looking after them", () => {
    let s = but(begin(), "guard", { hp: 9999, armor: 99 });
    s = run(s, [{ kind: "end" }]).s;
    const { tile } = youIn(s);
    const them = s.fighters["guard"]!.tile;
    expect(Math.hypot(tile.col - them.col, tile.row - them.row)).toBeLessThan(7);
  });
  it("cannot leave them behind, and is done when both are through", () => {
    const s = begin();
    const at = but(s, "you", { tile: s.exit!.tiles[0]! });
    expect(refusal(at, { kind: "leave" })).toBe("They are too far behind you.");
    const both = but(at, "guard", { tile: beside(at, at.exit!.tiles[0]!) });
    const { s: end } = run(both, [{ kind: "leave" }]);
    expect(end.outcome).toBe("won");
    expect(end.goal).toMatchObject({ now: "met" });
    expect(end.goal!.lost).toBeUndefined();
    expect(end.fighters["guard"]).toMatchObject({ gone: true, hp: end.fighters["guard"]!.hp });
  });
  it("is told when they go down, and can still get out", () => {
    const s = but(begin(), "guard", { down: true, hp: 0 });
    const { s: after, events } = run(s, [{ kind: "hunker" }]);
    expect(events).toContainEqual({ type: "goal", now: "lost" });
    expect(after.goal!.lost).toBe(true);
    const at = but(after, "you", { tile: after.exit!.tiles[0]! });
    expect(refusal(at, { kind: "leave" })).toBeNull();
  });
});

describe("a boss", () => {
  const find = (s: Skirmish) => Object.values(s.fighters).find((f) => f.boss)!;
  it("is never taken past the end of a bar by one hit, nor knocked off their stride", () => {
    let s = safe(startSkirmish("meathook", seededRng(8), "solo", "railgun"));
    const boss = find(s);
    s = but(s, boss.id, { armor: 0, hp: 47 });
    s = but(s, "you", { tile: beside(s, boss.tile) });
    for (let seed = 1; seed < 20; seed++) {
      const next = act(s, { kind: "shoot", targetId: boss.id }, seededRng(seed));
      const hit = next.events.find((e) => e.type === "shot");
      if (hit?.type !== "shot" || !hit.impacts.some((i) => i.damage)) continue;
      const after = next.state.fighters[boss.id]!;
      expect(after.hp).toBeGreaterThanOrEqual(46);
      expect(after.staggered).toBe(false);
      if (after.hp === 46) {
        expect(after.boss!.bar).toBe(1);
        expect(next.events.some((e) => e.type === "phase")).toBe(true);
        return;
      }
    }
    throw new Error("nobody hit anything");
  });
  it("marks the floor a turn before anything lands on it", () => {
    const s = safe(startSkirmish("meathook", seededRng(9)));
    let state = s;
    for (let i = 0; i < 6 && !state.omens?.length; i++) state = run(state, [{ kind: "end" }]).s;
    expect(state.omens!.length).toBeGreaterThan(0);
    const [omen] = state.omens!;
    const marked = new Set(omen!.tiles.map(tileKey));
    const next = run(state, [{ kind: "end" }]);
    const slam = next.events.find((e) => e.type === "slam");
    if (slam?.type !== "slam") throw new Error("nothing landed");
    const were = state.fighters;
    for (const h of slam.hurt) expect(marked.has(tileKey(were[h.id]!.tile))).toBe(true);
  });
  it("runs everybody it can reach until what is on its back is broken", () => {
    let s = safe(startSkirmish("maestro", seededRng(10)));
    const boss = find(s);
    s = but(s, boss.id, { boss: { ...boss.boss!, box: 1 }, facing: { col: 1, row: 0 } });
    // Right behind them.
    let hit = false;
    for (let seed = 1; seed < 40 && !hit; seed++) {
      for (const t of tilesFor(s.arena)) {
        const at = but(s, "you", { tile: t });
        if (t.col === boss.tile.col - 1 && t.row === boss.tile.row) {
          const action = { kind: "shoot", targetId: boss.id, how: "tank" } as const;
          if (refusal(at, action)) break;
          const { state, events } = act(at, action, seededRng(seed));
          if (!events.some((e) => e.type === "box")) break;
          hit = true;
          expect(events).toContainEqual({ type: "box", id: boss.id, left: 0 });
          const puppets = Object.values(state.fighters).filter(isPuppet);
          expect(puppets.length).toBe(3);
          expect(puppets.every((f) => f.down && f.beyond)).toBe(true);
          expect(state.waves).toEqual([]);
          // Which is the end of it only where it is said to be.
          expect(state.outcome).toBeNull();
          const either = { ...at, goal: { ...at.goal!, box: true as const } };
          const over = act(either, action, seededRng(seed)).state;
          expect([over.goal!.now, over.outcome]).toEqual(["met", "won"]);
        }
      }
    }
    expect(hit).toBe(true);
  });
});

describe("somebody who came with them", () => {
  const begin = (seed = 11) => startSkirmish("hold", seededRng(seed));
  it("is put where the player stands and taken back out without a mark on anything", () => {
    for (const id of ["hold", "meathook", "maestro"] as const) {
      const s = startSkirmish(id, seededRng(2));
      expect(giveBack(lend(s))).toEqual(s);
      expect(JSON.stringify(plans(giveBack(lend(s))))).toBe(JSON.stringify(plans(s)));
      expect(youIn(lend(s)).role).toBe(mateIn(s)!.role);
    }
  });
  it("moves and shoots with actions of their own", () => {
    const s = begin();
    const mate = mateIn(s)!;
    const foe = standing(s, "them")[0]!;
    const to = beside(s, mate.tile);
    const one = act(s, { kind: "mate", does: { kind: "move", to } }, seededRng(1));
    expect(one.state.fighters["mate"]!.tile).toEqual(to);
    expect(one.state.actions).toBe(s.actions);
    expect(one.state.mate!.actions).toBe(1);
    expect(one.events[0]).toMatchObject({ type: "move", id: "mate" });
    const near = but(one.state, "mate", { tile: beside(one.state, foe.tile) });
    const two = act(
      near,
      { kind: "mate", does: { kind: "shoot", targetId: foe.id } },
      seededRng(1),
    );
    expect(two.events[0]).toMatchObject({ type: "shot", id: "mate", targetId: foe.id });
    expect(two.state.mate!.actions).toBeLessThan(1 + 1);
    expect(two.state.tally).toEqual(s.tally);
  });
  it("cannot do what only the player can", () => {
    const s = begin();
    expect(refusal(s, { kind: "mate", does: { kind: "leave" } })).toBe("That is for you to do.");
    expect(refusal(s, { kind: "mate", does: { kind: "role" } })).toBe("That is for you to do.");
  });
  it("can be got back up once, and only once", () => {
    let s = safe(begin());
    s = but(s, "mate", { down: true, hp: 0, tile: beside(s, youIn(s).tile) });
    const { s: up, events } = run(s, [{ kind: "help", targetId: "mate" }]);
    expect(events[0]).toMatchObject({ type: "raise", id: "you", targetId: "mate" });
    expect(up.fighters["mate"]).toMatchObject({ down: false, raised: true, beyond: false });
    expect(up.mate!.actions).toBe(0);
    const again = but({ ...up, actions: 2 }, "mate", { down: true, hp: 0 });
    expect(refusal(again, { kind: "help", targetId: "mate" })).toMatch(/not getting up again/);
  });
  it("is not the end of it when they go down", () => {
    const s = safe(begin());
    const { s: after } = run(but(s, "mate", { hp: 1, armor: 0 }), Array(4).fill({ kind: "end" }));
    expect(after.outcome === null || after.goal!.now === "met").toBe(true);
  });
  it("is nobody the player can shoot", () => {
    const s = begin();
    expect(refusal(s, { kind: "shoot", targetId: "mate" })).not.toBeNull();
  });
});
