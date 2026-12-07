import { describe, expect, it } from "vitest";
import {
  advanceGarageRepair,
  centreOf,
  composeGarageHoldout,
  GARAGE_LAYOUTS,
  GARAGE_RAIDER,
  GARAGE_REPAIR_ROUNDS,
  garageHoldoutRefusal,
  garageRaiderPath,
  readBattlefieldSnapshot,
  reachableTiles,
  tileKey,
  tileOf,
} from "@/engine";

describe.each(GARAGE_LAYOUTS)("$label", ({ seed }) => {
  const scene = composeGarageHoldout("test", "north_heywood", seed);
  const arena = readBattlefieldSnapshot(JSON.parse(JSON.stringify(scene.layout))).arena;
  const layout = arena.environment!.garageHoldout!;
  const raider = scene.actors.find((actor) => actor.id === GARAGE_RAIDER)!;

  it("keeps the repair, boarding, and withdrawal squares in the saved layout", () => {
    expect(arena.environment?.seed).toBe(seed);
    expect(layout).toEqual(scene.layout.arena.environment?.garageHoldout);
    expect(layout.board.length).toBeGreaterThan(1);
    const snapshot = structuredClone(scene.layout);
    snapshot.arena.environment!.garageHoldout!.board[0] = { x: 1, y: 1 };
    expect(() => readBattlefieldSnapshot(snapshot)).toThrow(/garage holdout/i);
  });

  it("gives the bay raider a legal approach that can contest the bay", () => {
    const occupied = [
      arena.playerStart,
      ...scene.actors.filter((actor) => actor !== raider).map((actor) => actor.position),
    ];
    const field = reachableTiles({
      arena,
      cover: {},
      occupied,
      from: tileOf(arena, raider.position),
      allowance: 6,
    });
    const first = garageRaiderPath({
      arena,
      cover: {},
      occupied,
      from: raider.position,
      allowance: 6,
      bay: layout.bay,
    });
    expect(first.length).toBeGreaterThan(1);
    expect(first.every((at) => field.has(tileKey(tileOf(arena, at))))).toBe(true);
    const full = garageRaiderPath({
      arena,
      cover: {},
      occupied,
      from: raider.position,
      allowance: Infinity,
      bay: layout.bay,
    });
    expect(layout.bay).toContainEqual(full.at(-1));
    expect(advanceGarageRepair(layout, 1, [full.at(-1)!])).toMatchObject({
      rounds: 1,
      contested: true,
      ready: false,
    });
  });

  it("holds progress through a contested round and gates both exits", () => {
    const at = layout.board[0]!;
    let tick = advanceGarageRepair(layout, 0, []);
    expect(tick).toEqual({ rounds: 1, contested: false, ready: false });
    tick = advanceGarageRepair(layout, tick.rounds, [layout.mechanic]);
    expect(tick).toEqual({ rounds: 1, contested: true, ready: false });
    expect(
      garageHoldoutRefusal({ layout, position: at, ready: tick.ready, canAct: true }, "escaped"),
    ).toMatch(/working/);
    for (let i = tick.rounds; i < GARAGE_REPAIR_ROUNDS; i++)
      tick = advanceGarageRepair(layout, i, []);
    expect(advanceGarageRepair(layout, tick.rounds, [])).toEqual(tick);
    expect(
      garageHoldoutRefusal({ layout, position: at, ready: tick.ready, canAct: true }, "escaped"),
    ).toBeNull();
    expect(
      garageHoldoutRefusal({ layout, position: at, ready: tick.ready, canAct: false }, "escaped"),
    ).toMatch(/wait/i);
    expect(
      garageHoldoutRefusal(
        {
          layout,
          position: centreOf(tileOf(arena, arena.playerStart)),
          ready: tick.ready,
          canAct: true,
        },
        "escaped",
      ),
    ).toMatch(/boarding square/);
    expect(
      garageHoldoutRefusal(
        { layout, position: layout.retreat[0]!, ready: false, canAct: true },
        "withdrew",
      ),
    ).toBeNull();
  });
});
