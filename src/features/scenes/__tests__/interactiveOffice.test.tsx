import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  battlefieldFor,
  battlefieldResult,
  battlefieldResultText,
  bindEvidence,
  blockedTiles,
  composeAdventureScene,
  dispatchDebrief,
  jobApproach,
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
  it("remembers the courier's actual exit, the runner's exit and who chased the empty folder", () => {
    const { live, player, layout, scene } = office();
    const cast = live.state.combatants;
    const [fooled, stayed] = Object.values(cast).filter((actor) => actor.side === "hostile");
    const source = cast["dispatcher"]!;
    const at = layout.pickup[0]!;
    player.dispatch = {
      handoff: { round: 2, exit: "reception", success: true, observers: [], at },
      bluff: {
        round: 3,
        exit: "reception",
        success: true,
        observers: [fooled!.id, stayed!.id],
        at,
      },
      escaped: { round: 4, exit: "staff" },
    };
    player.position = layout.exits[0]!.squares[0]!;
    player.officeSecurityDoorClosed = true;
    live.data[fooled!.id]!.dispatchResponded = ["bluff"];
    live.data[source.id]!.position = layout.exits[1]!.squares[0]!;
    live.data[source.id]!.exitReason = "withdrawn";
    source.defeated = true;
    live.state.round = 5;
    live.state.status = "resolved";
    const receipt = encounterEndReceipt(live);
    const result = JSON.parse(JSON.stringify(receipt.data)).sceneResult;
    const row = readPersistentScene({
      id: "s",
      campaign_id: "c",
      revision: 2,
      status: "resolved",
      manifest: { version: 1, scene },
      result,
    });
    expect(row.aftermath?.evidence).toEqual({
      takenRound: 2,
      doorClosed: true,
      leftVia: "Reception",
      dispatch: {
        actions: [
          { move: "handoff", round: 2, exit: "reception", success: true, unseen: true },
          { move: "bluff", round: 3, exit: "reception", success: true, responders: [fooled!.id] },
        ],
        escaped: { round: 4, exit: "staff" },
      },
    });
    for (const text of [receipt.summary, renderToStaticMarkup(<AdventureReport saved={row} />)]) {
      expect(text).toContain(
        source.name + " got the signed file out via Staff entrance in round 4.",
      );
      expect(text).toContain("You left via Reception.");
      expect(text).toContain(fooled!.name + " went after the empty folder");
      expect(text).not.toContain(stayed!.name + " went after");
      expect(text).not.toContain(source.name + " has withdrawn");
      expect(text).not.toContain("You got out with the signed file");
    }
    result.evidence.dispatch.escaped.round = 1;
    expect(readBattlefieldRecap(result)?.evidence).toBeUndefined();
    result.evidence.dispatch.escaped.round = 4;
    result.evidence.takenRound = null;
    result.evidence.leftVia = null;
    expect(readBattlefieldRecap(result)?.evidence).toBeUndefined();
  });
  it("credits the distraction, unseen handoff and failed bluff separately from the real exits", () => {
    const { live, player, layout } = office();
    const guards = Object.values(live.state.combatants).filter((a) => a.side === "hostile");
    const courier = live.state.combatants["dispatcher"]!;
    const at = layout.pickup[0]!;
    player.dispatch = {
      talk: { round: 1, success: true, observers: guards.map((g) => g.id), at },
      handoff: { round: 2, exit: "staff", success: true, observers: [], at },
      bluff: {
        round: 3,
        exit: "reception",
        success: false,
        observers: guards.map((g) => g.id),
        at,
      },
      escaped: { round: 4, exit: "staff" },
    };
    for (const guard of guards) live.data[guard.id]!.dispatchResponded = ["talk"];
    player.position = layout.exits[0]!.squares[0]!;
    live.data[courier.id]!.position = layout.exits[1]!.squares[0]!;
    live.data[courier.id]!.exitReason = "withdrawn";
    courier.defeated = true;
    live.state.round = 5;
    live.state.status = "resolved";
    const snapshot = () => JSON.parse(JSON.stringify(encounterEndReceipt(live).data));
    const account = (data: unknown) => jobApproach([{ type: "encounter_ended", data }], "River");
    const saved = snapshot();
    expect(account(saved)).toBe(
      [
        "You kept " +
          guards.map((g) => g.name).join(" and ") +
          " talking through a critical moment.",
        "You passed the original to " + courier.name + " unseen.",
        "The empty folder fooled nobody.",
        courier.name + " got the signed file out via Staff entrance in round 4.",
        "You left via Reception.",
      ].join(" "),
    );

    // Older receipts, a contradictory response or a witness who never
    // got a turn are not proof that the transfer was invisible.
    const handoff = saved.sceneResult.evidence.dispatch.actions[1];
    delete handoff.unseen;
    expect(account(saved)).not.toContain("unseen");
    handoff.unseen = true;
    handoff.responders = ["unknown"];
    expect(account(saved)).not.toContain("unseen");
    player.dispatch.handoff!.observers = [guards[0]!.id];
    expect(account(snapshot())).not.toContain("unseen");
  });

  it("can recover the original from a living courier on victory, never from a request alone", () => {
    const { live, layout, player, arena } = office();
    const witness = live.state.combatants["dispatcher"]!;
    player.dispatch = {
      handoff: { round: 1, exit: "staff", success: true, observers: [], at: layout.pickup[0]! },
    };
    const result = () => battlefieldResult({ ...live, arena, evidence: layout });
    live.state.status = "friendlies_lost";
    expect(result().evidence?.takenRound).toBeNull();
    live.state.status = "friendlies_won";
    expect(readBattlefieldRecap(result())?.evidence).toMatchObject({
      takenRound: 1,
      leftVia: null,
    });
    expect(battlefieldResultText(result())).toContain(
      "recovered the signed file from " + witness.name,
    );
    witness.hp = 0;
    expect(result().evidence?.takenRound).toBeNull();
    witness.hp = 6;
    witness.defeated = true;
    live.data[witness.id]!.exitReason = "withdrawn";
    player.dispatch.escaped = { round: 1, exit: "staff" };
    expect(result().evidence?.takenRound).toBeNull();
  });
  it("keeps the desk available on a failed handoff and distinguishes a later personal pickup", () => {
    const { live, layout, player } = office();
    const at = layout.pickup[0]!;
    player.dispatch = { handoff: { round: 1, exit: "staff", success: false, observers: [], at } };
    live.state.status = "friendlies_won";
    const desk = encounterEndReceipt(live);
    expect(desk.summary).toContain("signed file stayed at the desk");
    expect(desk.summary).toContain("backed away from the handoff");
    player.evidenceTakenRound = 2;
    player.position = layout.exits[1]!.squares[0]!;
    live.state.status = "resolved";
    expect(encounterEndReceipt(live).summary).toContain(
      "You secured the signed file in round 2 and left via Staff entrance.",
    );
  });
  it("carries the openings into Life, naming only the guard who actually answered", () => {
    const { live, layout, player, arena } = office();
    const guards = Object.values(live.state.combatants).filter((a) => a.side === "hostile");
    const id = guards[0]!.id;
    const attempt = {
      round: 1,
      success: true,
      at: layout.pickup[0]!,
      observers: guards.map((g) => g.id),
    };
    player.dispatch = {
      talk: attempt,
      doubt: { ...attempt, round: 2, observers: [id] },
      reinforcements: { ...attempt, round: 3, exit: "staff" },
    };
    live.data[id]!.dispatchResponded = ["talk", "doubt"];
    live.state.round = 3;
    live.state.status = "friendlies_won";
    const recap = readBattlefieldRecap(battlefieldResult({ ...live, arena, evidence: layout }))!;
    const report = dispatchDebrief(recap.evidence, recap.actors)!;
    expect(report.moments.map((m) => m.text)).toEqual([
      "You kept " + guards[0]!.name + " talking through a critical moment.",
      guards[0]!.name + " reconsidered the job after your warning.",
      "You claimed help was coming through Staff entrance.",
    ]);
    expect(recap.evidence?.takenRound).toBeNull();
  });
  it("distinguishes seeing a distraction from spending a turn on it", () => {
    const { live, layout, player, arena } = office();
    const guard = Object.values(live.state.combatants).find((actor) => actor.side === "hostile")!;
    const attempt = { round: 1, success: true, observers: [guard.id], at: layout.pickup[0]! };
    player.dispatch = { intercom: { ...attempt, exit: "staff" }, noise: { ...attempt, round: 2 } };
    live.data[guard.id]!.dispatchResponded = ["noise"];
    live.state.status = "friendlies_won";
    const recap = readBattlefieldRecap(battlefieldResult({ ...live, arena, evidence: layout }))!;
    const report = dispatchDebrief(recap.evidence, recap.actors)!;
    expect(report.moments[0]?.text).toBe("Your false page rang out at Staff entrance.");
    expect(report.highlight?.text).toContain(guard.name + " turned toward the crash.");
  });
  it("credits only the reviewer who stood down on their own turn, without awarding the file", () => {
    const { live, layout, scene, player, arena } = office();
    const [reviewer, other] = Object.values(live.state.combatants).filter(
      (a) => a.side === "hostile",
    );
    const verify = { round: 1, success: false, observers: [reviewer!.id], at: layout.pickup[0]! };
    player.dispatch = { verify };
    live.state.status = "friendlies_won";
    expect(encounterEndReceipt(live).summary).toContain("refused to sign off");

    verify.success = true;
    expect(encounterEndReceipt(live).summary).toContain("The chain of custody checked out.");
    expect(encounterEndReceipt(live).summary).not.toContain("stood down");
    for (const actor of [reviewer!, other!]) {
      actor.defeated = true;
      live.data[actor.id]!.exitReason = "withdrawn";
    }
    live.state.round = 2;
    live.data[other!.id]!.dispatchResponded = ["verify"];
    expect(encounterEndReceipt(live).summary).not.toContain("stood down");
    live.data[reviewer!.id]!.dispatchResponded = ["verify"];

    const result = battlefieldResult({ ...live, arena, evidence: layout });
    const saved = readPersistentScene({
      id: "s",
      campaign_id: "c",
      revision: 2,
      status: "resolved",
      manifest: { version: 1, scene },
      result: JSON.parse(JSON.stringify(result)),
    });
    expect(saved.aftermath?.evidence?.takenRound).toBeNull();
    const text = battlefieldResultText(result);
    expect(text).toContain(reviewer!.name + " stood down.");
    expect(text).not.toContain(reviewer!.name + " has withdrawn");
    expect(text).toContain(other!.name + " has withdrawn");
    const html = renderToStaticMarkup(<AdventureReport saved={saved} />);
    expect(html).toContain(reviewer!.name + " · Stood down");
    expect(html).toContain(other!.name + " · Withdrew");
    expect(html).toContain("The signed file stayed at the desk.");
  });
  it("only describes saved precautions, never an invented guard response or a second pickup", () => {
    const { live, player, layout, arena } = office();
    const at = layout.pickup[0]!;
    player.dispatch = {
      read: { round: 1, success: true, at, observers: [] },
      blackout: { round: 2, success: false, at, observers: [] },
      conceal: { round: 3, success: true, at, observers: [] },
    };
    live.state.round = 3;
    live.state.status = "friendlies_won";
    const result = battlefieldResult({ ...live, arena, evidence: layout });
    const report = result.evidence!.dispatch!;
    const actions = [...report.actions, { move: "bluff", round: 4, success: true, exit: "roof" }];
    const recap = readBattlefieldRecap({
      ...result,
      evidence: { ...result.evidence, dispatch: { actions } },
    })!;
    expect(recap.evidence?.takenRound).toBeNull();
    expect(dispatchDebrief(recap.evidence, recap.actors)?.moments.map((m) => m.text)).toEqual([
      "You picked up the guards’ tells.",
      "The office lights stayed on.",
      "You hid the original in a plain sleeve.",
    ]);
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
