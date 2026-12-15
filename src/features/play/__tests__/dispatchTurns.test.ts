import { protectHandoff, rethinkDispatch } from "@/engine/dispatchAlternatives";
import { afterEach, expect, it, vi } from "vitest";
import {
  battlefieldFor,
  battlefieldResult,
  bindEvidence,
  combatMoveSquares,
  composeAdventureScene,
  centreOf,
  escapePath,
  evidenceAction,
  evidencePosition,
  forceFor,
  generateJob,
  getBeat,
  manifestRoutes,
  reachableTiles,
  seededRng,
  startEncounter,
  tileOf,
  tileKey,
  type Combatant,
} from "@/engine";
import {
  dispatchAudience,
  dispatchOpening,
  DISPATCH_SIGNAL_ROUND,
  dispatchRefusal,
  type DispatchExit,
  type DispatchPlan,
  type DispatchSituation,
  type DispatchState,
} from "@/engine/dispatch";
import {
  dispatcherStep,
  dispatchGuardStep,
  pendingDispatchDiversion,
} from "@/engine/dispatchTurns";
import type { EncounterCombatant, SaveEncounterPayload } from "@/lib/backend";
import type { LiveEncounter } from "@/features/campaign/encounterState";
import type { CombatFrame } from "../combatPlayback";
import { combatantDataOf, hostileCombatant } from "../encounterModel";
import { runNpcTurns } from "../combatFlow";
import { readAppealEventData } from "@/engine/ledger";
import { stageAppeal, stageIntervention } from "../intervention";
import { forecastWin, outlook, protectivePositions } from "../protectionRoutes";
import { interventionPreview } from "@/engine/intervention";
import { stageContact } from "../closeContact";

const io = vi.hoisted(() => ({
  save: vi.fn<(payload: SaveEncounterPayload) => Promise<void>>().mockResolvedValue(undefined),
  publish: vi.fn<(id: string, frames: CombatFrame[]) => void>(),
}));
vi.mock("@/lib/backend", async (original) => ({
  ...(await original<object>()),
  saveEncounter: io.save,
}));
vi.mock("../combatPlayback", () => ({ publishCombatFrames: io.publish }));
afterEach(() => {
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

const courierId = "id_dispatcher";
const job = generateJob(37587);
const climax = getBeat(job, "climax");
function office(seed = 0): LiveEncounter {
  const force = job.force!;
  const scene = composeAdventureScene({
    identity: JSON.stringify([String(seed), job.id, climax.id]),
    locationKey: job.offer!.districtKey!,
    name: "Dispatch office",
    facts: climax.scene,
    enemies: force.members.map(({ key, name, profile }) => ({ key, name, profile: profile.key })),
  })!;
  const arena = scene.layout.arena;
  const player = hostileCombatant(
    { key: "player", name: "Red", profile: "street_thug" },
    "p",
    arena.playerStart,
  );
  const actors: Combatant[] = [
    {
      ...player.combatant,
      isPlayer: true,
      side: "friendly",
      ref: 7,
      hp: 40,
      hpMax: 40,
      seriouslyWoundedThreshold: 20,
    },
  ];
  const data: LiveEncounter["data"] = { p: { ...player.data, move: 6 } };
  for (const actor of scene.actors) {
    const id = "id_" + actor.id;
    const built = hostileCombatant(
      { key: actor.id, name: actor.name, profile: "street_thug" },
      id,
      actor.position,
      forceFor(force.forceKey).goal,
      actor.profile ?? undefined,
    );
    actors.push({ ...built.combatant, side: actor.side });
    data[id] = built.data;
  }
  return {
    id: "office",
    version: 0,
    layout: scene.layout,
    arena: arena.key,
    origin: { version: 1, missionId: job.id },
    sceneContext: { ...scene.context!, evidence: bindEvidence(arena, scene.context!) },
    state: startEncounter(actors, seededRng(seed + 1)),
    data,
    cover: {},
  };
}

function situation(live: LiveEncounter): DispatchSituation {
  const living = Object.values(live.state.combatants)
    .filter((c) => !c.defeated && c.hp > 0)
    .map((c) => ({ ...c, position: live.data[c.id]!.position }));
  const runner = live.data["p"]!;
  return {
    round: live.state.round,
    arena: battlefieldFor(live),
    cover: live.cover,
    layout: live.sceneContext!.evidence!,
    at: runner.position,
    taken: !!runner.evidenceTakenRound,
    guards: living.filter((a) => a.side === "hostile"),
    witness: living.find((a) => a.id === courierId) ?? null,
    state: runner.dispatch ?? {},
    canAct: true,
    actionReady: true,
  };
}

function attempt(live: LiveEncounter, plan: DispatchPlan, success = true) {
  const s = situation(live);
  expect(dispatchRefusal(s, plan)).toBeNull();
  const observers = dispatchAudience(s, plan.move, plan.guard).map((c) => c.id);
  live.data["p"]!.dispatch = {
    ...s.state,
    [plan.move]: {
      round: live.state.round,
      at: s.at,
      success,
      observers,
      ...(plan.exit ? { exit: plan.exit } : {}),
    },
  };
  return observers;
}

const advance = (live: LiveEncounter, from: "current" | "next" = "next") =>
  runNpcTurns("c", "climax", live, from);

function refresh(live: LiveEncounter) {
  const payload = io.save.mock.calls.at(-1)![0];
  for (const { id, data } of payload.combatants)
    live.data[id] = combatantDataOf({
      id,
      is_player: id === "p",
      data: JSON.parse(JSON.stringify(data)),
    } as EncounterCombatant);
  return live;
}

function officeRoutes(live: LiveEncounter, allowance = live.data["p"]!.move) {
  const s = situation(live);
  const occupied = [...s.guards, ...(s.witness ? [s.witness] : [])].map((a) => a.position);
  const moveField = reachableTiles({
    arena: s.arena,
    from: tileOf(s.arena, s.at),
    cover: s.cover,
    occupied,
    allowance,
  });
  const routes = manifestRoutes({
    arena: s.arena,
    cover: s.cover,
    from: s.at,
    occupied,
    hostiles: s.guards.map((g) => g.position),
    moveField,
    layout: {
      pickup: s.layout.pickup,
      controls: s.layout.controls,
      exit: s.layout.exits[0]!.squares,
      service: s.layout.exits[1]!.squares,
    },
  });
  return { routes, moveField };
}

// Follow the same next stops offered by the board. This measures a legal
// approach for MOVE 6 before anyone else changes position, not just connectivity.
function deskMoves(live: LiveEncounter) {
  for (let moves = 1; moves <= 6; moves++) {
    const route = officeRoutes(live).routes.pickup;
    if (!route?.next) return Infinity;
    if (route.arrivesThisMove) return moves;
    live = {
      ...live,
      data: { ...live.data, p: { ...live.data["p"]!, position: centreOf(route.next) } },
    };
  }
  return Infinity;
}

it("leaves time to plan before prolonged-fight morale across office layouts", () => {
  const counts = new Map<number, number>();
  for (let seed = 0; seed < Number(process.env["DISPATCH_OPENINGS"] ?? 24); seed++) {
    const moves = deskMoves(office(seed));
    counts.set(moves, (counts.get(moves) ?? 0) + 1);
  }
  if (process.env["DISPATCH_OPENINGS"]) console.info("Moves to desk", Object.fromEntries(counts));
  expect([...counts.keys()].sort()).toEqual([1, 2]);
});

it.each([0, 2, 4, 5, 6, 7])(
  "keeps the desk and panel accessible through the first player turn, placement %d",
  async (seed) => {
    vi.spyOn(Math, "random").mockImplementation(seededRng(seed + 100));
    const live = office(seed);
    for (const turn of [live, (await advance(live, "current")).live]) {
      const { routes } = officeRoutes(turn);
      expect(routes.pickup?.next).toBeDefined();
      expect(routes.door?.next).toBeDefined();
      expect(turn.data[courierId]!.position).toEqual(live.data[courierId]!.position);
    }
  },
);

it("opens an older blocked reception spine on the dispatcher's turn without rewriting the saved plan", async () => {
  vi.spyOn(Math, "random").mockReturnValue(0.2);
  const live = office(6);
  const guard1 = "id_ganger_1",
    guard2 = "id_ganger_2";
  live.layout!.arena.hostileSlots = [
    { x: 21, y: 23 },
    { x: 13, y: 21 },
  ];
  live.state.order = [guard1, "p", guard2, courierId];
  live.state.activeIndex = 1;
  live.data[guard1]!.position = { x: 17, y: 23 };
  live.data[guard2]!.position = { x: 13, y: 21 };
  live.data[courierId]!.position = { x: 7, y: 15 };
  const before = structuredClone(live.layout);
  const { routes, moveField } = officeRoutes(live, Infinity);
  expect(routes.pickup).toBeNull();
  expect(routes.door).toBeNull();
  expect(moveField.get(tileKey(tileOf(live.layout!.arena, { x: 7, y: 13 })))?.cost).toBe(6.5);
  const after = refresh((await advance(live)).live);
  expect(after.layout).toEqual(before);
  expect(officeRoutes(after).routes.pickup?.next).toBeDefined();
  expect(
    evidencePosition(after.sceneContext!.evidence!, after.data[courierId]!.position).atDesk,
  ).toBe(true);
  expect(after.data[courierId]!.position).not.toEqual(live.data[courierId]!.position);
  expect(
    io.publish.mock.calls[0]![1].filter((f) => f.actorId === courierId && f.kind === "move"),
  ).toHaveLength(1);
});

it("waits at the desk, grants the extra desk turn and runs on refusal or ordinary pickup", () => {
  const live = office();
  const s = situation(live);
  const input = {
    arena: s.arena,
    cover: s.cover,
    layout: s.layout,
    runner: s.at,
    from: s.witness!.position,
    carrying: false,
    occupied: [],
    allowance: 5,
    dispatch: undefined,
    round: 5,
  };
  expect(dispatcherStep(input)).toBeNull();
  const desk = { ...input, runner: s.layout.pickup[1]!, round: 6 };
  expect(dispatcherStep(desk)).toBeNull();
  expect(dispatcherStep({ ...input, round: 6 })!.path.length).toBeGreaterThan(1);
  expect(dispatcherStep({ ...desk, round: 7 })!.path.length).toBeGreaterThan(1);
  expect(dispatcherStep({ ...input, round: 1, carrying: true })!.path.length).toBeGreaterThan(1);
  live.data["p"]!.position = desk.runner;
  attempt(live, { move: "handoff", exit: "staff" }, false);
  expect(dispatcherStep({ ...desk, round: 1, dispatch: live.data["p"]!.dispatch })).toMatchObject({
    hasFile: false,
  });
});

it("respects both closed and occupied exits, and records the actual fallback with withdrawal in one save", async () => {
  vi.spyOn(Math, "random").mockReturnValue(0.2);
  const live = office();
  const s = situation(live);
  const player = live.data["p"]!;
  player.position = s.layout.pickup[2]!;
  player.officeSecurityDoorClosed = true;
  attempt(live, { move: "handoff", exit: "staff" });
  const step = {
    arena: battlefieldFor(live),
    cover: s.cover,
    layout: s.layout,
    runner: player.position,
    from: s.witness!.position,
    allowance: 5,
    dispatch: player.dispatch,
    round: 1,
    carrying: false,
  };
  const occupied = s.layout.exits.flatMap((e) => e.squares);
  expect(dispatcherStep({ ...step, occupied })).toMatchObject({ path: [step.from], escaped: null });
  expect(dispatcherStep({ ...step, occupied: [] })).toMatchObject({
    fallback: "Staff entrance",
    destination: "Reception",
  });
  live.state.order = [courierId, "p", ...s.guards.map((g) => g.id)];
  io.save.mockRejectedValueOnce(new Error("save refused"));
  await expect(advance(live, "current")).rejects.toThrow("save refused");
  expect(io.publish).not.toHaveBeenCalled();
  expect(player.dispatch?.escaped).toBeUndefined();
  const rescued = refresh((await advance(live, "current")).live);
  expect(rescued.data["p"]!.dispatch?.escaped).toEqual({ exit: "reception", round: 1 });
  expect(rescued.data[courierId]!.exitReason).toBe("withdrawn");
  expect(rescued.state.combatants[courierId]!.defeated).toBe(true);
  expect(rescued.data["p"]!.evidenceTakenRound).toBeUndefined();
});

it("a Grab occupies the guard who saw the handoff while Luz carries the file out", async () => {
  const live = office();
  const [first, second] = situation(live).guards.map((g) => g.id) as [string, string];
  live.state.order = ["p", first, courierId, second];
  live.state.activeIndex = 0;
  live.data[first]!.position = { x: 7, y: 11 };
  live.data[second]!.position = { x: 9, y: 3 };
  live.data["p"]!.position = { x: 7, y: 13 };
  expect(attempt(live, { move: "handoff", exit: "reception" })).toEqual([first]);
  live.state.round++;
  vi.spyOn(Math, "random").mockReturnValue(0.4);
  const grab = stageContact(
    live,
    { kind: "grab", targetId: first },
    { dex: 8, brawling: 10, cool: 7, persuasion: 5 },
    "65aa3897-f504-45aa-b021-ab24c9827729",
    123,
  );
  expect(grab.data.success).toBe(true);
  const after = refresh((await advance(grab.saved)).live);
  expect(after.data[first]!.grip?.tested).toBe(true);
  expect(after.data["p"]!.dispatch?.escaped).toEqual({ exit: "reception", round: 2 });
  expect(after.data["p"]!.evidenceTakenRound).toBeUndefined();
  const frames = io.publish.mock.calls[0]![1];
  expect(frames.some((f) => f.kind === "attack" && f.actorId === first)).toBe(false);
});

it.each(["noise", "intercom", "bluff", "reinforcements"] as const)(
  "only a guard unaware of the exchange loses a turn to %s",
  async (move) => {
    vi.spyOn(Math, "random").mockReturnValue(0.2);
    const live = office();
    const s = situation(live);
    const [first, second] = s.guards.map((c) => c.id) as [string, string];
    live.state.order = ["p", first, second, courierId];
    live.state.activeIndex = 0;
    live.data[first]!.position = { x: 7, y: 11 };
    live.data[second]!.position = { x: 9, y: 3 };
    live.data["p"]!.position = { x: 7, y: 13 };
    expect(attempt(live, { move: "handoff", exit: "reception" })).toEqual([first]);
    live.state.round++;
    const target = move === "noise" ? { move } : { move, exit: "staff" as const };
    expect(attempt(live, target)).toEqual([second]);
    const state = live.data["p"]!.dispatch!;
    expect(pendingDispatchDiversion(state, first, undefined)).toBeNull();
    expect(pendingDispatchDiversion(state, second, undefined)?.move).toBe(move);
    const saved = refresh((await advance(live)).live);
    const frames = io.publish.mock.calls[0]![1];
    expect(frames.filter((f) => f.actorId === second && f.kind !== "turn")).toMatchObject([
      { radio: true },
    ]);
    expect(frames.some((f) => f.kind === "attack" && f.targetId === courierId)).toBe(false);
    expect(saved.data[first]!.dispatchResponded).toEqual(["handoff"]);
    expect(saved.data[second]!.dispatchResponded).toEqual([move]);
    expect(
      pendingDispatchDiversion(state, second, saved.data[second]!.dispatchResponded),
    ).toBeNull();
  },
);

it("lets an ordinary morale failure preempt an outstanding diversion", async () => {
  vi.spyOn(Math, "random").mockReturnValue(0.01);
  const live = office();
  const ids = attempt(live, { move: "noise" });
  const hurt = ids[0]!;
  live.state.order = ["p", ...ids, courierId];
  live.state.activeIndex = 0;
  live.state.combatants[hurt]!.woundState = "serious";
  live.state.combatants[hurt]!.hp = 2;
  const after = (await advance(live)).live;
  expect(after.data[hurt]!.exitCause).toBe("morale");
  expect(after.data[hurt]!.dispatchResponded).toBeUndefined();
  expect(after.data[ids[1]!]!.dispatchResponded).toEqual(["noise"]);
});

it.each([false, true])(
  "stands down only the saved guard on their own turn (last guard %s)",
  async (last) => {
    vi.spyOn(Math, "random").mockReturnValue(0.2);
    const live = office();
    const s = situation(live);
    live.data["p"]!.position = s.layout.pickup[2]!;
    const [near] = attempt(live, { move: "verify" });
    const other = s.guards.find((g) => g.id !== near)!.id;
    const id = near!;
    live.state.order = ["p", courierId, id, other];
    live.state.activeIndex = 0;
    if (last) live.state.combatants[other]!.defeated = true;
    expect(live.state.combatants[id]!.defeated).toBe(false);
    const saved = refresh((await advance(live)).live);
    const payload = io.save.mock.calls[0]![0];
    expect(saved.data[id]).toMatchObject({
      dispatchResponded: ["verify"],
      exitReason: "withdrawn",
    });
    expect(saved.data[other]!.dispatchResponded).toBeUndefined();
    expect(saved.state.combatants[id]!.hp).toBe(live.state.combatants[id]!.hp);
    expect(saved.state.combatants[courierId]!.defeated).toBe(false);
    expect(payload.events).toContainEqual(
      expect.objectContaining({
        type: "morale",
        summary: expect.stringContaining("chain of custody"),
        data: expect.objectContaining({ actorId: id, trigger: "dispatch_verified" }),
      }),
    );
    const frames = io.publish.mock.calls[0]![1];
    expect(frames.find((f) => f.actorId === courierId)?.live.state.combatants[id]!.defeated).toBe(
      false,
    );
    expect(frames.filter((f) => f.actorId === id && f.kind !== "turn")).toMatchObject([
      { kind: "status", radio: true },
    ]);
    expect(payload.status).toBe(last ? "friendlies_won" : "active");
    expect(!!payload.completion).toBe(last);
  },
);

it("keeps both guards fighting if the dispatcher cannot confirm custody", async () => {
  vi.spyOn(Math, "random").mockReturnValue(0.2);
  const live = office();
  const s = situation(live);
  live.data["p"]!.position = s.layout.pickup[2]!;
  attempt(live, { move: "verify" }, false);
  live.state.order = ["p", ...s.guards.map((g) => g.id), courierId];
  live.state.activeIndex = 0;
  const saved = (await advance(live)).live;
  expect(situation(saved).guards).toHaveLength(2);
  expect(s.guards.every((g) => !saved.data[g.id]!.dispatchResponded)).toBe(true);
});

it("a known carrier out of sight is not tracked through the door, and hidden paperwork never creates new sightings", () => {
  const live = office();
  live.data["p"]!.officeSecurityDoorClosed = true;
  const s = situation(live);
  const [from, across] = s.layout.controls;
  const id = "id_" + live.sceneContext!.facts.entities.find((e) => e.role === "guard")!.id;
  const input = {
    arena: s.arena,
    cover: s.cover,
    layout: s.layout,
    from: from!,
    runner: from!,
    occupied: [],
    round: s.round,
    guardId: id,
    roster: live.sceneContext!.facts.entities,
    key: live.data[id]!.key,
    allowance: 0,
    carrying: false,
    seen: false,
    responded: undefined,
    courier: across!,
  };
  const attempt = { round: 1, at: from!, observers: [id], success: true };
  const pursue = (exit: DispatchExit) =>
    dispatchGuardStep({ ...input, dispatch: { handoff: { ...attempt, exit } } });
  expect(pursue("staff")).toEqual(pursue("reception"));
  expect(pursue("staff").post).toBe("Reception");
  const spot = (dispatch: DispatchState) =>
    dispatchGuardStep({ ...input, dispatch, carrying: true }).sightedFileAt;
  expect(spot({})).toBe("Reception");
  expect(spot({ conceal: attempt })).toBeUndefined();
  expect(spot({ blackout: attempt })).toBeUndefined();
  expect(spot({ blackout: { ...attempt, success: false } })).toBe("Reception");
});

// Simulate ordinary approaches, a single success/failure branch at a time
// and real NPC initiative, morale and combat rolls. No browser or RPC here.
async function simulate(
  seed: number,
  plan: "staff" | "reception" | "conceal" | "refused" | "assist" | "talk",
) {
  vi.spyOn(Math, "random").mockImplementation(seededRng(seed + 100));
  let live = (await advance(office(seed), "current")).live;
  let observers: number | undefined;
  let arrival: number | undefined;
  let diverted = false;
  let cutOff = false;
  let sidestepped = false;
  let playerInWay = false;
  for (
    let turn = 0;
    turn < 12 && live.state.status === "active" && live.state.combatants["p"]!.hp > 0;
    turn++
  ) {
    const s = situation(live);
    const runner = live.data["p"]!;
    const occupied = [...s.guards, ...(s.witness ? [s.witness] : [])].map((a) => a.position);
    const allowance = combatMoveSquares(runner.move, live.state.combatants["p"]!.woundState);
    if (!runner.dispatch?.handoff && !s.taken) {
      const path = escapePath({
        arena: s.arena,
        cover: s.cover,
        layout: { ...s.layout, exits: [{ label: "Desk", squares: s.layout.pickup }] },
        from: s.at,
        occupied,
        allowance,
      });
      runner.position = path.at(-1)!;
      if (
        evidencePosition(s.layout, runner.position).atDesk &&
        s.witness &&
        evidencePosition(s.layout, s.witness.position).atDesk
      ) {
        arrival ??= live.state.round;
        if (plan === "talk" && !s.state.talk) attempt(live, { move: "talk" });
        else if (plan === "conceal" && !s.state.conceal) attempt(live, { move: "conceal" });
        else
          observers = attempt(
            live,
            {
              move: "handoff",
              exit: plan === "reception" || plan === "assist" ? "reception" : "staff",
            },
            plan !== "refused",
          ).length;
      } else if (plan === "assist" && path.length === 1 && !s.state.noise)
        attempt(live, { move: "noise" });
    } else if (runner.dispatch?.handoff?.success === false) {
      expect(evidenceAction(s.layout, s.at, s.taken, true, true, "secure")).toBeNull();
      runner.evidenceTakenRound = live.state.round;
      break;
    } else if (plan === "assist" && playerInWay && s.witness) {
      const from = s.witness.position;
      const field = reachableTiles({
        arena: s.arena,
        cover: s.cover,
        from: tileOf(s.arena, s.at),
        allowance,
        occupied,
      });
      const step = [...field.values()]
        .sort((a, b) => a.cost - b.cost)
        .find(
          ({ tile, cost }) =>
            cost > 0 &&
            escapePath({
              arena: s.arena,
              cover: s.cover,
              layout: s.layout,
              from,
              allowance: 5,
              occupied: [...s.guards.map((g) => g.position), centreOf(tile)],
            }).length > 1,
        );
      if (step) {
        runner.position = centreOf(step.tile);
        sidestepped = true;
      }
    }
    const result = await advance(live);
    live = result.live;
    diverted ||= result.lines.some((l) => l.includes("is blocked"));
    playerInWay = result.lines.some((l) => l.includes("in my way"));
    cutOff ||= playerInWay || result.lines.some((l) => l.includes("cut off"));
    io.save.mockClear();
    io.publish.mockClear();
    if (live.data["p"]!.dispatch?.escaped) break;
  }
  const player = live.data["p"]!;
  const exit = player.dispatch?.escaped?.exit;
  const report = battlefieldResult({
    ...live,
    arena: battlefieldFor(live),
    evidence: live.sceneContext!.evidence,
  });
  return {
    arrival,
    observers,
    exit,
    diverted,
    cutOff,
    sidestepped,
    noise: !!player.dispatch?.noise,
    recovered: !!report.evidence?.takenRound && !exit && !player.evidenceTakenRound,
    ordinary: !!player.evidenceTakenRound,
    status: live.state.status,
  };
}

it.each([0, 2, 4])("approaches from spawn in time in office %d", async (seed) => {
  const result = await simulate(seed, "reception");
  expect(result.arrival).toBeDefined();
  expect(result.arrival!).toBeLessThanOrEqual(5);
});

it("allows a legal sidestep to free the courier and use a different exit", async () => {
  expect(await simulate(52, "reception")).toMatchObject({ cutOff: true, exit: undefined });
  expect(await simulate(52, "assist")).toMatchObject({
    sidestepped: true,
    exit: "staff",
    diverted: true,
  });
});

if (process.env["DISPATCH_SWEEP"] === "1") {
  const openings = Number(process.env["DISPATCH_OPENINGS"] ?? 24);
  it("compares route access before and after opening initiative", async () => {
    const blocked = { initial: [] as number[], desk: [] as number[], door: [] as number[] };
    for (let seed = 0; seed < openings; seed++) {
      vi.spyOn(Math, "random").mockImplementation(seededRng(seed + 100));
      const live = office(seed);
      const initial = officeRoutes(live).routes;
      if (!initial.pickup?.next || !initial.door?.next) blocked.initial.push(seed);
      const first = (await advance(live, "current")).live;
      const active = officeRoutes(first).routes;
      if (!active.pickup?.next) blocked.desk.push(seed);
      // A responding guard may legitimately contest the panel after initiative.
      if (!active.door?.next) blocked.door.push(seed);
      io.save.mockClear();
      io.publish.mockClear();
    }
    console.info("Blocked routes", JSON.stringify(blocked));
    expect(blocked.initial).toEqual([]);
    expect(blocked.desk).toEqual([]);
  }, 60000);
  it.each(["staff", "reception", "conceal", "refused", "assist", "talk"] as const)(
    "compares %s on matched openings",
    async (plan) => {
      for (let seed = 0; seed < openings; seed++) {
        const result = await simulate(seed, plan);
        if ((plan === "conceal" || plan === "talk") && result.observers !== undefined)
          expect(result.observers).toBe(0);
        if (plan === "refused")
          expect(result.ordinary || result.status === "friendlies_won").toBe(true);
        if (result.exit) expect(result.observers).toBeDefined();
        console.info(JSON.stringify({ plan, seed, ...result }));
      }
    },
    60000,
  );
}

it.each(["talk", "scatter"] as const)(
  "freezes the %s audience across initiative and refresh for one opening",
  async (move) => {
    vi.spyOn(Math, "random").mockReturnValue(0.2);
    const live = office();
    const [a, b] = situation(live).guards.map((g) => g.id) as [string, string];
    live.state.order = [a, "p", b, courierId];
    live.state.activeIndex = 1;
    live.data["p"]!.position = { x: 7, y: 13 };
    live.data[a]!.position = { x: 7, y: 11 };
    live.data[b]!.position = { x: 9, y: 3 };
    const ids = attempt(live, { move });
    expect(ids).toContain(a);
    if (move === "talk") expect(ids).toContain(b);
    const saved = refresh((await advance(live)).live);
    const s = situation(saved);
    expect(s.round).toBe(2);
    expect(dispatchOpening(s.state, s.round)?.guards).toEqual(ids);
    expect(dispatchAudience(s, "handoff")).toEqual([]);
    for (const id of ids) {
      expect(saved.data[id]!.dispatchResponded).toEqual([move]);
      expect(saved.data[id]!.position).toEqual(live.data[id]!.position);
      expect(
        io.publish.mock.calls[0]![1].filter((f) => f.actorId === id && f.kind !== "turn"),
      ).toMatchObject([{ kind: "status", radio: true }]);
    }
    expect(dispatchRefusal(s, { move: move === "talk" ? "scatter" : "talk" })).toContain("already");
    expect(dispatchAudience({ ...s, round: 3 }, "handoff").map((g) => g.id)).toContain(a);
    expect(
      dispatchAudience(
        { ...s, state: { [move]: { ...s.state[move]!, success: false } } },
        "handoff",
      ).map((g) => g.id),
    ).toContain(a);
    const partial = { ...s, state: { [move]: { ...s.state[move]!, observers: [b] } } };
    expect(dispatchAudience(partial, "handoff").map((g) => g.id)).toContain(a);
    expect(attempt(saved, { move: "handoff", exit: "staff" })).toEqual([]);
  },
);

it.each([true, false])(
  "makes the nearest guard roll actual Morale once after a warning, breaks %s",
  async (breaks) => {
    vi.spyOn(Math, "random").mockReturnValue(breaks ? 0.02 : 0.95);
    const live = office();
    live.data["p"]!.position = { x: 7, y: 13 };
    const [id] = attempt(live, { move: "doubt" }) as [string];
    const other = situation(live).guards.find((g) => g.id !== id)!.id;
    live.state.order = ["p", id, other, courierId];
    live.state.activeIndex = 0;
    const saved = refresh((await advance(live)).live);
    expect(saved.data[id]!.dispatchResponded).toEqual(["doubt"]);
    expect(saved.data[id]!.moraleSpent).toContain("set_up");
    expect(saved.state.combatants[id]!.defeated).toBe(breaks);
    expect(saved.data[other]!.moraleSpent ?? []).not.toContain("set_up");
    if (!breaks) {
      const next = refresh((await advance(saved)).live);
      expect(next.data[id]!.moraleSpent?.filter((t) => t === "set_up")).toHaveLength(1);
    }
  },
);

it("binds an inspection to a visible guard and cannot stack a second negotiated withdrawal", async () => {
  vi.spyOn(Math, "random").mockReturnValue(0.2);
  const live = office();
  const [a, b] = situation(live).guards.map((g) => g.id) as [string, string];
  live.data["p"]!.position = { x: 7, y: 13 };
  live.data[a]!.position = { x: 7, y: 11 };
  live.data[b]!.position = { x: 9, y: 3 };
  live.state.order = ["p", a, b, courierId];
  live.state.activeIndex = 0;
  expect(attempt(live, { move: "inspect" })).toEqual([a]);
  expect(dispatchRefusal(situation(live), { move: "verify" })).toContain("already agreed");
  const saved = refresh((await advance(live)).live);
  expect(saved.data[a]!.exitReason).toBe("withdrawn");
  expect(saved.data[a]!.dispatchResponded).toEqual(["inspect"]);
  expect(saved.data[b]!.dispatchResponded).toBeUndefined();
});

it("the agreed cue buys time but never moves the original or prevents a departure", () => {
  const live = office();
  const s = situation(live);
  live.data["p"]!.position = s.layout.pickup[2]!;
  expect(attempt(live, { move: "signal" })).toEqual([]);
  const dispatch = live.data["p"]!.dispatch!;
  const input = {
    arena: s.arena,
    cover: s.cover,
    layout: s.layout,
    from: s.witness!.position,
    runner: s.at,
    allowance: 5,
    dispatch,
    round: DISPATCH_SIGNAL_ROUND,
    carrying: false,
    occupied: [],
  };
  expect(dispatcherStep(input)).toBeNull();
  expect(dispatcherStep({ ...input, round: input.round + 1 })?.hasFile).toBe(false);
  expect(dispatcherStep({ ...input, carrying: true })?.hasFile).toBe(false);
  expect(
    dispatcherStep({ ...input, dispatch: { signal: { ...dispatch.signal!, success: false } } })
      ?.hasFile,
  ).toBe(false);
  attempt(live, { move: "handoff", exit: "staff" });
  expect(dispatcherStep({ ...input, dispatch: live.data["p"]!.dispatch })?.hasFile).toBe(true);
});

it("clears the desk at a walk, then runs with two independently legal Moves", () => {
  const s = situation(office());
  const layout = { ...s.layout, exits: [s.layout.exits[1]!] };
  const input = {
    arena: s.arena,
    cover: s.cover,
    layout: s.layout,
    from: s.witness!.position,
    occupied: [],
    allowance: 2,
    runner: s.at,
    carrying: false,
    round: 2,
    dispatch: {
      handoff: { round: 1, success: true, observers: [], at: s.at, exit: "staff" as const },
    },
  };
  const first = dispatcherStep(input)!;
  expect(first.ran).toBe(false);
  const walk = escapePath({ ...input, from: first.position, layout });
  const run = escapePath({ ...input, from: walk.at(-1)!, layout });
  const step = dispatcherStep({ ...input, from: first.position })!;
  expect(step.ran).toBe(true);
  expect(step.path).toEqual([...walk, ...run.slice(1)]);
  expect(dispatcherStep({ ...input, from: first.position, dispatch: {} })?.ran).toBe(false);
});

it("prepares an observed handoff and keeps the intended exit and the next decoy", () => {
  const s = situation(office());
  s.at = s.layout.pickup[0]!;
  s.guards[0]!.position = s.witness!.position;
  const handoff = { move: "handoff", exit: "staff" } as const;
  const bluff = { move: "bluff", exit: "reception" } as const;
  const choices = protectHandoff(s, handoff, [bluff]);
  expect(choices).toContainEqual({ first: { move: "talk" }, later: [handoff, bluff] });
  for (const option of choices) expect(dispatchRefusal(s, option.first)).toBeNull();
  expect(protectHandoff({ ...s, actionReady: false }, handoff, [])).toEqual([]);
  s.state.blackout = { success: true, round: s.round, at: s.at, observers: [] };
  expect(protectHandoff(s, handoff, [])).toEqual([]);
  s.state.bluff = { success: false, round: s.round, at: s.at, observers: [], exit: "reception" };
  const alternatives = rethinkDispatch(s, bluff);
  expect(alternatives).toContainEqual({ first: { move: "intercom", exit: "reception" } });
  for (const option of alternatives) expect(dispatchRefusal(s, option.first)).toBeNull();
  s.state.handoff = {
    success: true,
    round: s.round,
    at: s.at,
    observers: s.guards.map((g) => g.id),
    exit: "staff",
  };
  expect(rethinkDispatch(s, bluff).some((a) => a.first.move === "intercom")).toBe(false);
});

it("keeps a private distraction off the other guard and refuses stale names", () => {
  const live = office();
  live.data["p"]!.position = { x: 7, y: 13 };
  const room = situation(live);
  const other = room.guards[1]!;
  expect(dispatchRefusal(room, { move: "talk", guard: "missing" })).toBeTruthy();
  expect(attempt(live, { move: "talk", guard: other.name })).toEqual([other.id]);
  expect(
    dispatchOpening(
      combatantDataOf({
        id: "p",
        is_player: true,
        data: JSON.parse(JSON.stringify(live.data["p"])),
      } as EncounterCombatant).dispatch,
      live.state.round,
    )?.guards,
  ).toEqual([other.id]);
});

it("buys Luz a turn against exactly the witness, without erasing the handoff or claiming the exit early", async () => {
  const live = office();
  const [first, second] = situation(live).guards.map((g) => g.id) as [string, string];
  live.state.order = ["p", first, courierId, second];
  live.state.activeIndex = 0;
  live.data[first]!.position = { x: 7, y: 11 };
  live.data[second]!.position = { x: 9, y: 3 };
  live.data["p"]!.position = { x: 7, y: 13 };
  expect(attempt(live, { move: "handoff", exit: "reception" })).toEqual([first]);
  live.state.round++;
  const route = outlook(live, courierId);
  expect(route.arrives).toBe(true);
  const check = interventionPreview(
    { ...live, arena: battlefieldFor(live) },
    { cool: 8, persuasion: 4, acting: 10 },
    { targetId: first, personId: courierId, method: "acting" },
  )!;
  const projection = forecastWin(live, check, "acting")!;
  expect(projection.after.arrives).toBe(true);
  const call = stageIntervention(
    live,
    { targetId: first, personId: courierId, method: "acting" },
    { cool: 8, persuasion: 4, acting: 10 },
    "65aa3897-f504-45aa-b021-ab24c9827729",
    123,
  );
  expect(call.roll.success).toBe(true);
  expect(call.saved.data[second]).toEqual(live.data[second]);
  expect(call.saved.data["p"]!.dispatch?.escaped).toBeUndefined();
  vi.spyOn(Math, "random").mockReturnValue(0.4);
  io.save.mockRejectedValueOnce(new Error("save refused"));
  await expect(advance(call.saved)).rejects.toThrow("save refused");
  expect(io.publish).not.toHaveBeenCalled();
  expect(call.saved.data[first]!.attention?.status).toBe("drawn");
  const after = refresh((await advance(call.saved)).live);
  expect(after.data[first]!.attention?.status).toBe("answered");
  expect(after.data[first]!.position).toEqual(projection.path.at(-1));
  expect(after.data[courierId]!.position).toEqual(projection.after.path.at(-1));
  expect(after.data["p"]!.dispatch?.handoff?.observers).toEqual([first]);
  expect(after.data["p"]!.dispatch?.escaped).toEqual({ exit: "reception", round: 2 });
  const frames = io.publish.mock.calls[0]![1];
  expect(frames.filter((f) => f.beat?.label === "Eyes on you" && f.actorId === first)).toHaveLength(
    1,
  );
  expect(frames.some((f) => f.kind === "attack" && f.actorId === first)).toBe(false);
});

it.each([0, 1, 2, 3])("offers a first leg toward a distant guard at office %s", (seed) => {
  const live = office(seed);
  const [guard] = situation(live).guards;
  live.state.order = ["p", ...live.state.order.filter((id) => id !== "p")];
  live.state.activeIndex = 0;
  const { moveField } = officeRoutes(live, 2);
  const choices = protectivePositions(live, moveField, courierId, guard!.id);
  expect(choices.some((c) => c.approach && c.cost <= 2)).toBe(true);
  expect(choices.some((c) => c.clear)).toBe(false);
});

it.each([false, true])(
  "a staged report reaches just the addressed guard, success=%s",
  async (success) => {
    vi.spyOn(Math, "random").mockReturnValue(0.4);
    const live = office();
    const [a, b] = situation(live).guards as [
      DispatchSituation["guards"][number],
      DispatchSituation["guards"][number],
    ];
    live.data["p"]!.position = { x: 7, y: 13 };
    live.data[a.id]!.position = { x: 7, y: 11 };
    live.data[b.id]!.position = { x: 9, y: 3 };
    live.state.order = ["p", a.id, b.id, courierId];
    live.state.activeIndex = 0;
    expect(attempt(live, { move: "report", guard: a.name }, success)).toEqual([a.id]);
    const s = situation(live);
    expect(!!dispatchOpening(s.state, s.round + 1)).toBe(success);
    expect(dispatchOpening(s.state, s.round + 2)).toBeFalsy();
    expect(!!dispatchRefusal(s, { move: "talk" })).toBe(success);
    expect(!!dispatchRefusal(s, { move: "report" })).toBe(true);
    const result = refresh((await advance(live)).live);
    expect(!!result.data[a.id]!.dispatchResponded?.includes("report")).toBe(success);
    expect(result.data[b.id]!.dispatchResponded).toBeUndefined();
    const frames = io.publish.mock.calls[0]![1];
    expect(frames.some((f) => f.actorId === a.id && f.beat?.kind === "listen")).toBe(success);
    if (success) expect(frames.some((f) => f.actorId === a.id && f.kind === "attack")).toBe(false);
  },
);

it.each([true, false])(
  "receiving the file never orders the courier to flee, success=%s",
  (success) => {
    const live = office();
    const s = situation(live);
    const player = live.data["p"]!;
    expect(dispatchRefusal(s, { move: "pocket" })).toMatch(/desk/);
    player.position = s.layout.pickup[2]!;
    expect(attempt(live, { move: "pocket" }, success)).toEqual([]);
    if (success) player.evidenceTakenRound = 1;
    const step = dispatcherStep({
      arena: s.arena,
      layout: s.layout,
      cover: s.cover,
      runner: player.position,
      from: s.witness!.position,
      dispatch: player.dispatch,
      carrying: success,
      round: 1,
      occupied: [],
      allowance: 5,
    });
    expect(step).toBeNull();
    expect(!!dispatchRefusal(situation(live), { move: "handoff", exit: "staff" })).toBe(success);
    const result = battlefieldResult({ ...live, arena: s.arena, evidence: s.layout });
    expect(result.evidence?.takenRound).toBe(success ? 1 : null);
    expect(result.evidence?.dispatch?.actions).toEqual([{ move: "pocket", success, round: 1 }]);
  },
);

it("a chime clips only the first entering guard at the real threshold, then stays spent after refresh", async () => {
  vi.spyOn(Math, "random").mockReturnValue(0.4);
  const live = office();
  const s = situation(live);
  expect(dispatchRefusal(s, { move: "chime" })).toMatch(/controls/);
  const [near, far] = s.layout.controls;
  const threshold = s.layout.threshold[0]!;
  const p = live.data["p"]!;
  p.position = near!;
  expect(attempt(live, { move: "chime" })).toEqual([]);
  const [a, b] = s.guards.map((g) => g.id) as [string, string];
  live.data[a]!.position = far!;
  live.state.order = ["p", a, b, courierId];
  live.state.activeIndex = 0;
  // False page via the public desk makes this a known approach to Reception.
  p.position = s.layout.pickup[2]!;
  const guards = attempt(live, { move: "intercom", exit: "reception" });
  expect(guards).toContain(a);
  const next = refresh((await advance(live)).live);
  const responders = Object.values(next.data).filter((g) => g.dispatchResponded?.includes("chime"));
  expect(responders).toHaveLength(1);
  expect(responders[0]!.position).toEqual(threshold);
  const first = io.publish.mock.calls[0]![1].find((f) => f.text.includes("door chimes"));
  expect(first?.path?.at(-1)).toEqual(threshold);
  expect((await advance(next)).lines.filter((l) => l.includes("door chimes"))).toHaveLength(0);
});

it.each(["rift", "lead", "alibi", "sign"] as const)(
  "resolves %s on the right initiative and restores exactly one response per listener",
  async (move) => {
    vi.spyOn(Math, "random").mockReturnValue(0.4);
    const live = office();
    const [a, b] = situation(live).guards;
    const player = live.data["p"]!;
    player.position = situation(live).layout.pickup[1]!;
    live.state.order = ["p", a!.id, b!.id, courierId];
    live.state.activeIndex = 0;
    const audience = attempt(live, {
      move,
      ...(move === "lead" ? { exit: "staff" } : {}),
      ...(move === "sign" ? {} : { guard: a!.name }),
    });
    expect(audience).toEqual(move === "sign" ? [a!.id, b!.id] : [a!.id]);
    if (move === "sign") player.evidenceTakenRound = 1;
    const saved = refresh((await advance(live)).live);
    const frames = io.publish.mock.calls[0]![1];
    for (const id of audience) {
      expect(saved.data[id]!.dispatchResponded).toEqual([move]);
      expect(frames.filter((f) => f.actorId === id && !!f.beat?.speech)).toHaveLength(1);
      if (move !== "alibi")
        expect(frames.some((f) => f.actorId === id && f.kind === "attack")).toBe(false);
    }
    if (move !== "sign") expect(saved.data[b!.id]!.dispatchResponded).toBeUndefined();
    expect(saved.data["p"]!.dispatch?.[move]?.observers).toEqual(audience);
    expect(!!saved.data["p"]!.evidenceTakenRound).toBe(move === "sign");
    if (move === "sign") expect(saved.data[courierId]!.exitReason).toBeUndefined();
    const next = refresh((await advance(saved)).live);
    for (const id of audience) expect(next.data[id]!.dispatchResponded).toEqual([move]);
  },
);

it.each([true, false])(
  "locks a public appeal to the listeners, then tests each once on their own turn · breaks %s",
  async (breaks) => {
    vi.spyOn(Math, "random").mockReturnValue(breaks ? 0.02 : 0.95);
    const live = office();
    const [a, b] = situation(live).guards.map((g) => g.id) as [string, string];
    live.state.order = ["p", a, b, courierId];
    live.state.activeIndex = 0;
    live.data["p"]!.position = { x: 7, y: 13 };
    live.data[a]!.position = { x: 7, y: 11 };
    live.data[b]!.position = { x: 9, y: 13 };
    const { saved, data } = stageAppeal(
      live,
      { cool: 8, persuasion: 30, acting: 0 },
      "65aa3897-f504-45aa-b021-ab24c9827729",
      123,
    );
    expect(readAppealEventData(data)).toMatchObject({
      success: true,
      listeners: [{ id: a }, { id: b }],
    });
    expect(saved.data["p"]?.turn?.actionUsed).toBe(true);
    expect(saved.state.combatants[a]!.defeated).toBe(false);
    const after = refresh((await advance(saved)).live);
    for (const id of [a, b]) {
      expect(after.data[id]?.moraleSpent).toContain("appeal");
      expect(after.state.combatants[id]?.defeated).toBe(breaks);
      expect(after.data[id]?.dispatchResponded).toBeUndefined();
    }
    if (!breaks) {
      const next = refresh((await advance(after)).live);
      for (const id of [a, b])
        expect(next.data[id]?.moraleSpent?.filter((t) => t === "appeal")).toHaveLength(1);
    }
  },
);
