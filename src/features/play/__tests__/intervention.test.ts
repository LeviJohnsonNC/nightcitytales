import { describe, it, expect } from "vitest";
import {
  battlefieldFor,
  composeEvacuation,
  LAST_CALL_SITES,
  reachableTiles,
  tileOf,
} from "@/engine";
import { readIntervention } from "@/engine/ledger";
import { jobApproach } from "@/engine/jobApproach";
import { answerChallenge, interventionPreview, readAttention } from "@/engine/intervention";
import { encounterSavePayload, type LiveEncounter } from "@/features/campaign/encounterState";
import { sceneReviewEncounter } from "@/features/dev/sceneReviewModel";
import type { EncounterCombatant } from "@/lib/backend";
import { combatantDataOf } from "../encounterModel";
import { stageIntervention } from "../intervention";
import { activeWatch } from "../heldAction";
import {
  afterStop,
  forecastWin,
  outlook,
  routeChanges,
  protectivePositions,
} from "../protectionRoutes";
import { crewOpposition, crewRoute } from "../crewRoute";

const garage = composeEvacuation(
  "closing",
  "north_heywood",
  LAST_CALL_SITES.find((s) => s.recipe === "garage")!,
);
const us = "player",
  targetId = "raider_one",
  personId = "shift_val";
const command = "65aa3897-f504-45aa-b021-ab24c9827729";
const choice = { targetId, personId, method: "persuasion" } as const;
const voice = { cool: 8, persuasion: 10, acting: 4 };
const field = (live: LiveEncounter) => ({ ...live, arena: battlefieldFor(live) });
function setup() {
  const live = sceneReviewEncounter(garage);
  live.origin = { version: 1 };
  live.state.order = [us, targetId, ...live.state.order.filter((i) => i !== us && i !== targetId)];
  live.state.activeIndex = 0;
  const me = live.data[us]!,
    them = live.data[targetId]!;
  me.position = { x: 11, y: 13 };
  me.turn = { round: 1, metresMoved: 4, actionUsed: false, shotsThisRound: 0, shotWeaponId: null };
  me.evacuationSignal = "primary";
  them.position = { x: 13, y: 13 };
  them.attackSkill = 2;
  them.intercept = { target: "primary", source: "lookout", phase: "warned" };
  return live;
}
const stage = (live: LiveEncounter) => stageIntervention(live, choice, voice, command, 123);
function reload(live: LiveEncounter) {
  const payload = encounterSavePayload(live);
  for (const row of payload.combatants)
    live.data[row.id] = combatantDataOf({ ...row, is_player: row.id === us } as EncounterCombatant);
  return live;
}

describe("Protecting the shift", () => {
  it("keeps a split Move, drops only the named interception, and repeats exactly the same opposed roll", () => {
    const live = setup(),
      before = structuredClone(live);
    const result = stage(live);
    expect(stage(live)).toEqual(result);
    expect(live).toEqual(before);
    const { saved, data } = result;
    expect(readIntervention(data)).toMatchObject({
      success: true,
      commandId: command,
      targetId,
      personId,
      intercept: "Reception",
    });
    expect(
      readIntervention({ ...data, intervention: { ...data.intervention, personId: null } }),
    ).toBeNull();
    expect(
      jobApproach([{ type: "skill_check", data }, { type: "encounter_ended" }], "Player"),
    ).toContain("Val Reed");
    expect(crewOpposition(reload(saved))?.phase).toBe("spent");
    expect(saved.data[us]?.turn).toMatchObject({ actionUsed: true, metresMoved: 4 });
    expect(saved.data[personId]?.safeRound).toBeUndefined();
    expect(saved.data[us]?.evacuationSignal).toBe("primary");
    expect(() => stage(saved)).toThrow();
    saved.state.round++;
    expect(() => stage(saved)).toThrow();
    expect(readAttention({ at: { x: 2, y: 1 } })).toBeUndefined();
  });
  it("resistance still spends the Action and the attempt, leaving the plan intact", () => {
    const live = setup();
    live.data[targetId]!.attackSkill = 34;
    const result = stage(live);
    expect(result.roll.success).toBe(false);
    expect(result.saved.data[us]?.turn?.actionUsed).toBe(true);
    expect(readIntervention(result.data)?.intercept).toBeNull();
    const next = reload(result.saved);
    expect(crewOpposition(next)?.phase).toBe("warned");
    expect(answerChallenge(field(next), targetId)).toBeUndefined();
    expect(next.data[targetId]!.attention?.status).toBe("resisted");
    next.state.round++;
    expect(interventionPreview(field(next), voice, choice)?.reason).toMatch(/one attempt/i);
  });
  it("forecasts the occupied route in initiative order, including wraparound, with no dice or mutation", () => {
    const live = setup();
    // Use adjacent stops in the open garage aisle.
    live.data[us]!.position = { x: 11, y: 13 };
    live.data[targetId]!.position = { x: 15, y: 13 };
    const before = structuredClone(live);
    const check = interventionPreview(field(live), voice, choice)!;
    const predicted = forecastWin(live, check, "persuasion")!;
    expect(predicted.first).toBe(true);
    expect(predicted.path.length).toBeGreaterThan(1);
    expect(live).toEqual(before);
    const saved = stage(live).saved;
    saved.data[targetId]!.position = answerChallenge(field(saved), targetId)!.path.at(-1)!;
    expect(predicted.after).toEqual(outlook(saved, personId));
    live.state.order = [targetId, us, ...live.state.order.slice(2)];
    live.state.activeIndex = 1;
    const late = forecastWin(live, interventionPreview(field(live), voice, choice)!, "persuasion")!;
    expect(late.first).toBe(false);
    expect(late.path).toEqual([]);
    expect(late.after).toEqual(outlook(stage(live).saved, personId));
  });
  it("breaks the named watch on success and preserves it on a loss", () => {
    const live = setup();
    const guard = live.data[targetId]!;
    guard.watch = { round: 1, label: "Door", zone: [{ x: 9, y: 13 }] };
    guard.rangeType = "pistol";
    expect(activeWatch(live)?.actor.id).toBe(targetId);
    const result = stage(live);
    expect(readIntervention(result.data)?.watch).toBe("Door");
    expect(activeWatch(reload(result.saved))).toBeNull();
    guard.attackSkill = 34;
    expect(activeWatch(reload(stage(live).saved))?.actor.id).toBe(targetId);
  });
  it("responds only to the original call and only while eligible", () => {
    const saved = reload(stage(setup()).saved);
    const moved = afterStop(saved, { x: 15, y: 13 });
    const reply = answerChallenge(field(moved), targetId)!;
    expect(reply.path.at(-1)).toEqual({ x: 11, y: 13 });
    expect(reply.mark.at).toEqual({ x: 11, y: 13 });
    expect(answerChallenge(field(moved), "raider_two")).toBeUndefined();
    moved.state.round += 2;
    expect(answerChallenge(field(moved), targetId)).toBeUndefined();
  });
  it("refuses old scenes, other turns, an exhausted Action, a prior strike, departed civilians and impossible reach", () => {
    for (const mutate of [
      (l: LiveEncounter) => delete l.origin,
      (l: LiveEncounter) => (l.state.activeIndex = 1),
      (l: LiveEncounter) => (l.data[us]!.turn!.actionUsed = true),
      (l: LiveEncounter) => (l.data[us]!.turn!.shotsThisRound = 1),
      (l: LiveEncounter) => (l.state.combatants[personId]!.defeated = true),
      (l: LiveEncounter) => (l.data[targetId]!.position = { x: 31, y: 31 }),
    ]) {
      const live = setup();
      mutate(live);
      expect(() => stage(live)).toThrow();
      expect(live.data[targetId]?.attention).toBeUndefined();
    }
  });
  it("compares a real occupied pickup with the route the crew planner would take after stepping away", () => {
    const live = setup(),
      layout = live.sceneContext!.evacuation!;
    delete live.data[targetId]!.intercept;
    live.data[personId]!.position = { x: 3, y: 5 };
    const stop = { x: 11, y: 13 },
      exit = { x: 1, y: 5 };
    const occupied = afterStop(live, exit);
    const before = outlook(occupied, personId);
    const after = outlook(live, personId);
    expect(after.arrives).toBe(true);
    expect(after.path).toEqual(crewRoute(live, personId, layout, "primary")?.path);
    expect(before.path).not.toContainEqual(exit);
    expect(routeChanges(occupied, stop).find((c) => c.after.id === personId)?.after).toEqual(after);
    expect(routeChanges(live, exit).find((c) => c.after.id === personId)?.after).toEqual(before);
    expect(live.data[personId]?.safeRound).toBeUndefined();
    delete live.data[us]!.evacuationSignal;
    expect(routeChanges(live, exit)).toEqual([]);
  });
  it("suggests only distinct stops reachable with the available Move", () => {
    const live = setup(),
      arena = battlefieldFor(live);
    const reach = reachableTiles({
      arena,
      from: tileOf(arena, live.data[us]!.position),
      cover: live.cover,
      occupied: live.state.order.filter((id) => id !== us).map((id) => live.data[id]!.position),
      allowance: 2,
    });
    const suggestions = protectivePositions(live, reach, personId, targetId);
    expect(suggestions.length).toBeGreaterThan(0);
    expect(suggestions.every((s) => s.cost > 0 && s.cost <= 2)).toBe(true);
    expect(new Set(suggestions.map((s) => JSON.stringify(s.at))).size).toBe(suggestions.length);
    expect(protectivePositions(live, new Map(), personId, targetId)).toEqual([]);
  });
});

it("does not vacate a held exit before the enforcer's own activation", () => {
  const live = setup();
  live.data[us]!.position = { x: 5, y: 3 };
  live.data[targetId]!.position = { x: 1, y: 5 };
  live.data[targetId]!.intercept = { target: "primary", source: "lookout", phase: "contesting" };
  const preview = () =>
    forecastWin(live, interventionPreview(field(live), voice, choice)!, "persuasion")!;
  expect(outlook(live, personId).blocked).toBe(true);
  const forecast = preview();
  expect(forecast.after.blocked).toBe(false);
  expect(forecast.delta?.text).toContain("open a path to Reception");
  const won = stage(live).saved;
  expect(crewOpposition(won)?.phase).toBe("spent");
  expect(outlook(won, personId).blocked).toBe(true);
  expect(answerChallenge(field(won), targetId)?.path).toEqual(forecast.path);
  live.state.order = [targetId, us, ...live.state.order.slice(2)];
  live.state.activeIndex = 1;
  expect(preview().after.blocked).toBe(true);
});

it("checks requested movement on the current board before a roll or a move", () => {
  const live = setup();
  const before = structuredClone(live);
  const inspect = (requiredMotion: "hold" | "approach", hold: boolean) =>
    interventionPreview(field(live), voice, {
      ...choice,
      requiredMotion,
      ...(hold && { standstill: true as const }),
    })!;
  expect(inspect("hold", false).reason).toMatch(/conflicts/);
  expect(inspect("approach", true).reason).toMatch(/conflicts/);
  expect(inspect("hold", true).reason).toBeNull();
  // Adjacent squares. An ordinary challenge is legal, but the target
  // cannot occupy the player's square and so cannot get any closer.
  expect(inspect("approach", false).reason).toMatch(/closer/);
  expect(interventionPreview(field(live), voice, choice)?.reason).toBeNull();
  expect(() =>
    stageIntervention(live, { ...choice, requiredMotion: "approach" }, voice, command, 123),
  ).toThrow();
  expect(live).toEqual(before);
  live.data[us]!.position = { x: 7, y: 13 };
  expect(inspect("approach", false).reason).toBeNull();
  const { saved } = stageIntervention(
    live,
    { ...choice, requiredMotion: "approach" },
    voice,
    command,
    123,
  );
  expect(saved.data[targetId]!.attention).not.toHaveProperty("requiredMotion");
  expect(answerChallenge(field(saved), targetId)!.path.length).toBeGreaterThan(1);
});
