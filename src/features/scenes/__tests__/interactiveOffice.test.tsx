import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  battlefieldFor,
  battlefieldResult,
  battlefieldResultText,
  bindEvidence,
  blockedTiles,
  composeAdventureScene,
  evidenceGuardPlan,
  escapePath,
  evidenceAction,
  evidenceIntent,
  evidencePosition,
  generateJob,
  getBeat,
  readBattlefieldRecap,
  readPersistentScene,
  readSceneManifest,
  shotObstacles,
  tileKey,
  tileOf,
  type EvidenceLayout,
} from "@/engine";
import { sceneReviewEncounter } from "@/features/dev/sceneReviewModel";
import { encounterEndReceipt } from "@/features/campaign/encounterState";
import { evidenceActions } from "@/features/play/evidenceCombat";
import { combatantDataOf } from "@/features/play/encounterModel";
import type { EncounterCombatant } from "@/lib/backend";
import { adventureOpening } from "../adventureEncounter";
import { AdventureReport } from "../AdventureReport";

function office(id = "c") {
  const mission = generateJob(37587);
  const beat = getBeat(mission, "climax");
  const opening = adventureOpening(mission, beat, {
    kind: "start_encounter",
    name: "Crew",
    arena: "office",
    goal: "repel",
    enemies: [],
  });
  const scene = composeAdventureScene({
    identity: JSON.stringify([id, mission.id, beat.id]),
    locationKey: mission.offer!.districtKey!,
    name: "Office",
    facts: opening.sceneFacts,
    enemies: opening.enemies,
  })!;
  const layout = bindEvidence(scene.layout.arena, scene.context!);
  scene.context!.evidence = layout;
  const live = { ...sceneReviewEncounter(scene), origin: { version: 1, missionId: mission.id } };
  return { live, layout, scene, arena: scene.layout.arena, player: live.data["player"]! };
}

describe("Interactive dispatch office", () => {
  it("binds working squares, both exits and the real service door in every plan", () => {
    const plans = new Set();
    for (let i = 0; i < 32 && plans.size < 3; i++) {
      const { scene, live, layout, arena, player } = office(String(i));
      plans.add(arena.environment!.composition!.family);
      const restored = readSceneManifest(JSON.parse(JSON.stringify({ version: 1, scene })));
      expect(restored.context?.evidence).toEqual(layout);
      expect(layout.exits.map((e) => e.label)).toEqual(["Reception", "Staff entrance"]);
      expect(layout.pickup.length).toBeGreaterThan(0);
      const door = layout.threshold[0]!;
      const key = tileKey(tileOf(arena, door));
      expect(blockedTiles(battlefieldFor(live), {}).has(key)).toBe(false);
      player.officeSecurityDoorClosed = true;
      const closed = battlefieldFor(live);
      expect(blockedTiles(closed, {}).has(key)).toBe(true);
      const [a, b] = layout.controls.filter((p) => p.x === door.x || p.y === door.y);
      expect(shotObstacles(arena, a!, b!, {})).toHaveLength(0);
      expect(shotObstacles(closed, a!, b!, {}).length).toBeGreaterThan(0);
      expect(blockedTiles(arena, {}).has(key)).toBe(false);
    }
    expect(plans.size).toBe(3);
  });
  it("rejects a moved pickup and leaves pre-objective saves alone", () => {
    const { scene, live } = office();
    scene.context!.evidence!.pickup[0] = { x: 99, y: 99 };
    expect(() => readSceneManifest({ version: 1, scene })).toThrow(/evidence access/);
    delete scene.context!.evidence;
    expect(readSceneManifest({ version: 1, scene }).context?.evidence).toBeUndefined();
    expect(evidenceActions(live, true, true)).toBeNull();
  });
  it("requires the turn and an Action at a desk section, even after destruction", () => {
    const { live, layout, player, scene } = office();
    const act = (canAct = true, ready = true) =>
      evidenceActions(live, canAct, ready)!.refusal("secure");
    expect(act()).toMatch(/beside/);
    player.position = layout.pickup[0]!;
    expect(act(false)).toMatch(/Wait/);
    expect(act(true, false)).toMatch(/spent/);
    for (const section of scene.context!.objects[0]!.coverIds) live.cover[section] = 500;
    expect(act()).toBeNull();
    player.evidenceTakenRound = 1;
    expect(act()).toMatch(/already/);
    expect(evidenceActions(live, true, true)!.refusal("escape")).toMatch(/Reach/);
    live.state.combatants["player"]!.hp = 0;
    expect(act()).toMatch(/Wait/);
  });
  it.each([0, 1])("leaves via exit %i without another Action or a false victory", (index) => {
    const { live, layout, player, scene } = office();
    const exit = layout.exits[index]!;
    player.position = exit.squares[0]!;
    expect(evidenceAction(layout, player.position, false, true, true, "escape")).toMatch(/first/);
    player.evidenceTakenRound = 1;
    expect(evidenceActions(live, true, false)!.refusal("escape")).toBeNull();
    live.state.status = "resolved";
    const receipt = encounterEndReceipt(live);
    expect(receipt.summary).toContain(exit.label);
    expect(receipt.summary).not.toContain("Review character remains");
    const result = battlefieldResult({ ...live, arena: scene.layout.arena, evidence: layout });
    const row = readPersistentScene({
      id: "s",
      campaign_id: "c",
      revision: 2,
      status: "resolved",
      manifest: { version: 1, scene },
      result,
    });
    expect(row.aftermath?.evidence).toMatchObject({ takenRound: 1, leftVia: exit.label });
    expect(
      row.aftermath?.actors.filter((a) => !a.isPlayer).every((a) => a.disposition === "present"),
    ).toBe(true);
    expect(renderToStaticMarkup(<AdventureReport saved={row} />)).toContain("Escaped via");
    expect(battlefieldResultText(result)).not.toContain("Odalys Ferrer");
  });
  it("keeps a conventional win distinct from escaping, and recovers no file from invalid results", () => {
    const { live, layout, player, arena } = office();
    live.state.status = "friendlies_won";
    const result = () => battlefieldResult({ ...live, arena, evidence: layout });
    expect(result().evidence?.takenRound).toBeNull();
    player.evidenceTakenRound = 2;
    expect(result().evidence).toMatchObject({ takenRound: 2, leftVia: null });
    expect(
      readBattlefieldRecap({
        ...result(),
        evidence: { takenRound: -2, leftVia: null, doorClosed: false },
      })?.evidence,
    ).toBeUndefined();
  });
  it("spots the file only on a clear sightline, remembers it and splits the crew between exits", () => {
    const { scene, layout, live, player, arena } = office();
    const roster = scene.context!.facts.entities;
    const guards = roster.filter((e) => e.role === "guard");
    const [from, runner] = layout.controls;
    const plan = (seen: boolean, index = 0) =>
      evidenceGuardPlan({
        arena: battlefieldFor(live),
        layout,
        roster,
        key: guards[index]!.id,
        from: from!,
        runner: runner!,
        carrying: true,
        seen,
        cover: {},
        occupied: [runner!],
        allowance: 0,
      });
    expect(plan(false)).toMatchObject({ spotsFile: true, post: "Reception" });
    expect(plan(false, 1)).toMatchObject({ spotsFile: true, post: "Staff entrance" });
    player.officeSecurityDoorClosed = true;
    expect(plan(false)).toMatchObject({ spotsFile: false, post: "the transfer desk" });
    expect(plan(true)).toMatchObject({ spotsFile: false, post: "Reception" });
    const back = layout.threshold[0]!;
    const walk = evidenceGuardPlan({
      arena,
      layout,
      roster,
      key: guards[0]!.id,
      from: back,
      runner: runner!,
      carrying: false,
      seen: false,
      cover: {},
      occupied: [runner!],
      allowance: 5,
    });
    expect(walk.position).not.toEqual(back);
  });
  it("the witness spends only a legal Move and can wait when both exits are blocked", () => {
    const { arena, layout, live } = office();
    const from = live.data["dispatcher"]!.position;
    const walk = (allowance: number, occupied: EvidenceLayout["pickup"] = []) =>
      escapePath({ arena, layout, from, cover: {}, occupied, allowance });
    expect(walk(1).length).toBeLessThanOrEqual(2);
    expect(evidencePosition(layout, walk(100).at(-1)!).exit).toBeTruthy();
    expect(
      walk(
        100,
        layout.exits.flatMap((e) => e.squares),
      ),
    ).toEqual([from]);
  });
  it("keeps pickup and sightings on the right actor after reload", () => {
    const read = (is_player: boolean) =>
      combatantDataOf({
        id: "test",
        is_player,
        data: { evidenceTakenRound: 3, evidenceSeen: true },
      } as unknown as EncounterCombatant);
    expect(read(true).evidenceTakenRound).toBe(3);
    expect(read(true).evidenceSeen).toBeUndefined();
    expect(read(false).evidenceSeen).toBe(true);
    expect(read(false).evidenceTakenRound).toBeUndefined();
  });
  it("only intercepts complete commands", () => {
    expect(evidenceIntent("I secure the evidence.")).toBe("secure");
    expect(evidenceIntent("Leave with the file")).toBe("escape");
    expect(evidenceIntent("I take the evidence and run")).toBeNull();
    expect(evidenceIntent("Could I pick up the evidence?")).toBeNull();
  });
});
