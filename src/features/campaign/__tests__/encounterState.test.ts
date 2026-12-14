import { describe, expect, it, vi } from "vitest";

const getActiveFight = vi.fn();
const startEncounter = vi.fn().mockResolvedValue("enc");
const saveEncounter = vi.fn<(payload: unknown) => Promise<undefined>>(async () => undefined);
vi.mock("@/lib/backend", () => ({ saveEncounter, getActiveFight, startEncounter }));

const { EncounterChangedError, saveLiveEncounter, loadLiveEncounter, createLiveEncounter } =
  await import("../encounterState");

describe("Authored positions before the first Move", () => {
  it.each([
    ["p", "h"],
    ["h", "p"],
  ])("starts with %s first, aligned through refresh", async (first, second) => {
    const { ARENAS, placeHostiles, snapToOpenTile } = await import("@/engine");
    for (const arena of ARENAS) {
      const order = [first, second, "other"];
      const enemy = placeHostiles(arena, 2);
      const rows = [arena.playerStart, ...enemy].map((position, index) => ({
        id: ["p", "h", "other"][index]!,
        is_player: index === 0,
        side: index === 0 ? "friendly" : "hostile",
        defeated: false,
        hp_current: 30,
        data: { position, move: 6 },
      }));
      const encounter = {
        id: "enc",
        arena: arena.key,
        cover: {},
        round: 1,
        active_index: 0,
        order_ids: order,
        status: "active",
        version: 4,
      };
      getActiveFight.mockResolvedValue({ encounter, combatants: rows });
      const original = (await loadLiveEncounter("c"))!;
      const data = Object.fromEntries(
        rows.map((row) => [row.id, { ...original.data[row.id]!, position: row.data.position }]),
      );
      const created = await createLiveEncounter({
        campaignId: "c",
        characterId: "player",
        name: "Fight",
        arena: arena.key,
        beatId: null,
        state: original.state,
        data,
      });
      const saved = startEncounter.mock.lastCall![0];
      expect(saved.order_ids).toEqual(order);
      for (const row of rows) {
        const expected = snapToOpenTile(arena, {}, row.data.position);
        expect(created.data[row.id]!.position).toEqual(expected);
        expect(saved.combatants[order.indexOf(row.id)].data.position).toEqual(expected);
        expect(original.data[row.id]!.position).toEqual(expected);
      }
      if (arena.key === "alley") {
        expect(data["p"]!.position).toEqual({ x: 6, y: 2 });
        expect(created.data["p"]!.position).toEqual({ x: 7, y: 3 });
        expect(original.loosePositionVersion).toBe(4);
      }
      getActiveFight.mockResolvedValue({ encounter, combatants: saved.combatants });
      expect((await loadLiveEncounter("c"))!.loosePositionVersion).toBeUndefined();
    }
    expect(saveEncounter).not.toHaveBeenCalled();
  });
  it("preserves occupied centres and uses a free square when loose slots coincide", async () => {
    const { arenaFor, placeOnGrid } = await import("@/engine");
    const positions = placeOnGrid(arenaFor("alley"), {}, [
      { position: { x: 6, y: 2 }, defeated: false },
      { position: { x: 7, y: 3 }, defeated: false },
      { position: { x: 7, y: 3 }, defeated: true },
    ]);
    expect(positions[1]).toEqual({ x: 7, y: 3 });
    expect(positions[0]).not.toEqual(positions[1]);
    expect(positions[2]).toEqual(positions[1]);
  });
});

describe("saveLiveEncounter", () => {
  it("persists the exchange and all durable player consequences together", async () => {
    await saveLiveEncounter(
      {
        id: "encounter-1",
        arena: null,
        cover: {},
        version: 3,
        state: {
          round: 2,
          activeIndex: 0,
          order: ["player"],
          status: "active",
          combatants: {
            player: {
              id: "player",
              name: "Vela Ruiz",
              side: "friendly",
              isPlayer: true,
              ref: 8,
              body: 6,
              hp: 18,
              hpMax: 40,
              seriouslyWoundedThreshold: 20,
              woundState: "serious",
              deathSavePenalty: 1,
              spHead: 7,
              spBody: 9,
              initiative: 14,
              defeated: false,
            },
          },
        },
        data: {
          player: {
            key: "player",
            weaponName: "Very Heavy Pistol",
            damageDice: 4,
            rangeType: "pistol",
            position: { x: 0, y: 0 },
            move: 6,
            attackSkill: 6,
            armor: { headInventoryId: "head-armor", bodyInventoryId: "body-armor" },
          },
        },
      },
      { inventoryId: "weapon-1", loaded: 6 },
    );

    expect(saveEncounter).toHaveBeenCalledWith(
      expect.objectContaining({
        encounter_id: "encounter-1",
        player: {
          hp_current: 18,
          wound_state: "serious",
          mortal_save_failures: 1,
          head_inventory_id: "head-armor",
          head_sp: 7,
          body_inventory_id: "body-armor",
          body_sp: 9,
        },
        ammo: { inventory_id: "weapon-1", loaded: 6 },
      }),
    );
  });
});

describe("the version token", () => {
  it("sends the version it read, and advances it once the write lands", async () => {
    saveEncounter.mockClear();
    const live = {
      id: "encounter-2",
      arena: null,
      cover: {},
      version: 7,
      state: {
        round: 1,
        activeIndex: 0,
        order: ["player"],
        status: "active" as const,
        combatants: {
          player: {
            id: "player",
            name: "Vela Ruiz",
            side: "friendly" as const,
            isPlayer: true,
            ref: 8,
            body: 6,
            hp: 30,
            hpMax: 40,
            seriouslyWoundedThreshold: 20,
            woundState: "none" as const,
            deathSavePenalty: 0,
            spHead: 7,
            spBody: 7,
            defeated: false,
            initiative: 12,
          },
        },
      },
      data: {},
    };
    const after = await saveLiveEncounter(live as never);
    expect(saveEncounter.mock.calls[0]?.[0]).toMatchObject({ version: 7 });
    // Advanced locally rather than read back: the transaction sets it to
    // exactly the version it checked plus one.
    expect(after.version).toBe(8);
  });

  it("names a refused stale write as its own kind of failure", async () => {
    saveEncounter.mockClear();
    saveEncounter.mockRejectedValueOnce(new Error("encounter changed"));
    const live = {
      id: "encounter-3",
      arena: null,
      cover: {},
      version: 1,
      state: {
        round: 1,
        activeIndex: 0,
        order: ["player"],
        status: "active" as const,
        combatants: {
          player: {
            id: "player",
            name: "Vela Ruiz",
            side: "friendly" as const,
            isPlayer: true,
            ref: 8,
            body: 6,
            hp: 30,
            hpMax: 40,
            seriouslyWoundedThreshold: 20,
            woundState: "none" as const,
            deathSavePenalty: 0,
            spHead: 7,
            spBody: 7,
            defeated: false,
            initiative: 12,
          },
        },
      },
      data: {},
    };
    // Distinguishable, because the caller's answer is specific: re-read, never
    // retry the same payload.
    await expect(saveLiveEncounter(live as never)).rejects.toBeInstanceOf(EncounterChangedError);
  });
});

describe("reload continuity", () => {
  it("preserves death saves, enemy intent, morale, and role across a save/load cycle", async () => {
    const full = {
      encounter: {
        id: "enc",
        arena: "street",
        cover: {},
        round: 3,
        active_index: 0,
        order_ids: ["p", "h"],
        status: "active",
        version: 4,
      },
      combatants: [
        {
          id: "p",
          is_player: true,
          side: "friendly",
          name: "Vela",
          ref: 7,
          body: 6,
          hp_max: 40,
          hp_current: 0,
          seriously_wounded_threshold: 20,
          wound_state: "mortal",
          death_save_penalty: 1,
          sp_head: 7,
          sp_body: 7,
          defeated: false,
          initiative: 15,
          data: { key: "player", deathSaveRound: 3 },
        },
        {
          id: "h",
          is_player: false,
          side: "hostile",
          name: "Guard",
          ref: 6,
          body: 6,
          hp_max: 40,
          hp_current: 15,
          seriously_wounded_threshold: 20,
          wound_state: "serious",
          death_save_penalty: 0,
          sp_head: 7,
          sp_body: 7,
          defeated: false,
          initiative: 10,
          data: {
            key: "guard",
            threatRole: "lieutenant",
            combatGoal: "capture",
            moraleSpent: ["wounded"],
            lastHitRound: 3,
            lastDamagedRound: 2,
          },
        },
      ],
    };
    getActiveFight.mockResolvedValue(full);
    const before = (await loadLiveEncounter("campaign"))!;
    expect(before.data["h"]).toMatchObject({
      threatRole: "lieutenant",
      combatGoal: "capture",
      moraleSpent: ["wounded"],
    });
    const { beginTurn } = await import("@/engine");
    expect(
      beginTurn(before.state, () => {
        throw new Error("save already rolled");
      }).deathSave,
    ).toBeNull();
    // The engine marker is authoritative, even when the companion data map is stale.
    before.data["p"]!.deathSaveRound = 2;
    await saveLiveEncounter(before);
    const payload = saveEncounter.mock.lastCall![0] as { combatants: Record<string, unknown>[] };
    full.combatants = full.combatants.map((row) => ({
      ...row,
      ...payload.combatants.find((saved) => saved["id"] === row.id),
    })) as typeof full.combatants;
    const after = (await loadLiveEncounter("campaign"))!;
    expect(after.state.combatants["p"]?.deathSaveRound).toBe(3);
    expect(after.data["h"]).toMatchObject({
      threatRole: "lieutenant",
      combatGoal: "capture",
      moraleSpent: ["wounded"],
      lastHitRound: 3,
      lastDamagedRound: 2,
    });
  });
});

it("loads a saved custom layout without losing cover damage or moving actors", async () => {
  const { northHeywoodScene, battlefieldFor } = await import("@/engine");
  const layout = northHeywoodScene().layout;
  const piece = layout.arena.cover![0]!;
  getActiveFight.mockResolvedValue({
    encounter: {
      id: "enc-layout",
      arena: "unknown-template",
      layout,
      cover: { [piece.id]: 5 },
      round: 2,
      active_index: 0,
      order_ids: ["p"],
      status: "active",
      version: 8,
    },
    combatants: [
      {
        id: "p",
        name: "Player",
        is_player: true,
        side: "friendly",
        hp_current: 20,
        hp_max: 40,
        wound_state: "serious",
        ref: 6,
        body: 6,
        seriously_wounded_threshold: 20,
        death_save_penalty: 0,
        sp_head: 7,
        sp_body: 7,
        initiative: 10,
        defeated: false,
        data: { key: "player", position: { x: 11, y: 17 }, move: 6 },
      },
    ],
  });
  const live = (await loadLiveEncounter("c"))!;
  expect(battlefieldFor(live)).toEqual(layout.arena);
  expect(live.cover[piece.id]).toBe(5);
  expect(live.data["p"]?.position).toEqual({ x: 11, y: 17 });
  await saveLiveEncounter(live);
  expect(saveEncounter).toHaveBeenLastCalledWith(
    expect.objectContaining({ layout_version: 1, version: 8, cover: { [piece.id]: 5 } }),
  );
});

it("commits the terminal scene result and supplied rolls with the state save", async () => {
  const { northHeywoodScene } = await import("@/engine");
  const layout = northHeywoodScene().layout;
  const live = {
    id: "scene",
    arena: layout.arena.key,
    layout,
    origin: { version: 1, phase: "life" },
    version: 4,
    cover: {},
    state: {
      round: 2,
      activeIndex: 0,
      order: ["p"],
      status: "friendlies_won",
      combatants: {
        p: {
          id: "p",
          name: "Red",
          isPlayer: true,
          side: "friendly",
          hp: -2,
          woundState: "mortal",
          deathSavePenalty: 1,
          spHead: 7,
          spBody: 6,
          defeated: false,
          initiative: 10,
        },
      },
    },
    data: { p: { key: "player", position: { x: 9, y: 19 } } },
  };
  const event = { campaign_id: "c", type: "attack", summary: "A resolved shot", data: {} };
  const saved = await saveLiveEncounter(live as never, null, [event]);
  expect(saved.version).toBe(5);
  expect(saveEncounter).toHaveBeenLastCalledWith(
    expect.objectContaining({
      lifecycle_version: 1,
      version: 4,
      events: [event],
      completion: {
        summary: expect.stringContaining("Red remains here at -2 HP, mortally wounded"),
        data: expect.objectContaining({ encounterId: "scene", status: "friendlies_won" }),
      },
    }),
  );
});
