import { describe, expect, it } from "vitest";
import { tagsOf } from "../places";
import { generateJob, isRetrievalBriefing, jobFromId, resolveRetrieval } from "../missions";
import { availableExits, getBeat, missionPayout, startMission } from "../mission";
import { composeRetrievalScene } from "../retrievalScene";
import { readBattlefieldSnapshot } from "../battlefieldSnapshot";
import { manifestAction } from "../warehouseManifest";

const offers = Array.from({ length: 300 }, (_, seed) => generateJob(seed)).filter(
  (mission) => mission.retrieval,
);

describe.each(["warehouse", "office"] as const)("generated %s retrieval", (recipe) => {
  const jobs = offers.filter((mission) => mission.retrieval?.recipe === recipe);

  it("carries the fixer's item and offered address into playable saved layouts", () => {
    expect(jobs.length).toBeGreaterThan(2);
    for (const mission of jobs) {
      const place = mission.offer!.placeKey!;
      expect(tagsOf(place)).toContain(recipe);
      expect(jobFromId(mission.id)).toEqual(mission);
      expect(mission.offer?.ask).toContain(mission.retrieval!.item.replace(/^the /, ""));
      const scene = composeRetrievalScene(mission, mission.id, place);
      const arena = readBattlefieldSnapshot(JSON.parse(JSON.stringify(scene.layout))).arena;
      const layout = arena.environment!.manifest!;
      expect(layout.item).toBe(mission.retrieval?.item);
      expect(scene.actors.map(({ name }) => name)).toEqual([mission.force?.members[0]?.name]);
      expect(getBeat(mission, "hook").gmBrief).toContain(mission.offer?.placeName);
      expect(getBeat(mission, "complication").playerBrief).toContain(mission.retrieval!.item);
      expect(getBeat(mission, "complication").playerBrief).toContain("One guard");
      expect(getBeat(mission, "complication").playerBrief).toContain(mission.offer?.placeName);
      // Run in Life, it is kept by a crew, and the fixer says so.
      if (mission.retrieval?.open)
        expect(mission.offer?.opposition).toMatch(/(?:two|three) of them/);
      else expect(mission.offer?.opposition).toBe("One guard is watching the pickup point.");
      expect(availableExits(mission, startMission(mission))[0]?.label).toBe(
        `Go to ${mission.offer?.placeName}`,
      );
      expect(isRetrievalBriefing(mission, mission.startBeatId)).toBe(true);
      expect(isRetrievalBriefing(mission, "complication")).toBe(true);
      expect(isRetrievalBriefing(mission, "legwork")).toBe(false);
      expect(missionPayout(mission)).toMatchObject({
        upfront: 0,
        onCompletion: missionPayout(mission)?.total,
      });
      expect(scene.locationKey).toBe(place);
      expect(arena.label).toContain(mission.offer?.placeName);
      expect(layout.pickup).not.toHaveLength(0);
      const exits = arena.environment!.interior!.connections.filter(
        ({ to, zoneId }) =>
          to === "outside" &&
          arena.environment!.zones.some(
            ({ id, rect }) =>
              id === zoneId &&
              layout.exit.some(
                ({ x, y }) =>
                  x > rect.x && x < rect.x + rect.width && y > rect.y && y < rect.y + rect.height,
              ),
          ),
      );
      expect(exits.length).toBe(recipe === "office" ? 2 : 1);
      const atPickup = {
        layout,
        at: layout.pickup[0]!,
        taken: false,
        actionReady: true,
        uncontested: true,
        canAct: true,
      };
      expect(manifestAction(atPickup, "pickup")).toBeNull();
      expect(manifestAction({ ...atPickup, actionReady: false }, "pickup")).toMatch(/Action spent/);
      expect(manifestAction(atPickup, "finish")).toBeTruthy();
      expect(manifestAction(atPickup, "extract")).toBeTruthy();
      const atExit = { ...atPickup, at: layout.exit[0]! };
      expect(manifestAction(atExit, "withdraw")).toBeNull();
      expect(manifestAction({ ...atExit, taken: true }, "extract")).toBeNull();
    }
  });

  it("requires an outcome to close the objective", () => {
    const mission = jobs[0]!;
    const runtime = { ...startMission(mission), currentBeatId: "climax" };
    expect(availableExits(mission, runtime)).toEqual([]);
    const delivered = resolveRetrieval(mission, runtime, true);
    const withdrew = resolveRetrieval(mission, runtime, false);
    expect(delivered.objectives[0]?.status).toBe("done");
    expect(withdrew.objectives[0]?.status).toBe("failed");
    expect(withdrew.status).toBe("completed");
  });
});
