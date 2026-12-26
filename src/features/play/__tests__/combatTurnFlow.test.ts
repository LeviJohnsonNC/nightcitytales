import { DISPATCH_MOVES, dispatchCheck, needsDispatchExit, needsListener } from "@/engine/dispatch";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { distinctSuggestions, inquiryExit } from "../playSceneOps";
import { battlefieldDebrief } from "../playBundleOps";
import { EncounterChangedError } from "@/features/campaign/encounterState";
import { moveEndsTurn } from "../combatTurn";
import type { RolledAttack } from "../combatOps";
import type { PlayBundle } from "../playOps";
import type { LiveEncounter } from "@/features/campaign/encounterState";
import type { SaveEncounterPayload } from "@/lib/backend";
import {
  BATTLEFIELD_PLAYTEST,
  EMPTY_TURN_ECONOMY,
  EXTRACTION_CONTACT,
  NIGHT_AT_THE_OPERA,
  TIME_COSTS,
  advance,
  availableExits,
  arenaFor,
  composeWarehouseManifest,
  bindEvidence,
  composeAdventureScene,
  composeEvacuation,
  LAST_CALL_CREW,
  rescueResult,
  LAST_CALL_SITES,
  lastCallMission,
  coverMaxHp,
  doorwayApproaches,
  generateJob,
  getBeat,
  officeSecurityDoor,
  rectContains,
  resolveOpposedCheck,
  resolveSiteCombat,
  startMission,
  type CapabilitySnapshot,
  type PerformAttackResult,
} from "@/engine";
import { readJobFight } from "@/engine/ledger";
import { extractionRendezvousOptions } from "@/engine/extractionScene";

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
  contact: vi.fn(),
  receipt: vi.fn(),
  reload: vi.fn(),
  attack: vi.fn(),
  move: vi.fn(),
  interact: vi.fn(),
  npc: vi.fn(),
  narrate: vi.fn(),
  death: vi.fn(),
  clock: vi.fn(),
  saveNpc: vi.fn(),
  travel: vi.fn(),
  saveMission: vi.fn(),
  beginAdventure: vi.fn(),
}));
vi.mock("@/features/scenes/adventureEncounter", async (original) => ({
  ...(await original<object>()),
  beginAdventureEncounter: io.beginAdventure,
}));
vi.mock("@/lib/backend", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  recordCombatContact: io.contact,
  hasContactReceipt: io.receipt,
  recordCombatReload: io.reload,
  recordCombatAttack: io.attack,
  recordCombatMove: io.move,
  recordSceneInteraction: io.interact,
  recordCombatDeathSave: io.death,
  setCampaignClock: io.clock,
  saveCampaignNpc: io.saveNpc,
  readCampaignScene: vi.fn(async () => null),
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
vi.mock("@/features/atlas/travel", () => ({
  travelTo: io.travel,
}));
vi.mock("@/features/campaign/missionState", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  saveMissionRuntime: io.saveMission,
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
  logSkillCheck: vi.fn(),
  logOpposedCheck: vi.fn(),
  logCoverDamage: vi.fn(),
  logDeathSave: vi.fn(),
  logMorale: vi.fn(),
}));
vi.mock("@/features/campaign/oracles", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  pendingAnswer: vi.fn(async () => null),
}));
vi.mock("@/features/campaign/pressure", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  firedClockDue: vi.fn(async () => null),
}));
vi.mock("@/lib/backend/chatInventory", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  listSceneItems: vi.fn(async () => []),
}));
vi.mock("@/features/gm/gmTurn.server", () => ({
  gmTurnFn: async ({ data }: { data: { userPrompt: string } }) => {
    // A fixed-result response must not be able to start the next action or change state.
    return (
      io.narrate(data.userPrompt) ?? {
        narration: "The guard misses.",
        proposedActions: [{ kind: "move", targetId: "h", towards: "closer" }],
        stateDeltas: [{ kind: "set_flag", flag: "bad" }],
        observations: [],
        suggestedActions: [{ label: "Take cover", skill: null }],
        question: null,
      }
    );
  },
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
    mission: NIGHT_AT_THE_OPERA,
    runtime: startMission(NIGHT_AT_THE_OPERA),
    beat: NIGHT_AT_THE_OPERA.beats[0],
    availableExits: [],
    complication: null,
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
const {
  commitAttack,
  commitDeathSave,
  commitBoardMove,
  commitReload,
  commitCheck,
  retryCombatCheckNarration,
  endPlayerTurn,
  finishCombatAction,
  narrate,
  needsOpeningScene,
  openScene,
  takeExit,
} = await import("../playOps");
const { attackOption, pendingAttackFrom } = await import("../attackPrompt");
const { previewDecoy, rollDecoy, commitDecoy } = await import("../evacuationDecoy");
const { getCampaign } = await import("@/lib/backend");
const { commitEvacuation } = await import("../evacuationCombat");
const { previewDispatch, rollDispatch, commitDispatch } = await import("../dispatchCombat");
const { commitEvidence } = await import("../evidenceCombat");
const { commitContact, stageContact } = await import("../closeContact");
const { commitManifest } = await import("../manifestCombat");
const { commitOfficeSecurityDoor, officeSecurityDoorPreview } =
  await import("../officeSecurityDoor");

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

describe("Quiet inquiry decisions", () => {
  function inquiry(...path: string[]) {
    const b = bundle();
    b.encounter = null;
    b.campaign.phase = "job";
    b.mission = generateJob(37587);
    b.runtime = path.reduce((r, to) => advance(b.mission!, r, to), startMission(b.mission));
    b.beat = getBeat(b.mission, b.runtime.currentBeatId);
    b.availableExits = availableExits(b.mission, b.runtime);
    return b;
  }
  const fight = {
    kind: "start_encounter",
    name: "Cleanup",
    enemies: [{ key: "dispatcher", name: "Wrong person", profile: "street_thug" }],
  };
  const response = (...proposedActions: unknown[]) => ({
    narration: "Ganger 2 reaches across the desk for the signed order.",
    proposedActions,
    observations: [],
    suggestedActions: [],
    stateDeltas: [],
    question: null,
  });
  const route = ["hook", "legwork", "money", "complication"];
  beforeEach(() => {
    io.narrate.mockReset();
    io.beginAdventure.mockResolvedValue({ live: bundle().encounter, lines: [] });
  });
  afterEach(() => {
    io.narrate.mockReset();
  });

  it("stops on both leads after Start the legwork, including on a fresh load", async () => {
    const hook = inquiry("hook");
    io.narrate.mockReturnValue(response({ kind: "advance_beat", to: "scene" }));
    await takeExit(hook, hook.availableExits[0]!);
    expect(io.saveMission.mock.calls.map(([, r]) => r.currentBeatId)).toEqual(["legwork"]);
    const legwork = inquiry("hook", "legwork");
    expect(legwork.availableExits.map((e) => e.label)).toEqual([
      "Work the last known location",
      "Follow who profited",
    ]);
    expect(legwork.beat?.playerBrief).toBeTruthy();
    expect(needsOpeningScene(legwork)).toBe(false);
    await openScene(legwork);
    expect(io.narrate).not.toHaveBeenCalled();
    expect(io.events.map(({ type }) => type)).toEqual(["beat_advanced"]);
  });

  it("accepts an explicit typed lead but leaves questions and unrelated actions to the GM", async () => {
    const legwork = inquiry("hook", "legwork");
    expect(inquiryExit(legwork, "I follow who profited.")).toEqual(legwork.availableExits[1]);
    expect(inquiryExit(legwork, "Follow who profited?")).toBeUndefined();
    expect(inquiryExit(legwork, "I ask about the money")).toBeUndefined();
    io.narrate.mockReturnValue(response({ kind: "advance_beat", to: "scene" }));
    await narrate(legwork, "I ask about the money");
    expect(io.saveMission).not.toHaveBeenCalled();
    expect(io.events.some(({ type }) => type === "beat_advanced")).toBe(false);
    const office = inquiry(...route, "climax");
    expect(inquiryExit(office, "Secure the evidence")?.to).toBe("evidence");
    expect(
      inquiryExit({ ...office, encounter: bundle().encounter }, "Secure the evidence"),
    ).toBeUndefined();
  });

  it("keeps the named dispatch call and office separate from the player's combat request", async () => {
    const lead = inquiry(...route.slice(0, -1));
    const call = inquiry(...route);
    const office = inquiry(...route, "climax");
    io.narrate.mockReturnValue(response(fight, { kind: "advance_beat", to: "evidence" }));
    await takeExit(lead, lead.availableExits[0]!);
    await takeExit(call, call.availableExits[0]!);
    expect(io.beginAdventure).not.toHaveBeenCalled();
    expect(call.beat?.playerBrief).toContain("Luz Varela");
    expect(call.beat?.playerBrief).not.toMatch(/signed|Odalys|signature/i);
    expect(JSON.stringify([office.availableExits, office.beat?.scene])).not.toMatch(
      /signed|Odalys|signature/i,
    );
    expect(inquiry(...route, "climax", "evidence").beat?.playerBrief).toContain("Odalys Ferrer");
    expect(needsOpeningScene(call)).toBe(false);
    expect(needsOpeningScene(office)).toBe(false);
    await openScene(office);
    expect(io.narrate).not.toHaveBeenCalled();
    expect(io.clock).not.toHaveBeenCalled();
    expect(io.saveMission.mock.calls.map(([, r]) => r.currentBeatId)).toEqual([
      "complication",
      "climax",
    ]);
    expect(io.events.map(({ type }) => type)).toEqual(["beat_advanced", "beat_advanced"]);

    await narrate(office, "I engage the cleanup crew in combat.");
    expect(io.narrate).toHaveBeenCalledOnce();
    // It waits for the player, who may still think of something better.
    expect(io.beginAdventure).not.toHaveBeenCalled();
    const held = io.events.filter(({ type }) => type === "gm_narration").at(-1)!;
    expect(readJobFight(held["data"])!.opening).toMatchObject({
      enemies: office.mission!.force!.members.map(({ key }) => ({ key })),
      sceneFacts: { label: office.beat!.scene!.label, objects: office.beat!.scene!.objects },
    });
    expect(held["summary"]).toBe(
      "Dispatch office. The first ganger and the second ganger are between you and what you came for, and they have seen you.",
    );
    expect(io.saveMission).toHaveBeenCalledTimes(2);
    expect(JSON.stringify(io.events)).not.toContain("reaches across the desk");
  });

  it("does not let opening a chosen lead or narrating a check take the next exit or start a fight", async () => {
    const legwork = inquiry("hook", "legwork");
    io.narrate.mockReturnValue(response(fight, { kind: "advance_beat", to: "complication" }));
    await takeExit(legwork, legwork.availableExits[1]!);
    await narrate(inquiry("hook", "legwork", "money"), "Check failed.", { logInput: false });
    expect(io.saveMission.mock.calls.map(([, r]) => r.currentBeatId)).toEqual(["money"]);
    expect(io.beginAdventure).not.toHaveBeenCalled();
    expect(io.events.some(({ type }) => type === "player_input")).toBe(false);
  });
});

describe("shipping turn orchestration", () => {
  it("saves the security door and Action together and refuses occupied or stale requests", async () => {
    const b = bundle();
    const job = generateJob(15);
    const live = b.encounter!;
    live.layout = extractionRendezvousOptions(job, "test", job.offer!.placeKey!).work.scene.layout;
    live.origin = { version: 1, missionId: job.id };
    const arena = live.layout.arena;
    const door = officeSecurityDoor(arena)!;
    const environment = arena.environment!;
    const connector = environment.interior!.connections.find(({ zoneId }) => zoneId === door.id)!;
    const room = (id: string) => environment.zones.find((zone) => zone.id === id)!.rect;
    const approaches = doorwayApproaches(door.rect, room(connector.from), room(connector.to));
    const doorway = approaches.find((p) => rectContains(door.rect, p))!;
    const beside = approaches.find((p) => rectContains(room("service"), p))!;
    const guard = approaches.find(
      (p) => !rectContains(door.rect, p) && !rectContains(room("service"), p),
    )!;
    live.data["p"]!.position = beside;
    live.data["h"]!.position = guard;
    live.state.combatants["c"] = {
      ...live.state.combatants["h"]!,
      id: "c",
      name: job.extraction!.contact,
      side: "neutral",
    };
    const contact = { ...live.data["h"]!, key: EXTRACTION_CONTACT, position: doorway };
    live.data["c"] = contact;

    expect(officeSecurityDoorPreview(b)?.refusal).toBe("Someone is in the doorway.");
    await expect(commitOfficeSecurityDoor(b, live.version, "close")).rejects.toThrow(
      "Someone is in the doorway.",
    );
    contact.position = environment.extraction!.exits.find(
      ({ label }) => label === "Service exit",
    )!.squares[0]!;
    await expect(commitOfficeSecurityDoor(b, live.version + 1, "close")).rejects.toThrow();
    expect(io.save).not.toHaveBeenCalled();

    expect(officeSecurityDoorPreview(b)?.subjects[0]?.exposure).toEqual({ before: 1, after: 0 });
    await commitOfficeSecurityDoor(b, live.version, "close");
    expect(io.save).toHaveBeenCalledOnce();
    b.encounter = io.latest as LiveEncounter;
    expect(b.encounter.data["p"]).toMatchObject({
      officeSecurityDoorClosed: true,
      turn: { round: 1, actionUsed: true, metresMoved: 0 },
    });
    expect(io.npc).not.toHaveBeenCalled();
    expect(officeSecurityDoorPreview(b)?.refusal).toMatch(/Action spent/);
    b.encounter.state.round++;
    await commitOfficeSecurityDoor(b, b.encounter.version, "open");
    const opened = io.latest as LiveEncounter;
    expect(opened.data["p"]!.officeSecurityDoorClosed).toBeUndefined();
    expect(opened.data["p"]!.turn).toMatchObject({ round: 2, actionUsed: true, metresMoved: 0 });
    expect(io.save).toHaveBeenCalledTimes(2);
  });

  it.each([true, false])(
    "skips automatic narration in extraction Aftermath (escaped: %s)",
    (escaped) => {
      const mission = generateJob(15);
      const runtime = resolveSiteCombat(
        mission,
        advance(mission, startMission(mission), "climax"),
        escaped,
      );
      const b = bundle();
      expect(
        needsOpeningScene({
          ...b,
          campaign: { ...b.campaign, phase: "aftermath" },
          encounter: null,
          mission,
          runtime,
          beat: getBeat(mission, runtime.currentBeatId),
        }),
      ).toBe(false);
    },
  );

  it("still opens a fresh narrated beat in an active job", () => {
    const mission = generateJob(51);
    const b = bundle();
    const runtime = advance(mission, startMission(mission), "hook");
    expect(
      needsOpeningScene({
        ...b,
        campaign: { ...b.campaign, phase: "job" },
        encounter: null,
        mission,
        runtime,
        beat: getBeat(mission, runtime.currentBeatId),
      }),
    ).toBe(true);
  });

  it("grounds the battlefield playtest in the live arena and offers its trained skill", async () => {
    const b = bundle();
    b.mission = BATTLEFIELD_PLAYTEST;
    b.beat = getBeat(b.mission, b.mission.startBeatId);
    b.runtime = startMission(b.mission);
    b.encounter!.arena = "alley";
    b.character.stats = { int: 5 } as PlayBundle["character"]["stats"];
    b.character.skills = [
      { skill_id: "tactics", level: 2, specialization: null },
    ] as PlayBundle["character"]["skills"];
    b.events = [
      { type: "gm_narration", summary: "Lucy remains in the pod." },
      { type: "encounter_started", summary: "Battlefield test — initiative established." },
    ] as PlayBundle["events"];
    b.npcs = [{ name: "Lucy Rhinemeyer", npc_id: "lucy" }] as PlayBundle["npcs"];
    io.narrate.mockReturnValueOnce({
      narration: "You weigh how the guard will react if you back away.",
      proposedActions: [
        { kind: "skill_check", skillId: "tactics", dv: 13, intent: "Read the guard's next move" },
      ],
      stateDeltas: [],
      observations: [],
      suggestedActions: [],
      question: null,
    });

    await narrate(b, "Use Tactics to assess how the guard would respond if I backed away.");

    const prompt = io.narrate.mock.calls[0]?.[0];
    expect(prompt).toContain("Live battlefield: a service alley");
    expect(prompt).toContain("Cover sections that can block shots: a dumpster, a stack of pallets");
    expect(prompt).toContain("Targets in the fight: Guard");
    expect(prompt).toContain("Tactics [tactics] +7");
    expect(prompt).toContain("Battlefield test — initiative established.");
    expect(prompt).not.toMatch(/Lucy|Night at the Opera/);
    expect(io.events.find((event) => event["type"] === "check_prompt")).toMatchObject({
      data: { skillId: "tactics" },
    });
  });

  it("uses live cover rather than a Job search to narrate a playtest Perception result", async () => {
    const b = bundle();
    b.mission = BATTLEFIELD_PLAYTEST;
    b.beat = getBeat(b.mission, b.mission.startBeatId);
    b.runtime = startMission(b.mission);
    b.truthsAvailable = true;
    b.discoveredTruths = [];
    b.encounter!.arena = "alley";
    const pallets = arenaFor("alley").cover!.find((piece) => piece.id === "pallets")!;
    b.encounter!.cover = { dumpster: 1, pallets: coverMaxHp(pallets) };

    await commitCheck(
      b,
      {
        eventId: "prompt",
        skillId: "perception",
        skillName: "Perception",
        intent: "Look for nearby cover",
        dv: 13,
      } as never,
      {
        kind: "dv",
        luckSpent: 0,
        result: { success: true, total: 20, formula: "20 vs 13", critical: "success" },
      } as never,
    );

    const prompt = io.narrate.mock.calls[0]?.[0];
    expect(prompt).toContain("Cover sections that can block shots: a dumpster\n");
    expect(prompt).toContain("Destroyed sections that no longer block shots: a stack of pallets");
    expect(prompt).toContain("Outcome: SUCCESS by 7");
    expect(prompt).not.toContain("NOTHING here to find");
  });

  it("returns ideas without committing a turn even when the GM proposes changes", async () => {
    const result = await narrate(bundle(), "What could I do here?", {
      optionsRequested: ["Talk to the guard"],
    });
    expect(result).toEqual([{ label: "Take cover", skill: null }]);
    expect(io.narrate).toHaveBeenCalledOnce();
    expect(io.events).toEqual([]);
    expect(io.save).not.toHaveBeenCalled();
    expect(io.clock).not.toHaveBeenCalled();
  });

  it("ignores repeated ideas and paraphrased lead-ins to the scheduled exit", () => {
    const existing = ["Work the leads after the show", "Record the show and crowd"];
    expect(
      distinctSuggestions(
        [
          { label: "Watch the performance through and work leads after the show", skill: null },
          { label: "Record the show and the crowd.", skill: null },
          { label: "Ask the host about the program", skill: "conversation" },
          { label: "Ask the host about the program", skill: null },
        ],
        existing,
      ),
    ).toEqual([{ label: "Ask the host about the program", skill: "conversation" }]);
  });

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
  it("shoots without handing over or asking the GM for the next action", async () => {
    await shoot(bundle());
    expect(io.npc).not.toHaveBeenCalled();
    expect(io.narrate).not.toHaveBeenCalled();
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
    expect(io.narrate).not.toHaveBeenCalled();
    expect(io.events.some((e) => e["type"] === "combat_exchange")).toBe(true);
  });
  it("saves one typed leg under the request ID even if the GM proposes two", async () => {
    const b = bundle();
    const requestId = crypto.randomUUID();
    io.narrate.mockReturnValueOnce({
      narration: "You close on the guard.",
      proposedActions: [
        { kind: "move", targetId: "h", towards: "closer", intent: "close in" },
        { kind: "move", targetId: "h", towards: "away", intent: "retreat" },
      ],
      stateDeltas: [],
      observations: [],
      suggestedActions: [],
      question: null,
    });
    await narrate(b, "Move toward the guard", { requestId });
    expect(io.move).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        move: {
          commandId: requestId,
          event: expect.objectContaining({
            type: "move",
            data: expect.objectContaining({ targetId: "h", towards: "closer" }),
          }),
        },
      }),
    );
  });

  it.each([true, false])(
    "replays a typed Move without new narration or movement (current: %s)",
    async (current) => {
      const b = bundle();
      const requestId = crypto.randomUUID();
      b.encounter!.version = 2;
      b.encounter!.data["p"]!.turn = {
        round: b.encounter!.state.round,
        actionUsed: true,
        metresMoved: 16,
        shotsThisRound: 0,
        shotWeaponId: null,
      };
      b.events = [
        {
          id: requestId,
          campaign_id: b.campaign.id,
          beat_id: b.beat?.id ?? null,
          type: "move",
          seq: 1,
          created_at: "2026-12-11T00:00:00Z",
          summary: "Red moves.",
          roll: null,
          data: { encounterId: b.encounter!.id, finalVersion: current ? 2 : 1 },
        },
      ];
      await narrate(b, "Move toward the guard", { requestId });
      expect(io.move).not.toHaveBeenCalled();
      expect(io.npc).toHaveBeenCalledTimes(current ? 1 : 0);
      expect(io.narrate).not.toHaveBeenCalled();
      expect(io.events.map((event) => event["type"])).toEqual(
        current ? ["turn_ended", "combat_exchange"] : [],
      );
    },
  );

  it("spends one Action on a signal, rejects a stale result and never hands off twice", async () => {
    const b = bundle();
    const mission = lastCallMission(LAST_CALL_SITES[0]);
    const scene = composeEvacuation("test", "north_heywood", LAST_CALL_SITES[0]);
    b.mission = mission;
    b.beat = mission.beats[0]!;
    const live = b.encounter!;
    live.layout = scene.layout;
    live.sceneContext = scene.context!;
    live.origin = { version: 1, missionId: mission.id };
    live.state.requiresExtraction = true;
    const player = live.data["p"]!;
    player.position = scene.layout.arena.playerStart;
    live.data["h"]!.position = scene.actors[0]!.position;
    await expect(commitEvacuation(b, "split", "bad")).rejects.toThrow(/Reach/);
    await expect(commitEvacuation(b, "depart", "bad")).rejects.toThrow(/pickup/);
    expect(io.interact).not.toHaveBeenCalled();
    const receipt = { id: "signal", summary: "Stage door." };
    io.interact.mockResolvedValueOnce({ current: true, receipt, line: receipt.summary });
    expect(await commitEvacuation(b, "secondary", "signal")).toEqual(receipt);
    expect(io.interact).toHaveBeenCalledWith(
      expect.objectContaining({
        version: 0,
        command: "secondary",
        commandId: "signal",
        turn: expect.objectContaining({ actionUsed: true, metresMoved: 0 }),
      }),
    );
    expect(player.evacuationSignal).toBeUndefined();
    expect(getCampaign).not.toHaveBeenCalled();
    player.turn = {
      round: 1,
      actionUsed: false,
      shotsThisRound: 0,
      shotWeaponId: null,
      metresMoved: 16,
    };
    io.interact.mockResolvedValueOnce({ current: false, receipt });
    expect(await commitEvacuation(b, "secondary", "signal")).toEqual(receipt);
    io.interact.mockResolvedValueOnce(null);
    await expect(commitEvacuation(b, "primary", "competing")).rejects.toThrow(/fight moved on/);
    expect(io.npc).not.toHaveBeenCalled();
    player.position = scene.context!.evacuation!.controls[0]!;
    io.interact.mockResolvedValueOnce({ current: true, receipt: {}, line: "Split routes." });
    await commitEvacuation(b, "split", "split");
    expect(getCampaign).toHaveBeenCalledOnce();
    expect(io.npc).toHaveBeenCalledOnce();
    expect(io.npc).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          p: expect.objectContaining({ evacuationSignal: "split" }),
        }),
      }),
    );
    player.turn.actionUsed = true;
    await expect(commitEvacuation(b, "primary", "bad")).rejects.toThrow(/Action spent/);
    player.position = scene.context!.evacuation!.exits[0]!.squares[0]!;
    await commitEvacuation(b, "depart", "free");
    expect(io.latest).toMatchObject({ state: { status: "resolved" } });
  });

  function relayFight() {
    const b = bundle();
    const mission = lastCallMission(LAST_CALL_SITES[0]);
    const scene = composeEvacuation("broadcast", "north_heywood", LAST_CALL_SITES[0]);
    b.mission = mission;
    b.beat = mission.beats[0]!;
    b.character.stats = { cool: 6, tech: 7, luck: 5 } as PlayBundle["character"]["stats"];
    const live = b.encounter!;
    live.layout = scene.layout;
    live.sceneContext = scene.context!;
    live.origin = { version: 1, missionId: mission.id };
    live.state.requiresExtraction = true;
    const player = live.data["p"]!;
    const enforcer = live.data["h"]!;
    enforcer.key = "raider_one";
    enforcer.position = scene.actors[0]!.position;
    enforcer.intercept = { source: "lookout", target: "primary", phase: "warned" };
    player.position = scene.context!.evacuation!.controls[0]!;
    player.evacuationSignal = "primary";
    return { b, live, player, enforcer };
  }
  it("only walks out after the last rescue and hostile departure, saving the actual pickup once", async () => {
    const { b, live, player } = relayFight();
    const layout = live.sceneContext!.evacuation!;
    const start = player.position;
    const leave = () => commitEvacuation(b, "walk-out", "clear");
    const guard = live.state.combatants["h"]!;
    guard.defeated = true;
    await expect(leave()).rejects.toThrow(/clear/);
    for (const person of LAST_CALL_CREW) {
      live.state.order.push(person.id);
      live.state.combatants[person.id] = {
        ...guard,
        id: person.id,
        side: "neutral",
        name: person.name,
      };
      live.data[person.id] = {
        ...player,
        key: person.id,
        position: layout.exits[0]!.squares[0]!,
        safeRound: 1,
        exitReason: "withdrawn",
      };
    }
    guard.defeated = false;
    await expect(leave()).rejects.toThrow(/clear/);
    guard.defeated = true;
    live.state.activeIndex = 1;
    await expect(leave()).rejects.toThrow(/clear/);
    live.state.activeIndex = 0;
    live.state.combatants["p"]!.hp = 0;
    await expect(leave()).rejects.toThrow(/clear/);
    live.state.combatants["p"]!.hp = 30;
    expect(io.save).not.toHaveBeenCalled();
    io.save.mockRejectedValueOnce(new Error("save rejected"));
    await expect(leave()).rejects.toThrow(/save rejected/);
    expect(live.state.status).toBe("active");
    expect(player.position).toEqual(start);
    await leave();
    const saved = io.latest as LiveEncounter;
    expect(saved.state.status).toBe("resolved");
    expect(saved.state.round).toBe(live.state.round);
    expect(saved.data["p"]!.position).not.toEqual(start);
    const reloaded = JSON.parse(JSON.stringify(saved)) as LiveEncounter;
    b.encounter = reloaded;
    await expect(leave()).rejects.toThrow(/clear/);
    expect(io.save).toHaveBeenCalledTimes(2); // rejected write, then one successful close
    expect(rescueResult(layout, reloaded.state, reloaded.data)).toMatchObject({
      outcome: "escaped",
      leftVia: expect.any(String),
    });
    expect(io.npc).not.toHaveBeenCalled();
  });

  const plan = { skillId: "acting", target: "secondary" } as const;

  it.each([true, false])(
    "resolves the promised decoy once with its original die and Luck, success %s",
    async (success) => {
      const { b, player, enforcer } = relayFight();
      player.turn = {
        round: 1,
        actionUsed: false,
        shotsThisRound: 0,
        shotWeaponId: null,
        metresMoved: 16,
      };
      const preview = previewDecoy(b, plan, 2)!;
      expect(preview.refusal).toBeNull();
      expect(preview.check).toMatchObject({ base: 8, against: 13 });
      expect(previewDecoy(b, { ...plan, skillId: "basic_tech" }, 0)?.check?.base).toBe(7);
      const rng = vi.fn(() => (success ? 0.65 : 0.25));
      const request = rollDecoy(b, 0, plan, 2, rng);
      expect(request.payload.roll).toMatchObject({ success, modifier: preview.check!.base });
      expect(request.payload).toMatchObject({
        command: "decoy",
        luckSpent: 2,
        expectedLuck: 5,
        target: "secondary",
        turn: { actionUsed: true, metresMoved: 16 },
      });
      const receipt = { id: request.payload.commandId };
      io.interact
        .mockRejectedValueOnce(new Error("interrupted"))
        .mockResolvedValueOnce({ current: true, receipt, line: "Broadcast." })
        .mockResolvedValueOnce({ current: false, receipt });
      await expect(commitDecoy(request)).rejects.toThrow("interrupted");
      expect(io.npc).not.toHaveBeenCalled();
      expect(await commitDecoy(request)).toEqual(receipt);
      expect(await commitDecoy(request)).toEqual(receipt);
      expect(io.interact.mock.calls.map(([payload]) => payload)).toEqual(
        Array(3).fill(request.payload),
      );
      expect(rng).toHaveBeenCalledOnce();
      expect(player.evacuationDecoy).toBeUndefined();
      expect(io.npc).toHaveBeenCalledOnce();
      expect(io.npc).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            p: expect.objectContaining({
              evacuationSignal: "primary",
              evacuationDecoy: { target: "secondary", success },
            }),
            h: expect.objectContaining({
              intercept: success
                ? { source: "decoy", target: "secondary", phase: "warned" }
                : enforcer.intercept,
            }),
          }),
        }),
      );
    },
  );

  it("refuses a stale preview, missing enforcer, missed relay, spent action and second attempt before rolling", () => {
    const { b, live, player } = relayFight();
    const rng = vi.fn(() => 0.9);
    const roll = () => rollDecoy(b, 0, plan, 0, rng);
    expect(() => rollDecoy(b, -1, plan, 0, rng)).toThrow(/fight moved on/);
    live.state.combatants["h"]!.defeated = true;
    expect(roll).toThrow(/out of the fight/);
    live.state.combatants["h"]!.defeated = false;
    const relay = player.position;
    player.position = live.layout!.arena.playerStart;
    expect(roll).toThrow(/Reach/);
    player.position = relay;
    player.turn = {
      round: 1,
      actionUsed: true,
      shotsThisRound: 0,
      shotWeaponId: null,
      metresMoved: 0,
    };
    expect(roll).toThrow(/Action spent/);
    player.turn.actionUsed = false;
    player.evacuationDecoy = { target: "primary", success: false };
    expect(roll).toThrow(/know the trick/);
    expect(rng).not.toHaveBeenCalled();
    expect(io.interact).not.toHaveBeenCalled();
  });

  it("leaves Move available after a false call and rejects a competing command", async () => {
    const { b } = relayFight();
    const request = rollDecoy(b, 0, plan, 0, () => 0.65);
    expect(request.payload.turn).toMatchObject({ actionUsed: true, metresMoved: 0 });
    io.interact
      .mockResolvedValueOnce({ current: true, receipt: {}, line: "Broadcast." })
      .mockResolvedValueOnce(null);
    await commitDecoy(request);
    await expect(commitDecoy(request)).rejects.toThrow(/fight moved on/);
    expect(io.npc).not.toHaveBeenCalled();
  });

  function dispatchFight() {
    const b = bundle();
    const mission = generateJob(37587);
    const beat = getBeat(mission, "climax");
    const scene = composeAdventureScene({
      identity: "dispatch",
      locationKey: "reclamation_zone",
      name: "Inquiry",
      facts: beat.scene,
      enemies: mission.force!.members.map(({ key, name, profile }) => ({
        key,
        name,
        profile: profile.key,
      })),
    })!;
    const layout = bindEvidence(scene.layout.arena, scene.context!);
    b.mission = mission;
    b.beat = beat;
    const live = b.encounter!;
    live.sceneContext = { ...scene.context!, evidence: layout };
    live.origin = { version: 1, missionId: mission.id };
    live.layout = scene.layout;
    live.data["p"]!.position = layout.pickup[0]!;
    live.data["h"]!.position = scene.actors[0]!.position;
    return { b, live, layout, runner: live.data["p"]! };
  }

  function switchFight() {
    const setup = dispatchFight();
    const { b, live, layout, runner } = setup;
    b.character.stats = {
      cool: 6,
      int: 7,
      tech: 7,
      dex: 6,
      emp: 5,
      luck: 5,
    } as PlayBundle["character"]["stats"];
    live.state.combatants["w"] = {
      ...live.state.combatants["h"]!,
      id: "w",
      name: "Luz",
      side: "neutral",
    };
    live.state.order.push("w");
    live.data["w"] = { ...live.data["h"]!, key: "dispatcher", position: layout.pickup[1]! };
    live.data["h"]!.position = runner.position;
    return setup;
  }
  const pass = { move: "handoff", exit: "staff" } as const;

  it("rejects the published Basic Tech tie and previews the exact Luck needed", () => {
    const { b } = switchFight();
    b.character.stats!.tech = 5;
    b.character.skills = [
      { skill_id: "basic_tech", level: 3 },
    ] as PlayBundle["character"]["skills"];
    const page = { move: "intercom", exit: "reception" } as const;
    expect(previewDispatch(b, page, 0)?.check).toMatchObject({ base: 8, against: 13, percent: 50 });
    expect(rollDispatch(b, 0, page, 0, () => 0.45).payload.roll).toMatchObject({
      total: 13,
      success: false,
      formula: expect.stringContaining("must beat the DV"),
    });
    expect(previewDispatch(b, page, 1)?.check).toMatchObject({ base: 9, against: 13, percent: 60 });
    expect(rollDispatch(b, 0, page, 1, () => 0.45).payload.roll).toMatchObject({
      total: 14,
      success: true,
    });
    expect(io.interact).not.toHaveBeenCalled();
  });

  it.each(DISPATCH_MOVES)(
    "previews the exact Skill, odds modifier and Luck rolled for %s",
    (move) => {
      const { b, runner, layout, live } = switchFight();
      if (move === "chime") {
        expect(previewDispatch(b, { move }, 2)?.refusal).toMatch(/door controls/);
        runner.position = layout.controls[0]!;
      }
      const target = live.state.combatants["h"]!;
      if (move === "rift") {
        expect(previewDispatch(b, { move, guard: target.name }, 2)?.refusal).toMatch(/partner/);
        live.state.combatants["other"] = { ...target, id: "other", name: "Partner" };
        live.data["other"] = { ...live.data["h"]!, position: layout.controls[0]! };
        live.state.order.push("other");
      }
      const step = needsDispatchExit(move) ? { move, exit: "reception" as const } : { move };
      if (needsListener(move))
        expect(previewDispatch(b, step, 2)?.refusal).toMatch(/Choose one guard/);
      const plan = needsListener(move) ? { ...step, guard: target.name } : step;
      const check = previewDispatch(b, plan, 2)!;
      expect(check.refusal).toBeNull();
      const { payload } = rollDispatch(b, 0, plan, 2, () => 0.55);
      if (needsListener(move)) expect(payload.observers).toEqual([target.id]);
      expect(payload.skillId).toBe(dispatchCheck(move).skillId);
      expect(payload.roll).toMatchObject({ modifier: check.check!.base, dv: check.check!.against });
      expect(payload.turn).toMatchObject({ actionUsed: true, metresMoved: 0 });
      expect(payload.luckSpent).toBe(2);
      expect(payload.expectedLuck).toBe(5);
    },
  );

  it.each([true, false])(
    "retries one agreed exchange, its witnesses and one handover when success is %s",
    async (success) => {
      const { b, runner } = switchFight();
      runner.turn = {
        round: 1,
        actionUsed: false,
        shotsThisRound: 0,
        shotWeaponId: null,
        metresMoved: 16,
      };
      const rng = vi.fn(() => (success ? 0.55 : 0.01));
      const request = rollDispatch(b, 0, pass, 1, rng);
      expect(request.payload.roll.success).toBe(success);
      const receipt = { id: request.payload.commandId };
      io.interact
        .mockRejectedValueOnce(new Error("interrupted"))
        .mockResolvedValueOnce({ current: true, receipt, line: "Switch." })
        .mockResolvedValueOnce({ current: false, receipt });
      await expect(commitDispatch(request)).rejects.toThrow("interrupted");
      expect(io.npc).not.toHaveBeenCalled();
      expect(await commitDispatch(request)).toEqual(receipt);
      expect(await commitDispatch(request)).toEqual(receipt);
      expect(io.interact.mock.calls.map(([p]) => p)).toEqual(Array(3).fill(request.payload));
      expect(io.npc).toHaveBeenCalledOnce();
      expect(rng).toHaveBeenCalledTimes(success ? 1 : 2);
      expect(runner.dispatch).toBeUndefined();
      const saved = io.npc.mock.calls[0]![0].data.p;
      expect(saved.turn).toMatchObject({ actionUsed: true, metresMoved: 16 });
      expect(saved.dispatch).toEqual({
        handoff: {
          at: runner.position,
          exit: "staff",
          observers: request.payload.observers,
          success,
          round: 1,
        },
      });
    },
  );
  it("refuses stale previews, bad locations, missing couriers, second tries and a spent Action without dice", () => {
    const { b, live, runner } = switchFight();
    const rng = vi.fn(() => 0.5);
    const roll = () => rollDispatch(b, 0, pass, 0, rng);
    expect(() => rollDispatch(b, -1, pass, 0, rng)).toThrow(/fight moved on/);
    const desk = runner.position;
    runner.position = live.layout!.arena.playerStart;
    expect(roll).toThrow(/Reach/);
    runner.position = desk;
    live.state.combatants["w"]!.defeated = true;
    expect(roll).toThrow(/gone/);
    live.state.combatants["w"]!.defeated = false;
    runner.turn = {
      round: 1,
      actionUsed: true,
      shotsThisRound: 0,
      shotWeaponId: null,
      metresMoved: 0,
    };
    expect(roll).toThrow(/Action spent/);
    runner.turn.actionUsed = false;
    runner.dispatch = {
      handoff: { round: 1, success: false, at: desk, observers: [], exit: "staff" },
    };
    expect(roll).toThrow(/Already tried/);
    expect(rng).not.toHaveBeenCalled();
    expect(io.interact).not.toHaveBeenCalled();
  });
  it("cannot duplicate a carried original or leave ahead of the courier, then can meet outside via the other exit", async () => {
    const { b, runner, layout } = switchFight();
    runner.dispatch = {
      handoff: { round: 1, success: true, at: runner.position, observers: [], exit: "staff" },
    };
    await expect(commitEvidence(b, "secure", "again")).rejects.toThrow(/dispatcher has/);
    runner.position = layout.exits[0]!.squares[0]!;
    await expect(commitEvidence(b, "escape", "early")).rejects.toThrow(/Wait for/);
    runner.dispatch.escaped = { exit: "staff", round: 1 };
    await commitEvidence(b, "escape", "leave");
    expect((io.latest as LiveEncounter).state.status).toBe("resolved");
    expect(io.interact).not.toHaveBeenCalled();
  });

  it("charges only the Action at the desk, and retains the original result on a delayed retry", async () => {
    const { b, runner } = dispatchFight();
    const receipt = { id: "pick", summary: "File secured." };
    io.interact.mockResolvedValueOnce({ current: true, receipt, line: receipt.summary });
    expect(await commitEvidence(b, "secure", "pick")).toEqual(receipt);
    expect(io.interact).toHaveBeenCalledWith(
      expect.objectContaining({
        commandId: "pick",
        command: "secure",
        version: 0,
        turn: expect.objectContaining({ actionUsed: true, metresMoved: 0 }),
      }),
    );
    expect(io.npc).not.toHaveBeenCalled();
    expect(runner.evidenceTakenRound).toBeUndefined();
    runner.turn = {
      round: 1,
      actionUsed: false,
      shotsThisRound: 0,
      shotWeaponId: null,
      metresMoved: 16,
    };
    io.interact.mockResolvedValueOnce({ current: false, receipt });
    expect(await commitEvidence(b, "secure", "old")).toEqual(receipt);
    expect(io.npc).not.toHaveBeenCalled();
    io.interact.mockResolvedValueOnce(null);
    await expect(commitEvidence(b, "secure", "stale")).rejects.toThrow(/fight moved on/);
    expect(io.npc).not.toHaveBeenCalled();
  });

  it("warns about a final step only if it also consumes the last choice", () => {
    const { live, layout, runner } = dispatchFight();
    const there = capability();
    there.turn.metresMoved = 13;
    const from = runner.position;
    const route = {
      ok: true as const,
      position: from,
      path: [from],
      moved: 2,
      cost: { metres: 2, action: false, shots: 0 },
      left: 0,
      canReturn: false,
    };
    expect(moveEndsTurn(live, there, route)).toBe(false); // Action ready
    Object.assign(there.turn, {
      actionUsed: true,
      shotsThisRound: 1,
      shotWeaponId: "heavy_pistol",
    });
    expect(moveEndsTurn(live, there, route)).toBe(false); // second attack
    there.turn.shotsThisRound = 2;
    expect(moveEndsTurn(live, there, route)).toBe(true); // lone half square
    runner.evidenceTakenRound = 1;
    expect(moveEndsTurn(live, there, { ...route, position: layout.exits[0]!.squares[0]! })).toBe(
      false,
    );
    expect(there.turn.metresMoved).toBe(13);
  });

  it("hands over once on spent Move, but leaves a free escape decision at the exit", async () => {
    const { b, live, layout, runner } = dispatchFight();
    runner.turn = {
      round: 1,
      actionUsed: false,
      shotsThisRound: 0,
      shotWeaponId: null,
      metresMoved: 16,
    };
    io.interact.mockResolvedValueOnce({
      current: true,
      receipt: { id: "pick" },
      line: "File secured.",
    });
    await commitEvidence(b, "secure", "pick");
    expect(io.npc).toHaveBeenCalledOnce();
    expect(io.npc.mock.calls[0]![0].data.p).toMatchObject({
      evidenceTakenRound: 1,
      turn: { metresMoved: 16, actionUsed: true },
    });
    runner.evidenceTakenRound = 1;
    runner.position = layout.exits[1]!.squares[0]!;
    runner.turn.actionUsed = true;
    await finishCombatAction(b, live, "climax");
    expect(io.npc).toHaveBeenCalledOnce();
    await commitEvidence(b, "escape", "leave");
    expect((io.latest as LiveEncounter).state.status).toBe("resolved");
    expect(io.interact).toHaveBeenCalledOnce();
  });

  it("checks door range, occupancy and version before sending the interaction", async () => {
    const { b, live, layout, runner } = dispatchFight();
    runner.position = layout.controls[0]!;
    live.data["h"]!.position = layout.threshold[0]!;
    await expect(commitOfficeSecurityDoor(b, 0, "close")).rejects.toThrow(/doorway/);
    live.data["h"]!.position = layout.exits[0]!.squares[0]!;
    await expect(commitOfficeSecurityDoor(b, 1, "close")).rejects.toThrow(/fight moved on/);
    expect(io.interact).not.toHaveBeenCalled();
    expect(officeSecurityDoorPreview(b)?.subjects[0]?.routes.map((r) => r.label)).toEqual([
      "Transfer desk",
      "Reception",
      "Staff entrance",
    ]);
    io.interact.mockResolvedValueOnce({ current: true, receipt: {}, line: "Door closed." });
    await commitOfficeSecurityDoor(b, 0, "close");
    expect(io.interact).toHaveBeenCalledWith(
      expect.objectContaining({ command: "close", version: 0 }),
    );
    expect(io.save).not.toHaveBeenCalled();
  });

  it("clears the manifest approach by Shove but requires another Action to take it", async () => {
    const b = bundle();
    const scene = composeWarehouseManifest("pickup-turn", "north_heywood", 0);
    const live = b.encounter!;
    live.layout = scene.layout;
    live.origin = { version: 1, missionId: "warehouse_manifest" };
    live.state.requiresExtraction = true;
    live.data["p"]!.position = { x: 11, y: 5 };
    live.data["p"]!.turn = { ...EMPTY_TURN_ECONOMY, round: 1, metresMoved: 4 };
    Object.assign(live.data["h"]!, { position: { x: 13, y: 5 }, dex: 3, attackSkill: 2 });
    const { saved, data } = stageContact(
      live,
      { kind: "shove", targetId: "h", to: { x: 13, y: 7 } },
      { dex: 8, brawling: 10, cool: 8, persuasion: 10 },
      "65aa3897-f504-45aa-b021-ab24c9827729",
      123,
    );
    expect(data.success).toBe(true);
    expect(saved.data["p"]!.turn).toMatchObject({ actionUsed: true, metresMoved: 4 });
    expect(saved.data["h"]!.position).toEqual({ x: 13, y: 7 });
    b.encounter = saved;
    await commitBoardMove(b, { x: 13, y: 5 }, "to-rack");
    b.encounter = { ...saved, ...(io.latest as Partial<LiveEncounter>) };
    expect(b.encounter.data["p"]!.turn).toMatchObject({ actionUsed: true, metresMoved: 6 });
    await expect(commitManifest(b, "pickup")).rejects.toThrow(/Action/);
    expect(io.save).not.toHaveBeenCalled();
    b.encounter.state = { ...saved.state, round: 2 };
    await commitManifest(b, "pickup");
    expect((io.latest as LiveEncounter).data["p"]!.manifestTakenRound).toBe(2);
  });
  it.each([10, 16])(
    "hands over after pickup only if movement is exhausted (%i m used)",
    async (metresMoved) => {
      const b = bundle();
      const scene = composeWarehouseManifest("pickup-turn", "north_heywood", 0);
      const live = b.encounter!;
      const pickup = scene.layout.arena.environment!.manifest!.pickup[0]!;
      live.layout = scene.layout;
      live.origin = { version: 1, missionId: "warehouse_manifest" };
      live.state.round = 2;
      live.state.requiresExtraction = true;
      live.data["p"]!.position = pickup;
      live.data["p"]!.turn = {
        round: 2,
        actionUsed: false,
        metresMoved,
        shotsThisRound: 0,
        shotWeaponId: null,
      };

      await commitManifest(b, "pickup");

      if (metresMoved === 16) {
        expect(io.npc).toHaveBeenCalledOnce();
        expect(io.npc.mock.calls[0]?.[0].data.p).toMatchObject({
          manifestTakenRound: 2,
          turn: { actionUsed: true, metresMoved },
        });
        return;
      }
      expect(io.npc).not.toHaveBeenCalled();
      expect(io.save).toHaveBeenCalledOnce();
      const saved = io.latest as LiveEncounter;
      expect(saved.state).toMatchObject({ round: 2, activeIndex: 0, status: "active" });
      expect(saved.data["p"]).toMatchObject({
        position: pickup,
        manifestTakenRound: 2,
        turn: { round: 2, actionUsed: true, metresMoved: 10 },
      });

      await endPlayerTurn({ ...b, encounter: saved });
      expect(io.npc).toHaveBeenCalledExactlyOnceWith(saved);
    },
  );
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
  it("aligns a loose roster only on legal confirmation and preserves the command on replay", async () => {
    const b = bundle();
    const live = b.encounter!;
    live.arena = "alley";
    live.loosePositionVersion = live.version;
    live.data["p"]!.position = { x: 7, y: 3 };
    Object.assign(live.data["h"]!, { position: { x: 5, y: 3 }, dex: 6, attackSkill: 3 });
    const command = {
      bundle: b,
      choice: { targetId: "h", kind: "shove" as const, to: { x: 5, y: 1 } },
      commandId: "a0000001-3112-4235-b000-000000000001",
      submittedAt: 100,
    };
    await expect(
      commitContact({ ...command, choice: { ...command.choice, to: { x: 7, y: 3 } } }),
    ).rejects.toThrow(/landing/);
    expect(io.save).not.toHaveBeenCalled();
    io.save.mockRejectedValueOnce(new EncounterChangedError());
    io.receipt.mockResolvedValueOnce(false);
    await expect(commitContact(command)).rejects.toBeInstanceOf(EncounterChangedError);
    expect(io.contact).not.toHaveBeenCalled();
    io.contact.mockRejectedValueOnce(new Error("timeout"));
    await expect(commitContact(command)).rejects.toThrow("timeout");
    expect(io.save.mock.lastCall![0]).toBe(live);
    expect(live.data["p"]!.turn).toBeUndefined();
    expect(live.data["h"]!.position).toEqual({ x: 5, y: 3 });
    expect(io.contact.mock.calls[0]![0]).toMatchObject({ version: 1 });
    io.save.mockRejectedValueOnce(new EncounterChangedError());
    io.receipt.mockResolvedValueOnce(true);
    io.contact.mockResolvedValueOnce({ current: false, receipt: "saved" });
    expect(await commitContact(command)).toBe("saved");
    expect(io.contact.mock.calls[1]).toEqual(io.contact.mock.calls[0]);
    expect(io.npc).not.toHaveBeenCalled();
  });
  it("keeps armor stops distinct from misses, injury, other targets and earlier fights in the closing Journal", async () => {
    const b = bundle();
    b.encounter = null;
    b.campaign.phase = "job";
    b.mission = BATTLEFIELD_PLAYTEST;
    b.beat = BATTLEFIELD_PLAYTEST.beats[0]!;
    const hit = {
      attacker: "Brawler",
      target: "Red",
      player_target: true,
      encounterId: "now",
      hit: true,
      through_armor: 0,
      hp_before: 40,
      hp_after: 40,
    };
    b.events = [
      { type: "attack", data: { ...hit, encounterId: "old" } },
      { type: "attack", data: { ...hit, damage: 6 } },
      { type: "encounter_started", data: { encounterId: "now" } },
      { type: "attack", data: { ...hit, damage: 5 } },
      { type: "attack", data: { ...hit, hit: false } },
      { type: "attack", data: { ...hit, player_target: false } },
      { type: "attack", data: { ...hit, critical_injury: true, hp_after: 35 } },
      { type: "attack", data: { ...hit, through_armor: 2, hp_after: 33 } },
      { type: "encounter_ended", summary: "The brawler withdrew.", data: { encounterId: "now" } },
    ].map((event, seq) => ({
      id: String(seq),
      campaign_id: "c",
      created_at: "",
      beat_id: "battlefield",
      roll: null,
      seq,
      ...event,
      summary: event.summary ?? null,
    }));
    expect(battlefieldDebrief(b)?.summary).toBe("The brawler withdrew. Your armor stopped 2 hits.");
    expect(needsOpeningScene(b)).toBe(false);
    await openScene(b);
    expect(io.narrate).not.toHaveBeenCalled();
    b.mission = NIGHT_AT_THE_OPERA;
    expect(battlefieldDebrief(b)).toBeUndefined();
  });
  it.each([3, 16])(
    "retries the exact Contact payload after a lost response with %i metres used",
    async (moved) => {
      const b = bundle(),
        live = b.encounter!;
      live.data["p"]!.position = { x: 5, y: 5 };
      live.data["p"]!.turn = { ...EMPTY_TURN_ECONOMY, round: 1, metresMoved: moved };
      Object.assign(live.data["h"]!, { position: { x: 5, y: 7 }, dex: 4, attackSkill: 3 });
      const command = {
        bundle: b,
        choice: { targetId: "h", kind: "grab" as const },
        commandId: "a0000001-3112-4235-b000-000000000001",
        submittedAt: 100,
      };
      io.contact
        .mockRejectedValueOnce(new Error("timeout"))
        .mockResolvedValueOnce({ current: true, receipt: "saved" })
        .mockResolvedValueOnce({ current: false, receipt: "saved" });
      await expect(commitContact(command)).rejects.toThrow("timeout");
      expect(io.npc).not.toHaveBeenCalled();
      expect(await commitContact(command)).toBe("saved");
      expect(await commitContact(command)).toBe("saved");
      expect(io.contact.mock.calls[0]).toEqual(io.contact.mock.calls[1]);
      expect(io.save).not.toHaveBeenCalled();
      expect(io.contact.mock.calls[1]).toEqual(io.contact.mock.calls[2]);
      expect(io.contact.mock.calls[0]![0]).toMatchObject({
        version: 0,
        contact: {
          commandId: command.commandId,
          event: {
            type: "combat_contact",
            data: { kind: "grab", targetId: "h" },
            roll: { actorSide: { skillLabel: "Brawling" } },
          },
        },
      });
      expect(io.npc).toHaveBeenCalledTimes(moved === 16 ? 1 : 0);
      expect(io.save).not.toHaveBeenCalled();
    },
  );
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
  it("leaves starting legwork to the player even when the arrival narration proposes advancing", async () => {
    const b = bundle();
    b.encounter = null;
    b.mission = generateJob(51);
    b.runtime = startMission(b.mission);
    b.beat = getBeat(b.mission, b.runtime.currentBeatId);
    b.campaign.minute = 18 * 60;
    const site = b.mission.offer!.placeKey!;
    const arrival = { day: 1, minute: 18 * 60 + 9 };
    io.travel.mockResolvedValueOnce({
      campaign: { ...b.campaign, location_key: site, ...arrival },
    });
    io.narrate.mockReturnValueOnce({
      narration: "You arrive at Cortex Complex.",
      proposedActions: [{ kind: "advance_beat", to: "legwork" }],
      stateDeltas: [],
      observations: [],
      suggestedActions: [],
      question: null,
    });

    await takeExit(b, b.beat.exits[0]!);

    expect(io.travel).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ to: site }));
    expect(io.saveMission).toHaveBeenCalledExactlyOnceWith(
      "c",
      expect.objectContaining({ currentBeatId: "hook" }),
    );
    expect(io.clock).toHaveBeenCalledExactlyOnceWith("c", {
      day: 1,
      minute: arrival.minute + TIME_COSTS.quick,
    });
    expect(io.events.filter(({ type }) => type === "beat_advanced")).toEqual([
      expect.objectContaining({
        beat_id: "hook",
        data: expect.objectContaining({ choice: "Go to Cortex Complex" }),
      }),
    ]);

    b.campaign = { ...b.campaign, location_key: site, minute: arrival.minute + TIME_COSTS.quick };
    b.runtime = advance(b.mission, b.runtime, "hook");
    b.beat = getBeat(b.mission, "hook");
    io.narrate.mockReturnValueOnce({
      narration: "Evening traffic slides past the entrance.",
      proposedActions: [],
      stateDeltas: [],
      observations: [],
      suggestedActions: [],
      question: null,
    });

    await takeExit(b, b.beat.exits[0]!);
    const legworkPrompt = io.narrate.mock.lastCall?.[0];
    expect(legworkPrompt).toContain("Beat: Legwork");
    expect(legworkPrompt).toContain("Time: evening");
    expect(legworkPrompt).not.toMatch(/6:(?:14|19) PM/);
    expect(io.clock).toHaveBeenLastCalledWith("c", { day: 1, minute: 18 * 60 + 19 });
  });

  it("charges just five minutes for failed retrieval casing and waits for the pickup choice", async () => {
    const b = bundle();
    b.encounter = null;
    b.mission = generateJob(51);
    b.beat = getBeat(b.mission, "recon");
    b.runtime = { ...startMission(b.mission), currentBeatId: b.beat.id };
    b.campaign.location_key = b.mission.offer!.placeKey!;
    b.campaign.minute = 19 * 60 + 9;
    io.narrate.mockReturnValueOnce({
      narration: "Reflections obscure the approach from here.",
      proposedActions: [{ kind: "advance_beat", to: "complication" }],
      stateDeltas: [],
      observations: [],
      suggestedActions: [],
      question: null,
    });

    await commitCheck(
      b,
      {
        skillId: "perception",
        skillName: "Perception",
        intent: "Case the site yourself",
        dv: 13,
        beatId: b.beat.id,
      } as never,
      {
        kind: "dv",
        luckSpent: 0,
        result: { success: false, total: 0, formula: "0 vs 13", critical: "failure" },
      } as never,
    );

    expect(io.narrate).toHaveBeenCalledOnce();
    const prompt = io.narrate.mock.calls[0]?.[0];
    expect(prompt).toContain("Time: evening");
    expect(prompt).not.toContain("7:09 PM");
    expect(prompt).toContain(`Engine turn budget: ${TIME_COSTS.quick} minutes`);
    expect(prompt).toContain("Outcome: FAILURE by 13");
    expect(io.clock).toHaveBeenCalledExactlyOnceWith("c", {
      day: 1,
      minute: 19 * 60 + 14,
    });
    expect(io.saveMission).not.toHaveBeenCalled();
    expect(io.events).toEqual([
      expect.objectContaining({ type: "skill_check", beat_id: "recon" }),
      expect.objectContaining({
        type: "gm_narration",
        beat_id: "recon",
        summary: "Reflections obscure the approach from here.",
      }),
    ]);

    await takeExit(b, b.beat.exits[0]!);
    expect(io.saveMission).toHaveBeenCalledExactlyOnceWith(
      "c",
      expect.objectContaining({ currentBeatId: "complication" }),
    );
    expect(io.events.at(-1)).toMatchObject({
      type: "beat_advanced",
      beat_id: "complication",
      data: { choice: "Move on what you found" },
    });
    expect(io.clock).toHaveBeenCalledOnce();
  });

  it("spends a freeform check's Action while preserving movement", async () => {
    const b = bundle();
    await commitCheck(
      b,
      {
        skillId: "athletics",
        skillName: "Athletics",
        intent: "pull the lever",
        dv: 13,
        beatId: null,
      } as never,
      {
        kind: "dv",
        luckSpent: 0,
        result: { success: true, total: 15, formula: "15 vs 13", critical: null },
      } as never,
    );
    expect((io.latest as LiveEncounter).data["p"]!.turn).toMatchObject({
      actionUsed: true,
      shotsThisRound: 0,
    });
    expect(io.npc).not.toHaveBeenCalled();
    b.encounter = io.latest as LiveEncounter;
    await expect(
      commitCheck(
        b,
        { skillId: "athletics", intent: "do another thing" } as never,
        { kind: "dv", luckSpent: 0 } as never,
      ),
    ).rejects.toThrow("already spent");
  });
  it("keeps one combat roll after a narration outage and retries only the prose", async () => {
    const b = bundle();
    io.narrate.mockImplementationOnce(() => {
      throw new Error("model offline");
    });
    const pending = {
      eventId: "prompt",
      skillId: "athletics",
      skillName: "Athletics",
      intent: "pull the lever",
      dv: 13,
    } as never;
    const roll = {
      kind: "dv",
      luckSpent: 2,
      result: { success: true, total: 15, formula: "15 vs 13", critical: null },
    } as never;

    await commitCheck(b, pending, roll);
    const reloaded = { ...b, encounter: io.latest, events: [...io.events] } as PlayBundle;
    expect(reloaded.encounter?.data["p"]?.turn?.actionUsed).toBe(true);
    expect(io.events).toEqual([
      expect.objectContaining({
        type: "skill_check",
        data: expect.objectContaining({
          encounter_id: b.encounter?.id,
          prompt_event_id: "prompt",
          luck_spent: 2,
        }),
        roll: expect.objectContaining({ total: 15 }),
      }),
    ]);
    expect(io.npc).not.toHaveBeenCalled();

    await retryCombatCheckNarration(reloaded, "prompt");
    await retryCombatCheckNarration(reloaded, "prompt");
    expect(io.narrate).toHaveBeenCalledTimes(2);
    expect(io.narrate.mock.calls[1]?.[0]).toContain("15 vs 13");
    expect(io.events).toHaveLength(2);
    expect(io.events[1]).toMatchObject({
      type: "gm_narration",
      data: { resolvedCheckId: "prompt" },
    });
    expect(io.save).toHaveBeenCalledOnce();
    expect(io.npc).not.toHaveBeenCalled();
  });

  it("keeps the Action available and leaves narration alone when the check save fails", async () => {
    const b = bundle();
    io.save.mockRejectedValueOnce(new Error("save rejected"));
    await expect(
      commitCheck(
        b,
        {
          eventId: "prompt",
          skillId: "athletics",
          skillName: "Athletics",
          intent: "pull the lever",
          dv: 13,
        } as never,
        {
          kind: "dv",
          luckSpent: 0,
          result: { success: true, total: 15, formula: "15 vs 13", critical: null },
        } as never,
      ),
    ).rejects.toThrow("save rejected");
    expect(io.events).toHaveLength(0);
    expect(io.latest).toBeNull();
    expect(b.encounter?.data["p"]?.turn?.actionUsed).toBeUndefined();
    expect(io.narrate).not.toHaveBeenCalled();
  });

  it("saves both opposed dice and hands over a spent turn even if narration fails", async () => {
    const b = bundle();
    b.encounter!.data["p"]!.turn = {
      round: 1,
      actionUsed: false,
      shotsThisRound: 0,
      shotWeaponId: null,
      metresMoved: 16,
    };
    const pending = {
      eventId: "opposed-prompt",
      skillId: "athletics",
      skillName: "Athletics",
      intent: "pull past the guard",
      dv: null,
      opposition: {
        npcKey: "h",
        npcName: "Guard",
        skillId: "athletics",
        skillName: "Athletics",
        statValue: 5,
        skillLevel: 1,
      },
    } as never;
    const result = resolveOpposedCheck(
      { name: "Red", statLabel: "DEX", statValue: 6, skillLabel: "Athletics", skillValue: 2 },
      { name: "Guard", statLabel: "DEX", statValue: 5, skillLabel: "Athletics", skillValue: 1 },
      () => 0.51,
    );
    io.narrate.mockImplementationOnce(() => {
      throw new Error("model offline");
    });

    await commitCheck(b, pending, { kind: "opposed", result, luckSpent: 0 });
    expect(io.events[0]).toMatchObject({ type: "skill_check", roll: result });
    expect(io.saveNpc).toHaveBeenCalledOnce();
    expect(io.npc).toHaveBeenCalledOnce();

    await retryCombatCheckNarration(
      { ...b, encounter: io.latest, events: [...io.events] } as PlayBundle,
      "opposed-prompt",
    );
    expect(io.narrate.mock.calls[1]?.[0]).toContain(result.actor.formula);
    expect(io.narrate.mock.calls[1]?.[0]).toContain(result.opponent.formula);
    expect(io.saveNpc).toHaveBeenCalledOnce();
    expect(io.npc).toHaveBeenCalledOnce();
  });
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
      expect(io.narrate).not.toHaveBeenCalled();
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
    expect(io.saveMission).not.toHaveBeenCalled();
  });

  it("refuses a stale death-save card before saving", async () => {
    const b = bundle();
    const request = await rolledSave(b, 1);
    b.encounter!.version += 1;
    await expect(commitDeathSave(request)).rejects.toThrow("fight moved on");
    expect(io.death).not.toHaveBeenCalled();
  });
});
