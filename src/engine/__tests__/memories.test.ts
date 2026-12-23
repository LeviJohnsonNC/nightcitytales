import { describe, expect, it } from "vitest";
import {
  asDeed,
  everyMatter,
  factsAbout,
  isAbout,
  isAName,
  isRegularFace,
  matterDay,
  matterLine,
  matterNews,
  memoryId,
  openMatters,
  peopleAfter,
  warmthOf,
  whenDue,
  MEMORY_KINDS,
  memoryMeanings,
  type MatterKind,
  type Memory,
  type MemoryKind,
  type PeopleMemory,
  type PeopleSaid,
} from "../memories";
import { hauntsOfMet, isAtHaunt, whoIsAt } from "../haunts";
import { peopleRememberEventData, readPeopleRemember } from "../ledger";
import { getPlace } from "../geography";

const nothing: PeopleMemory = { memories: [], changes: [], warmer: [] };
const memory = (kind: MemoryKind, fact: string, over: Partial<Memory> = {}): Memory => {
  const made = { who: "Ines", name: "Ines", at: "g6", day: 3, kind, fact, ...over };
  return { id: memoryId(made), ...made };
};
const holding = (...memories: Memory[]): PeopleMemory => ({ ...nothing, memories });
const ines = { key: "met_ines", was: { who: "Ines", at: "g6" }, name: "Ines", disposition: 1 };

describe("the words for it", () => {
  it.each([
    ["The player will bring her amp back.", "bring her amp back"],
    ["you would bring her amp back", "bring her amp back"],
    ["Said they'd bring it", "Said they'd bring it"],
    ["Ines said she'd ask her cousin", "ask her cousin"],
    ["to fix the sign", "fix the sign"],
    ["Player promised to call", "call"],
    ["bring her amp back", "bring her amp back"],
    ["will", "will"],
  ])("%s", (fact, deed) => expect(asDeed(fact, "Ines Okafor")).toBe(deed));

  it("says whose word it is", () => {
    const said = (kind: MatterKind) => matterLine({ kind, fact: "fix the sign", name: "Ines" });
    expect(said("promise")).toBe("You told Ines you would fix the sign");
    expect(said("plan")).toBe("You and Ines have a plan: fix the sign");
    expect(said("you_owe")).toBe("You owe Ines: fix the sign");
    expect(said("owes_you")).toBe("Ines owes you: fix the sign");
    const loan = { kind: "owes_you" as const, fact: "pay it back", name: "Ines", lent: 80 };
    expect(matterLine(loan)).toBe("Ines owes you 80eb");
  });

  it("puts a day the way a person would", () => {
    expect([4, 5, 7, 3, 1].map((due) => whenDue(due, 4))).toEqual([
      "today",
      "tomorrow",
      "in 3 days",
      "yesterday, and it has not happened",
      "3 days ago, and it has not happened",
    ]);
    expect(whenDue(undefined, 4)).toBe("no day was named");
  });

  it("tells the Game Master what every kind means", () => {
    for (const kind of MEMORY_KINDS) expect(memoryMeanings()).toContain(`${kind}: `);
  });
});

describe("one person under two names", () => {
  it("knows somebody by their key, and by what they went by where they were met", () => {
    expect(isAbout({ who: "met_ines", at: "o3" }, ines)).toBe(true);
    expect(isAbout({ who: "ines", at: "g6" }, ines)).toBe(true);
    // The Ines of another bar is another Ines.
    expect(isAbout({ who: "Ines", at: "o3" }, ines)).toBe(false);
  });

  it("does not take two names in another alphabet for one", () => {
    expect(isAbout({ who: "李雷", at: "g6" }, { key: "韩梅" })).toBe(false);
    expect(isAbout({ who: "李雷", at: "g6" }, { key: "李雷" })).toBe(true);
  });

  it.each([
    ["Ines", true],
    ["Dex Okafor", true],
    ["the bouncer", false],
    ["The Bouncer", false],
    ["A man in silver", false],
    ["guard", false],
    ["", false],
  ])("%s", (name, is) => expect(isAName(name)).toBe(is));
});

describe("what a scene leaves behind", () => {
  const after = (
    said: Partial<PeopleSaid>,
    over: Partial<Parameters<typeof peopleAfter>[0]> = {},
  ) =>
    peopleAfter({
      before: nothing,
      said: { remember: [], settled: [], warmer: [], ...said },
      known: [],
      at: "g6",
      day: 3,
      spoke: true,
      ...over,
    });
  const word = (fact: string, days = -1, kind: MemoryKind = "promise") => ({
    who: "Ines",
    name: "Ines",
    kind,
    fact,
    days,
  });

  it("writes down a promise and the day it is due", () => {
    const { memories } = after({ remember: [word("bring her amp back", 2)] });
    expect(memories).toEqual([expect.objectContaining({ kind: "promise", day: 3, due: 5 })]);
    expect(openMatters(holding(...memories), 3)).toHaveLength(1);
  });

  it("never gives the player's word for them", () => {
    const quiet = { spoke: false };
    expect(after({ remember: [word("bring her amp back")] }, quiet).memories).toEqual([]);
    expect(after({ remember: [word("get a name", 1, "owes_you")] }, quiet).memories).toHaveLength(
      1,
    );
  });

  it("takes the same promise said again for the same promise", () => {
    const before = holding(memory("promise", "bring her amp back"));
    const again = after({ remember: [word("bring back the amp")] }, { before });
    expect(again).toEqual({ ...nothing, deltas: [] });
    const dated = after({ remember: [word("bring back the amp", 1)] }, { before });
    expect(dated.memories).toEqual([]);
    expect(dated.changes).toEqual([{ id: before.memories[0]!.id, how: "moved", day: 3, due: 4 }]);
    // Another thing for the same person, or the same thing for somebody else, is new.
    expect(after({ remember: [word("fix the sign")] }, { before }).memories).toHaveLength(1);
    const dex = { ...word("bring back the amp"), who: "Dex", name: "Dex" };
    expect(after({ remember: [dex] }, { before }).memories).toHaveLength(1);
  });

  it("knows a promise made before they had a number as theirs", () => {
    const before = holding(memory("promise", "bring her amp back"));
    const said = { ...word("bring back the amp", 1), who: "met_ines" };
    const { memories, changes } = after({ remember: [said] }, { before, known: [ines] });
    expect(memories).toEqual([]);
    expect(changes).toHaveLength(1);
  });

  it("only holds so many new ones out of one scene", () => {
    const many = ["fix the sign", "feed the cat", "paint the door"].map((f) => word(f));
    expect(after({ remember: many }).memories).toHaveLength(2);
  });

  it("settles only what is open, once, and it changes how they feel", () => {
    const before = holding(memory("promise", "bring her amp back"));
    const { id } = before.memories[0]!;
    const kept = after(
      {
        settled: [
          { id, how: "kept" },
          { id, how: "broken" },
          { id: "made up", how: "kept" },
        ],
      },
      { before },
    );
    expect(kept.changes).toEqual([{ id, how: "kept", day: 3 }]);
    expect(kept.warmer).toEqual([{ who: "Ines", by: 1, at: "g6", day: 3 }]);
    // Thanks for keeping it is not a second kindness.
    const thanked = after(
      { settled: [{ id, how: "kept" }], warmer: [{ who: "Ines", by: 1 }] },
      { before },
    );
    expect(thanked.warmer).toHaveLength(1);
    const over = { ...before, changes: kept.changes };
    expect(after({ settled: [{ id, how: "broken" }] }, { before: over }).changes).toEqual([]);
    expect(openMatters(over, 3)).toEqual([]);
    expect(everyMatter(over)).toEqual([expect.objectContaining({ id, how: "kept" })]);
  });

  it("puts what a contact feels on the contact", () => {
    const before = holding(memory("you_owe", "stand the next round"));
    const { id } = before.memories[0]!;
    const { warmer, deltas } = after(
      { settled: [{ id, how: "broken" }], warmer: [{ who: "Dex", by: 1 }] },
      { before, known: [ines] },
    );
    expect(deltas).toEqual([{ who: "met_ines", by: -1 }]);
    expect(warmer.map((w) => w.who)).toEqual(["Dex"]);
  });

  it("does not mind being let off", () => {
    const before = holding(memory("promise", "bring her amp back"));
    const said = { settled: [{ id: before.memories[0]!.id, how: "let_go" as const }] };
    expect(after(said, { before }).warmer).toEqual([]);
  });

  it("keeps a second loan as a second loan", () => {
    const loan = { ...word("pay back the money", 3, "owes_you"), lent: 50 };
    const before = holding(memory("owes_you", "pay back the money", { lent: 100, due: 6 }));
    expect(after({ remember: [loan] }, { before }).memories).toEqual([
      expect.objectContaining({ lent: 50 }),
    ]);
  });
});

describe("what somebody knows about the player", () => {
  it("says how things ended, and leaves what is open to be asked for", () => {
    const people = holding(
      memory("fact", "Mends amps."),
      memory("promise", "bring her amp back"),
      memory("you_owe", "stand the next round", { day: 4 }),
    );
    const done = {
      ...people,
      changes: [{ id: people.memories[1]!.id, how: "broken" as const, day: 5 }],
    };
    expect(factsAbout(done, ines, 8)).toEqual([
      "Mends amps.",
      "You told Ines you would bring her amp back. In the end you never did",
    ]);
  });

  it("keeps a kindness when the small talk has to go", () => {
    const talk = Array.from({ length: 12 }, (_, i) => memory("fact", `Small thing ${i}.`));
    const people = holding(memory("kindness", "Paid for her brother's cab."), ...talk);
    const facts = factsAbout(people, ines, 4);
    expect(facts).toHaveLength(4);
    expect(facts[0]).toBe("Paid for her brother's cab.");
    expect(facts.at(-1)).toBe("Small thing 11.");
  });

  it("adds up how they feel, and never past the end", () => {
    const warmer = [1, 1, 1, 1, -1].map((by, i) => ({ who: "Ines", at: "g6", by, day: i }));
    expect(warmthOf({ ...nothing, warmer }, ines)).toBe(2);
  });

  it("calls somebody a regular face after two warm days, not one good night", () => {
    const warm = (...days: number[]) => ({
      ...nothing,
      warmer: days.map((day) => ({ who: "Ines", at: "g6", by: 1, day })),
    });
    expect(isRegularFace(warm(3, 3, 3), ines)).toBe(false);
    expect(isRegularFace(warm(3, 5), ines)).toBe(true);
    expect(isRegularFace(warm(5), ines)).toBe(false);
  });
});

describe("a day going by", () => {
  const day = (people: PeopleMemory, over: Partial<Parameters<typeof matterDay>[0]> = {}) =>
    matterDay({
      people,
      known: [ines],
      day: 5,
      stirring: false,
      busy: false,
      rng: () => 0.95,
      ...over,
    });
  /** Whatever a day did, on top of what was so before it. */
  const live = (people: PeopleMemory, from: number, to: number) => {
    const seen: [number, string][] = [];
    for (let d = from; d <= to; d++) {
      const { changes, warmer, turn } = day(people, { day: d });
      people = {
        ...people,
        changes: [...people.changes, ...changes],
        warmer: [...people.warmer, ...warmer],
      };
      if (turn) seen.push([d, turn.why]);
    }
    return { people, seen };
  };

  it("reminds them once, then takes it as broken", () => {
    const promise = memory("promise", "bring her amp back", { due: 5 });
    const { people, seen } = live(holding(promise), 4, 12);
    expect(seen).toEqual([
      [5, "today"],
      [7, "broken"],
    ]);
    expect(warmthOf(people, ines)).toBe(-1);
    expect(openMatters(people, 12)).toEqual([]);
  });

  it("asks about a promise with no day on it, and only when somebody is stirring", () => {
    const people = holding(memory("promise", "bring her amp back"));
    expect(day(people, { day: 20 }).turn).toBeNull();
    const asked = day(people, { day: 8, stirring: true });
    expect(asked.turn!.why).toBe("asking");
    expect(asked.changes).toEqual([expect.objectContaining({ how: "raised", due: 10 })]);
    // Asked once, they do not ring again the day it falls due.
    const { seen } = live({ ...people, changes: asked.changes }, 9, 14);
    expect(seen).toEqual([[12, "broken"]]);
  });

  it("forgets a promise nobody ever put a day on, in the end", () => {
    const people = holding(memory("promise", "bring her amp back"));
    expect(openMatters(people, 63)).toHaveLength(1);
    expect(openMatters(people, 64)).toEqual([]);
  });

  it("keeps their own word on the dice, and how they feel is most of it", () => {
    const owed = holding(memory("owes_you", "get a name", { due: 5 }));
    const roll = (disposition: number, rng: number) =>
      day(owed, { known: [{ ...ines, disposition }], rng: () => rng }).turn!.why;
    expect(roll(1, 0.15)).toBe("came_through");
    expect(roll(0, 0.15)).toBe("let_down");
    expect(roll(-2, 0.65)).toBe("let_down");
    expect(roll(3, 0)).toBe("came_through");
  });

  it("holds a stranger's debt until the player is back to hear about it", () => {
    const owed = holding(memory("owes_you", "get a name", { due: 5 }));
    expect(day(owed, { known: [], day: 9 })).toEqual({ changes: [], warmer: [], turn: null });
    // But a promise to one runs out all the same.
    const promised = holding(memory("promise", "bring her amp back", { due: 5 }));
    const { turn, warmer } = day(promised, { known: [], day: 9 });
    expect(turn).toBeNull();
    expect(warmer).toEqual([{ who: "Ines", at: "g6", by: -1, day: 9 }]);
  });

  it("puts one person in front of the player, the most pressing", () => {
    const dex = { key: "dex", name: "Dex", disposition: 0 };
    const people = holding(
      memory("kindness", "Paid for her brother's cab."),
      memory("plan", "see the fight", { who: "dex", name: "Dex", due: 5 }),
    );
    const { turn } = day(people, { known: [ines, dex], stirring: true });
    expect(turn).toMatchObject({ why: "today", who: { key: "dex" } });
    expect(day(people, { known: [ines, dex], stirring: true, busy: true }).turn).toBeNull();
  });

  it("returns a kindness once, and only if they still like them", () => {
    const people = holding(memory("kindness", "Paid for her brother's cab."));
    expect(day(people, { stirring: true, known: [{ ...ines, disposition: 0 }] }).turn).toBeNull();
    const back = day(people, { stirring: true });
    expect(back.turn!.why).toBe("returns");
    expect(day({ ...people, changes: back.changes }, { stirring: true }).turn).toBeNull();
  });

  it("has something to say for every reason to be in touch, and never a number of its own", () => {
    const m = memory("promise", "bring her amp back");
    for (const why of [
      "today",
      "late",
      "broken",
      "asking",
      "came_through",
      "let_down",
      "returns",
    ] as const) {
      const { title, summary, severity } = matterNews({ why, who: ines, memory: m }, 5);
      expect(title).toContain("Ines");
      expect(summary).toContain("bring her amp back");
      expect(`${title}${summary}`).not.toMatch(/\d|undefined/);
      expect(severity).toBeGreaterThan(1);
    }
    const loan = memory("owes_you", "pay it back", { lent: 80 });
    expect(matterNews({ why: "came_through", who: ines, memory: loan }, 5).summary).toContain(
      "80eb",
    );
  });
});

describe("on the ledger", () => {
  it("comes back as it went in, and anything else as nothing", () => {
    const people: PeopleMemory = {
      memories: [memory("owes_you", "pay it back", { due: 9, lent: 40 }), memory("fact", "Hums.")],
      changes: [{ id: "a", how: "raised", day: 4, due: 6 }],
      warmer: [{ who: "Ines", at: "g6", by: -1, day: 4 }],
    };
    const row = JSON.parse(JSON.stringify(peopleRememberEventData(people))) as object;
    expect(readPeopleRemember(row)).toEqual(people);
    for (const other of [null, {}, [], "x", { people: [] }])
      expect(readPeopleRemember(other)).toBeNull();
    const broken = { people: { memories: [{ id: "a", kind: "vow" }], changes: [{ how: "kept" }] } };
    expect(readPeopleRemember(broken)).toEqual(nothing);
  });
});

describe("running into somebody again", () => {
  it("is where they were met, or somewhere like it close by", () => {
    const haunts = hauntsOfMet("g6", "met_ines", "c");
    expect(haunts[0]).toBe("g6");
    expect(haunts).toHaveLength(2);
    expect(haunts.every((key) => getPlace(key))).toBe(true);
    expect(hauntsOfMet("g6", "met_ines", "c")).toEqual(haunts);
  });

  it("happens some evenings, and never ahead of one of the six", () => {
    const met = { key: "aaa", name: "Ines", role: "met" as const, haunts: ["g6"] };
    const friend = { key: "zed", name: "Zed", role: "friend" as const, haunts: ["g6"] };
    const at = { placeKey: "g6", minute: 20 * 60, seed: "c" };
    const days = Array.from({ length: 60 }, (_, i) => i + 1);
    const evenings = days.filter((day) => isAtHaunt({ person: met, day, ...at }));
    expect(evenings.length).toBeGreaterThan(15);
    expect(evenings.length).toBeLessThan(45);
    const both = evenings.filter((day) => isAtHaunt({ person: friend, day, ...at }));
    expect(both.length).toBeGreaterThan(0);
    for (const day of both)
      expect(whoIsAt({ people: [met, friend], day, ...at })!.name).toBe("Zed");
  });
});
