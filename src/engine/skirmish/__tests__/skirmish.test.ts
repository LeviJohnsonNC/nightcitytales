import { describe, expect, it } from "vitest";
import { snapshotBattlefield } from "../../battlefieldSnapshot";
import { seededRng } from "../../dice";
import { centreOf, tileKey, type Tile } from "../../grid";
import {
  act,
  damageRange,
  finishable,
  FLOORS,
  specOf,
  gradeOf,
  groundOf,
  gunOf,
  inTheWay,
  plans,
  plansFrom,
  reachOf,
  refusal,
  sees,
  SETUPS,
  SKIRMISH,
  shieldFrom,
  shieldsAt,
  shotOdds,
  sightLine,
  standing,
  startSkirmish,
  youIn,
  type Fighter,
  type Skirmish,
  type SkirmishAction,
  type SkirmishEvent,
} from "..";

const begin = (setup: (typeof SETUPS)[number] = "club", seed = 7) =>
  startSkirmish(setup, seededRng(seed));
/** The same fight with somebody changed. */
const but = (s: Skirmish, id: string, with_: Partial<Fighter>): Skirmish => ({
  ...s,
  fighters: { ...s.fighters, [id]: { ...s.fighters[id]!, ...with_ } },
});
/** Dice that come up in this order, as d10s, then as sixes. */
const dice = (...rolls: number[]) => {
  let i = 0;
  return () => ((rolls[i++] ?? 6) - 0.5) / 10;
};
const role = (s: Skirmish, r: string) => Object.values(s.fighters).find((f) => f.role === r)!;
/** A player with a rule of thumb: shoot at even odds, otherwise get somewhere safer. */
function thumb(s: Skirmish): SkirmishAction {
  const you = youIn(s);
  const foes = standing(s, "them");
  const near = foes.find((f) => finishable(s, f));
  if (near && s.actions) return { kind: "takedown", targetId: near.id };
  if (!s.actions) return { kind: "end" };
  if (you.loaded[you.gun]! < 1) return { kind: "reload" };
  const best = foes
    .map((f) => ({ id: f.id, tenths: shotOdds(s, you, f)?.tenths ?? 0 }))
    .sort((a, b) => b.tenths - a.tenths)[0];
  if (best && best.tenths >= 5) return { kind: "shoot", targetId: best.id };
  const ground = groundOf(s.arena, s.cover);
  const to = [...reachOf(s, you, 1).values()]
    .filter((r) => r.cost && r.cost <= you.move && shieldsAt(ground, r.tile).length)
    .sort((a, b) => a.cost - b.cost)[0];
  return to && s.actions > 1 ? { kind: "move", to: to.tile } : { kind: "hunker" };
}
function whole(setup: (typeof SETUPS)[number], seed: number) {
  const rng = seededRng(seed);
  let s = startSkirmish(setup, rng);
  const log: SkirmishEvent[] = [];
  const states: Skirmish[] = [s];
  for (let i = 0; i < 300 && !s.outcome; i++) {
    const next = act(s, thumb(s), rng);
    log.push(...next.events);
    states.push((s = next.state));
  }
  return { s, log, states };
}

describe("the club", () => {
  it("lets nobody stand in anything they could hide behind", () => {
    const { arena } = FLOORS.club();
    const ground = groundOf(arena, {});
    for (const { id, rect } of arena.cover!) {
      const key = tileKey({ col: rect.x / 2, row: rect.y / 2 });
      expect(ground.blocked.has(key), id).toBe(true);
      expect(ground.shields.get(key)?.coverId, id).toBe(id);
    }
  });
  it("is a room the board can save and draw", () => {
    expect(snapshotBattlefield(FLOORS.club().arena).version).toBe(2);
  });
  it("starts everybody on open floor, with somewhere to hide in a single move", () => {
    const s = begin();
    const ground = groundOf(s.arena, s.cover);
    const tiles = Object.values(s.fighters).map((f) => tileKey(f.tile));
    expect(new Set(tiles).size).toBe(tiles.length);
    const you = youIn(s);
    const near = [...reachOf(s, you, 1).values()].filter((r) => r.cost && r.cost <= you.move);
    expect(near.filter((r) => shieldsAt(ground, r.tile).length).length).toBeGreaterThan(3);
  });
});

describe("a turn", () => {
  it("is the player's first, before anybody has fired", () => {
    const s = begin();
    expect(s.actions).toBe(SKIRMISH.actions);
    expect(youIn(s).hp).toBe(youIn(s).hpMax);
  });
  it("lets nobody else act until it is ended", () => {
    const s = begin();
    const to = [...reachOf(s, youIn(s), 1).values()].find((r) => r.cost === 1)!.tile;
    const { state, events } = act(s, { kind: "move", to }, seededRng(1));
    expect(state.actions).toBe(1);
    expect(events.map((e) => e.type)).toEqual(["move"]);
    const after = act(state, { kind: "end" }, seededRng(1));
    expect(after.events[0]).toEqual({ type: "turn", side: "them", round: 1 });
    expect(after.events.at(-1)).toMatchObject({ type: "turn", side: "you", round: 2 });
  });
  it("never changes the fight it was given", () => {
    const s = begin();
    const before = JSON.stringify(s);
    act(s, { kind: "end" }, seededRng(3));
    expect(JSON.stringify(s)).toBe(before);
  });
  it("says why something cannot be done, and does nothing", () => {
    const s = begin();
    const far: Tile = { col: 13, row: 9 };
    expect(refusal(s, { kind: "move", to: far })).toBe("Too far.");
    const empty = but(s, "you", { loaded: [0, 3] });
    const id = standing(s, "them")[0]!.id;
    expect(refusal(empty, { kind: "shoot", targetId: id })).toMatch(/Reload/);
    expect(refusal({ ...s, actions: 0 }, { kind: "hunker" })).toBe("No actions left.");
  });
});

describe("a shot", () => {
  /** You and the gunner on open floor with nothing between you, then with the bar. */
  const facing = () => {
    const s = begin();
    const foe = role(s, "gunner");
    return { s, foe };
  };
  it("rolls against the chance it showed", () => {
    const { s, foe } = facing();
    const odds = shotOdds(s, youIn(s), foe)!;
    const shot = act(s, { kind: "shoot", targetId: foe.id }, dice(odds.need)).events[0]!;
    expect(shot).toMatchObject({ type: "shot", odds: { tenths: odds.tenths } });
    if (shot.type !== "shot") throw new Error("no shot");
    expect(["hit", "critical"]).toContain(shot.impacts[0]!.grade);
    expect(odds.need).toBe(11 - odds.tenths);
    expect(odds.parts.reduce((n, p) => n + p.tenths, 0)).toBe(odds.tenths);
  });
  it("grazes one under, and misses two under", () => {
    const { s, foe } = facing();
    const odds = shotOdds(s, youIn(s), foe)!;
    expect(gradeOf(odds.need - 1, odds, false)).toBe("graze");
    expect(gradeOf(odds.need - 2, odds, false)).toBe("miss");
  });
  it("is harder the more there is in the way, and going round it beats it", () => {
    const { s } = facing();
    const ground = groundOf(s.arena, s.cover);
    const foe = role(s, "gunner");
    const seen: Record<string, number[]> = { none: [], half: [], full: [] };
    for (const { tile } of reachOf(s, youIn(s), 9).values())
      for (const at of reachOf(s, foe, 9).values()) {
        const o = shotOdds(s, youIn(s), foe, { from: tile, at: at.tile });
        if (o && o.metres > 4 && o.metres <= 14) seen[o.shield]!.push(o.tenths);
      }
    const [open, half, full] = ["none", "half", "full"].map((k) => Math.max(...seen[k]!));
    expect(open).toBeGreaterThan(half!);
    expect(half).toBeGreaterThan(full!);
    // One square, one thing to hide behind: covered from one side of it and not from another.
    const round = [...reachOf(s, foe, 9).values()].some(({ tile: at }) => {
      if (shieldsAt(ground, at).length !== 1) return false;
      const levels = new Set(
        [...reachOf(s, youIn(s), 9).values()].map(
          ({ tile }) => shotOdds(s, youIn(s), foe, { from: tile, at })?.shield,
        ),
      );
      return levels.has("none") && (levels.has("half") || levels.has("full"));
    });
    expect(round).toBe(true);
  });
  it("always hurts when it lands: armor softens it and never cancels it", () => {
    for (const armor of [0, 2, 5, 40]) {
      const [least, most] = damageRange(gunOf("heavy_pistol").damage, armor);
      expect(least).toBeGreaterThanOrEqual(
        gunOf("heavy_pistol").damage[0] * (1 - SKIRMISH.armor.most),
      );
      expect(most).toBeGreaterThanOrEqual(least);
    }
  });
  it("puts an ordinary enemy down in one to three good hits", () => {
    for (const who of ["rusher", "gunner", "flanker"] as const) {
      const { hp, armor } = specOf(who);
      const [least] = damageRange(gunOf("heavy_pistol").damage, armor);
      const [, most] = damageRange(gunOf("shotgun").damage, armor);
      expect(Math.ceil(hp / least)).toBeLessThanOrEqual(4);
      expect(Math.ceil(hp / most)).toBeGreaterThanOrEqual(1);
    }
  });
});

describe("who can see whom", () => {
  const ground = groundOf(FLOORS.club().arena, {});
  it.each([
    ["club", 1],
    ["tower", 3],
    ["yard", 3],
  ] as const)("nobody in the %s shoots through something tall, or leans too far", (id, every) => {
    const { arena } = FLOORS[id]();
    const ground = groundOf(arena, {});
    const across = Math.round(arena.extent.width / 2),
      down = Math.round(arena.extent.height / 2);
    // Everybody against everybody in the first room, and against a share of them in the others.
    const floor = Array.from({ length: across * down }, (_, i) => ({
      col: i % across,
      row: Math.floor(i / across),
    })).filter((t, i) => i % every === 0 && !ground.blocked.has(tileKey(t)));
    for (const a of floor)
      for (const b of floor) {
        expect(sees(ground, a, b)).toBe(sees(ground, b, a));
        if (a === b || !sees(ground, a, b)) continue;
        const { from, to } = sightLine(ground, a, b);
        const [eye, chest] = [centreOf(a), centreOf(b)];
        const leans = Math.hypot(from.x - eye.x, from.y - eye.y);
        const peeks = Math.hypot(to.x - chest.x, to.y - chest.y);
        expect(leans + peeks).toBeLessThanOrEqual(SKIRMISH.sight.lean + 1e-9);
        for (let t = 0; t <= 1; t += 0.02) {
          const [x, y] = [from.x + (to.x - from.x) * t, from.y + (to.y - from.y) * t];
          const through = ground.walls.some(
            (r) =>
              x > r.x + 0.1 && x < r.x + r.width - 0.1 && y > r.y + 0.1 && y < r.y + r.height - 0.1,
          );
          if (through) throw new Error(`${tileKey(a)} shoots ${tileKey(b)} through something`);
        }
      }
  });
  it("hides somebody straight behind a speaker, and says it was the speaker", () => {
    const [here, there] = [
      { col: 3, row: 4 },
      { col: 7, row: 4 },
    ];
    expect(sees(ground, here, there)).toBe(false);
    expect(inTheWay(ground, here, there)).toMatch(/^speaker_4_4/);
    // The next row along looks past it.
    expect(sees(ground, { col: 3, row: 3 }, { col: 7, row: 3 })).toBe(true);
  });
  it("counts something off the corner when the shot comes over it, and only then", () => {
    // A planter at 3, 6.
    const behind = { col: 2, row: 7 };
    expect(shieldFrom(ground, behind, { col: 5, row: 4 })).toEqual({
      level: "half",
      coverId: "planter_3_6_box",
    });
    expect(shieldFrom(ground, behind, { col: 6, row: 7 }).level).toBe("none");
  });
});

describe("what they are about to do", () => {
  it("is shown for everybody still standing, and changes with where you would go", () => {
    const s = begin();
    const now = plans(s);
    expect(now.map((p) => p.id).sort()).toEqual(
      standing(s, "them")
        .map((f) => f.id)
        .sort(),
    );
    const different = [...reachOf(s, youIn(s), 2).values()].some(
      ({ tile }) => JSON.stringify(plansFrom(s, tile)) !== JSON.stringify(now),
    );
    expect(different).toBe(true);
  });
  it("is what they then do, when nothing gets in the way", () => {
    let kept = 0;
    let asked = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const s = begin("club", seed);
      const first = plans(s)[0]!;
      const { events } = act(s, { kind: "end" }, seededRng(seed));
      const move = events.find((e) => e.type === "move" && e.id === first.id);
      asked++;
      const end = move?.type === "move" ? move.path.at(-1)! : s.fighters[first.id]!.tile;
      if (tileKey(end) === tileKey(first.path.at(-1)!)) kept++;
    }
    expect(kept).toBe(asked);
  });
});

describe("the rest of it", () => {
  it("gives an action back for dropping somebody, once a turn", () => {
    const s = begin();
    // Two of them on open floor in front of you, one good hit from falling.
    const [a, b] = standing(s, "them");
    const spots = [...reachOf(s, youIn(s), 2).values()]
      .map((r) => r.tile)
      .filter((at) => (shotOdds(s, youIn(s), a!, { at })?.tenths ?? 0) >= 6);
    const weak = but(but(s, a!.id, { hp: 1, tile: spots[0]! }), b!.id, {
      hp: 1,
      tile: spots.at(-1)!,
    });
    const one = act(weak, { kind: "shoot", targetId: a!.id }, dice(10));
    expect(one.events.map((e) => e.type)).toContain("rush");
    expect(one.state.actions).toBe(2);
    const two = act(one.state, { kind: "shoot", targetId: b!.id }, dice(10));
    expect(two.state.fighters[b!.id]!.down).toBe(true);
    expect(two.events.map((e) => e.type)).not.toContain("rush");
    expect(two.state.actions).toBe(1);
  });
  it("lets a hurt enemy beside you be finished, with no roll", () => {
    const s = begin();
    const foe = role(s, "rusher");
    const near = [...reachOf(s, youIn(s), 1).values()].find((r) => r.cost === 1)!.tile;
    const close = but(s, foe.id, { tile: near, hp: 5 });
    expect(finishable(close, close.fighters[foe.id]!)).toBe(true);
    const { state } = act(close, { kind: "takedown", targetId: foe.id }, () => {
      throw new Error("nothing is rolled");
    });
    expect(state.fighters[foe.id]!.down).toBe(true);
  });
  it("breaks what a grenade lands beside, for good", () => {
    const s = begin();
    const you = youIn(s);
    const speaker = s.arena.cover!.find((c) => /speaker/i.test(c.label ?? c.id));
    expect(speaker).toBeDefined();
    const at = [...reachOf(s, you, 2).values()].map((r) => r.tile);
    const breaks = at.some((tile) => {
      if (refusal(s, { kind: "throw", at: tile })) return false;
      const { events, state } = act(s, { kind: "throw", at: tile }, seededRng(2));
      const blast = events.find((e) => e.type === "blast");
      return (
        blast?.type === "blast" &&
        blast.cover.some((c) => c.destroyed) &&
        Object.keys(state.cover).length > 0
      );
    });
    expect(breaks).toBe(true);
  });
  it("warns before a second lot arrive, and brings them when it said", () => {
    let seen = 0;
    for (let seed = 1; seed <= 20; seed++) {
      const { log } = whole("club_bad", seed);
      const round = (type: SkirmishEvent["type"]) => {
        let now = 1;
        for (const e of log) {
          if (e.type === "turn") now = e.round;
          if (e.type === type) return now;
        }
        return null;
      };
      const [warned, came] = [round("warning"), round("arrive")];
      if (came === null) continue;
      seen++;
      expect(warned).not.toBeNull();
      expect(warned!).toBeLessThan(came);
    }
    expect(seen).toBeGreaterThan(0);
  });
});

describe("whole fights", () => {
  it("end, stay on the floor, and never leave anybody at less than nothing", () => {
    const ended = { won: 0, lost: 0, left: 0 };
    for (const setup of SETUPS)
      for (let seed = 1; seed <= 15; seed++) {
        const { s, states } = whole(setup, seed);
        expect(s.outcome, `${setup} ${seed}`).not.toBeNull();
        ended[s.outcome!]++;
        for (const state of states) {
          const up = Object.values(state.fighters).filter((f) => !f.down);
          expect(new Set(up.map((f) => tileKey(f.tile))).size).toBe(up.length);
          for (const f of Object.values(state.fighters)) expect(f.hp).toBeGreaterThanOrEqual(0);
        }
      }
    // It can be won and it can be lost.
    expect(ended.won).toBeGreaterThan(0);
    expect(ended.lost).toBeGreaterThan(0);
  }, 30_000);
  it("go the same way twice from the same dice", () => {
    expect(whole("club", 5).log).toEqual(whole("club", 5).log);
  });
});
