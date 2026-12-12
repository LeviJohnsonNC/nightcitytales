import { expect, it, vi } from "vitest";
const io = vi.hoisted(() => ({
  append: vi.fn(),
  save: vi.fn(async (live) => ({ ...live, version: live.version + 1 })),
  publish: vi.fn(),
}));
vi.mock("@/lib/backend", async (original) => ({
  ...(await original<object>()),
  appendCampaignEvent: io.append,
}));
vi.mock("@/features/campaign/encounterState", async (original) => ({
  ...(await original<object>()),
  saveLiveEncounter: io.save,
}));
vi.mock("../combatPlayback", () => ({ publishCombatFrames: io.publish }));
import { rescueRadioLine } from "@/engine/evacuation";
import { runNpcTurns } from "../combatFlow";
import {
  arenaFor,
  composeEvacuation,
  LAST_CALL_SITES,
  lastCallId,
  battlefieldResult,
  readRescueCombatEnd,
  crewStatus,
  composeGarageHoldout,
  doorwayApproaches,
  GARAGE_LOOKOUT,
  garageEnemyIntent,
  generateJob,
  composeWarehouseManifest,
  officeSecurityDoor,
  shotObstacles,
  snapshotBattlefield,
} from "@/engine";
import { extractionRendezvousOptions } from "@/engine/extractionScene";
import type { LiveEncounter } from "@/features/campaign/encounterState";

function fixture(): LiveEncounter {
  const arena = {
    ...arenaFor("open_ground"),
    playerStart: { x: 3, y: 3 },
    hostileSlots: [{ x: 9, y: 3 }],
    cover: [],
  };
  const actor = {
    ref: 6,
    body: 6,
    hp: 40,
    hpMax: 40,
    seriouslyWoundedThreshold: 20,
    woundState: "none" as const,
    deathSavePenalty: 0,
    spHead: 7,
    spBody: 7,
    defeated: false,
    initiative: 12,
  };
  const stats = {
    weaponName: "Heavy Pistol",
    damageDice: 3,
    rangeType: "pistol",
    move: 6,
    attackSkill: 6,
    threatRole: "mook",
    combatGoal: "kill",
  };
  return {
    id: "fight",
    arena: arena.key,
    layout: snapshotBattlefield(arena),
    origin: { version: 1 },
    cover: {},
    version: 0,
    state: {
      round: 1,
      activeIndex: 0,
      order: ["h", "p"],
      status: "active",
      combatants: {
        h: { ...actor, id: "h", name: "Ganger", side: "hostile", isPlayer: false },
        p: { ...actor, id: "p", name: "Red", side: "friendly", isPlayer: true },
      },
    },
    data: {
      h: { ...stats, key: "ganger", position: arena.hostileSlots[0]! },
      p: { ...stats, key: "player", position: arena.playerStart },
    },
  } as LiveEncounter;
}

it("queues NPC dice traces with their state instead of appending them before a save", async () => {
  vi.clearAllMocks();
  await runNpcTurns("c", null, fixture(), "current");
  expect(io.append).not.toHaveBeenCalled();
  expect(io.save).toHaveBeenCalledWith(expect.anything(), null, [
    expect.objectContaining({ type: "attack" }),
  ]);
  expect(io.publish).toHaveBeenCalledOnce();
});

it("publishes neither ledger rows nor playback when the NPC save is refused", async () => {
  vi.clearAllMocks();
  io.save.mockRejectedValueOnce(new Error("encounter changed"));
  await expect(runNpcTurns("c", null, fixture(), "current")).rejects.toThrow("encounter changed");
  expect(io.append).not.toHaveBeenCalled();
  expect(io.publish).not.toHaveBeenCalled();
});

it("preserves the withdrawal cause and explicitly announces goal-based exits", async () => {
  vi.clearAllMocks();
  const live = fixture();
  live.state.combatants["p"]!.hp = 0;
  live.state.combatants["p"]!.woundState = "mortal";
  live.data["h"]!.combatGoal = "repel";
  const result = await runNpcTurns("c", null, live, "current");
  expect(result.live.data["h"]).toMatchObject({ exitReason: "withdrawn", exitCause: "goal_met" });
  expect(io.publish.mock.calls[0]?.[1]).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        kind: "status",
        text: expect.stringContaining("Ganger withdraws from combat"),
      }),
    ]),
  );
});

it("does not announce a civilian staying down as a withdrawal", async () => {
  vi.clearAllMocks();
  const live = fixture();
  live.state.combatants["h"]!.side = "neutral";
  await runNpcTurns("c", null, live, "current");
  expect(io.publish.mock.calls[0]?.[1]).not.toEqual(
    expect.arrayContaining([
      expect.objectContaining({ text: expect.stringContaining("withdraws") }),
    ]),
  );
});

it("names the closed office door when it screens the player from the guard", async () => {
  vi.clearAllMocks();
  const live = fixture();
  const job = generateJob(15);
  const { work } = extractionRendezvousOptions(job, "test", job.offer!.placeKey!);
  live.layout = work.scene.layout;
  const arena = live.layout.arena;
  live.arena = arena.key;
  const door = officeSecurityDoor(arena)!;
  const environment = arena.environment!;
  const connection = environment.interior!.connections.find(({ zoneId }) => zoneId === door.id)!;
  const room = (id: string) => environment.zones.find((zone) => zone.id === id)!.rect;
  const [guard, , player] = doorwayApproaches(
    door.rect,
    room(connection.from),
    room(connection.to),
  );
  live.data["p"] = { ...live.data["p"]!, position: player!, officeSecurityDoorClosed: true };
  live.data["h"] = { ...live.data["h"]!, position: guard!, move: 0 };

  const text = "The closed security door blocks Ganger's line of sight.";
  const result = await runNpcTurns("c", null, live, "current");
  expect(result.lines).toContain(text);
  expect(io.publish.mock.calls[0]?.[1]).toContainEqual(
    expect.objectContaining({ kind: "status", text }),
  );
});

it("announces that the guard saw the manifest even when the guard stays in place", async () => {
  vi.clearAllMocks();
  const live = fixture();
  const scene = composeWarehouseManifest("guard-holds", "north_heywood", 0);
  const arena = scene.layout.arena;
  const position = scene.actors[0]!.position;
  const pickup = arena.environment!.manifest!.pickup.find(
    (point) => shotObstacles(arena, position, point, {}).length === 0,
  )!;
  live.layout = scene.layout;
  live.arena = arena.key;
  live.data["h"] = { ...live.data["h"]!, position, move: 0 };
  live.data["p"] = { ...live.data["p"]!, position: pickup, manifestTakenRound: 1 };

  const first = await runNpcTurns("c", null, live, "current");
  expect(first.live.data["h"]).toMatchObject({ position, manifestSeen: true });
  expect(first.lines).toContain(
    "Ganger spots the manifest and turns attention to the loading exit.",
  );
  expect(io.publish.mock.calls[0]?.[1]).toContainEqual(
    expect.objectContaining({
      kind: "status",
      text: expect.stringContaining("spots the manifest"),
    }),
  );

  const next = await runNpcTurns("c", null, first.live, "next");
  expect(next.live.data["h"]?.manifestSeen).toBe(true);
  expect(next.lines.join(" ")).not.toContain("spots the manifest");
});

it("commits garage progress with the completed round and keeps the fight open after the bay clears", async () => {
  vi.clearAllMocks();
  const live = fixture();
  const scene = composeGarageHoldout("repair-tick", "north_heywood", 1);
  const arena = scene.layout.arena;
  const bay = arena.environment!.garageHoldout!;
  live.layout = scene.layout;
  live.arena = arena.key;
  live.state.requiresExtraction = true;
  live.data["h"] = {
    ...live.data["h"]!,
    key: "garage_raider",
    position: bay.bay.find((p) => p.x !== bay.mechanic.x)!,
    move: 0,
  };
  live.data["p"] = { ...live.data["p"]!, position: arena.playerStart, garageRepairRounds: 2 };
  live.state.combatants["m"] = {
    ...live.state.combatants["p"]!,
    id: "m",
    isPlayer: false,
    side: "neutral",
  };
  live.data["m"] = { ...live.data["h"]!, key: "garage_mechanic", position: bay.mechanic };
  live.state.order = ["p", "h", "m"];
  live.state.activeIndex = 0;

  const stalled = await runNpcTurns("c", "service_bay", live, "next");
  expect(stalled.live.state.round).toBe(2);
  expect(stalled.live.data["p"]?.garageRepairRounds).toBe(2);
  expect(stalled.lines).toContain("Repair stalled. A raider is in the bay.");
  stalled.live.state.combatants["h"]!.defeated = true;

  const ready = await runNpcTurns("c", "service_bay", stalled.live, "next");
  expect(ready.live.state).toMatchObject({ round: 3, status: "active" });
  expect(ready.live.data["p"]?.garageRepairRounds).toBe(3);
  expect(ready.lines).toContain("Inez gets the engine running. Board the car to leave.");
  expect(io.save.mock.calls.at(-1)?.[0]).toMatchObject({
    state: { round: 3, status: "active" },
    data: { p: { garageRepairRounds: 3 } },
  });
});

it("explains an automatic turn end before NPC playback", async () => {
  vi.clearAllMocks();
  const live = fixture();
  live.state.activeIndex = 1;
  const result = await runNpcTurns("c", null, live, "spent");
  const line = "Your turn ends. You have no Move or actions left.";
  expect(result.lines[0]).toBe(line);
  expect(io.publish.mock.calls[0]?.[1]?.[0]).toMatchObject({
    kind: "status",
    actorId: "p",
    text: line,
  });
});

it("keeps the lookout on their lane at round five, then executes the ready-car plan", async () => {
  vi.clearAllMocks();
  const live = fixture();
  const scene = composeGarageHoldout("lookout", "north_heywood", 2);
  const arena = scene.layout.arena;
  const layout = arena.environment!.garageHoldout!;
  live.layout = scene.layout;
  live.arena = arena.key;
  live.state.round = 5;
  live.state.requiresExtraction = true;
  live.data["p"] = { ...live.data["p"]!, position: arena.playerStart };
  live.data["h"] = { ...live.data["h"]!, key: GARAGE_LOOKOUT, position: layout.lookout!.post };

  const onPost = await runNpcTurns("c", "service_bay", live, "current");
  expect(onPost.live.data["h"]?.position).toEqual(layout.lookout?.post);
  expect(onPost.live.data["h"]?.moraleSpent ?? []).not.toContain("round");

  const before = onPost.live;
  before.data["p"] = { ...before.data["p"]!, garageRepairRounds: 3 };
  const intent = garageEnemyIntent({
    arena,
    layout,
    cover: before.cover,
    ready: true,
    key: GARAGE_LOOKOUT,
    from: before.data["h"]!.position,
    rangeType: "pistol",
    occupied: [arena.playerStart],
    allowance: 6,
  });
  const after = await runNpcTurns("c", "service_bay", before, "next");
  expect(after.live.data["h"]?.position).toEqual(intent?.path.at(-1));
  expect(after.lines).toContain("Ganger moves to cover the boarding squares.");
  expect(onPost.live.data["h"]?.moraleSpent ?? []).not.toContain("round");
});

it("waits for the radio, recalculates between turns and counts only living crew who reached a pickup", async () => {
  vi.clearAllMocks();
  const site = LAST_CALL_SITES[0];
  const scene = composeEvacuation("shift", "north_heywood", site);
  const arena = scene.layout.arena;
  const layout = scene.context!.evacuation!;
  let live = fixture();
  live.layout = scene.layout;
  live.origin = { version: 1, missionId: lastCallId(site) };
  live.sceneContext = scene.context!;
  live.state.requiresExtraction = true;
  live.state.order = ["p"];
  delete live.state.combatants["h"];
  delete live.data["h"];
  live.data["p"]!.position = arena.playerStart;
  for (const { id, position, name } of scene.actors.filter((a) => a.side === "neutral")) {
    live.state.combatants[id] = {
      ...live.state.combatants["p"]!,
      id,
      name,
      isPlayer: false,
      side: "neutral",
    };
    live.state.order.push(id);
    live.data[id] = { ...live.data["p"]!, position, key: id, move: 5 };
  }
  const advance = async () => {
    live = (await runNpcTurns("c", "evacuate", live)).live;
  };
  const report = () =>
    readRescueCombatEnd({
      origin: live.origin,
      sceneResult: battlefieldResult({
        arena,
        evacuation: layout,
        cover: {},
        state: { ...live.state, status: "resolved" },
        data: { ...live.data, p: { ...live.data["p"]!, position: layout.exits[0]!.squares[0]! } },
      }),
    });
  const rows = () => crewStatus(layout, Object.values(live.state.combatants), live.data);
  const before = structuredClone(live.data);
  await advance();
  expect(live.data).toEqual(before);
  expect(report()?.outcome).toBe("withdrew");
  live.data["p"]!.evacuationSignal = "secondary";
  await advance();
  expect(live.data).not.toEqual({ ...before, p: live.data["p"] });
  live.data["p"]!.evacuationSignal = "split";
  for (let i = 0; i < 10 && rows().some((c) => !c.safe); i++) {
    await advance();
    const standing = Object.values(live.state.combatants).filter((a) => !a.defeated);
    expect(new Set(standing.map((a) => JSON.stringify(live.data[a.id]!.position))).size).toBe(
      standing.length,
    );
  }
  expect(rows().every((c) => c.safe)).toBe(true);
  expect(live.state.status).toBe("active");
  const saved = report();
  expect(saved?.outcome).toBe("escaped");
  await advance();
  expect(report()).toEqual(saved);
  expect(rescueRadioLine(saved!)).toBeNull();
  live.data["p"]!.evacuationDecoy = { target: "secondary", success: true };
  expect(report()?.radio).toEqual({ kind: "fooled", pickup: layout.exits[1]!.label });
  expect(rescueRadioLine(report()!)).toContain("bought your false call");
  live.data["p"]!.evacuationDecoy.success = false;
  expect(rescueRadioLine(report()!)).toContain("saw through");
  live.state.combatants[rows()[0]!.actorId!]!.hp = 0;
  expect(report()?.outcome).toBe("withdrew");
});
