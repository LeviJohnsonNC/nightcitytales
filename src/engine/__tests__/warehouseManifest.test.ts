import { describe, expect, it } from "vitest";
import {
  attackPercent,
  battlefieldResultText,
  composeWarehouseManifest,
  manifestAction,
  manifestCommand,
  manifestGuardMove,
  manifestPayment,
  manifestRoutes,
  readSceneManifest,
  reachableTiles,
  shotObstacles,
  tileKey,
  tileOf,
  WAREHOUSE_MANIFEST,
  validateMission,
  type Combatant,
} from "../index";

describe("the warehouse manifest", () => {
  it("validates the mission and gives the delivery contract its actual fee", () => {
    expect(validateMission(WAREHOUSE_MANIFEST)).toEqual([]);
    expect(manifestPayment(575, true).paid).toBe(575);
    expect(manifestPayment(575, false)).toMatchObject({ paid: 0, withheld: 575 });
  });

  it("describes the player leaving with the signed original in the fight receipt", () => {
    const receipt = battlefieldResultText({
      battlefield: "Warehouse",
      manifest: { outcome: "delivered" },
      actors: [
        {
          entityId: "player",
          name: "Player",
          isPlayer: true,
          disposition: "present",
          hp: 30,
          woundState: "light",
        },
      ],
      objects: [],
    });
    expect(receipt).toBe("You brought the manifest out through the loading door.");
  });

  it("freezes three floor plans and both furnishing programs across campaign identities", () => {
    const seeds = new Set<number>();
    for (let i = 0; i < 36; i++) {
      const s = composeWarehouseManifest(`campaign-${i}`, "north_heywood");
      const arena = s.layout.arena;
      const manifest = arena.environment!.manifest!;
      seeds.add(arena.environment!.seed);
      const field = reachableTiles({
        arena,
        cover: {},
        from: tileOf(arena, arena.playerStart),
        allowance: 1000,
        occupied: s.actors.map((actor) => actor.position),
      });
      expect(manifest.pickup.length).toBeGreaterThanOrEqual(2);
      for (const point of [...manifest.pickup, ...manifest.exit]) {
        expect(field.has(tileKey(tileOf(arena, point)))).toBe(true);
      }
      expect(readSceneManifest(JSON.parse(JSON.stringify({ version: 1, scene: s })))).toEqual(s);
    }
    expect([...seeds].sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 7]);
  });

  it("makes the closest pickup exposed and offers a screened approach in the receiving hall", () => {
    const {
      actors,
      layout: { arena },
    } = composeWarehouseManifest("test", "north_heywood", 0);
    const actor = actors[0]!;
    const manifest = arena.environment!.manifest!;
    const field = reachableTiles({
      arena,
      cover: {},
      from: tileOf(arena, arena.playerStart),
      allowance: 1000,
      occupied: [actor.position],
    });
    const options = manifest.pickup
      .map((at) => ({
        cost: field.get(tileKey(tileOf(arena, at)))!.cost,
        screened: shotObstacles(arena, actor.position, at, {}).length > 0,
      }))
      .sort((a, b) => a.cost - b.cost);
    expect(options[0]).toEqual({ cost: 6, screened: false });
    expect(options.some((option) => option.screened && option.cost > 6)).toBe(true);
  });

  it("previews the direct and screened pickup with only this Move's legal steps", () => {
    const {
      actors,
      layout: { arena },
    } = composeWarehouseManifest("test", "north_heywood", 0);
    const occupied = actors.map((actor) => actor.position);
    const input = {
      arena,
      layout: arena.environment!.manifest!,
      from: arena.playerStart,
      cover: {},
      occupied,
      hostiles: occupied,
      moveField: reachableTiles({
        arena,
        cover: {},
        from: tileOf(arena, arena.playerStart),
        occupied,
        allowance: 6,
      }),
    };
    const { pickup, screened } = manifestRoutes(input);
    expect(pickup?.cost).toBe(6);
    expect(screened?.cost).toBe(8);
    expect(pickup).toMatchObject({ continuation: [], remainingCost: 0, stopExposed: true });
    expect(screened?.next).toEqual(pickup?.next);
    expect(screened).toMatchObject({ remainingCost: 2, stopExposed: true });
    expect(screened?.continuation[0]).toEqual(pickup!.destination);
    expect(screened?.continuation.at(-1)).toEqual(screened!.destination);
    expect(pickup!.next).toEqual(tileOf(arena, pickup!.destination));
    expect(screened!.next).not.toEqual(tileOf(arena, screened!.destination));
    expect(input.moveField.has(tileKey(screened!.next!))).toBe(true);
    expect(shotObstacles(arena, occupied[0]!, screened!.destination, {})).not.toHaveLength(0);
    expect(manifestRoutes({ ...input, hostiles: [] }).screened).toBeNull();
    const jam = [...occupied, ...input.layout.pickup];
    const blocked = manifestRoutes({
      ...input,
      occupied: jam,
      moveField: reachableTiles({
        ...input,
        from: tileOf(arena, input.from),
        occupied: jam,
        allowance: 6,
      }),
    });
    expect(blocked.pickup).toBeNull();
    expect(blocked.blocked.pickup?.reason).toBe("occupied");
    for (const p of blocked.blocked.pickup!.path) expect(jam).not.toContainEqual(p);
  });

  it("offers a single approach when the closest pickup is already screened", () => {
    const {
      actors,
      layout: { arena },
    } = composeWarehouseManifest("test", "north_heywood", 4);
    const occupied = actors.map((actor) => actor.position);
    const input = {
      arena,
      cover: {},
      from: tileOf(arena, arena.playerStart),
      occupied,
      allowance: 6,
    };
    const routes = manifestRoutes({
      ...input,
      from: arena.playerStart,
      layout: arena.environment!.manifest!,
      moveField: reachableTiles(input),
      hostiles: occupied,
    });
    expect(routes.pickup?.cost).toBe(11);
    expect(routes.screened).toBeNull();
    expect(routes.exit).not.toBeNull();
  });

  it("keeps the screened pickup available after the first Move stops beside the rack", () => {
    const {
      actors,
      layout: { arena },
    } = composeWarehouseManifest("test", "north_heywood", 0);
    const layout = arena.environment!.manifest!;
    const guard = actors[0]!;
    const routesFrom = (from: typeof arena.playerStart, guardAt: typeof guard.position) => {
      const occupied = [guardAt];
      const moveField = reachableTiles({
        arena,
        cover: {},
        from: tileOf(arena, from),
        occupied,
        allowance: 6,
      });
      return manifestRoutes({
        arena,
        layout,
        from,
        cover: {},
        occupied,
        hostiles: occupied,
        moveField,
      });
    };
    const opening = routesFrom(arena.playerStart, guard.position);
    const stop = opening.pickup!.destination;
    const guardAt = manifestGuardMove({
      arena,
      cover: {},
      from: guard.position,
      target: stop,
      toward: layout.pickup,
      allowance: guard.profile!.move,
      occupied: [stop],
    }).at(-1)!;
    const secondTurn = routesFrom(stop, guardAt);
    expect(secondTurn.pickup?.cost).toBe(0);
    expect(secondTurn.screened).toMatchObject({
      cost: 2,
      arrivesThisMove: true,
      stopExposed: false,
      destination: opening.screened!.destination,
    });
    expect(routesFrom(opening.screened!.destination, guardAt).screened).toBeNull();
  });

  it("keeps the guard near the rack before the theft and moves toward the exit once alerted", () => {
    const {
      actors,
      layout: { arena },
    } = composeWarehouseManifest("test", "north_heywood", 0);
    const manifest = arena.environment!.manifest!;
    const input = {
      arena,
      cover: {},
      from: actors[0]!.position,
      target: arena.playerStart,
      allowance: 4,
      occupied: [arena.playerStart],
    };
    const hold = manifestGuardMove({ ...input, toward: manifest.pickup }).at(-1)!;
    const pursue = manifestGuardMove({ ...input, toward: manifest.exit }).at(-1)!;
    expect(hold).not.toEqual(pursue);
    expect(hold.y).toBeLessThan(pursue.y);
    expect(manifest.pickup).not.toContainEqual(hold);
  });

  it("requires a paid Action beside the rack and explicit intent to abandon the manifest", () => {
    const {
      layout: { arena },
    } = composeWarehouseManifest("test", "north_heywood", 0);
    const layout = arena.environment!.manifest!;
    const input = {
      layout,
      at: layout.pickup[0]!,
      taken: false,
      actionReady: true,
      uncontested: false,
      canAct: true,
    };
    expect(manifestCommand("Take the manifest.")).toBe("pickup");
    expect(manifestCommand("leave")).toBeNull();
    expect(manifestAction(input, "pickup")).toBeNull();
    expect(manifestAction({ ...input, actionReady: false }, "pickup")).toMatch(/one Action/);
    const door = { ...input, at: layout.exit[0]! };
    expect(manifestAction(door, "extract")).toMatch(/Take the manifest/);
    expect(manifestAction(door, "withdraw")).toBeNull();
    expect(manifestAction({ ...door, taken: true, actionReady: false }, "extract")).toBeNull();
  });
});

it("quotes the actual defender-wins-ties odds with one Precision Attack bonus", () => {
  const actor = { woundState: "none", roleEffects: { attack: 1 } } as Combatant;
  expect(attackPercent(actor, 13, 20)).toBe(40);
  expect(attackPercent({ ...actor, woundState: "serious" }, 13, 20)).toBe(20);
  expect(attackPercent(actor, 13, 20, [{ label: "Luck", value: 1 }])).toBe(50);
  expect(attackPercent({ ...actor, roleEffects: { fumbleRecovery: true } }, 13, 13)).toBe(100);
});
