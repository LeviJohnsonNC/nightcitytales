import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import {
  battlefieldResult,
  composeAdventureScene,
  coverStatuses,
  encounterSceneContext,
  generateJob,
  getBeat,
  readPersistentScene,
  readSceneFacts,
  type PersistentScene,
} from "@/engine";
import { sceneReviewEncounter } from "@/features/dev/sceneReviewModel";
import { adventureSceneProof } from "@/features/dev/adventureSceneProof";
import { sceneLandmarks } from "@/features/play/combatBoard/landmarkModel";
import { adventureOpening } from "../adventureEncounter";
import { SceneContact } from "../SceneContact";

const proposal = {
  kind: "start_encounter" as const,
  name: "Cleanup",
  arena: "street",
  goal: "repel" as const,
  enemies: [{ key: "dispatcher", name: "Impostor", profile: "street_thug" }],
  scene: readSceneFacts({ locationType: "garage" }),
};

function inquiry(seed = 43) {
  const mission = generateJob(seed);
  const beat = getBeat(mission, "climax");
  const opening = adventureOpening(mission, beat, proposal);
  const scene = composeAdventureScene({
    identity: JSON.stringify(["c", mission.id, beat.id]),
    locationKey: mission.offer!.districtKey!,
    name: opening.name,
    enemies: opening.enemies,
    facts: opening.sceneFacts,
  })!;
  return { mission, beat, scene };
}

it("keeps the dispatcher neutral and the actual crew across office layouts, even with a conflicting GM cast", () => {
  const layouts = new Set();
  const sizes = new Set();
  for (let seed = 0; seed < 180; seed++) {
    if (!generateJob(seed).investigation) continue;
    const { mission, beat, scene } = inquiry(seed);
    const force = mission.force!.members;
    const env = scene.layout.arena.environment!;
    layouts.add(env.composition!.family);
    sizes.add(force.length);
    expect(env.recipe).toBe("office");
    expect(scene.context!.facts).toEqual(beat.scene);
    expect(
      scene.actors.filter((a) => a.side === "hostile").map((a) => [a.id, a.name, a.profile?.key]),
    ).toEqual(force.map((m) => [m.key, m.name, m.profile.key]));
    expect(scene.actors.find((a) => a.id === "dispatcher")).toMatchObject({
      name: mission.investigation!.source,
      side: "neutral",
      profile: null,
    });
    expect(scene.context!.entrances[0]!.targetId).toBe(
      env.interior!.connections.find((c) => c.from === "service" && c.to === "outside")!.zoneId,
    );
    expect(JSON.stringify(beat.scene)).not.toContain(mission.offer!.patronName);
    expect(getBeat(mission, "complication").scene).toBeUndefined();
    expect(beat.exits.map((e) => e.to)).toEqual(["evidence"]);
  }
  expect(layouts).toEqual(new Set([0, 1, 2]));
  expect(sizes).toEqual(new Set([1, 2, 3]));
});

it("still uses the proposed cast and facts on an ordinary beat without a prescribed scene", () => {
  const mission = generateJob(43);
  const plan = adventureOpening(mission, getBeat(mission, "complication"), proposal);
  expect(plan.enemies).toEqual(proposal.enemies);
  expect(plan.sceneFacts).toEqual(proposal.scene);
  expect(plan.goal).toBe(proposal.goal);
});

it("recovers the original doorway and all cover sections, but locates people at their current positions", () => {
  const { scene } = inquiry();
  const arena = scene.layout.arena;
  const origin = { source: { manifest: { version: 1, scene } } };
  const context = encounterSceneContext(JSON.parse(JSON.stringify(origin)))!;
  expect(encounterSceneContext({ version: 1 })).toBeUndefined();
  const live = sceneReviewEncounter(scene);
  const actors = live.state.order.map((id) => ({
    actor: live.state.combatants[id]!,
    data: live.data[id]!,
  }));
  const first = context.objects[0]!.coverIds[0]!;
  const cover = coverStatuses(arena, { [first]: 100 });
  live.data["dispatcher"]!.position = { x: 11, y: 11 };
  const places = sceneLandmarks(context, arena, actors, cover);
  const desk = places.find((p) => p.id === "desk")!;
  expect(desk.areas).toHaveLength(context.objects[0]!.coverIds.length);
  expect(desk.detail).toContain("Destroyed");
  expect(places.find((p) => p.id === "staff")!.areas).toEqual([
    arena.environment!.zones.find((z) => z.id === context.entrances[0]!.targetId)!.rect,
  ]);
  expect(places.find((p) => p.id === "dispatcher")).toMatchObject({
    detail: "Neutral",
    areas: [{ x: 10, y: 10 }],
  });
  live.state.combatants["dispatcher"]!.defeated = true;
  live.data["dispatcher"]!.exitReason = "withdrawn";
  expect(
    sceneLandmarks(context, arena, actors, cover).find((p) => p.id === "dispatcher"),
  ).toMatchObject({ detail: "Withdrew", areas: [] });
  context.entrances[0]!.targetId = "unknown";
  expect(() =>
    encounterSceneContext({ source: { manifest: { version: 1, scene: { ...scene, context } } } }),
  ).toThrow(/entrance binding/);
});

it("marks the saved exterior approach as closed and leaves old boards alone", () => {
  const scene = adventureSceneProof("intersection", 0);
  const arena = scene.layout.arena;
  const places = sceneLandmarks(scene.context, arena, [], coverStatuses(arena, {}));
  expect(places.find((p) => p.kind === "entrance")?.detail).toBe("Closed frontage");
  expect(sceneLandmarks(undefined, arena, [], [])).toEqual([]);
});

it("revisits the result only on this Job beat and in Life at this location, with no restaging", () => {
  const { mission, beat, scene } = inquiry();
  const live = sceneReviewEncounter(scene);
  const guard = scene.actors.find((a) => a.side === "hostile")!.id;
  live.state.combatants[guard]!.defeated = true;
  live.data[guard]!.exitReason = "withdrawn";
  live.state.status = "friendlies_won";
  const result = battlefieldResult({
    state: live.state,
    arena: scene.layout.arena,
    data: live.data,
    cover: { [scene.context!.objects[0]!.coverIds[0]!]: 2 },
  });
  const row = {
    id: "s",
    campaign_id: "c",
    revision: 2,
    status: "resolved",
    encounter_id: "e",
    manifest: { version: 1, scene },
    result,
    summary: "A stale account of the fight.",
  };
  const saved = readPersistentScene(row);
  function render(
    data: PersistentScene | null,
    phase = "job",
    location = scene.locationKey,
    at = beat,
  ) {
    const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
    client.setQueryData(["scene", "c", location, phase], data);
    return renderToStaticMarkup(
      <QueryClientProvider client={client}>
        <SceneContact
          campaignId="c"
          phase={phase}
          location={location}
          job={{ missionId: mission.id, beat: at, busy: false }}
        />
      </QueryClientProvider>,
    );
  }
  const brief = render(null);
  expect(brief).toContain("Ivo Fen");
  expect(brief).toContain("Transfer desk");
  expect(brief).toContain("Staff entrance");
  expect(brief).not.toContain("Enter combat");
  const ready = readPersistentScene({
    ...row,
    status: "ready",
    result: null,
    revision: 0,
    encounter_id: null,
  });
  expect(render(ready)).toContain("Resume combat entry");
  expect(render(ready, "life")).toBe("");
  expect(render(ready, "job", scene.locationKey, getBeat(mission, "evidence"))).toBe("");
  for (const phase of ["job", "life"]) {
    const html = render(saved, phase);
    expect(html).toContain("Fight over");
    expect(html).toContain("Staff entrance");
    expect(html).toContain("Transfer desk");
    expect(html).toContain("Withdrew");
    expect(html).toContain("Damaged");
    expect(html).not.toMatch(/dead|stale account|Enter combat|Resume combat/i);
  }
  expect(render(saved, "job", scene.locationKey, getBeat(mission, "evidence"))).toBe("");
  expect(render(saved, "life", "the_glen")).toBe("");
  expect(render(saved, "aftermath")).toBe("");
  expect(render(readPersistentScene({ ...row, result: { ...result, version: 99 } }), "life")).toBe(
    "",
  );
});
