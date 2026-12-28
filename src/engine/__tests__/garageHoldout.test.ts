import { describe, expect, it } from "vitest";
import {
  advanceGarageRepair,
  readSceneCombatEnd,
  centreOf,
  GARAGE_LOOKOUT,
  garageEnemyIntent,
  GARAGE_RAIDER,
  GARAGE_REPAIR_ROUNDS,
  garageHoldoutRefusal,
  garageRaiderPath,
  readBattlefieldSnapshot,
  reachableTiles,
  tileKey,
  tileOf,
} from "@/engine";
import { composeGarageHoldout, GARAGE_LAYOUTS } from "./oldGarageScene";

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

  it("plans the lookout's connector and boarding lanes from legal positions", () => {
    const lookout = scene.actors.find((actor) => actor.id === GARAGE_LOOKOUT)!;
    const guard = {
      arena,
      layout,
      cover: {},
      key: lookout.id,
      from: lookout.position,
      rangeType: "pistol" as const,
      allowance: lookout.profile!.move,
      occupied: scene.actors.filter((actor) => actor !== lookout).map((actor) => actor.position),
    };
    const opening = garageEnemyIntent({ ...guard, ready: false })!;
    expect(opening).toMatchObject({
      label: "Watching the connector",
      path: [lookout.position],
      lane: [layout.lookout!.connector],
    });
    expect(layout.bay).not.toContainEqual(lookout.position);
    const escape = garageEnemyIntent({ ...guard, ready: true })!;
    expect(escape.label).toBe("Shifting to cover the car");
    expect(escape.path.at(-1)).toEqual(layout.lookout?.boardingPost);
    expect(
      garageEnemyIntent({
        ...guard,
        ready: true,
        occupied: [...guard.occupied, layout.lookout!.boardingPost],
      }),
    ).toMatchObject({ label: "Holding position", path: [] });
    expect(escape.lane.length).toBeGreaterThan(0);
    expect(escape.lane.length).toBeLessThan(layout.board.length);
    const field = reachableTiles({ ...guard, from: tileOf(arena, guard.from) });
    expect(escape.path.every((at) => field.has(tileKey(tileOf(arena, at))))).toBe(true);
    expect(garageEnemyIntent({ ...guard, ready: true, from: escape.path.at(-1)! })!.label).toBe(
      "Covering the boarding squares",
    );
  });

  it("keeps existing saves on the original lookout behavior", () => {
    const snapshot = structuredClone(scene.layout);
    delete snapshot.arena.environment!.garageHoldout!.lookout;
    const previous = readBattlefieldSnapshot(snapshot).arena;
    expect(previous.environment?.garageHoldout?.lookout).toBeUndefined();
    expect(
      garageEnemyIntent({
        arena: previous,
        layout: previous.environment!.garageHoldout!,
        cover: {},
        key: GARAGE_LOOKOUT,
        from: arena.hostileSlots[1]!,
        rangeType: "pistol",
        allowance: 5,
        occupied: [],
        ready: true,
      }),
    ).toBeNull();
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

it("rebuilds an escaped garage recap from the original receipt without stranding Inez or the player", () => {
  const present = { hp: 20, woundState: "none", disposition: "present", isPlayer: false };
  const receipt = {
    sceneResult: {
      version: 1,
      battlefield: "North Heywood garage",
      garage: { outcome: "escaped", repairRounds: 3 },
      actors: [
        { ...present, name: "Inez Calder", entityId: "garage_mechanic" },
        { ...present, name: "Runner", entityId: "player", isPlayer: true },
        { ...present, name: "Bay raider", entityId: "garage_raider", disposition: "withdrawn" },
      ],
      objects: [{ name: "The sedan cabin", hp: 10, hpMax: 20, destroyed: false }],
    },
  };
  expect(readSceneCombatEnd(receipt)?.summary).toBe(
    "Inez got the engine running and drove out with you. Bay raider has withdrawn. The sedan cabin is damaged.",
  );
  receipt.sceneResult.garage.outcome = "withdrew";
  const withdrawal = readSceneCombatEnd(receipt)?.summary;
  expect(withdrawal).toContain("Inez Calder remains here at 20 HP");
  expect(withdrawal).not.toContain("Runner remains here");
});
