import { expect, it, vi } from "vitest";
import {
  battlefieldFor,
  blockedTiles,
  composeWarehouseManifest,
  readBattlefieldPositions,
  shotObstacles,
  tileKey,
  tileOf,
  warehouseShutterIntent,
} from "@/engine";
import { sceneReviewEncounter } from "@/features/dev/sceneReviewModel";
import type { LiveEncounter } from "@/features/campaign/encounterState";
import type { CombatBundle } from "../combatOps";
import { commitWarehouseShutter, warehouseShutterPreview } from "../warehouseShutter";

const save = vi.hoisted(() =>
  vi.fn(async (live: LiveEncounter, _ammo: null, _events: unknown[]) => ({
    ...live,
    version: live.version + 1,
  })),
);
vi.mock("@/features/campaign/encounterState", async (load) => ({
  ...(await load<object>()),
  saveLiveEncounter: save,
}));

function atTheRack() {
  const scene = composeWarehouseManifest("warehouse-shutter", "north_heywood", 4);
  const live = sceneReviewEncounter(scene);
  live.origin = { version: 1, missionId: "warehouse_manifest" };
  live.data["player"]!.position = { x: 9, y: 9 };
  live.data["player"]!.manifestTakenRound = 1;
  return {
    campaign: { id: "playtest", location_key: "north_heywood", role_state: {} },
    vitals: { hp_current: 40, hp_max: 40, wound_state: "none", luck_current: 5 },
    character: {
      character: { name: "Switch", role: "solo" },
      stats: { tech: 5, move: 6, ref: 7, body: 6, dex: 6, luck: 5 },
      skills: [{ skill_id: "basic_tech", level: 3 }],
      gear: [],
      cyberware: [],
    },
    encounter: live,
    beat: { id: "receiving" },
    events: [],
    cyberware: [],
    inventory: [],
  } as unknown as CombatBundle & { encounter: LiveEncounter };
}

it("opens the shorter lane for movement and sight with the same check that previewed it", async () => {
  save.mockClear();
  const bundle = atTheRack();
  const closed = battlefieldFor(bundle.encounter);
  const threshold = { x: 7, y: 19 };
  const tile = tileKey(tileOf(closed, threshold));
  expect(warehouseShutterIntent("Open the loading shutter.")).toBe(true);
  expect(warehouseShutterIntent("Shoot at the shutter")).toBe(false);
  expect(warehouseShutterPreview(bundle)).toMatchObject({
    refusal: null,
    check: { base: 8, against: 13, percent: 50 },
    exitDistances: { closed: 13, open: 11 },
  });
  expect(blockedTiles(closed, {}).has(tile)).toBe(true);
  expect(shotObstacles(closed, { x: 7, y: 17 }, { x: 7, y: 21 }, {})).toHaveLength(1);

  const opened = await commitWarehouseShutter(bundle, 0, () => 0.55);
  expect(save).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ layout: bundle.encounter.layout }),
    null,
    [
      expect.objectContaining({
        type: "skill_check",
        roll: expect.objectContaining({ success: true, modifier: 8, dv: 13 }),
      }),
    ],
  );
  expect(opened.state.round).toBe(1);
  expect(opened.data["player"]).toMatchObject({
    warehouseShutterOpen: true,
    turn: { actionUsed: true },
  });
  const arena = battlefieldFor(opened);
  expect(blockedTiles(arena, {}).has(tile)).toBe(false);
  expect(shotObstacles(arena, { x: 7, y: 21 }, { x: 7, y: 17 }, {})).toEqual([]);
  expect(readBattlefieldPositions({ ...opened.layout!, arena }, [threshold], {})).toEqual([
    threshold,
  ]);
});

it("leaves a route around the guard when the shutter is closed", () => {
  const bundle = atTheRack();
  bundle.encounter.data["depot_guard"]!.position = { x: 5, y: 19 };
  expect(warehouseShutterPreview(bundle)?.exitDistances).toEqual({ closed: 14.5, open: 11 });
});

it("spends the Action on failure, and refuses out-of-reach, spent and stale attempts", async () => {
  save.mockClear();
  const bundle = atTheRack();
  await expect(commitWarehouseShutter(bundle, 1)).rejects.toThrow("fight moved on");
  const player = bundle.encounter.data["player"]!;
  const rack = player.position;
  player.position = bundle.encounter.layout!.arena.playerStart;
  await expect(commitWarehouseShutter(bundle, 0)).rejects.toThrow("within 2 m");
  expect(save).not.toHaveBeenCalled();

  player.position = rack;
  const failed = await commitWarehouseShutter(bundle, 0, () => 0.45); // 8 + 5 ties DV13
  expect(failed.data["player"]?.warehouseShutterOpen).toBeUndefined();
  expect(failed.data["player"]?.turn?.actionUsed).toBe(true);
  expect(warehouseShutterPreview({ ...bundle, encounter: failed })?.refusal).toMatch(
    /Action spent/,
  );
  expect(save).toHaveBeenCalledExactlyOnceWith(expect.anything(), null, [
    expect.objectContaining({ roll: expect.objectContaining({ success: false }) }),
  ]);
});
