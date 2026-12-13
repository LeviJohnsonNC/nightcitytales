import { reactionCamera } from "../combatBoard/reactionCamera";
import { departureLabel } from "../combatDisposition";
import { strideCell, actingCell } from "../courtyard/actingPoses";
import { recoveryFrame, courierBeat } from "../combatBeat";
import {
  frameDuration,
  paceExchange,
  moveProgress,
  publishCombatFrames,
  subscribeCombatFrames,
  type PlaybackFrame,
} from "../combatPlayback";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import {
  bindEvidence,
  composeAdventureScene,
  composeEvacuation,
  generateJob,
  getBeat,
  LAST_CALL_SITES,
  type Point,
} from "@/engine";
import { sceneReviewEncounter } from "@/features/dev/sceneReviewModel";
import { CombatPortrait } from "../CombatPortrait";
import { ShiftBadge, ShiftDiagram } from "../ShiftCharacter";
import { ActorMarkersLayer } from "../combatBoard/ActorMarkersLayer";
import { DispatchEffects, DispatchFileBadge } from "../combatBoard/DispatchEffects";
import { dispatchPins } from "../combatBoard/dispatchPins";
import { pinBox } from "../calloutPlacement";
import { movementOverlay } from "../combatBoard/useMovementOverlay";
import { dispatchLighting } from "../courtyard/dispatchLighting";
import { nightFor } from "../courtyard/nightLighting";
import { officeLights } from "../courtyard/officeFinish";
import { crewFrame, shiftFrame, STEP_MS } from "../courtyard/shiftAnimation";
import { dispatchGuards } from "../dispatchAppearance";
import { dispatchCues, dispatchReply } from "../dispatchCues";
import { fieldLook, shiftLook } from "../lastCallAppearance";

function office() {
  const mission = generateJob(37587);
  const scene = composeAdventureScene({
    identity: "dispatch",
    locationKey: "reclamation_zone",
    name: "Inquiry",
    facts: getBeat(mission, "climax").scene,
    enemies: mission.force!.members.map(({ key, name, profile }) => ({
      key,
      name,
      profile: profile.key,
    })),
  })!;
  scene.context!.evidence = bindEvidence(scene.layout.arena, scene.context!);
  const live = sceneReviewEncounter(scene);
  const guards = live.state.order.filter((id) => live.state.combatants[id]!.side === "hostile");
  const player = live.data["player"]!;
  const attempt = { round: 1, success: true, at: player.position, observers: guards };
  const render = (scenic = true) =>
    renderToStaticMarkup(
      <DispatchEffects
        cues={dispatchCues(live)!}
        project={(p: Point) => p}
        ui={1}
        scenic={scenic}
      />,
    );
  return { live, guards, player, attempt, render };
}

it("assigns individual looks from saved guard keys independently of initiative", () => {
  const { live, guards } = office();
  expect(guards.length).toBeGreaterThan(0);
  live.state.order.reverse();
  for (const id of [...guards, "player", "dispatcher"]) {
    const actor = live.state.combatants[id]!;
    const look = shiftLook(false, actor, live.data[id]!.key, live.sceneContext)!;
    expect(look.id).toBe(
      id === "player"
        ? "runner"
        : id === "dispatcher"
          ? id
          : dispatchGuards[guards.indexOf(id)]!.id,
    );
    expect(shiftLook(false, actor, live.data[id]!.key)).toBeUndefined();
    for (const markup of [
      <ShiftBadge look={look} />,
      <ShiftDiagram look={look} />,
      <CombatPortrait name={actor.name} look={look} />,
    ])
      expect(renderToStaticMarkup(markup)).toContain(`data-shift="${look.id}"`);
  }
  expect(
    dispatchCues(
      sceneReviewEncounter(composeEvacuation("shift", "north_heywood", LAST_CALL_SITES[0]!)),
    ),
  ).toBeNull();
});

it("keeps the folder with the moving courier even when the neutral marker is quiet", () => {
  const { live, player, attempt, guards } = office();
  player.dispatch = {
    handoff: { ...attempt, exit: "staff", observers: [] },
    verify: attempt,
    noise: attempt,
  };
  const movement = movementOverlay({
    actorId: "dispatcher",
    kind: "move",
    sequence: 1,
    live,
    text: "Move",
    path: [live.data["dispatcher"]!.position, live.sceneContext!.evidence!.exits[1]!.squares[0]!],
  });
  const render = () =>
    renderToStaticMarkup(
      <ActorMarkersLayer
        cues={dispatchCues(live)}
        actors={Object.values(live.state.combatants).map((actor) => ({
          actor,
          data: live.data[actor.id]!,
        }))}
        controls={[]}
        movement={movement}
        lockedId={null}
        pointedId={null}
        hovered={null}
        focused={null}
        project={movement!.project}
        toScreen={(p) => p}
        scenic
        scenicUnitTop={38}
        boardSize={{ width: 1100, height: 680 }}
        blocker={null}
        cover={[]}
        ui={1}
      />,
    );
  expect(render().match(/data-folder="original"/g)).toHaveLength(1);
  expect(render()).toContain("Standing down on their turn");
  const id = guards[0]!;
  expect(dispatchCues(live)!.diverted.has(id)).toBe(false);
  live.data[id]!.dispatchResponded = ["verify"];
  live.state.combatants[id]!.defeated = true;
  expect(render()).not.toContain("Standing down on their turn");
});

it("fits the full exit buttons on a portrait phone without floating over the camera or each other", () => {
  const { live } = office();
  const layout = live.sceneContext!.evidence!;
  const camera = { left: 62, right: 384, top: 8, bottom: 52 };
  const place = (p: Point) =>
    p === layout.exits[0]!.squares[0] ? { x: 8, y: 78 } : { x: 384, y: 190 };
  const { markers } = dispatchPins({
    layout,
    taken: true,
    desk: undefined,
    door: undefined,
    project: place,
    toScreen: (p) => p,
    actors: [],
    scale: 2,
    unitTop: 54,
    boardSize: { width: 390, height: 228 },
    reserved: [camera],
    stop: null,
  });
  for (const { at, offset } of markers) {
    const p = place(at);
    const box = pinBox({ x: p.x + offset!.x, y: p.y + offset!.y }, 126, 28);
    expect(box.left).toBeGreaterThanOrEqual(5);
    expect(box.right).toBeLessThanOrEqual(385);
    expect(box.bottom).toBeLessThanOrEqual(223);
    expect(box.top).toBeGreaterThan(camera.bottom);
  }
});

it("routes the signed file pin away from a blocker, door and courier on top of the desk", () => {
  const { live } = office();
  const layout = live.sceneContext!.evidence!;
  const blocker = pinBox({ x: 410, y: 132 }, 90, 16);
  const area = { x: 459, y: 189, width: 2, height: 2 };
  const { markers, doorOffset } = dispatchPins({
    layout,
    taken: false,
    desk: { id: "desk", label: "Desk", detail: "", kind: "object", areas: [area] },
    door: { ...area, x: 582 },
    project: (p) => p,
    toScreen: (p) => p,
    actors: [
      {
        actor: live.state.combatants["dispatcher"]!,
        data: { ...live.data["dispatcher"]!, position: { x: 380, y: 182 } },
      },
    ],
    scale: 1,
    unitTop: 54,
    boardSize: { width: 1120, height: 408 },
    reserved: [blocker],
    stop: null,
  });
  const pin = markers[0]!;
  const box = pinBox({ x: pin.at.x + pin.offset!.x, y: pin.at.y + pin.offset!.y }, 126, 28);
  const door = pinBox({ x: 583 + doorOffset!.x, y: 190 + doorOffset!.y }, 86, 28);
  for (const obstacle of [door, blocker, pinBox({ x: 380, y: 155 }, 54, 74)])
    expect(
      box.right <= obstacle.left ||
        box.left >= obstacle.right ||
        box.top >= obstacle.bottom ||
        box.bottom <= obstacle.top,
    ).toBe(true);
});

it("packs a six-frame dispatcher stride and up to three guard uniforms without disturbing ordinary actors", () => {
  const frames = new Set<number>();
  for (const look of [...dispatchGuards, undefined]) {
    for (let base = 16; base < 32; base++) {
      const cell = shiftFrame(base, look);
      expect(cell % 8).toBe(base % 8);
      frames.add(cell);
    }
  }
  expect([...frames].sort((a, b) => a - b)).toEqual(Array.from({ length: 64 }, (_, i) => i));
  for (let i = 0; i < 6; i++) expect(crewFrame(0, "walk", true, i * STEP_MS, 1)).toBe(9 + i);
  expect(crewFrame(0, "aim", true, 0, 1)).toBe(6);
  expect(crewFrame(0, "dead", true, 0, 1)).toBe(8);
});

it("carries a single real file separately from a decoy, and retires each diversion with its last observer", () => {
  const { live, player, attempt, guards, render } = office();
  player.dispatch = {
    handoff: { ...attempt, observers: [], exit: "staff" },
    bluff: { ...attempt, exit: "reception" },
  };
  const cues = dispatchCues(live)!;
  expect([...cues.files.entries()]).toEqual([
    ["dispatcher", "original"],
    ["player", "empty"],
  ]);
  for (const file of cues.files.values()) {
    const markup = renderToStaticMarkup(
      <DispatchFileBadge file={file} desk={cues.desk} foot={player.position} ui={1} />,
    );
    expect(markup).toContain(`data-folder="${file}"`);
  }
  expect(cues.diverted.size).toBe(guards.length);
  expect(render().match(/data-lure="bluff"/g)).toHaveLength(1);
  guards.forEach((id) => (live.data[id]!.dispatchResponded = ["bluff"]));
  const frame = {
    kind: "move" as const,
    sequence: 1,
    actorId: guards[0]!,
    live,
    text: "Moving",
    radio: true,
  };
  expect(dispatchCues(live, frame)!.diverted.size).toBe(1);
  expect(dispatchCues(live, frame)!.files.get("player")).toBe("empty");
  expect(dispatchCues(live, { ...frame, animate: false })!.diverted.size).toBe(0);
  expect(dispatchCues(live, { ...frame, radio: false })!.diverted.size).toBe(0);
  expect(dispatchCues(live, { ...frame, kind: "status" })!.diverted.size).toBe(0);
  expect(render()).not.toContain("data-lure");
  expect([...dispatchCues(live)!.files.keys()]).toEqual(["dispatcher"]);
  player.dispatch.escaped = { round: 2, exit: "staff" };
  expect(dispatchCues(live)!.files.size).toBe(0);
});

it("respects direct pickups, sleeves and failed checks, and never misdirects a witness to the switch", () => {
  const { live, attempt, player, render } = office();
  player.dispatch = { handoff: { ...attempt, success: false, exit: "staff" }, conceal: attempt };
  expect(render()).toContain('data-folder="sleeve"');
  player.evidenceTakenRound = 1;
  expect(render()).not.toContain("data-folder");
  expect([...dispatchCues(live)!.files.entries()]).toEqual([["player", "sleeve"]]);
  delete player.evidenceTakenRound;
  player.dispatch = { noise: attempt, handoff: { ...attempt, exit: "staff" } };
  expect(dispatchCues(live)!.diverted.size).toBe(0);
});

it("renders a saved shutter and relights surfaces in place on a successful blackout only", () => {
  const { live, player, attempt, render } = office();
  player.dispatch = { blackout: { ...attempt, success: false } };
  expect(render()).toContain('data-dispatch-power="normal"');
  expect(render()).toContain('data-shutter="open"');
  player.officeSecurityDoorClosed = true;
  player.dispatch.blackout = attempt;
  expect(render()).toContain('data-shutter="closed"');
  expect(render()).toContain('data-dispatch-power="backup"');
  const env = live.layout!.arena.environment!;
  const panels = officeLights(env);
  expect(render(false).match(/<ellipse/g)).toHaveLength(panels.length);
  expect(render()).not.toContain("<ellipse");
  const normal = nightFor(env)!;
  const emergency = dispatchLighting(normal, panels);
  expect(emergency.config.ambient[0]).toBeLessThan(normal.ambient[0]);
  for (const [i, light] of emergency.lights.entries()) {
    expect(light).toMatchObject({ ...panels[i], color: expect.any(Array) });
    expect(light.color[0]).toBe(panels[i]!.color[0]);
    expect(light.color[1]).toBeLessThan(panels[i]!.color[1]);
    expect(light.color[2]).toBeLessThan(panels[i]!.color[2]);
  }
});

it("marks only the distracted guards, even after their replies, and retires the cue on time", () => {
  const { live, guards, player, attempt } = office();
  const id = guards[0]!;
  player.dispatch = { talk: { ...attempt, observers: [id] } };
  live.data[id]!.dispatchResponded = ["talk"];
  live.state.round = 2;
  expect([...dispatchCues(live)!.attention]).toEqual([[id, "Distracted through R2"]]);
  live.state.round = 3;
  expect(dispatchCues(live)!.attention.size).toBe(0);
  player.dispatch.doubt = { ...attempt, round: 3, observers: [id] };
  expect(dispatchCues(live)!.attention.get(id)).toMatch(/Morale/);
  live.data[id]!.dispatchResponded!.push("doubt");
  expect(dispatchCues(live)!.attention.size).toBe(0);
});

it.each(["talk", "scatter", "reinforcements"] as const)(
  "uses different replies for two guards reacting to %s",
  (move) => {
    expect(dispatchReply(move, "Reception", true)).not.toEqual(
      dispatchReply(move, "Reception", false),
    );
  },
);

it("adds one return of the original after victory, never on a genuine exit or a failed transfer", () => {
  const { live, guards, player, attempt } = office();
  const last: PlaybackFrame = {
    live,
    sequence: 1,
    kind: "status",
    actorId: guards[0]!,
    text: "Withdraws",
  };
  const carrier = live.state.combatants["dispatcher"]!;
  player.dispatch = { handoff: { ...attempt, exit: "staff" } };
  expect(recoveryFrame(last)).toBeNull();
  live.state.status = "friendlies_won";
  const before = structuredClone(live);
  const seen: PlaybackFrame[] = [];
  const stop = subscribeCombatFrames("office", (frames) => seen.push(...frames));
  publishCombatFrames("office", [last, { ...last, actorId: guards[1]! }]);
  stop();
  expect(seen.map((f) => f.beat?.kind)).toEqual([undefined, undefined, "recover"]);
  expect(seen.at(-1)).toMatchObject({
    actorId: "dispatcher",
    targetId: "player",
    text: expect.stringContaining("inside the office"),
  });
  expect(live).toEqual(before);
  expect(recoveryFrame({ ...last, kind: "turn" })).toBeNull();
  player.dispatch.handoff!.success = false;
  expect(recoveryFrame(last)).toBeNull();
  player.dispatch.handoff!.success = true;
  carrier.hp = 0;
  expect(recoveryFrame(last)).toBeNull();
  carrier.hp = 20;
  carrier.defeated = true;
  const courier = live.data["dispatcher"]!;
  courier.exitReason = "withdrawn";
  courier.position = live.sceneContext!.evidence!.exits.find(
    (e) => e.label === "Staff entrance",
  )!.squares[0]!;
  expect(departureLabel(live, "dispatcher")).toBe("Withdrew");
  player.dispatch.escaped = { round: 2, exit: "staff" };
  expect(departureLabel(live, "dispatcher")).toBe("File outside · R2");
  expect(recoveryFrame(last)).toBeNull();
  expect(courierBeat("staff", true).speech).toContain("Staff entrance");
  expect(courierBeat("staff", false).speech).toBeUndefined();
});

it("holds the foot during the reply and restores the ordinary camera for skip or reduced motion", () => {
  const { live, guards } = office();
  const path = [
    { x: 5, y: 5 },
    { x: 7, y: 5 },
  ];
  const frame: PlaybackFrame = {
    live,
    sequence: 1,
    kind: "move",
    actorId: guards[0]!,
    text: "Reply",
    beat: { kind: "divert", label: "Reception" },
    path,
  };
  const board = { width: 390, height: 243 };
  const project = (p: Point) => p;
  expect(moveProgress(frame, 410)).toBe(0);
  expect(moveProgress(frame, 650)).toBeGreaterThan(0);
  expect(moveProgress(frame, frameDuration(frame))).toBe(1);
  expect(actingCell(frame.beat, 50)).not.toBe(actingCell(frame.beat, 300));
  expect(reactionCamera(frame, project, board)?.zoom).toBeGreaterThan(1);
  expect(reactionCamera({ ...frame, animate: false }, project, board)).toBeNull();
  expect(reactionCamera({ ...frame, beat: undefined }, project, board)).toBeNull();
  expect(reactionCamera(frame, project, { width: 844, height: 120 })).toBeNull();
});

it("keeps four distinct stride cells separate from speech and planted stances", () => {
  const steps = [0, 150, 300, 450].map(strideCell);
  expect(new Set(steps).size).toBe(4);
  expect(steps).not.toContain(actingCell(undefined, 0));
  expect(strideCell(600)).toBe(steps[0]);
});

it("keeps ordinary combat uniforms stable across initiative and distinguishes rank and allegiance", () => {
  const actor = { name: "Runner", isPlayer: false, side: "hostile" as const };
  const look = fieldLook(actor, { key: "a" });
  expect(look?.id).toBe("street");
  expect(fieldLook({ ...actor, name: "Renamed" }, { key: "a" })).toEqual(look);
  expect(fieldLook(actor, { key: "b" })?.trim).not.toBe(look?.trim);
  expect(fieldLook(actor, { key: "a", threatRole: "boss" })?.id).toBe("chief");
  expect(fieldLook({ ...actor, side: "friendly" }, { key: "a" })?.id).toBe("support");
  expect(fieldLook({ ...actor, side: "neutral" }, { key: "a" })).toBeUndefined();
});

it("holds one composition from a rescue walk through its reply, including nearby runners", () => {
  const live = sceneReviewEncounter(
    composeEvacuation("closing", "north_heywood", LAST_CALL_SITES[0]),
  );
  const actorId = live.state.order.find((id) => live.state.combatants[id]?.side === "neutral")!;
  const path = [
    { x: 3, y: 5 },
    { x: 5, y: 5 },
  ];
  live.data[actorId]!.position = path[1]!;
  live.data["player"]!.position = { x: 7, y: 5 };
  const [walk, reply] = paceExchange(
    [
      { live, kind: "move", actorId, path, sequence: 1, text: "Heads out" },
      {
        live,
        kind: "status",
        actorId,
        beat: { kind: "escape", label: "Safe", speech: "Clear" },
        sequence: 2,
        text: "Safe",
      },
      {
        live,
        kind: "move",
        actorId: "next",
        path: [
          { x: 9, y: 5 },
          { x: 11, y: 5 },
        ],
        sequence: 3,
        text: "Next",
      },
    ],
    "Quick",
  );
  const size = { width: 844, height: 260 };
  const project = (p: Point) => ({ x: p.x * 24, y: p.y * 24 });
  expect(walk?.nearby).toEqual({ x: 9, y: 5 });
  expect(reactionCamera(walk, project, size)).not.toBeNull();
  expect(reactionCamera(walk, project, size)).toEqual(reactionCamera(reply, project, size));
});
