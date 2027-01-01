import { describe, it, expect } from "vitest";
import { callsFromWork, jobAfter, readJobAfter, workAt } from "../jobAfter";
import { matterDay, matterNews, type PeopleMemory } from "../memories";
import { STORIES, closeStory, storyNow } from "../stories";

const suits = STORIES.find((s) => s.id.includes("stitch"))!;
function finished(end = "back", flags: string[] = [], dead: string[] = []) {
  const then = storyNow(suits, [{ missionId: suits.id, day: 5, sets: flags, dead }], 5);
  const closing = closeStory(
    suits,
    then,
    suits.endings.find((e) => e.id === end)!,
    1000,
  );
  const people = closing.story.keeps.map((p) => ({ key: p.id, name: p.name }));
  const data = {
    missionId: suits.id,
    day: 5,
    people,
    jobAfter: jobAfter({ closing, broker: null, people }),
  };
  return { closing, row: { id: "receipt", seq: 10, type: "job_settled", data } };
}
const seen = finished("back", ["fixie.seen", "box.signed"]);
const person = seen.closing.story.keeps.find((p) => p.id === "fixie")!;
const input = {
  day: 6,
  stirring: true,
  busy: false,
  rng: () => 0.1,
  known: [{ key: person.id, name: person.name, disposition: person.by }],
};
const people: PeopleMemory = {
  memories: [],
  changes: [],
  warmer: [],
  work: callsFromWork([seen.row]),
};

describe("what a job leaves behind", () => {
  it("prices a real slip once, independently of the ending and cash", () => {
    const clean = finished();
    expect(clean.closing.story.keeps.find((p) => p.id === "fixie")?.by).toBe(3);
    expect(person).toMatchObject({ by: 2, cost: expect.stringContaining("badge") });
    expect(seen.closing.pays).toBe(clean.closing.pays);
    expect(
      finished("bought", ["fixie.seen"]).closing.story.keeps.find((p) => p.id === "fixie")?.by,
    ).toBe(-4);
    expect(
      finished("back", ["fixie.seen"], ["fixie"]).row.data.jobAfter?.contacts.some(
        (p) => p.key === "fixie",
      ),
    ).toBe(false);
    expect(workAt([clean.row], "u6")).toBeNull();
    expect(workAt([seen.row], "u6")).toContain("badge");
    expect(workAt([seen.row], "u1")).toContain("signature");
    expect(workAt([seen.row], "a13")).toContain("bicycle");
    expect(workAt([seen.row], "u2")).toBeNull();
  });
  it("has real sources for all the written consequences", () => {
    for (const s of STORIES) {
      const prices = s.returns?.filter((p) => p.person?.cost) ?? [];
      expect(prices.length, s.id).toBeGreaterThan(0);
      for (const r of s.returns ?? []) {
        expect(r.person ?? r.place).toBeDefined();
        if (r.place)
          expect(
            s.spots.some((p) => p.id === r.place!.spot),
            s.id,
          ).toBe(true);
        if (r.person) {
          const ends = s.endings.filter((e) => !r.endings || r.endings.includes(e.id));
          expect(
            ends.some((e) =>
              e.keeps?.some((k) => k.who === r.person!.who && (!r.person?.cost || k.by > 0)),
            ),
            s.id + " " + r.person.who,
          ).toBe(true);
        }
        for (const e of r.endings ?? [])
          expect(
            s.endings.some((x) => x.id === e),
            s.id + " " + e,
          ).toBe(true);
      }
      for (const step of s.steps)
        for (const flag of [step.miss, ...(step.another ?? [])].flatMap((q) => q?.sets ?? [])) {
          expect(
            s.returns?.some((r) => r.when?.any?.includes(flag)),
            s.id + " " + flag,
          ).toBe(true);
        }
    }
  });
  it("lets the outcome determine who calls if the runner didn’t earn a more personal invitation", () => {
    const caller = (
      id: string,
      end: string,
      sets: string[] = [],
      met: string[] = [],
      dead: string[] = [],
    ) => {
      const story = STORIES.find((s) => s.id === "story-" + id)!;
      const then = storyNow(story, [{ missionId: story.id, day: 1, sets, met, dead }], 1);
      const closing = closeStory(
        story,
        then,
        story.endings.find((e) => e.id === end)!,
        story.pays,
      );
      const people = closing.story.keeps.map((p) => ({ key: p.id, name: p.name }));
      const after = jobAfter({ closing, broker: null, people });
      const calls = callsFromWork([
        {
          type: "job_settled",
          id: "one",
          seq: 1,
          data: { missionId: story.id, day: 1, people, jobAfter: after },
        },
      ]);
      expect(calls.length).toBeLessThanOrEqual(1);
      return calls[0]?.who;
    };
    const opera = "a-night-at-the-opera";
    for (const [outcome, contact] of [
      ["aired", "barbara"],
      ["cured", "george"],
      ["patrons", "carm"],
    ] as const) {
      expect(caller(opera, outcome, ["lucy.meet"])).toBe(contact);
      expect(caller(opera, outcome, ["lucy.meet", "lucy.owns"])).toBe("lucy");
    }
    expect(caller(opera, "cured", ["lucy.owns", "george.seen"])).toBe("george");
    expect(caller(opera, "hospital")).toBe("lucy");

    // A loss can close a case before the player meets someone who would
    // otherwise try to reach them. A person the player never met stays out.
    expect(caller("staying-vigilant", "cold", ["nat.out"])).toBeUndefined();
    expect(caller("staying-vigilant", "cold", ["nat.out", "bay.lockers"])).toBe("trace");
    for (const [story, ending, contact, gone] of [
      ["drummer-and-the-whale", "silent", "fife", ["drummer"]],
      ["bathed-in-red", "kids", "zero", []],
      ["bathed-in-red", "sold", "impaler", []],
      ["bathed-in-red", "lilah", "impaler", []],
    ] as const) {
      expect(caller(story, ending, [], [], [...gone])).toBeUndefined();
      expect(caller(story, ending, [], [contact], [...gone])).toBe(contact);
      expect(caller(story, ending, [], [contact], [...gone, contact])).toBeUndefined();
    }
  });

  it("does not create new social obligations or let the entire cast ring", () => {
    const heard = matterDay({ ...input, people });
    expect(people.work).toHaveLength(1);
    expect(heard.turn?.who.key).toBe("fixie");
    expect(matterNews(heard.turn!, 6)).toMatchObject({
      summary: expect.stringContaining("stories straight"),
      category: "opportunity",
    });
    expect(heard.warmer).toEqual([]);
    expect(heard.changes).toEqual([{ id: "work_receipt", day: 6, how: "kept" }]);
    expect(
      matterDay({ ...input, day: 7, people: { ...people, changes: heard.changes } }).turn,
    ).toBeNull();
    for (const delta of [
      { stirring: false },
      { busy: true },
      { day: 5 },
      { day: 20 },
      { known: [] },
      { known: [{ ...input.known[0]!, name: "Another Fixie" }] },
    ]) {
      expect(matterDay({ ...input, people, ...delta }).turn).toBeNull();
    }
    const plan = { ...people.work![0]!, id: "promise", kind: "plan" as const, due: 6 };
    const first = matterDay({ ...input, people: { ...people, memories: [plan] } });
    expect(first.turn?.why).toBe("today");
    expect(first.changes.some((c) => c.id === "work_receipt")).toBe(false);
  });
  it("clears a superseded call even for a quiet next job", () => {
    const next = { ...seen.row, id: "next", seq: 11, data: { brokerKey: "fixie" } };
    expect(callsFromWork([seen.row, next])).toEqual([]);
    expect(callsFromWork([seen.row, { ...next, type: "mission_started" }])).toHaveLength(1);
  });
  it("rejects bad or unconnected data, with an empty path for old saves", () => {
    const { data } = seen.row;
    expect(readJobAfter(null)).toBeNull();
    expect(readJobAfter({ missionId: "old", day: 1 })).toBeNull();
    expect(readJobAfter({ ...data, day: 1.2 })).toBeNull();
    expect(
      readJobAfter({ ...data, people: [{ key: "fixie", name: "Different" }] })?.contacts,
    ).toEqual([]);
    expect(
      readJobAfter({
        ...data,
        jobAfter: {
          contacts: [null, { key: "x", name: "x", fact: "x" }],
          places: [{ at: "", sight: 123 }],
        },
      }),
    ).toBeNull();
  });
});
