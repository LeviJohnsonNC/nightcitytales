import { describe, expect, it } from "vitest";
import {
  furthestWith,
  FAVOUR_EVERY,
  favourFor,
  favourWait,
  furthest,
  hintFor,
  staysSays,
  MOMENTS,
  momentSays,
  STEPS,
  stepFor,
  stepForGm,
  stepName,
  stepSays,
  troubleFrom,
  wentCold,
} from "../closer";
import {
  friendCameEventData,
  grewCloserEventData,
  readFriendCame,
  readGrewCloser,
  readLifeFightMarks,
} from "../ledger";

const plain = (text: string) => {
  expect(text).toBeTruthy();
  expect(text).not.toMatch(/[{}]|undefined|null/);
};
const base = {
  ...{ name: "Wren", disposition: 1, step: "know" as const, had: [] },
  ...{ inTrouble: false, promised: null, wouldVisit: false },
};

/** Everything but a night of their own, which comes after the rest of it. */
const ORDINARY = MOMENTS.filter((m) => m !== "night");

describe("coming to trust somebody", () => {
  it("takes two different things, and the same one twice is one", () => {
    expect(stepFor([])).toBe("know");
    expect(stepFor(["word"])).toBe("know");
    expect(stepFor(["word", "word"])).toBe("know");
    for (const a of ORDINARY)
      for (const b of ORDINARY) if (a !== b) expect(stepFor([a, b])).toBe("trust");
  });

  it("goes to the end with five of them, part of the way with a stranger, and nobody else yet", () => {
    expect(
      ["friend", "met", "enemy", "fixer", "ripperdoc", "landlord", "old_flame", undefined].map(
        furthestWith,
      ),
    ).toEqual([...["family", "trust", null, "family", "family", "family", "family", null]]);
    expect(stepFor(MOMENTS, "trust")).toBe("trust");
    expect(troubleFrom("friend")).toBeLessThanOrEqual(3);
    // One at a time, so the first two weeks have one person in them and then another.
    const from = (["friend", "fixer", "ripperdoc", "landlord", "old_flame"] as const).map((r) =>
      troubleFrom(r)!,
    );
    expect(from).toEqual([...new Set(from)].sort((a, b) => a - b));
    expect(troubleFrom("enemy")).toBeNull();
  });

  it("takes four for the last step with their own trouble among them, and five without", () => {
    expect(stepFor(["word", "secret", "trouble"])).toBe("trust");
    expect(stepFor(["word", "secret", "trouble", "job"])).toBe("bleed");
    expect(stepFor(["word", "secret", "evening", "job"])).toBe("trust");
    expect(stepFor(["word", "secret", "evening", "job", "fight"])).toBe("bleed");
  });

  it("is family for having been there on their night, and for nothing else", () => {
    expect(stepFor(ORDINARY)).toBe("bleed");
    expect(stepFor(MOMENTS)).toBe("family");
    // It is no short cut either: it counts for nothing until the rest is there.
    expect(stepFor(["night"])).toBe("know");
    expect(stepFor(["night", "word"])).toBe("know");
    expect(stepFor(["night", "word", "secret"])).toBe("trust");
    expect(stepFor(MOMENTS, "bleed")).toBe("bleed");
    const near = { ...base, step: "bleed" as const, had: [...ORDINARY] };
    expect(hintFor(near)).toBeNull();
    plain(hintFor({ ...near, nights: true })!);
    expect(hintFor({ ...near, step: "family", nights: true })).toBeNull();
  });

  it("never goes back a step", () => {
    expect(furthest("trust", "know")).toBe("trust");
  });

  it("says all of it in words with no number in them", () => {
    const said = [
      ...MOMENTS.map((m) => momentSays(m, "Wren")),
      ...STEPS.map((s) => stepName(s)),
      ...(["trust", "bleed", "family"] as const).flatMap((step) => [
        stepSays(step, "Wren"),
        stepForGm(step)!.is,
        stepForGm(step)!.cue,
      ]),
    ];
    said.forEach(plain);
    for (const s of said) expect(s).not.toMatch(/\d/);
    expect(stepForGm("know")).toBeNull();
  });

  it("always has something true to point at until they are there", () => {
    expect(hintFor({ ...base, inTrouble: true })).toContain("Something is going on with Wren");
    expect(hintFor({ ...base, disposition: -1 })).toContain("bad between");
    for (const had of [[], ["word"], ["secret"], ["trouble"]] as const)
      for (const wouldVisit of [true, false])
        plain(hintFor({ ...base, had: [...had], wouldVisit })!);
    // Whatever they have had, short of the end of it.
    for (let i = 0; i < 1 << ORDINARY.length; i++) {
      const had = ORDINARY.filter((_, n) => i & (1 << n));
      for (const met of [true, false]) {
        const most = met ? ("trust" as const) : ("bleed" as const);
        const step = stepFor(had, most);
        const hint = hintFor({ ...base, step, had, met, most, wouldVisit: true });
        if (step === most) expect(hint).toBeNull();
        else plain(hint!);
        if (met) expect(hint ?? "").not.toMatch(/doesn't talk about|need you/);
      }
    }
    expect([0, -1].map(wentCold)).toEqual([false, true]);
  });

  it("does one thing for the player a week, by what they are good at", () => {
    const whats = (["sawbones", "trigger", "wirehead", "bruiser"] as const).map((good) => {
      const favour = favourFor(good, "Wren");
      [favour.name, favour.says, favour.gm].forEach(plain);
      return favour.what;
    });
    expect(whats).toEqual(["patch", "look", "look", "come"]);
    // Four of them do it for who they are, and it does not matter what they are good at.
    for (const [role, what] of [
      ["fixer", "call"],
      ["ripperdoc", "chair"],
      ["landlord", "cover"],
      ["old_flame", "evening"],
    ] as const)
      for (const good of ["sawbones", "trigger", "wirehead", "bruiser"] as const) {
        const favour = favourFor(good, "Ana", role);
        [favour.name, favour.says, favour.gm].forEach(plain);
        expect(favour.what).toBe(what);
      }
    expect(favourFor("trigger", "Wren", "friend").what).toBe("look");
    expect(favourWait(null, 3)).toBe(0);
    expect(favourWait(3, 3)).toBe(FAVOUR_EVERY);
    expect(favourWait(3, 3 + FAVOUR_EVERY)).toBe(0);
  });
});

describe("what stays once they are family", () => {
  it("is said in words, by who they are, and by nobody who has nothing to leave", () => {
    const said = (["friend", "fixer", "ripperdoc", "landlord", "old_flame"] as const).map((r) =>
      staysSays(r, "Ana")!,
    );
    said.forEach(plain);
    for (const s of said) expect(s).not.toMatch(/\d/);
    expect(new Set(said).size).toBe(5);
    expect([staysSays("enemy", "Ana"), staysSays("met", "Ana")]).toEqual([null, null]);
  });
});

describe("the rows it is kept on", () => {
  it("come back as they went in", () => {
    for (const grew of [
      { who: "w", day: 2, moment: "word" as const },
      { who: "w", day: 2, step: "trust" as const },
      { who: "w", day: 3, shown: "trust" as const },
    ])
      expect(readGrewCloser(grewCloserEventData(grew))).toEqual(grew);
    const came = { who: "w", name: "Wren", what: "come" as const, day: 4, fight: "f1" };
    expect(readFriendCame(friendCameEventData(came))).toMatchObject(came);
  });

  it("is nothing when it says something the game does not know", () => {
    for (const bad of [null, {}, { who: "w", day: 1 }, { who: "w", day: 1, moment: "kiss" }])
      expect(readGrewCloser(bad)).toBeNull();
    expect(readFriendCame({ who: "w", name: "Wren", what: "money", day: 1 })).toBeNull();
    expect(readLifeFightMarks({ beside: 4 })?.beside).toBeUndefined();
  });
});
