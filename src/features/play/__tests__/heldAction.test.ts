import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  arenaFor,
  BRAWLING_WEAPON,
  composeWarehouseManifest,
  distractionBreaksWatch,
  EMPTY_TURN_ECONOMY,
  firstCrossing,
  firstOpening,
  holdRefusal,
  LAST_CALL_SITES,
  laterThreats,
  readAttackEventData,
  readHeld,
  readWatch,
  watchRisk,
  weaponProfile,
  type CapabilitySnapshot,
  type HeldAttack,
  type Point,
} from "@/engine";
import { composeEvacuation } from "@/engine/__tests__/oldEvacuationScene";
import { sceneReviewEncounter } from "@/features/dev/sceneReviewModel";
import { saveLiveEncounter, type LiveEncounter } from "@/features/campaign/encounterState";
import { recordCombatMove, type EncounterCombatant } from "@/lib/backend";
import { combatantDataOf } from "../encounterModel";
import { movePlayer, movePlayerTo, runNpcTurns } from "../combatFlow";
import { subscribeCombatFrames, type CombatFrame } from "../combatPlayback";
import { activeWatch, declareWatch, releaseOnMove } from "../heldAction";

vi.mock("@/lib/backend", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  recordCombatMove: vi.fn(async () => ({ current: true, receipt: {} })),
}));
vi.mock("@/features/campaign/encounterState", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  saveLiveEncounter: vi.fn(async (live: LiveEncounter) => ({ ...live, version: live.version + 1 })),
}));

const garage = composeEvacuation(
  "closing",
  "north_heywood",
  LAST_CALL_SITES.find((s) => s.recipe === "garage")!,
);
const later = "raider_one";
const lookout = "raider_two";
const path = [11, 13, 15, 17, 19, 21].map((x) => ({ x, y: 13 }));
const held: HeldAttack = {
  round: 1,
  targetId: later,
  trigger: "closer",
  weaponId: "heavy_pistol",
  statLabel: "REF",
  statValue: 6,
  skillLabel: "Handgun",
  skillValue: 5,
  ammo: { inventoryId: "mag", expectedLoaded: 5, ammoLoaded: 4 },
};
function scene() {
  const live = sceneReviewEncounter(garage);
  live.origin = { version: 1 };
  live.state.order = [lookout, ...live.state.order.filter((id) => id !== lookout)];
  live.data["player"]!.position = path[0]!;
  return live;
}
function warned() {
  const live = scene();
  live.data[lookout]!.watch = declareWatch(live)!;
  live.state.activeIndex = 1;
  return live;
}
function plain() {
  const live = scene();
  delete live.sceneContext;
  delete live.layout;
  delete live.origin;
  live.arena = "open_ground";
  live.state.order = ["player", later];
  for (const id of Object.keys(live.data))
    if (!live.state.order.includes(id)) {
      delete live.data[id];
      delete live.state.combatants[id];
    }
  live.data["player"]!.position = { x: 5, y: 5 };
  live.data["player"]!.held = structuredClone(held);
  live.data[later]!.position = { x: 5, y: 15 };
  live.data[later]!.rangeType = null;
  live.data[later]!.meleeWeapon = BRAWLING_WEAPON;
  return live;
}
const snapshot = () =>
  ({
    ...{ hp: 40, hpMax: 40, woundState: "none", move: 6, luck: 0, incapacitated: false },
    turn: { ...EMPTY_TURN_ECONOMY, inCombat: true, isPlayerTurn: true, move: 6 },
    weapons: [{ ...weaponProfile("heavy_pistol"), broken: false, roundsLoaded: 5, spareRounds: 0 }],
    items: [],
    cyberware: [],
    targets: [],
    failedAttempts: [],
    roleAbility: null,
    vehicle: null,
    eurobucks: 0,
  }) as CapabilitySnapshot;
const advance = (live: LiveEncounter, points: Point[], actorId = later) =>
  releaseOnMove(
    {
      kind: "move",
      text: "On the move",
      actorId,
      path: points,
      live: {
        ...live,
        data: { ...live.data, [actorId]: { ...live.data[actorId]!, position: points.at(-1)! } },
      },
    },
    "campaign",
    null,
    "2886ccfd-abcd-4160-bd63-b5263b6c22a6",
  );
beforeEach(() => {
  vi.clearAllMocks();
});

describe("Hold Action", () => {
  it("only offers standing opponents later this round, even if the player's chosen target is behind cover", () => {
    const l = warned();
    expect(laterThreats(l.state).map((a) => a.id)).toEqual([later]);
    const cap = snapshot();
    expect(holdRefusal(l.state, cap, held.weaponId, later)).toBeNull();
    expect(holdRefusal(l.state, cap, held.weaponId, lookout)).toMatch(/still has/);
    cap.turn.actionUsed = true;
    expect(holdRefusal(l.state, cap, held.weaponId)).toMatch(/unused/);
    cap.turn.actionUsed = false;
    cap.weapons[0]!.roundsLoaded = 0;
    expect(holdRefusal(l.state, cap, held.weaponId)).toMatch(/Reload/);
    cap.weapons[0]!.broken = true;
    expect(holdRefusal(l.state, cap, held.weaponId)).toMatch(/available/);
    l.state.combatants[later]!.defeated = true;
    expect(holdRefusal(l.state, snapshot(), held.weaponId)).toMatch(/No standing/);
  });
  it("distinguishes first clear movement from closing and never reacts to the origin", () => {
    const view = {
      arena: arenaFor("open_ground"),
      rangeType: "pistol" as const,
      from: { x: 5, y: 5 },
      cover: {},
    };
    const route = [11, 13, 11, 9].map((y) => ({ x: 5, y }));
    expect(firstOpening(view, route, "step")).toBe(1);
    expect(firstOpening(view, route, "closer")).toBe(3);
    expect(firstOpening({ ...view, rangeType: null }, route, "closer")).toBe(-1);
    expect(firstCrossing(route.slice(0, 2), [route[0]!])).toBe(-1);
  });
  it("rechecks the mover and turn, splits playback at the crossing and consumes exactly one opportunity", () => {
    const live = plain();
    const route = [15, 13, 11, 9, 7].map((y) => ({ x: 5, y }));
    expect(advance(live, route)).toBeUndefined();
    live.state.activeIndex = 1;
    live.data["player"]!.held!.targetId = "other";
    expect(advance(live, route)).toBeUndefined();
    live.data["player"]!.held!.targetId = later;
    const hit = advance(live, route)!;
    expect(hit.frames.map((f) => f.kind)).toEqual(["move", "attack", "move"]);
    expect(hit.frames[1]?.beat?.face).toEqual(route[1]);
    expect(hit.frames[1]?.live.data[later]?.position).toEqual(route[1]);
    expect(hit.live.data[later]?.position).toEqual(route.at(-1));
    expect(hit.ammo).toEqual({ inventoryId: "mag", loaded: 4 });
    expect(readAttackEventData(hit.event.data)).toMatchObject({
      playerAttack: true,
      ammo: { before: 5, after: 4 },
      reaction: { at: route[1], round: 1 },
    });
    expect(advance(hit.live, route)).toBeUndefined();
    expect(live.data["player"]!.held).toEqual(held);
    live.state.round = 2;
    expect(advance(live, route)).toBeUndefined();
  });
  it("waits for reach for a Brawling hold, with an opposed roll and no ammo", () => {
    const l = plain();
    l.state.activeIndex = 1;
    l.data["player"]!.held = {
      round: 1,
      targetId: later,
      trigger: "step",
      weaponId: BRAWLING_WEAPON,
      statLabel: "DEX",
      statValue: 6,
      skillLabel: "Brawling",
      skillValue: 6,
    };
    const r = advance(
      l,
      [11, 9, 7].map((y) => ({ x: 5, y })),
    )!;
    expect(r.ammo).toBeNull();
    expect(readAttackEventData(r.event.data)).toMatchObject({
      attackStyle: "melee",
      reaction: { at: { x: 5, y: 7 } },
    });
  });
  it("saves an NPC exchange once, including the player's held attack before the reply", async () => {
    const live = plain();
    const out = await runNpcTurns("campaign", null, live);
    expect(out.live.state.round).toBe(2);
    expect(out.live.data["player"]!.held).toBeUndefined();
    expect(saveLiveEncounter).toHaveBeenCalledTimes(1);
    const [, ammo, events] = vi.mocked(saveLiveEncounter).mock.calls[0]!;
    expect(ammo).toEqual({ inventoryId: "mag", loaded: 4 });
    const attacks = events!
      .filter((e) => e.type === "attack")
      .map((e) => readAttackEventData(e.data));
    expect(attacks[0]?.playerAttack).toBe(true);
    expect(attacks.filter((a) => a?.reaction)).toHaveLength(1);
  });
  it("expires before the new round without charging when the target stays put", async () => {
    const live = plain();
    live.data[later]!.position = { x: 5, y: 7 };
    const out = await runNpcTurns("campaign", null, live);
    expect(out.live.data["player"]!.held).toBeUndefined();
    expect(out.lines.join(" ")).toMatch(/expired/);
    expect(vi.mocked(saveLiveEncounter).mock.calls[0]![1]).toBeNull();
  });
  it("hydrates only the correct side and refuses malformed trigger or magazine data", () => {
    const watch = warned().data[lookout]!.watch;
    const row = { is_player: true, data: { held, watch } } as unknown as EncounterCombatant;
    expect(combatantDataOf(row).held).toEqual(held);
    expect(combatantDataOf(row).watch).toBeUndefined();
    expect(combatantDataOf({ ...row, is_player: false }).watch).toEqual(watch);
    expect(readHeld({ ...held, trigger: "always" })).toBeUndefined();
    expect(readHeld({ ...held, ammo: { ...held.ammo, ammoLoaded: 2 } })).toBeUndefined();
    expect(readWatch({ ...watch, zone: [null] })).toBeUndefined();
  });
});

describe("enemy watches", () => {
  it("spends the lookout's turn only if the player still acts and can reach the area", async () => {
    const live = scene();
    const resolved = await runNpcTurns("campaign", null, live, "current");
    expect(activeWatch(resolved.live)?.label).toBe("Shop bench");
    expect(resolved.live.state.activeIndex).toBe(1);
    expect(vi.mocked(saveLiveEncounter).mock.calls[0]![2]).toEqual([]);
    const far = sceneReviewEncounter(garage);
    far.origin = live.origin!;
    far.state.order = live.state.order;
    expect(declareWatch(far)).toBeNull();
    live.state.order = ["player", lookout, later];
    live.state.activeIndex = 1;
    expect(declareWatch(live)).toBeNull();
    resolved.live.state.round++;
    resolved.live.state.activeIndex = 0;
    expect(activeWatch(resolved.live)).toBeNull();
    expect(declareWatch(resolved.live)).toBeNull();
  });
  it("guards the actual warehouse rack and never watches in a legacy encounter", () => {
    const l = sceneReviewEncounter(composeWarehouseManifest("pickup-turn", "north_heywood", 0));
    l.state.order.reverse();
    const rack = l.layout!.arena.environment!.manifest!.pickup;
    l.data["player"]!.position = rack[0]!;
    expect(declareWatch(l)).toBeNull();
    l.origin = { version: 1 };
    expect(declareWatch(l)?.label).toBe("Manifest rack");
  });
  it("a wall prevents a watch from firing and an already spent watch cannot return", () => {
    const live = warned();
    const guard = live.data[lookout]!;
    guard.watch!.zone = [{ x: 3, y: 3 }];
    expect(activeWatch(live)).toBeNull();
    guard.watch!.zone = [path[4]!];
    expect(activeWatch(live)).not.toBeNull();
    guard.watch!.spent = true;
    expect(activeWatch(live)).toBeNull();
  });
  it("the first marked tile triggers on the path, including replay and the final position", async () => {
    const live = warned(),
      watch = activeWatch(live)!;
    expect(firstCrossing(path, watch.zone)).toBe(4);
    const danger = watchRisk(path, watch.zone, watch.actor, live.data[lookout]!);
    expect(danger).toMatchObject({ step: 4, dv: 20 });
    expect(watchRisk(path.slice(0, 4), watch.zone, watch.actor, live.data[lookout]!)).toBeNull();
    const wounded = watchRisk(
      path,
      watch.zone,
      { ...watch.actor, woundState: "serious" },
      live.data[lookout]!,
    );
    expect(wounded!.chance).toBeLessThan(danger!.chance);
    const frames: CombatFrame[] = [];
    const off = subscribeCombatFrames("campaign", (batch) => frames.push(...batch));
    const input = {
      campaignId: "campaign",
      live,
      capability: snapshot(),
      commandId: crypto.randomUUID(),
      submittedAt: Date.now(),
      beatId: null,
      to: path.at(-1)!,
      intent: "move",
    };
    const result = await movePlayerTo(input);
    off();
    expect(result.refusal).toBeNull();
    expect(result.live.data["player"]?.position).toEqual(input.to);
    expect(result.live.data["player"]?.turn).toMatchObject({ metresMoved: 10, actionUsed: false });
    expect(activeWatch(result.live)).toBeNull();
    expect(frames.map((f) => f.kind)).toEqual(["move", "attack", "move"]);
    expect(frames[1]?.live.data["player"]?.position).toEqual(path[4]);
    const payload = vi.mocked(recordCombatMove).mock.calls[0]![0];
    expect(payload.events).toHaveLength(1);
    expect(payload.events![0]).toMatchObject({
      roll: { dv: danger!.dv },
      data: { reaction: { at: path[4] } },
    });
    await movePlayerTo(input);
    expect(vi.mocked(recordCombatMove).mock.calls[1]![0]).toEqual(payload);
  });
  it("a typed move uses the same reaction and the same command gives the same roll", async () => {
    const live = warned();
    live.data[lookout]!.watch!.zone = [{ x: 13, y: 13 }];
    live.data[lookout]!.position = { x: 21, y: 13 };
    const input = {
      campaignId: "campaign",
      live,
      capability: snapshot(),
      commandId: crypto.randomUUID(),
      submittedAt: Date.now(),
      beatId: null,
      targetId: lookout,
      targetName: "Night lookout",
      towards: "closer" as const,
      intent: "move closer",
    };
    await movePlayer(input);
    const payload = vi.mocked(recordCombatMove).mock.calls[0]?.[0];
    expect(payload?.events).toHaveLength(1);
    await movePlayer(input);
    expect(vi.mocked(recordCombatMove).mock.calls[1]?.[0]).toEqual(payload);
  });
  it("reacts only for an affected observer and preserves the threat on a failed diversion", () => {
    const l = warned();
    const attempt = { round: 1, at: path[0]!, success: true, observers: [lookout] };
    expect(distractionBreaksWatch({ noise: attempt }, lookout, 1)).toBe(true);
    expect(distractionBreaksWatch({ noise: attempt }, later, 1)).toBe(false);
    expect(distractionBreaksWatch({ talk: attempt }, lookout, 1)).toBe(true);
    expect(distractionBreaksWatch({ talk: { ...attempt, success: false } }, lookout, 1)).toBe(
      false,
    );
    l.data["player"]!.evacuationDecoy = { success: false, target: "primary" };
    expect(activeWatch(l)).not.toBeNull();
    l.data["player"]!.evacuationDecoy.success = true;
    expect(activeWatch(l)).toBeNull();
  });
});
