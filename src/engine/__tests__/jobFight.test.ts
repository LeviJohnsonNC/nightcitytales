import { describe, expect, it } from "vitest";
import {
  arenaForPlace,
  calledTo,
  composeAdventureScene,
  composeJobFight,
  generateJob,
  getBeat,
  goesForSomebody,
  holdJobFight,
  spokenFor,
  standoffAfter,
  tileOf,
  type JobOpening,
  type Standoff,
} from "@/engine";
import { jobFightEventData, readJobFight } from "../ledger";
import { readSceneFacts } from "../sceneFacts";
import { jumpTheOrder, type EncounterState } from "../encounter";

const about = { others: [], typed: true, again: false };
const opening = (over: Partial<JobOpening> = {}): JobOpening => ({
  name: "Two on the door",
  goal: "repel",
  arena: "alley",
  enemies: [
    { key: "a", name: "Dice", profile: "street_thug" },
    { key: "b", name: "Marrow", profile: "street_thug" },
  ],
  ...over,
});
const where = { identity: "job", locationKey: "g6" };
const left = (held: ReturnType<typeof holdJobFight>, over: Partial<Standoff> = {}) => ({
  ...standoffAfter(held.fight, []),
  ...over,
});

describe("a job's fight, held", () => {
  it("comes back off the ledger as it went in", () => {
    const scene = getBeat(generateJob(37587), "climax")!.scene!;
    for (const held of [
      holdJobFight(opening(), about),
      holdJobFight(opening({ sceneFacts: scene }), { ...about, again: true }),
    ])
      expect(readJobFight(JSON.parse(JSON.stringify(jobFightEventData(held))))).toEqual(held);
    expect(readJobFight({})).toBeNull();
    expect(readJobFight({ job_fight: { fight: {}, opening: {} } })).toBeNull();
  });

  it("gives a stock name a face and leaves a real one alone", () => {
    const booster = { profile: "booster" };
    expect(calledTo({ ...booster, name: "Boostergang Chromer 2" })).toBe("The second booster");
    expect(calledTo({ ...booster, name: "Boostergang Chromer" })).toBe("The booster");
    expect(calledTo({ ...booster, name: "Dice" })).toBe("Dice");
  });

  it("knows words that go for somebody", () => {
    for (const words of ["I shoot the guard", "go for the big one", "I pull my knife"])
      expect(goesForSomebody(words)).toBe(true);
    for (const words of ["I knock and wait", "ask them who they work for"])
      expect(goesForSomebody(words)).toBe(false);
  });
});

describe("the map it starts on", () => {
  const grounds = ["alley", "market", "street", arenaForPlace("g6"), arenaForPlace("g2")];
  const kinds = ["office", "nightclub", "residential", "warehouse", "garage"] as const;
  const every = [
    ...grounds.map((arena) => opening({ arena })),
    ...kinds.map((locationType) =>
      opening({ sceneFacts: readSceneFacts({ locationType, crowd: "none" }) }),
    ),
  ];

  it("is the job's own when nothing has changed", () => {
    for (const o of every) {
      const held = holdJobFight(o, about);
      expect(composeJobFight(held, left(held), where)).toEqual(
        composeAdventureScene({ ...o, ...where, facts: o.sceneFacts }),
      );
    }
  });

  it("is without whoever left, with whoever was called, and nobody on top of anybody", () => {
    let maps = 0;
    for (const o of every) {
      const held = holdJobFight(o, about);
      const now = left(held, {
        against: [{ ...held.fight.against[1]!, kind: "fists" }],
        backup: { id: "backup", name: "The patrol officer", kind: "cop" },
        edge: "door",
      });
      const scene = composeJobFight(held, now, where);
      if (!scene) continue;
      maps++;
      const { arena } = scene.layout;
      const hostile = scene.actors.filter((a) => a.side === "hostile");
      expect(hostile.map((a) => a.name)).toEqual(["Marrow"]);
      expect(scene.actors.filter((a) => a.side === "friendly").map((a) => a.id)).toEqual([
        "backup",
      ]);
      const spots = [arena.playerStart, ...scene.actors.map((a) => a.position)].map((p) => {
        const { col, row } = tileOf(arena, p);
        return `${col},${row}`;
      });
      expect(new Set(spots).size).toBe(spots.length);
    }
    expect(maps).toBeGreaterThan(5);
  });

  it("is without what was wrecked", () => {
    const held = holdJobFight(opening(), about);
    const { cover } = composeJobFight(held, left(held), where)!.layout.arena;
    const piece = cover![0]!.id;
    const thing = { piece } as Standoff["wrecked"][number];
    const after = composeJobFight(held, left(held, { wrecked: [thing] }), where)!;
    expect(after.layout.arena.cover!.map((p) => p.id)).toEqual(
      cover!.map((p) => p.id).filter((id) => id !== piece),
    );
  });

  it("never offers up the furniture a job is about", () => {
    const scene = getBeat(generateJob(37587), "climax")!.scene!;
    const held = holdJobFight(opening({ sceneFacts: scene }), about);
    expect(spokenFor(composeJobFight(held, left(held), where)!).size).toBeGreaterThan(0);
  });
});

it("moves somebody to the front or the back of the order, and nobody else", () => {
  const roll = (id: string, initiative: number) => [id, { id, initiative }] as const;
  const state = {
    order: ["a", "you", "b"],
    combatants: Object.fromEntries([roll("a", 18), roll("you", 12), roll("b", 9)]),
  } as unknown as EncounterState;
  expect(jumpTheOrder(state, "you", "first").order).toEqual(["you", "a", "b"]);
  expect(jumpTheOrder(state, "you", "late").order).toEqual(["a", "b", "you"]);
  expect(jumpTheOrder(state, "you", "late").combatants["you"]!.initiative).toBeLessThan(9);
  expect(jumpTheOrder(state, "nobody", "first")).toBe(state);
});
