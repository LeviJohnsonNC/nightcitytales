import { describe, expect, it } from "vitest";
import { readBattlefieldSnapshot } from "../battlefieldSnapshot";
import { extractionRendezvousOptions } from "../extractionScene";
import { centreOf, reachableTiles, samePoint, tileOf } from "../grid";
import { missionPayout } from "../mission";
import { generateJob } from "../missions";
import { EXTRACTION_CONTACT, extractionAdjacent } from "../officeExtraction";

describe("warehouse person extraction", () => {
  it.each([
    [290, 0],
    [573, 1],
    [115, 2],
  ])("offers two distinct reachable meetings on warehouse seed %i", (seed, family) => {
    const mission = generateJob(seed);
    expect(mission.extraction?.recipe).toBe("warehouse");
    expect(mission.offer?.pitch).toContain("warehouse rack hall");
    expect(mission.offer?.placeKey).toMatch(/^s[123]$/);
    expect(missionPayout(mission)).toMatchObject({ upfront: 0 });
    const { work, service } = extractionRendezvousOptions(
      mission,
      "test",
      mission.offer!.placeKey!,
    );

    expect(service.approach).toBeGreaterThan(work.approach);
    const exitDistance = (option: typeof work, exit: string) =>
      option.exitDistances.find(({ label }) => label === exit)!.distance;
    expect(exitDistance(service, "Loading exit")).toBeLessThan(exitDistance(work, "Loading exit"));
    expect(exitDistance(work, "Receiving exit")).toBeLessThan(
      exitDistance(service, "Receiving exit"),
    );
    expect(service.scene.actors[0]!.position).not.toEqual(work.scene.actors[0]!.position);
    expect(service.scene.actors[1]).toEqual(work.scene.actors[1]);

    for (const option of [work, service]) {
      const { arena } = readBattlefieldSnapshot(JSON.parse(JSON.stringify(option.scene.layout)));
      expect(arena.environment?.composition?.family).toBe(family);
      expect(arena.environment?.extraction?.meeting).toBe(option.meeting);
      expect(arena.environment?.manifest).toBeUndefined();
      const [contact, guard] = option.scene.actors;
      expect(contact).toMatchObject({
        id: EXTRACTION_CONTACT,
        name: mission.extraction!.contact,
        side: "neutral",
      });
      const reachable = [
        ...reachableTiles({
          arena,
          cover: {},
          from: tileOf(arena, arena.playerStart),
          allowance: Infinity,
          occupied: [contact!.position, guard!.position],
        }).values(),
      ].map(({ tile }) => centreOf(tile));
      expect(reachable.some((point) => extractionAdjacent(point, contact!.position))).toBe(true);
      expect(
        arena.environment!.extraction!.exits.map(({ label, squares }) => [
          label,
          squares.some((square) => reachable.some((point) => samePoint(point, square))),
        ]),
      ).toEqual([
        ["Loading exit", true],
        ["Receiving exit", true],
      ]);
    }
  });
});
