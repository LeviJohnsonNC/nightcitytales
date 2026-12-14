import { afterEach, describe, expect, it, vi } from "vitest";
import { battlefieldFor, composeEvacuation, LAST_CALL_SITES } from "@/engine";
import {
  contactIntent,
  contactPreview,
  contactTargets,
  gripOn,
  resolveContact,
  type ContactChoice,
} from "@/engine/closeContact";
import { jobApproach } from "@/engine/jobApproach";
import { readContactEvent } from "@/engine/ledger";
import { sceneReviewEncounter } from "@/features/dev/sceneReviewModel";
import { encounterSavePayload, type LiveEncounter } from "@/features/campaign/encounterState";
import type { EncounterCombatant } from "@/lib/backend";
import { stageContact } from "../closeContact";
import { departureLabel } from "../combatDisposition";
import { runNpcTurns } from "../combatFlow";
import { combatantDataOf } from "../encounterModel";
import { crewOpposition } from "../crewRoute";
import { activeWatch } from "../heldAction";

vi.mock("@/features/campaign/encounterState", async (original) => ({
  ...(await original<object>()),
  saveLiveEncounter: vi.fn(async (live: LiveEncounter) => ({ ...live, version: live.version + 1 })),
}));
afterEach(() => vi.restoreAllMocks());
const garage = composeEvacuation(
  "closing",
  "north_heywood",
  LAST_CALL_SITES.find((s) => s.recipe === "garage")!,
);
const them = "raider_one",
  us = "player";
const profile = { dex: 8, brawling: 10, cool: 8, persuasion: 10 };
const grab: ContactChoice = { targetId: them, kind: "grab" };
const id = "65aa3897-f504-45aa-b021-ab24c9827729";
const stage = (live: LiveEncounter, choice: ContactChoice = grab) =>
  stageContact(live, choice, profile, id, 123);
const field = (live: LiveEncounter) => ({ ...live, arena: battlefieldFor(live) });
function setup(scene = false) {
  const live = sceneReviewEncounter(garage);
  live.origin = { version: 1 };
  live.state.order = [us, them, ...live.state.order.filter((i) => i !== us && i !== them)];
  live.state.activeIndex = 0;
  live.data[us]!.position = { x: 11, y: 13 };
  live.data[them]!.position = { x: 13, y: 13 };
  live.data[them]!.dex = 3;
  live.data[them]!.attackSkill = 2;
  if (!scene) {
    delete live.layout;
    delete live.origin;
    delete live.sceneContext;
    delete live.state.requiresExtraction;
    live.arena = "open_ground";
    live.state.order = [us, them];
    for (const key of Object.keys(live.data))
      if (!live.state.order.includes(key)) {
        delete live.data[key];
        delete live.state.combatants[key];
      }
  }
  return live;
}
function reload(live: LiveEncounter) {
  const payload = encounterSavePayload(live);
  for (const row of payload.combatants)
    live.data[row.id] = combatantDataOf({ ...row, is_player: row.id === us } as EncounterCombatant);
  return live;
}

describe("Close Contact", () => {
  it.each([true, false])(
    "offers all three alley landings at 61%%, including the edge (NPC first %s)",
    (earlier) => {
      const live = setup();
      live.arena = "alley";
      live.data[us]!.position = { x: 7, y: 3 };
      Object.assign(live.data[them]!, { dex: 6, attackSkill: 3, position: { x: 5, y: 3 } });
      if (earlier) {
        live.state.order = [them, us];
        live.state.activeIndex = 1;
      }
      const stats = { ...profile, dex: 6, brawling: 5 };
      const choice = { targetId: them, kind: "shove" } as const;
      const destinations = contactPreview(field(live), stats, choice)!.destinations;
      expect(destinations).toEqual(
        expect.arrayContaining([
          { x: 3, y: 3 },
          { x: 5, y: 5 },
          { x: 5, y: 1 },
        ]),
      );
      expect(destinations).toHaveLength(3);
      for (const to of destinations) {
        const action = { ...choice, to };
        expect(contactPreview(field(live), stats, action)).toMatchObject({
          percent: 61,
          reason: null,
        });
        for (const [command, success] of [
          [id, true],
          ["bbbbbbbb-3112-4235-b000-000000000001", false],
        ] as const) {
          const result = stageContact(live, action, stats, command, 123);
          const saved = reload(result.saved);
          expect(result.data.success).toBe(success);
          expect(saved.data[them]!.position).toEqual(success ? to : { x: 5, y: 3 });
          expect(saved.data[us]!.turn).toMatchObject({ actionUsed: true, metresMoved: 0 });
          expect(stageContact(live, action, stats, command, 123).data).toEqual(result.data);
        }
      }
    },
  );
  it("explains the lost grip on a failed restraint without claiming a release on a wound alone", async () => {
    vi.spyOn(Math, "random").mockReturnValue(0.4);
    const { live } = await runNpcTurns("campaign", null, stage(setup()).saved, "spent");
    const choice = { ...grab, kind: "restrain" as const };
    live.data[them]!.attackSkill = 40;
    const result = stage(live, choice);
    expect(result.result.lostGrip).toBe(true);
    expect(result.summary).toContain("break your grip");
    expect(reload(result.saved).data[them]!.grip).toBeUndefined();
    expect(result.saved.state.combatants[them]!.defeated).toBe(false);
    expect(result.saved.data[us]!.turn!.actionUsed).toBe(true);
    delete live.data[them]!.grip;
    live.state.combatants[them]!.woundState = "serious";
    expect(stage(live, choice).summary).not.toContain("grip");
  });
  it("spends only the Action, preserves a split Move and reconstructs the same dice on resend", () => {
    const live = setup();
    live.data[us]!.turn = {
      round: 1,
      metresMoved: 3,
      actionUsed: false,
      shotsThisRound: 0,
      shotWeaponId: null,
    };
    const result = stage(live);
    expect(stage(live)).toEqual(result);
    expect(result.data.success).toBe(true);
    expect(result.saved.data[us]!.turn).toMatchObject({
      actionUsed: true,
      metresMoved: 3,
      shotsThisRound: 0,
    });
    expect(live.data[us]!.turn.actionUsed).toBe(false);
    expect(result.saved.state).toEqual(live.state);
    expect(encounterSavePayload(result.saved)).not.toHaveProperty("ammo");
    expect(gripOn(field(reload(result.saved)), them)).toMatchObject({
      round: 1,
      metres: 3,
      tested: false,
    });
    expect(() => stage(result.saved)).toThrow(/unused Action/);
  });
  it.each([true, false])(
    "spends a resisting enemy's turn across initiative wrap (opponent acts first %s)",
    async (earlier) => {
      const live = setup();
      if (earlier) {
        live.state.order = [them, us];
        live.state.activeIndex = 1;
      }
      const saved = stage(live).saved;
      vi.spyOn(Math, "random").mockReturnValue(0.4);
      const next = await runNpcTurns("campaign", null, reload(saved), "spent");
      expect(next.lines.join(" ")).toContain("still in your grasp");
      expect(next.live.state.round).toBe(2);
      expect(gripOn(field(reload(next.live)), them)?.tested).toBe(true);
      const result = stage(next.live, { ...grab, kind: "restrain" });
      expect(result.saved.state.status).toBe("friendlies_won");
      expect(result.saved.state.combatants[them]).toMatchObject({
        ...live.state.combatants[them]!,
        defeated: true,
      });
      expect(departureLabel(reload(result.saved), them)).toBe("Restrained");
      expect(encounterSavePayload(result.saved).completion?.summary).toContain("over");
      expect(encounterSavePayload(result.saved).completion?.summary).toContain(
        "restrained and alive",
      );
      expect(
        jobApproach(
          [{ type: "combat_contact", data: result.data }, { type: "encounter_ended" }],
          "Player",
        ),
      ).toContain("restrained " + result.data.target + " alive");
    },
  );
  it("escape costs the opponent's activation and removes the follow-up", async () => {
    const saved = stage(setup()).saved;
    saved.data[them]!.attackSkill = 20;
    vi.spyOn(Math, "random").mockReturnValue(0.4);
    const next = await runNpcTurns("campaign", null, saved, "spent");
    expect(next.lines.join(" ")).toContain("breaks free");
    expect(next.live.data[them]).not.toHaveProperty("grip");
    expect(next.live.state.combatants[us]?.hp).toBe(saved.state.combatants[us]?.hp);
    expect(() => stage(next.live, { ...grab, kind: "restrain" })).toThrow(/Grab them/);
  });
  it("moving out and back cannot restore a grip", () => {
    const saved = stage(setup()).saved;
    saved.data[us]!.turn!.metresMoved = 4;
    expect(gripOn(field(saved), them)).toBeUndefined();
  });
  it("respects occupied squares, range and other people's turns", () => {
    const live = setup();
    const shove: ContactChoice = { ...grab, kind: "shove" };
    expect(() => stage(live, { ...shove, to: live.data[us]!.position })).toThrow(/landing square/);
    expect(() => stage(live, { ...shove, to: { x: 15, y: 15 } })).toThrow(/landing square/);
    expect(stage(live, { ...shove, to: { x: 15, y: 13 } }).saved.data[them]?.position).toEqual({
      x: 15,
      y: 13,
    });
    live.data[them]!.position = { x: 13, y: 15 };
    expect(() => stage(live)).toThrow(/adjacent/);
    live.state.activeIndex = 1;
    expect(() => stage(live)).toThrow();
  });
  it("does not exchange a second strike for a full Action or bypass a Death Save", () => {
    const live = setup();
    live.data[us]!.turn = {
      round: 1,
      metresMoved: 0,
      actionUsed: false,
      shotsThisRound: 1,
      shotWeaponId: "brawling",
    };
    expect(() => stage(live)).toThrow(/unused Action/);
    delete live.data[us]!.turn;
    live.state.combatants[us]!.hp = 0;
    live.state.combatants[us]!.woundState = "mortal";
    expect(() => stage(live)).toThrow(/cannot act/);
  });
  it("the same wound penalty changes the preview and roll, and the defender wins a tie", () => {
    const live = setup();
    const values = { ...profile, dex: 3, brawling: 2 };
    const before = contactPreview(field(live), values, grab)!;
    const roll = () =>
      resolveContact(
        field(live),
        values,
        grab,
        () => 0.5,
        () => new Date(0),
      );
    expect(roll()).toMatchObject({ success: false, contest: { tie: true }, grip: undefined });
    live.state.combatants[us]!.woundState = "serious";
    const preview = contactPreview(field(live), values, grab)!;
    expect(preview.percent!).toBeLessThan(before.percent!);
    expect(roll().contest!.actorSide).toEqual(preview.a);
  });
  it("a failed attempt leaves the landing square empty but spends the Action", () => {
    const live = setup();
    live.data[them]!.attackSkill = 35;
    const result = stage(live, { ...grab, kind: "shove", to: { x: 15, y: 13 } });
    expect(result.data.success).toBe(false);
    expect(result.data.from).toEqual(result.data.to);
    expect(result.saved.data[us]!.turn?.actionUsed).toBe(true);
    expect(result.saved.state).toEqual(live.state);
  });
  it("requires leverage, then lets a cornered enemy stand down without completing an extraction", () => {
    const live = setup();
    live.state.requiresExtraction = true;
    const choice: ContactChoice = { ...grab, kind: "yield" };
    expect(() => stage(live, choice)).toThrow(/leverage/);
    live.data[us]!.position = { x: 3, y: 5 };
    live.data[them]!.position = { x: 1, y: 5 };
    expect(contactPreview(field(live), profile, choice)).toMatchObject({
      pinned: true,
      a: { modifiers: [{ label: "Leverage" }] },
    });
    const result = stage(live, choice);
    expect(result.saved.state.status).toBe("active");
    expect(departureLabel(reload(result.saved), them)).toBe("Surrendered");
    expect(readContactEvent(result.data)).toEqual(result.data);
    expect(readContactEvent({ ...result.data, to: null })).toBeNull();
  });
  it("allows restraint of a seriously wounded opponent without another injury", () => {
    const live = setup();
    const c = live.state.combatants[them]!;
    c.woundState = "serious";
    c.hp = 4;
    expect(stage(live, { ...grab, kind: "restrain" }).saved.state.combatants[them]).toMatchObject({
      hp: 4,
      defeated: true,
    });
  });
  it("pulls a worker one square without a contest or spending their turn and leaves scripted neutrals alone", () => {
    const live = setup();
    live.state.combatants[them]!.side = "neutral";
    live.data[them]!.key = "dispatcher";
    expect(contactTargets(field(live))).toHaveLength(0);
    live.data[them]!.key = "shift_val";
    const result = stage(live, { targetId: them, kind: "assist", to: { x: 15, y: 13 } });
    expect(result.result.contest).toBeNull();
    expect(result.saved.data[them]).toEqual({ ...live.data[them], position: { x: 15, y: 13 } });
    expect(() => stage(live)).toThrow(/opponent/);
  });
  it("a successful grab spends a watch, while a failed one leaves it live", () => {
    const live = setup();
    live.origin = { version: 1 };
    live.data[them]!.watch = { round: 1, label: "Door", zone: [{ x: 9, y: 13 }] };
    live.data[them]!.rangeType = "pistol";
    const result = stage(live);
    expect(result.data.watchBroken).toBe(true);
    expect(result.saved.data[them]!.watch?.spent).toBe(true);
    expect(activeWatch(reload(result.saved))).toBeNull();
    live.data[them]!.attackSkill = 35;
    const failure = reload(stage(live).saved);
    expect(activeWatch(failure)?.actor.id).toBe(them);
    failure.state.round++;
    expect(activeWatch(failure)).toBeNull();
  });
  it("interrupts the Last Call intercept, without awarding a rescue", () => {
    const live = setup(true);

    live.data[them]!.intercept = { target: "primary", source: "lookout", phase: "warned" };
    expect(crewOpposition(live)?.phase).toBe("warned");
    const result = stage(live);
    expect(crewOpposition(result.saved)?.phase).toBe("spent");
    expect(crewOpposition(reload(result.saved))?.phase).toBe("spent");
    expect(result.summary).toContain("called off");
    for (const stats of Object.values(result.saved.data)) expect(stats.safeRound).toBeUndefined();
  });
  it("pulls Val onto Reception, then counts the rescue only on her own initiative", async () => {
    const live = sceneReviewEncounter(garage);
    const val = "shift_val";
    live.state.requiresExtraction = true;
    live.state.order = [val, us, ...live.state.order.filter((id) => id !== us && id !== val)];
    live.state.activeIndex = 1;
    live.data[us]!.evacuationSignal = "primary";
    live.data[val]!.position = { x: 3, y: 5 };
    const result = stage(live, { kind: "assist", targetId: val, to: { x: 1, y: 5 } });
    expect(result.summary).toContain("Reception");
    expect(result.saved.data[val]!.safeRound).toBeUndefined();
    expect(result.saved.data[us]!.turn!.actionUsed).toBe(true);
    const next = reload(result.saved);
    next.state = { ...next.state, activeIndex: 0, round: 2 };
    const { live: rescued } = await runNpcTurns("c", null, next, "current");
    expect(reload(rescued).data[val]!.safeRound).toBe(2);
    expect(rescued.state.combatants[val]!.defeated).toBe(true);
    expect(rescued.state.status).toBe("active");
  });
  it("interprets a single named request without claiming an ambiguous or compound target", () => {
    const names = [
      { id: "a", name: "Ganger 1" },
      { id: "b", name: "Ganger 2" },
      { id: "c", name: "Kit Flores" },
    ];
    expect(contactIntent("I shove Ganger 2 aside.", names)).toMatchObject({
      targetId: "b",
      kind: "shove",
      uncertain: false,
    });
    expect(contactIntent("I pull Kit clear", names)).toMatchObject({
      targetId: "c",
      kind: "assist",
    });
    expect(contactIntent("I order Ganger 1 to stand down", names)?.kind).toBe("yield");
    expect(contactIntent("I grab the ganger", names)?.targetId).toBeUndefined();
    expect(contactIntent("I grab Ganger 2", names.slice(0, 1))?.targetId).toBeUndefined();
    expect(contactIntent("I grab Ganger 1 and run", names)?.uncertain).toBe(true);
    expect(contactIntent("I grab the file from Ganger 1", names)).toBeUndefined();
    expect(contactIntent("Don't grab Ganger 1", names)).toBeUndefined();
  });
});
