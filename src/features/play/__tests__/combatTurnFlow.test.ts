import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { RolledAttack } from "../combatOps";
import type { PlayBundle } from "../playBundleOps";
import type { LiveEncounter } from "@/features/campaign/encounterState";
import type { SaveEncounterPayload } from "@/lib/backend";
import {
  EMPTY_TURN_ECONOMY,
  startMission,
  storyMission,
  STORIES,
  type CapabilitySnapshot,
  type PerformAttackResult,
} from "@/engine";

const io = vi.hoisted(() => ({
  latest: null as unknown,
  inventory: [] as {
    id: string;
    slot: string;
    item_id: string;
    ammo_loaded: number;
    quantity: number;
  }[],
  events: [] as Record<string, unknown>[],
  save: vi.fn(),
  reload: vi.fn(),
  attack: vi.fn(),
  move: vi.fn(),
  npc: vi.fn(),
  death: vi.fn(),
}));
vi.mock("@/lib/backend", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  recordCombatReload: io.reload,
  recordCombatAttack: io.attack,
  recordCombatMove: io.move,
  recordCombatDeathSave: io.death,
  // Nobody has put anything but the ordinary sort in a gun.
  listCampaignFlags: vi.fn(async () => []),
  getCampaign: vi.fn(async () => ({
    campaign: { id: "c", role_state: {} },
    vitals: { hp_current: 30, wound_state: "none" },
    inventory: io.inventory,
  })),
  appendCampaignEvent: vi.fn(async (event: Record<string, unknown>) => {
    io.events.push(event);
    return event;
  }),
  listCampaignEvents: vi.fn(async () => io.events),
}));
vi.mock("@/features/campaign/encounterState", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  saveLiveEncounter: async (
    live: LiveEncounter,
    ammo?: { inventoryId: string; loaded: number },
    _events?: unknown[],
    check?: SaveEncounterPayload["check"],
  ) => {
    await io.save(live);
    if (check) io.events.push(check.event);
    if (ammo)
      io.inventory = io.inventory.map((r) =>
        r.id === ammo.inventoryId ? { ...r, ammo_loaded: ammo.loaded } : r,
      );
    io.latest = { ...live, version: live.version + 1 };
    return Promise.resolve(io.latest);
  },
}));
vi.mock("../combatFlow", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  runNpcTurns: async (_campaign: string, _beat: string, live: LiveEncounter) => {
    io.npc(live);
    return { live: { ...live, state: { ...live.state, round: live.state.round + 1 } }, lines: [] };
  },
  settleNpcTurns: async () => ({ status: "", owed: false }),
}));
vi.mock("@/features/campaign/combatLog", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  logAttack: vi.fn(),
  logCoverDamage: vi.fn(),
  logDeathSave: vi.fn(),
  logMorale: vi.fn(),
}));
// Use the real turn adapter; keep this fixture independent of character-creation data.
vi.mock("../capabilityModel", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../capabilityModel")>();
  return {
    ...actual,
    buildCapabilitySnapshot: ({ encounter, inventory }: PlayBundle) => ({
      ...capability(),
      weapons: actual.weaponCapabilities(inventory),
      turn: actual.turnEconomy(encounter, 8),
    }),
  };
});

function capability(): CapabilitySnapshot {
  return {
    hp: 30,
    hpMax: 30,
    woundState: "none",
    incapacitated: false,
    move: 8,
    luck: 0,
    eurobucks: 0,
    items: [],
    cyberware: [],
    roleAbility: null,
    vehicle: null,
    failedAttempts: [],
    weapons: [
      {
        itemId: "heavy_pistol",
        name: "Heavy Pistol",
        melee: false,
        rof: 2,
        roundsLoaded: 8,
        magazine: 8,
        spareRounds: 8,
        rangeType: "pistol",
        damageDice: 3,
        broken: false,
      },
    ],
    targets: [
      { id: "h", key: "h", name: "Guard", defeated: false, perceivable: true, distance: 12 },
    ],
    turn: { ...EMPTY_TURN_ECONOMY, inCombat: true, isPlayerTurn: true, move: 8 },
  };
}
const JOB = storyMission(STORIES[0]!);
let counter = 0;
function bundle(): PlayBundle {
  const p = {
    id: "p",
    name: "Red",
    isPlayer: true,
    side: "friendly",
    hp: 30,
    hpMax: 30,
    woundState: "none",
    defeated: false,
  };
  return {
    campaign: { id: "c", day: 1, minute: 0, role_state: {}, location_key: null },
    character: { character: { name: "Red", role: "solo" }, stats: {}, skills: [], gear: [] },
    vitals: {
      hp_current: 30,
      hp_max: 30,
      wound_state: "none",
      eurobucks: 0,
      humanity_current: 40,
      humanity_max: 40,
      luck_current: 5,
    },
    inventory: io.inventory,
    cyberware: [],
    places: {},
    events: [],
    npcs: [],
    pressure: [],
    standings: [],
    factionStandings: [],
    tally: {},
    // Nobody has heard of Red: no recognition line, nothing for a Facedown to add.
    reputation: { level: 0, whoKnows: null, deeds: 0 },
    mission: JOB,
    runtime: startMission(JOB),
    beat: JOB.beats[0],
    encounter: {
      id: `enc-${counter++}`,
      version: 0,
      arena: "open_ground",
      cover: {},
      state: {
        status: "active",
        round: 1,
        order: ["p", "h"],
        activeIndex: 0,
        combatants: { p, h: { ...p, id: "h", name: "Guard", isPlayer: false, side: "hostile" } },
      },
      data: {
        p: { key: "p", position: { x: 2, y: 2 }, move: 8 },
        h: { key: "h", position: { x: 2, y: 14 }, move: 6 },
      },
    },
  } as unknown as PlayBundle;
}
const { commitAttack, commitBoardMove, commitReload, endPlayerTurn, finishCombatAction } =
  await import("../combatOps");
const { commitDeathSave } = await import("../playSettleOps");
const { attackOption, pendingAttackFrom } = await import("../attackPrompt");

function rolledShot(b: PlayBundle): RolledAttack {
  const pending = pendingAttackFrom(
    [{ type: "attack_prompt", data: { targetId: "h" } } as never],
    b.character,
    b.encounter,
    b.inventory,
  )!;
  const option = attackOption(pending, pending.weapons[0]!, b.character, capability());
  const result = {
    state: b.encounter!.state,
    attack: { hit: false, formula: "Miss", total: 8, dv: 15, rolls: [1], modifiers: [] },
    damage: null,
    applied: null,
  } as unknown as PerformAttackResult;
  return { bundle: b, pending, option, result, commandId: "shot" };
}

async function shoot(b: PlayBundle) {
  const receipt = await commitAttack(rolledShot(b));
  io.latest = { ...b.encounter, ...(io.latest as object) };
  return receipt;
}
beforeEach(() => {
  vi.clearAllMocks();
  io.events = [];
  io.latest = null;
  io.death.mockResolvedValue({ current: true, receipt: { id: "death-save" } });
  io.move.mockImplementation(async (payload: SaveEncounterPayload) => {
    io.latest = {
      version: payload.version! + 1,
      data: Object.fromEntries(payload.combatants.map((actor) => [actor.id, actor.data])),
    };
    return { current: true, receipt: { id: "move" } };
  });
  io.attack.mockImplementation(async (payload: SaveEncounterPayload) => {
    io.latest = {
      version: payload.version! + 1,
      data: Object.fromEntries(payload.combatants.map((actor) => [actor.id, actor.data])),
    };
    if (payload.ammo) io.inventory[0]!.ammo_loaded = payload.ammo.loaded;
    return { current: true, receipt: { id: "shot" } };
  });
  io.inventory = [
    { id: "gun", item_id: "heavy_pistol", slot: "weapon", ammo_loaded: 8, quantity: 1 },
  ];
});

describe("shipping turn orchestration", () => {
  it("publishes player attack HP from before the saved outcome", async () => {
    const { subscribeCombatFrames } = await import("../combatPlayback");
    const b = bundle();
    const listener = vi.fn();
    const stop = subscribeCombatFrames(b.campaign.id, listener);
    try {
      await shoot(b);
      expect(listener.mock.calls[0]?.[0][0]).toMatchObject({
        targetId: "h",
        targetHpBefore: b.encounter!.state.combatants["h"]!.hp,
        attackStyle: "ranged",
        live: { version: 1 },
      });
    } finally {
      stop();
    }
  });
  it("shoots without handing over", async () => {
    await shoot(bundle());
    expect(io.npc).not.toHaveBeenCalled();
    expect((io.latest as LiveEncounter).data["p"]!.turn).toMatchObject({
      shotsThisRound: 1,
      actionUsed: true,
      metresMoved: 0,
    });
    expect(io.inventory[0]!.ammo_loaded).toBe(7);
  });
  it("rejects a rolled shot if the encounter changed after its preview", async () => {
    const b = bundle();
    const request = rolledShot(b);
    b.encounter = { ...b.encounter!, version: 1 };
    await expect(commitAttack(request)).rejects.toThrow();
    expect(io.attack).not.toHaveBeenCalled();
  });
  it("retries the same roll and Luck spend and skips handoff once the encounter advances", async () => {
    const b = bundle();
    b.encounter!.data["p"]!.turn = { ...EMPTY_TURN_ECONOMY, round: 1, metresMoved: 4 };
    const request = rolledShot(b);
    request.result.attack.modifiers = [{ label: "Luck", value: 2 }];
    io.attack.mockRejectedValueOnce(new Error("save rejected"));
    await expect(commitAttack(request)).rejects.toThrow("save rejected");
    expect(io.npc).not.toHaveBeenCalled();
    const receipt = { id: "shot", roll: { rolls: [1] } };
    io.attack.mockResolvedValueOnce({ current: false, receipt });
    await expect(commitAttack(request)).resolves.toEqual(receipt);
    expect(io.attack.mock.calls[1]?.[0]).toEqual(io.attack.mock.calls[0]?.[0]);
    expect(io.attack).toHaveBeenLastCalledWith(
      expect.objectContaining({
        version: 0,
        ammo: { inventory_id: "gun", loaded: 7 },
        attack: expect.objectContaining({
          commandId: "shot",
          luckSpent: 2,
          expectedLuck: 5,
          expectedLoaded: 8,
          event: expect.objectContaining({
            type: "attack",
            roll: expect.objectContaining({ rolls: [1] }),
          }),
        }),
      }),
    );
    expect(io.npc).not.toHaveBeenCalled();
  });

  it("cancels only the named shot preview without resurrecting an older prompt", () => {
    const b = bundle();
    const events = [
      { id: "older", type: "attack_prompt", data: { targetId: "h" } },
      { id: "chosen", type: "attack_prompt", data: { targetId: "h" } },
      { id: "cancel", type: "attack_cancelled", data: { promptId: "chosen" } },
    ];
    expect(pendingAttackFrom(events as never, b.character, b.encounter, b.inventory)).toBeNull();
    events[2]!.data = { promptId: "older" };
    expect(pendingAttackFrom(events as never, b.character, b.encounter, b.inventory)?.eventId).toBe(
      "chosen",
    );
  });
  it("discards an unrolled attack when its turn ends", () => {
    const b = bundle();
    expect(
      pendingAttackFrom(
        [
          { type: "attack_prompt", data: { targetId: "h" } },
          { type: "turn_ended", data: {} },
        ] as never,
        b.character,
        b.encounter,
        b.inventory,
      ),
    ).toBeNull();
  });
  it("moves, attacks, moves again and preserves the second attack through handover", async () => {
    const b = bundle();
    await commitBoardMove(b, { x: 2, y: 6 }, "move");
    b.encounter = { ...b.encounter!, ...(io.latest as object) };
    await shoot(b);
    expect(io.npc).not.toHaveBeenCalled();
    b.encounter = io.latest as LiveEncounter;
    b.inventory = io.inventory as never;
    await commitBoardMove(b, { x: 14, y: 6 }, "second-leg");
    expect(io.npc).not.toHaveBeenCalled();
    b.encounter = { ...b.encounter!, ...(io.latest as object) };
    expect(b.encounter.data["p"]!.turn).toMatchObject({
      metresMoved: 16,
      shotsThisRound: 1,
      actionUsed: true,
    });
    await shoot(b);
    expect(io.npc).toHaveBeenCalledOnce();
    expect(io.events.some((e) => e["type"] === "combat_exchange")).toBe(true);
  });
  it("lets the player split movement after both attacks, handing over only on the last step", async () => {
    const b = bundle();
    await shoot(b);
    b.encounter = io.latest as LiveEncounter;
    b.inventory = io.inventory as never;
    await shoot(b);
    expect(io.npc).not.toHaveBeenCalled();
    b.encounter = io.latest as LiveEncounter;
    await commitBoardMove(b, { x: 2, y: 6 }, "move");
    expect(io.npc).not.toHaveBeenCalled();
    b.encounter = { ...b.encounter!, ...(io.latest as object) };
    await commitBoardMove(b, { x: 14, y: 6 }, "second-leg");
    expect(io.npc).toHaveBeenCalledOnce();
  });
  it("ends explicitly even with unused choices, and duplicate handoff does not run enemies twice", async () => {
    const b = bundle();
    await endPlayerTurn(b);
    await endPlayerTurn(b);
    expect(io.npc).toHaveBeenCalledOnce();
  });
  it("lets a refreshed player pass after an outside writer changes the held magazine", async () => {
    const b = bundle();
    const runner = b.encounter!.data["p"]!;
    runner.held = {
      round: b.encounter!.state.round,
      trigger: "step",
      weaponId: "heavy_pistol",
      targetId: "h",
      statLabel: "REF",
      statValue: 6,
      skillLabel: "Handgun",
      skillValue: 5,
      ammo: { inventoryId: "removed", expectedLoaded: 5, ammoLoaded: 4 },
    };
    runner.turn = {
      round: b.encounter!.state.round,
      metresMoved: 2,
      actionUsed: true,
      shotsThisRound: 0,
      shotWeaponId: null,
    };
    await endPlayerTurn(b);
    const start = io.npc.mock.calls[0]![0] as LiveEncounter;
    expect(start.data["p"]!.held).toBeUndefined();
    expect(start.data["p"]!.turn).toEqual(runner.turn);
    expect(runner.held).toBeDefined();
  });
  it("does not skip somebody else's turn", async () => {
    const b = bundle();
    b.encounter!.state.activeIndex = 1;
    await endPlayerTurn(b);
    expect(io.npc).not.toHaveBeenCalled();
  });
  it.each([
    { loaded: 5, spare: 21, moved: 0, rounds: 3 },
    { loaded: 5, spare: 2, moved: 2, rounds: 2 },
    { loaded: 5, spare: 2, moved: 15, rounds: 2 },
  ])(
    "submits one reload with $spare spare and $moved metres moved",
    async ({ loaded, spare, moved, rounds }) => {
      io.inventory[0]!.ammo_loaded = loaded;
      io.inventory.push({
        id: "rounds",
        item_id: "basic_ammo",
        slot: "ammunition",
        ammo_loaded: 0,
        quantity: spare,
      });
      const b = bundle();
      b.encounter!.data["p"]!.turn = { ...EMPTY_TURN_ECONOMY, round: 1, metresMoved: moved };
      io.reload.mockResolvedValueOnce({ current: true, summary: "saved receipt" });
      expect(await commitReload(b, "heavy_pistol", "command")).toBe("saved receipt");
      expect(io.reload).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({
          encounter_id: b.encounter!.id,
          version: 0,
          combatants: expect.arrayContaining([
            expect.objectContaining({
              id: "p",
              data: expect.objectContaining({
                turn: expect.objectContaining({ actionUsed: true, metresMoved: moved }),
              }),
            }),
          ]),
          ammo: { inventory_id: "gun", loaded: loaded + rounds },
          reload: expect.objectContaining({
            commandId: "command",
            expectedLoaded: loaded,
            reserves: [
              { id: "rounds", itemId: "basic_ammo", before: spare, after: spare - rounds },
            ],
            data: { itemId: "heavy_pistol", rounds, loaded: loaded + rounds },
          }),
        }),
      );
      expect(io.save).not.toHaveBeenCalled();
      expect(io.npc).toHaveBeenCalledTimes(moved === 15 ? 1 : 0);
    },
  );

  it.each([
    { loaded: 8, spare: 21, spent: false },
    { loaded: 5, spare: 0, spent: false },
    { loaded: 5, spare: 21, spent: true },
  ])(
    "refuses reload with $loaded loaded, $spare spare, Action spent $spent",
    async ({ loaded, spare, spent }) => {
      io.inventory[0]!.ammo_loaded = loaded;
      io.inventory.push({
        id: "rounds",
        item_id: "basic_ammo",
        slot: "ammunition",
        ammo_loaded: 0,
        quantity: spare,
      });
      const b = bundle();
      b.encounter!.data["p"]!.turn = { ...EMPTY_TURN_ECONOMY, round: 1, actionUsed: spent };
      await commitReload(b, "heavy_pistol", "command");
      expect(io.events).toContainEqual(expect.objectContaining({ type: "action_refused" }));
      expect(io.reload).not.toHaveBeenCalled();
      expect(io.npc).not.toHaveBeenCalled();
    },
  );
  it("leaves a committed win closed without handing over to enemies", async () => {
    const b = bundle();
    b.encounter!.state.status = "friendlies_won";
    await finishCombatAction(b, b.encounter!, null);
    expect(io.events).toHaveLength(0);
    expect(io.npc).not.toHaveBeenCalled();
  });
});

describe("death-save commit", () => {
  async function rolledSave(b: PlayBundle, die: number) {
    const { beginTurn } = await import("@/engine");
    const { pendingDeathSaveFrom } = await import("../deathSavePrompt");
    const live = b.encounter!;
    Object.assign(live.state.combatants["p"]!, {
      hp: 0,
      woundState: "mortal",
      body: 6,
      deathSavePenalty: 0,
    });
    return {
      bundle: b,
      pending: pendingDeathSaveFrom(live, b.beat?.id)!,
      result: beginTurn(live.state, () => (die - 1) / 10),
      commandId: "death-save",
    };
  }

  it.each([false, true])(
    "keeps a surviving player's turn and encounter active (extraction: %s)",
    async (extraction) => {
      const b = bundle();
      b.mission = null;
      b.runtime = null;
      b.beat = null;
      b.encounter!.state.requiresExtraction = extraction;
      const request = await rolledSave(b, 1);
      await expect(commitDeathSave(request)).resolves.toEqual({ id: "death-save" });
      const payload = io.death.mock.calls[0]![0];
      expect(payload).toMatchObject({
        status: "active",
        active_index: 0,
        player: { mortal_save_failures: 1 },
        deathSave: { event: { roll: { roll: 1 } }, exchange: expect.stringContaining("survived") },
      });
      expect(payload.combatants[0].data.deathSaveRound).toBe(1);
      expect(io.events).toHaveLength(0);
      expect(io.npc).not.toHaveBeenCalled();
    },
  );

  it("sends the fatal ending and active Job failure with the roll, even with Backup alive", async () => {
    const b = bundle();
    b.campaign.phase = "job";
    b.missionUpdatedAt = "2026-12-11T15:00:00Z";
    const state = b.encounter!.state;
    state.order.push("backup");
    state.combatants["backup"] = { ...state.combatants["p"]!, id: "backup", isPlayer: false };
    const request = await rolledSave(b, 10);
    await commitDeathSave(request);
    expect(io.death).toHaveBeenCalledWith(
      expect.objectContaining({
        status: "friendlies_lost",
        completion: {
          summary: expect.any(String),
          data: expect.objectContaining({ status: "friendlies_lost" }),
        },
        deathSave: expect.objectContaining({
          campaignEnding: "Red died in Night City.",
          missionFailure: {
            updatedAt: b.missionUpdatedAt,
            progress: expect.objectContaining({ mission_id: b.mission!.id, status: "failed" }),
          },
        }),
      }),
    );
    expect(io.events).toHaveLength(0);
  });

  it("refuses a stale death-save card before saving", async () => {
    const b = bundle();
    const request = await rolledSave(b, 1);
    b.encounter!.version += 1;
    await expect(commitDeathSave(request)).rejects.toThrow("fight moved on");
    expect(io.death).not.toHaveBeenCalled();
  });
});
