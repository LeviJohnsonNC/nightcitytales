import { describe, expect, it, vi } from "vitest";
import { battlefieldFor, composeScene } from "@/engine";
import type { FullEncounter } from "@/lib/backend";

const saveEncounter = vi.fn<(payload: unknown) => Promise<undefined>>(async () => undefined);
vi.mock("@/lib/backend", () => ({ saveEncounter }));

const { EncounterChangedError, goesOn, liveFrom, saveLiveEncounter } =
  await import("../encounterState");
const { layout } = composeScene("intersection", 4);

describe("saveLiveEncounter", () => {
  it("persists the exchange and all durable player consequences together", async () => {
    await saveLiveEncounter({
      id: "encounter-1",
      layout,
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
          position: { x: 0, y: 0 },
          armor: { headInventoryId: "head-armor", bodyInventoryId: "body-armor" },
        },
      },
    });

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
      }),
    );
  });
});

describe("the version token", () => {
  it("sends the version it read, and advances it once the write lands", async () => {
    saveEncounter.mockClear();
    const live = {
      id: "encounter-2",
      layout,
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
      layout,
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

it("loads the saved ground without losing cover damage or moving anybody", async () => {
  const piece = layout.arena.cover![0]!;
  const at = layout.arena.playerStart;
  const fight = {
    encounter: {
      id: "enc-layout",
      arena: "unknown-template",
      layout,
      cover: { [piece.id]: 5, not_there: 9 },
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
        data: { key: "player", position: at, skirmish: { round: 2 } },
      },
    ],
  };
  const live = liveFrom(fight as unknown as FullEncounter);
  expect(battlefieldFor(live)).toEqual(layout.arena);
  expect(live.cover).toEqual({ [piece.id]: 5 });
  expect(live.data["p"]).toMatchObject({ position: at, skirmish: { round: 2 } });
  await saveLiveEncounter(live);
  expect(saveEncounter).toHaveBeenLastCalledWith(
    expect.objectContaining({
      layout_version: layout.version,
      version: 8,
      cover: { [piece.id]: 5 },
    }),
  );
});

it("only goes on with a fight that is one of the game's own", () => {
  const kept = (data: object) =>
    goesOn({ combatants: [{ is_player: true, data }] } as unknown as FullEncounter);
  expect(kept({ key: "player", skirmish: { round: 1 } })).toBe(true);
  expect(kept({ key: "player", weaponName: "Heavy Pistol", move: 6 })).toBe(false);
});

it("commits the terminal scene result and supplied rolls with the state save", async () => {
  const live = {
    id: "scene",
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
    data: { p: { key: "player", position: layout.arena.playerStart } },
  };
  const event = { campaign_id: "c", type: "attack", summary: "A resolved shot", data: {} };
  const saved = await saveLiveEncounter(live as never, [event]);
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
