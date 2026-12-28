import { describe, expect, it } from "vitest";
import {
  composeScene,
  coverMaxHp,
  battlefieldFor,
  readBattlefieldSnapshot,
  snapshotBattlefield,
  encounterEndEventData,
  readSceneCombatEnd,
} from "../index";

describe("frozen scene geometry", () => {
  it("keeps geometry and HP when a template is edited after entry", () => {
    const arena = structuredClone(composeScene("intersection", 4).layout.arena);
    const snapshot = snapshotBattlefield(arena);
    const first = snapshot.arena.cover![0]!;
    const hp = coverMaxHp(first);
    arena.cover![0]!.rect.x += 2;
    arena.cover![0]!.material = "wood";
    const restored = readBattlefieldSnapshot(JSON.parse(JSON.stringify(snapshot)));
    expect(restored).toEqual(snapshot);
    expect(restored.arena.cover![0]!.rect.x).not.toBe(arena.cover![0]!.rect.x);
    expect(coverMaxHp({ ...first, material: "wood" })).toBe(hp);
    expect(battlefieldFor({ layout: restored })).toEqual(snapshot.arena);
  });

  it.each([
    (s: ReturnType<typeof snapshotBattlefield>) => {
      delete s.arena.environment;
    },
    (s: ReturnType<typeof snapshotBattlefield>) => {
      s.arena.extent.width = Infinity;
    },
    (s: ReturnType<typeof snapshotBattlefield>) => {
      s.arena.playerStart.x = 0;
    },
    (s: ReturnType<typeof snapshotBattlefield>) => {
      s.arena.cover![0]!.maxHp = -1;
    },
    (s: ReturnType<typeof snapshotBattlefield>) => {
      s.arena.cover!.push({ ...s.arena.cover![0]! });
    },
    (s: ReturnType<typeof snapshotBattlefield>) => {
      s.arena.hostileSlots.push(s.arena.playerStart);
    },
  ])("rejects malformed layouts instead of switching to open ground", (corrupt) => {
    const snapshot = composeScene("intersection", 4).layout;
    corrupt(snapshot);
    expect(() => readBattlefieldSnapshot(snapshot)).toThrow();
  });
});

it("returns named casualties, withdrawals and damaged objects without treating zero HP as death", async () => {
  const { battlefieldResult, battlefieldResultText } = await import("../battlefieldResult");
  const arena = composeScene("intersection", 4).layout.arena;
  const actor = {
    hp: 0,
    woundState: "mortal",
    position: { x: 3, y: 3 },
    side: "hostile",
    isPlayer: false,
  };
  const result = battlefieldResult({
    arena,
    cover: { [arena.cover![0]!.id]: 100 },
    state: {
      status: "friendlies_won",
      round: 3,
      order: [],
      activeIndex: 0,
      combatants: {
        dead: { ...actor, id: "dead", name: "Dead ganger", defeated: true },
        fled: { ...actor, id: "fled", name: "Lookout", defeated: true },
        ran: { ...actor, id: "ran", name: "A stranger", hp: 20, woundState: "none" },
        p: { ...actor, id: "p", name: "Player", side: "friendly", isPlayer: true, defeated: false },
      },
    } as never,
    data: {
      dead: { key: "rifle_ganger", position: { x: 17, y: 9 }, exitReason: "dead" },
      fled: { key: "lookout", position: { x: 17, y: 13 }, exitReason: "withdrawn" },
      ran: { key: "crowd_1", position: { x: 19, y: 13 }, exitReason: "withdrawn" },
      p: { key: "player", position: { x: 9, y: 19 } },
    },
  });
  expect(result.actors.find((a) => a.isPlayer)?.disposition).toBe("present");
  expect(result.objects[0]?.destroyed).toBe(true);
  const text = battlefieldResultText(result);
  expect(text).toContain("Dead ganger is dead");
  expect(text).toContain("Lookout has withdrawn");
  expect(text).not.toContain("stranger");
  expect(text).toContain("Player remains here at 0 HP, mortally wounded");
  expect(text).not.toContain("Player is dead");
  const receipt = encounterEndEventData({
    encounterId: "fight",
    status: "friendlies_won",
    sceneResult: result,
  });
  expect(readSceneCombatEnd(JSON.parse(JSON.stringify(receipt)))).toEqual({ title: arena.label });
  expect(
    readSceneCombatEnd(encounterEndEventData({ encounterId: "legacy", status: "friendlies_won" })),
  ).toBeNull();
});
