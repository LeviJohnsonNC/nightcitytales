import { describe, expect, it } from "vitest";
import { snapshotBattlefield } from "../../battlefieldSnapshot";
import { seededRng } from "../../dice";
import { tileKey, type Tile } from "../../grid";
import {
  act,
  flies,
  FLOORS,
  groundOf,
  person,
  planFor,
  plans,
  reachOf,
  refusal,
  roleOf,
  SETUPS,
  setupOf,
  shieldFrom,
  shotOdds,
  SKIRMISH,
  startSkirmish,
  waysAt,
  youIn,
  type CharacterId,
  type Fighter,
  type FloorId,
  type FoeRole,
  type PersonId,
  type Skirmish,
  type SkirmishAction,
  type SkirmishEvent,
} from "..";

/** The player and these people, standing where the test says, on one of the floors. */
const stage = (
  floor: FloorId,
  you: Tile,
  who: readonly (readonly [PersonId, Tile, Partial<Fighter>?])[],
  as: CharacterId = "solo",
): Skirmish => {
  const s = startSkirmish(floor, seededRng(3), as);
  const fighters: Skirmish["fighters"] = { you: { ...youIn(s), tile: you } };
  for (const [p, tile, more] of who) fighters[p] = { ...person(p, p, tile), ...more };
  return { ...s, fighters, order: ["you", ...who.map(([p]) => p)] };
};
const but = (s: Skirmish, id: string, more: Partial<Fighter>): Skirmish => ({
  ...s,
  fighters: { ...s.fighters, [id]: { ...s.fighters[id]!, ...more } },
});
/** Dice that come up in this order, as d10s, then all the same. */
const dice = (rolls: number[] = [], then = 6) => {
  let i = 0;
  return () => ((rolls[i++] ?? then) - 0.5) / 10;
};
const did = <T extends SkirmishEvent["type"]>(events: SkirmishEvent[], type: T) =>
  events.filter((e): e is Extract<SkirmishEvent, { type: T }> => e.type === type);
const does = (s: Skirmish, action: SkirmishAction, rng = dice()) => act(s, action, rng);
const wait = (s: Skirmish, rng = dice()) => act(s, { kind: "end" }, rng);

describe("the places there are to fight in", () => {
  it.each(Object.keys(FLOORS) as FloorId[])("can be saved, and walked all over: %s", (id) => {
    const { arena, start, door, posts } = FLOORS[id]();
    expect(snapshotBattlefield(arena).version).toBe(2);
    const { blocked } = groundOf(arena, {});
    for (const tile of [start, door, ...Object.values(posts).flat()])
      expect(blocked.has(tileKey(tile)), tileKey(tile)).toBe(false);
  });
  it.each(SETUPS)("have room for everybody who is in one: %s", (id) => {
    const { floor, foes, goal } = setupOf(id);
    const { posts } = FLOORS[floor]();
    const room = Object.values(posts).flat().length;
    expect(room).toBeGreaterThanOrEqual(foes.length);
    const wanted = new Map<FoeRole, number>();
    for (const p of foes) {
      const role = roleOf(p) as FoeRole;
      wanted.set(role, (wanted.get(role) ?? 0) + 1);
    }
    // The ones that are about something put them wherever there is room.
    for (const [role, n] of goal ? [] : wanted)
      expect(posts[role]?.length ?? 0, role).toBeGreaterThanOrEqual(n);
    for (let seed = 1; seed <= 12; seed++) {
      const s = startSkirmish(id, seededRng(seed));
      const at = Object.values(s.fighters).map((f) => tileKey(f.tile));
      expect(new Set(at).size).toBe(at.length);
      // Nobody is shot at before they have had a turn.
      expect(plans(s).every((p) => p.kind !== "snipe" && p.kind !== "raise")).toBe(true);
    }
  });
});

describe("the sniper", () => {
  const you = { col: 5, row: 10 };
  const far = () => stage("yard", you, [["vesper", { col: 15, row: 7 }]], "medtech");
  const marked = () => {
    const s = far();
    return but(s, "vesper", { marks: "you" });
  };
  it("lines somebody up a turn before firing", () => {
    const s = far();
    const [plan] = plans(s);
    expect(plan!.kind).toBe("mark");
    const { events, state } = wait(s);
    expect(did(events, "mark")).toHaveLength(1);
    expect(did(events, "shot")).toHaveLength(0);
    expect(state.fighters["vesper"]!.marks).toBe("you");
  });
  it("then fires, and it hurts", () => {
    const s = marked();
    const [plan] = plans(s);
    expect(plan!.kind).toBe("snipe");
    expect(plan!.path).toHaveLength(1);
    expect(plan!.damage![0]).toBeGreaterThan(youIn(s).hpMax / 3);
    const { events, state } = wait(s);
    expect(did(events, "shot")).toHaveLength(1);
    expect(state.fighters["vesper"]!.marks).toBeNull();
  });
  it("has nothing to fire at once somebody has got out of the line", () => {
    const s = marked();
    const vesper = s.fighters["vesper"]!;
    const out = [...reachOf(s, youIn(s), 2).values()].find(
      ({ tile }) => !shotOdds(s, vesper, youIn(s), { at: tile }),
    )!;
    const hidden = but(s, "you", { tile: out.tile });
    expect(plans(hidden)[0]!.kind).not.toBe("snipe");
    expect(did(wait(hidden).events, "unmark").length).toBeGreaterThan(0);
  });
  it("loses the line when hit", () => {
    const s = but(marked(), "vesper", { tile: { col: 9, row: 10 } });
    const { events, state } = does(s, { kind: "shoot", targetId: "vesper" }, dice([8], 2));
    expect(did(events, "unmark")).toHaveLength(1);
    expect(state.fighters["vesper"]!.marks).toBeNull();
  });
});

describe("the shield", () => {
  const you = { col: 5, row: 4 };
  const at = { col: 9, row: 4 };
  const front = (more: Partial<Fighter> = {}) =>
    stage(
      "tower",
      { col: 4, row: 3 },
      [["aegis", { col: 9, row: 3 }, { facing: { col: -1, row: 0 }, ...more }]],
      "medtech",
    );
  it("stops every shot from the front but one at the legs, and says so", () => {
    const s = front();
    expect(waysAt("heavy_pistol", s.fighters["aegis"]!, youIn(s).tile)).toEqual(["leg"]);
    expect(shotOdds(s, youIn(s), s.fighters["aegis"]!)).toBeNull();
    expect(refusal(s, { kind: "shoot", targetId: "aegis" })).toMatch(/shield/i);
    expect(refusal(s, { kind: "shoot", targetId: "aegis", how: "leg" })).toBeNull();
    const leg = shotOdds(s, youIn(s), s.fighters["aegis"]!, { how: "leg" })!;
    expect(leg.parts.map((p) => p.label)).toContain("Under the shield");
  });
  it("is worth nothing from behind, or while they are reeling", () => {
    const round = but(front(), "aegis", { facing: { col: 1, row: 0 } });
    expect(refusal(round, { kind: "shoot", targetId: "aegis" })).toBeNull();
    expect(refusal(front({ staggered: true }), { kind: "shoot", targetId: "aegis" })).toBeNull();
  });
  it("turns to whoever they are after at the end of a go", () => {
    const s = stage("tower", you, [["aegis", at, { facing: { col: 0, row: 1 } }]]);
    const { state } = wait(s);
    const aegis = state.fighters["aegis"]!;
    const to = { col: you.col - aegis.tile.col, row: youIn(state).tile.row - aegis.tile.row };
    expect(aegis.facing!.col * to.col + aegis.facing!.row * to.row).toBeGreaterThan(0);
  });
  it("puts somebody out of what they were hiding in", () => {
    const s = stage("tower", { col: 4, row: 3 }, [["aegis", { col: 5, row: 3 }]]);
    expect(plans(s)[0]!.kind).toBe("bash");
    const { events, state } = wait(s, dice([10], 5));
    const [shove] = did(events, "shove");
    expect(shove!.path.length).toBeGreaterThan(1);
    expect(youIn(state).tile).toEqual(shove!.path.at(-1));
    expect(youIn(state).tile.col).toBeLessThan(4);
  });
});

describe("the heavy", () => {
  /** Behind something that would do against anybody else. */
  const behind = () => {
    for (const { tile } of reachOf(
      startSkirmish("yard", seededRng(1)),
      youIn(startSkirmish("yard", seededRng(1))),
      9,
    ).values())
      for (let col = tile.col + 4; col < tile.col + 8; col++) {
        const s = stage("yard", tile, [["ox", { col, row: tile.row }]]);
        const ground = groundOf(s.arena, s.cover);
        if (ground.blocked.has(tileKey({ col, row: tile.row })) || col > 15) continue;
        const plan = plans(s)[0]!;
        if (plan.breaks && shieldFrom(ground, tile, plan.path.at(-1)!).level !== "none") return s;
      }
    throw new Error("nowhere to hide");
  };
  it("takes what somebody is behind to pieces, and says which it will be", () => {
    const s = behind();
    const [plan] = plans(s);
    expect(plan!.kind).toBe("chew");
    const { events, state } = wait(s, dice([], 2));
    const broken = did(events, "shot").flatMap((e) => e.impacts.flatMap((i) => i.cover ?? []));
    expect(broken.some((c) => c.id === plan!.breaks && c.destroyed)).toBe(true);
    expect(groundOf(state.arena, state.cover).blocked.size).toBeLessThan(
      groundOf(s.arena, s.cover).blocked.size,
    );
    expect(state.fighters["ox"]!.spent).toBe(true);
  });
  it("then has to let it cool, which is the time to go for them", () => {
    const { state } = wait(behind(), dice([], 2));
    expect(plans(state)[0]!.kind).toBe("cool");
    const next = wait(state);
    expect(did(next.events, "shot")).toHaveLength(0);
    expect(did(next.events, "cool")).toHaveLength(1);
    expect(next.state.fighters["ox"]!.spent).toBe(false);
  });
});

describe("the netrunner", () => {
  const hidden = (more: Partial<Fighter> = {}) =>
    stage("tower", { col: 6, row: 10 }, [["oracle", { col: 4, row: 4 }, more]]);
  it("needs no line to anybody, and does something else each time", () => {
    let s = hidden();
    expect(shotOdds(s, youIn(s), s.fighters["oracle"]!)).toBeNull();
    const seen: string[] = [];
    for (let i = 0; i < 4; i++) {
      const [plan] = plans(s);
      expect(plan!.kind).toBe("breach");
      const { events, state } = wait(s);
      const [breach] = did(events, "breach");
      expect(breach!.how).toBe(plan!.how);
      seen.push(breach!.how);
      if (breach!.how === "eject") expect(youIn(state).loaded[youIn(state).gun]).toBe(0);
      if (breach!.how === "burn") expect(breach!.damage).toBeGreaterThan(0);
      s = state;
    }
    expect(new Set(seen)).toEqual(new Set(["eject", "burn", "lock"]));
  });
  it("can shut somebody out of their own chrome for a turn, and no longer", () => {
    const s = hidden({ breaches: 2 });
    const { state } = wait(s);
    expect(state.locked).toBe(true);
    expect(refusal(state, { kind: "chrome" })).toMatch(/locked/i);
    expect(refusal(state, { kind: "role" })).toMatch(/locked/i);
    expect(wait(state).state.locked).toBe(false);
  });
  it("takes nothing that is not there to be taken", () => {
    const s = hidden();
    const you = youIn(s);
    expect(plans(but(s, "you", { loaded: you.loaded.map(() => 0) }))[0]!.how).toBe("burn");
    expect(plans({ ...hidden({ breaches: 2 }), chrome: {}, special: 0 })[0]!.how).toBe("burn");
  });
});

describe("the drone", () => {
  it("goes over what everybody else goes round, and cannot be hidden from behind it", () => {
    const s = stage("tower", { col: 4, row: 3 }, [["magpie", { col: 10, row: 5 }]]);
    const magpie = s.fighters["magpie"]!;
    expect(flies(magpie)).toBe(true);
    const over = reachOf(s, magpie, 1);
    const on = reachOf(s, { ...magpie, role: "gunner", as: "trooper" }, 1);
    expect(over.size).toBeGreaterThan(on.size);
    const ground = groundOf(s.arena, s.cover);
    const low = [...ground.shields].find(([, v]) => v.level === "half")![0];
    expect(
      [...over.keys()].some((k) => ground.shields.get(k)?.level === "half") || low,
    ).toBeTruthy();
  });
  it("has no head, no arms and no legs, no veins and no bank account", () => {
    const s = stage("tower", { col: 8, row: 3 }, [["magpie", { col: 9, row: 3 }]], "medtech");
    expect(waysAt("heavy_pistol", s.fighters["magpie"]!, youIn(s).tile)).toEqual(["body"]);
    expect(refusal(s, { kind: "shoot", targetId: "magpie", how: "head" })).toMatch(/nothing like/i);
    expect(refusal(s, { kind: "role", how: "dose", targetId: "magpie" })).toMatch(/vein/i);
    const paid = {
      ...stage("tower", { col: 8, row: 3 }, [["magpie", { col: 9, row: 3 }]], "exec"),
    };
    expect(refusal(paid, { kind: "role", targetId: "magpie" })).toMatch(/bank/i);
  });
  it("comes down to one good hit", () => {
    const s = stage("tower", { col: 4, row: 3 }, [["magpie", { col: 9, row: 3 }]]);
    const { state } = does(s, { kind: "shoot", targetId: "magpie" }, dice([7], 6));
    expect(state.fighters["magpie"]!.down).toBe(true);
    expect(state.fighters["magpie"]!.beyond).toBe(true);
  });
});

describe("the medic", () => {
  const you = { col: 4, row: 3 };
  const down = (more: Partial<Fighter> = {}) =>
    stage("club", you, [
      ["mercy", { col: 11, row: 2 }],
      ["saint", { col: 9, row: 3 }, { down: true, hp: 0, ...more }],
    ]);
  it("gets somebody back up, once", () => {
    const s = down();
    const [plan] = plans(s);
    expect(plan).toMatchObject({ kind: "raise", targetId: "saint" });
    const { events, state } = wait(s);
    const [raise] = did(events, "raise");
    const saint = state.fighters["saint"]!;
    expect(raise).toMatchObject({ id: "mercy", targetId: "saint", hp: saint.hp });
    expect(saint).toMatchObject({ down: false, beyond: true });
    expect(saint.hp).toBeLessThan(saint.hpMax / 2);
    expect(plans(but(state, "saint", { down: true, hp: 0 })).some((p) => p.kind === "raise")).toBe(
      false,
    );
  });
  it("can do nothing for somebody who is past it", () => {
    expect(plans(down({ beyond: true }))[0]!.kind).not.toBe("raise");
  });
  it.each([
    ["an ordinary bullet", { kind: "shoot", targetId: "saint" }, [6], false],
    ["one to the head", { kind: "shoot", targetId: "saint", how: "head" }, [9], true],
    ["being finished by hand", { kind: "takedown", targetId: "saint" }, [], true],
  ] as const)("whether they are is down to how it was done: %s", (_, action, rolls, beyond) => {
    const close = action.kind === "takedown";
    const s = stage("club", you, [
      ["mercy", { col: 12, row: 1 }],
      ["saint", { col: close ? 5 : 7, row: 3 }, { hp: 3 }],
    ]);
    const { state, events } = does(s, action, dice([...rolls], 6));
    expect(state.fighters["saint"]).toMatchObject({ down: true, beyond });
    expect(did(events, "down")[0]!.beyond).toBe(beyond);
  });
  it("sews up whoever is worst off when nobody is down", () => {
    const s = stage("club", you, [
      ["mercy", { col: 11, row: 2 }],
      ["saint", { col: 9, row: 3 }, { hp: 6 }],
    ]);
    const mercy = planFor(s, s.fighters["mercy"]!);
    expect(mercy).toMatchObject({ kind: "mend", targetId: "saint" });
    const { events } = wait(but(s, "saint", { staggered: true }));
    expect(did(events, "mend")[0]!.healed).toBe(SKIRMISH.tricks.medic.heals);
  });
});

it("everybody does what they said they would, wherever they are", () => {
  for (const setup of SETUPS)
    for (const seed of [1, 2, 3, 4]) {
      const rng = seededRng(seed);
      let s = startSkirmish(setup, rng);
      for (let i = 0; i < 6 && !s.outcome; i++) {
        const said = plans(s);
        const { state, events } = act(s, { kind: "end" }, rng);
        // Whoever goes first has nothing in the way of what they said.
        const first = said[0];
        // Unless something marked has just gone up under somebody and thrown them about.
        const thrown = did(events, "slam").some((e) => e.hurt.length);
        if (first && !thrown && first.path.length > 1) {
          const move = [...did(events, "move"), ...did(events, "flee")].find(
            (e) => e.id === first.id,
          );
          expect(move?.path.at(-1), `${setup} ${seed}`).toEqual(first.path.at(-1));
        }
        s = state;
      }
    }
});
