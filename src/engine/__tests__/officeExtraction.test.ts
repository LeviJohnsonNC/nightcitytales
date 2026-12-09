import { describe, expect, it } from "vitest";
import { battlefieldResult, battlefieldResultText } from "../battlefieldResult";
import { readBattlefieldSnapshot } from "../battlefieldSnapshot";
import { centreOf, reachableTiles, samePoint, tileOf } from "../grid";
import { readExtractionCombatEnd } from "../ledger";
import { advance, availableExits, missionPayout, startMission } from "../mission";
import { generateJob, resolveSiteCombat } from "../missions";
import { EXTRACTION_CONTACT, extractionAdjacent, extractionFollowPath } from "../officeExtraction";
import { extractionRendezvousOptions } from "../extractionScene";
import type { Combatant, EncounterState } from "../encounter";

const character = {
  name: "Player",
  side: "friendly",
  isPlayer: true,
  id: "p",
  hp: 40,
  defeated: false,
  woundState: "none",
} as Combatant;

describe("generated Office extraction", () => {
  it.each([15, 49, 161])("binds seed %i to a reachable contact and both exits", (seed) => {
    const job = generateJob(seed);
    expect(generateJob(seed + 2 ** 32)).toEqual(job);
    const place = job.offer!.placeKey!;
    const { work, service } = extractionRendezvousOptions(job, "test", place);
    const scene = work.scene;
    expect(service.approach).toBeGreaterThan(work.approach);
    const toService = (option: typeof work) =>
      option.exitDistances.find(({ label }) => label === "Service exit")!.distance;
    expect(toService(service)).toBeLessThan(toService(work));
    const saved = readBattlefieldSnapshot(JSON.parse(JSON.stringify(service.scene.layout)));
    expect(saved.arena.environment!.extraction!.meeting).toBe("service");
    expect(service.scene.actors[0]!.position).not.toEqual(scene.actors[0]!.position);
    expect(service.scene.actors[1]).toEqual(scene.actors[1]);
    expect(service.scene.layout.arena.cover).toEqual(scene.layout.arena.cover);
    const { arena } = readBattlefieldSnapshot(scene.layout);
    const contact = scene.actors.find(({ id }) => id === EXTRACTION_CONTACT)!;
    const guard = scene.actors.find(({ side }) => side === "hostile")!;
    expect(job.offer?.pitch).toContain(contact.name);
    expect(arena.label).toContain(job.offer!.placeName!);
    expect(scene.actors).toHaveLength(2);
    const reachable = [
      ...reachableTiles({
        arena,
        cover: {},
        from: tileOf(arena, arena.playerStart),
        allowance: Infinity,
        occupied: [guard.position, contact.position],
      }).values(),
    ].map(({ tile }) => centreOf(tile));
    expect(reachable.some((p) => extractionAdjacent(p, contact.position))).toBe(true);
    expect(
      arena.environment!.extraction!.exits.map(({ label, squares }) => [
        label,
        squares.some((square) => reachable.some((p) => samePoint(p, square))),
      ]),
    ).toEqual([
      ["Reception exit", true],
      ["Service exit", true],
    ]);

    const offer = startMission(job);
    const climax = advance(job, offer, availableExits(job, offer)[0]!.to);
    expect(availableExits(job, climax)).toEqual([]);
    expect(resolveSiteCombat(job, climax, true).objectives[0]!.status).toBe("done");
    expect(resolveSiteCombat(job, climax, false).objectives[0]!.status).toBe("failed");
    expect(missionPayout(job)).toMatchObject({
      upfront: 0,
      onCompletion: missionPayout(job)!.total,
    });
  });

  it("uses the saved contact position and command to price the ending", () => {
    const job = generateJob(15);
    const { layout } = extractionRendezvousOptions(job, "test", job.offer!.placeKey!).work.scene;
    const { arena } = layout;
    const position = arena.environment!.extraction!.exits[0]!.squares[0]!;
    const state: EncounterState = {
      status: "resolved",
      round: 3,
      order: ["p", "c"],
      activeIndex: 0,
      combatants: {
        p: character,
        c: {
          ...character,
          id: "c",
          name: job.extraction!.contact,
          isPlayer: false,
          side: "neutral",
        },
      },
    };
    const data = {
      p: { key: "player", position },
      c: {
        key: EXTRACTION_CONTACT,
        position: { ...position, x: position.x + 2 },
        escortFollowing: true as const,
      },
    };
    const result = battlefieldResult({ arena, state, cover: {}, data });
    const receipt = { sceneResult: result, origin: { missionId: job.id } };
    expect(readExtractionCombatEnd(receipt)).toEqual({ missionId: job.id, outcome: "escaped" });
    expect(battlefieldResultText(result)).toBe(`You got out with ${job.extraction!.contact}.`);

    const waited = battlefieldResult({
      arena,
      state,
      cover: {},
      data: { ...data, c: { key: EXTRACTION_CONTACT, position: data.c.position } },
    });
    expect(waited.extraction?.outcome).toBe("withdrew");
    const down = battlefieldResult({
      arena,
      cover: {},
      data,
      state: {
        ...state,
        combatants: { ...state.combatants, c: { ...state.combatants["c"]!, hp: 0 } },
      },
    });
    expect(down.extraction?.outcome).toBe("withdrew");
  });

  it("routes the contact around an occupied square and stops at their Move budget", () => {
    const job = generateJob(15);
    const { layout, actors } = extractionRendezvousOptions(job, "test", job.offer!.placeKey!).work
      .scene;
    const { arena } = layout;
    const from = actors[0]!.position;
    const occupied = [actors[1]!.position];
    const toward = arena.playerStart;
    const full = extractionFollowPath({
      arena,
      cover: {},
      from,
      toward,
      occupied,
      squares: Infinity,
    });
    const short = extractionFollowPath({ arena, cover: {}, from, toward, occupied, squares: 2 });
    expect(full.some((point) => occupied.some((at) => samePoint(point, at)))).toBe(false);
    expect(extractionAdjacent(full.at(-1)!, toward)).toBe(true);
    expect(short.length).toBeGreaterThan(1);
    expect(short).toEqual(full.slice(0, short.length));
    expect(extractionAdjacent(short.at(-1)!, toward)).toBe(false);
  });
});
