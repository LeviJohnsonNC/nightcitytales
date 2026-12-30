import { describe, expect, it } from "vitest";
import {
  castCandidates,
  calledBy,
  comingSays,
  FEUD_HABITS,
  FEUD_MARKS,
  FEUD_NAMES,
  feudFighters,
  feudNow,
  feudPlan,
  feudSays,
  habitOf,
  habitSays,
  hurtSays,
  markSays,
  metSays,
  nightFoes,
  readFeudComing,
  readFeudMeeting,
  walksIn,
  type FeudComing,
  type FeudFacts,
  type FeudFought,
  type FeudMeeting,
} from "..";

const facts = (over: Partial<FeudFacts> = {}): FeudFacts => ({
  ...{ danger: 2, comings: [], meetings: [], dead: false, peace: false, talk: false, night: null },
  ...over,
});
const coming = (n: number, over: Partial<FeudComing> = {}): FeudComing => ({
  ...{ n, who: "foe", kind: "people", day: 1, on: 3 },
  ...over,
});
const met = (n: number | null, over: Partial<FeudMeeting> = {}): FeudMeeting => ({
  ...{ day: 4, n, kind: "people", how: "won", foe: "absent" },
  ...over,
});

describe("how often they come", () => {
  it("goes from people, to somebody close, to them, and then to talking", () => {
    for (const danger of [1, 2, 3] as const) {
      const comings: FeudComing[] = [];
      const meetings: FeudMeeting[] = [];
      const kinds: string[] = [];
      let day = 1;
      for (let i = 0; i < 9; i++) {
        const now = feudNow(facts({ danger, comings, meetings }));
        if (now.at !== "waiting") break;
        // Never the same day as the last of it, and never two at once.
        expect(now.from).toBeGreaterThan(day);
        day = now.from;
        kinds.push(now.next.kind);
        comings.push(coming(now.next.n, { kind: now.next.kind, day, on: day + 2 }));
        expect(feudNow(facts({ danger, comings, meetings }))).toMatchObject({ at: "coming" });
        day += 2;
        meetings.push(met(now.next.n, { day }));
      }
      expect(kinds).toEqual(danger === 1 ? ["people", "self"] : ["people", "friend", "self"]);
      expect(feudNow(facts({ danger, comings, meetings }))).toMatchObject({ at: "night" });
    }
  });

  it("is over when it is settled, whichever way, and a grave settles it", () => {
    const at = (over: Partial<FeudFacts>) => feudNow(facts(over));
    expect(at({ dead: true, night: "side" })).toEqual({ at: "over", how: "dead" });
    expect(at({ peace: true, comings: [coming(1)] })).toEqual({ at: "over", how: "peace" });
    for (const night of ["side", "peace", "beaten"] as const)
      expect(at({ night })).toEqual({ at: "over", how: night });
    // Beaten in person, or their own trouble seen through: nobody else is sent.
    const open = { comings: [coming(1)] };
    expect(at({ ...open, talk: true }).at).toBe("night");
    expect(at({ ...open, meetings: [met(null, { foe: "down" })] }).at).toBe("night");
    expect(at({ talk: true, night: "asked" }).at).toBe("night");
  });

  it("comes once more for somebody who said no, and then never again", () => {
    const comings = [coming(1), coming(2, { kind: "self" })];
    const meetings = [met(1), met(2, { day: 9 })];
    const no = facts({ danger: 1, comings, meetings, night: "refused" });
    expect(feudNow(no)).toEqual({
      at: "waiting",
      next: { n: 3, kind: "self", last: true },
      from: 9,
    });
    const last = [...comings, coming(3, { kind: "self", last: true })];
    expect(feudNow({ ...no, comings: last }).at).toBe("coming");
    expect(feudNow({ ...no, comings: last, meetings: [...meetings, met(3)] })).toEqual({
      ...{ at: "over", how: "gone" },
    });
  });
});

describe("what they learn", () => {
  const fought = (over: Partial<FeudFought> = {}): FeudFought => ({
    ...{ quiet: false, company: false, used: [] },
    ...over,
  });
  const used = (...all: [string | null, boolean?][]) =>
    all.map(([weapon, melee = false]) => ({ weapon, melee }));

  it("is what the player really does, and nothing before they have done it", () => {
    expect(habitOf([])).toBeNull();
    const far = fought({ used: used(["Heavy Pistol"], ["Assault Rifle"]) });
    expect(habitOf([far])).toBe("far");
    expect(habitOf([fought({ quiet: true }), far])).toBe("words");
    expect(habitOf([fought({ used: used(["Shotgun"], [null, true]) })])).toBe("close");
    expect(habitOf([{ ...far, company: true }])).toBe("company");
    expect(habitOf([fought({ used: used(["Pistol"], ["Armor-Piercing Grenade"]) })])).toBe("blast");
    // An old way of going about it is forgotten.
    expect(habitOf([fought({ quiet: true }), far, far, far, far, far])).toBe("far");
  });

  it("brings one thing for it, that can be beaten, and says so", () => {
    for (const habit of FEUD_HABITS) {
      const { knows, brings, beats } = habitSays(habit);
      expect([knows, brings, beats].every(Boolean)).toBe(true);
      const foe = { key: "foe", name: FEUD_NAMES[0]! };
      const plain = feudFighters(foe, { n: 2, kind: "people" }, 2)!;
      const ready = feudFighters(foe, { n: 2, kind: "people", habit }, 2)!;
      expect(Object.keys(ready.as)).toHaveLength(1);
      // As well as everybody else, unless they are worth two, or getting ready for the player would make it easier for them.
      expect(ready.against.length).toBe(plain.against.length + (habit === "close" ? 0 : 1));
      for (const kind of ["friend", "self"] as const)
        for (const danger of [1, 2, 3] as const) {
          const all = feudFighters(foe, { n: 2, kind, habit }, danger)!;
          expect(all.against.length).toBeLessThanOrEqual(4);
          expect(all.against.at(-1)!.name).toBe(ready.against.at(-1)!.name);
        }
    }
  });
});

describe("who comes", () => {
  it("is written for everybody who can be somebody's enemy, and nobody else", () => {
    const { candidates } = castCandidates({ seed: 1, role: "enemy" });
    expect([...FEUD_NAMES].sort()).toEqual([...nightFoes].sort());
    for (const name of candidates) expect(FEUD_NAMES).toContain(name);
    expect(feudFighters({ key: "x", name: "Nobody" }, { n: 1, kind: "people" }, 2)).toBeNull();
  });

  it.each(FEUD_NAMES)("sends different ones each time, and never the dead: %s", (name) => {
    const foe = { key: "foe", name };
    const names = (n: number, dead: string[] = []) =>
      feudFighters(foe, { n, kind: "people" }, 2, dead)!.against.map((p) => p.name);
    expect(names(1).filter((p) => names(2).includes(p))).toEqual([]);
    expect(names(1, names(1)).filter((p) => names(1).includes(p))).toEqual([]);
    // With all of them dead there is nobody left to send, and nobody who is sent twice.
    const all = [1, 2, 3].flatMap((n) => names(n));
    const [only, ...rest] = feudFighters(foe, { n: 1, kind: "people" }, 2, all)!.against;
    expect([only!.id, rest]).toEqual(["foe", []]);
    const self = feudFighters(foe, { n: 3, kind: "self" }, 3)!;
    expect(self.against[0]).toMatchObject({ id: "foe", name });
    expect(self.against.length).toBeLessThanOrEqual(4);
    expect(new Set(self.against.map((p) => p.id)).size).toBe(self.against.length);
    expect(feudPlan(foe, self.as)!.goal).toMatchObject({ kind: "catch", who: "foe" });
    expect(feudPlan(foe, {})).toBeNull();
  });
});

describe("what is said", () => {
  it.each(FEUD_NAMES)("has no hole in it: %s", (name) => {
    const friend = { key: "pal", name: "Nnamdi Cole", at: "g2" };
    const lines = [
      ...(["people", "friend", "self"] as const).flatMap((kind) =>
        [1, 2, 3].flatMap((n) =>
          FEUD_HABITS.flatMap((habit) => {
            const c = coming(n, { kind, habit, ...(kind === "friend" && { friend }) });
            return [2, 3].flatMap((day) => {
              const said = comingSays({ name, coming: c, at: "Air" }, day);
              return [said.title, said.says, said.knows!, said.beats!];
            });
          }),
        ),
      ),
      ...FEUD_MARKS.flatMap((m) => [
        `${markSays(m, name).page}.`,
        walksIn(name, coming(3, { kind: "self", habit: "far" }), m),
      ]),
      ...(["won", "lost", "left", "quiet"] as const).flatMap((how) =>
        (["people", "friend", "self", "met"] as const).map((kind) =>
          metSays(name, met(1, { kind, how, ...(kind === "friend" && { friend: friend.name }) })),
        ),
      ),
      ...(["dead", "side", "peace", "beaten", "gone"] as const).map((how) =>
        feudSays({ at: "over", how }, name, 2),
      ),
      ...(["warned", "not", "left"] as const).map((how) => hurtSays(how, friend.name, 5, "Air")),
    ];
    for (const line of lines) {
      expect(line).toBeTruthy();
      expect(line).not.toMatch(/[{}]|undefined|null|—| {2}/);
      // Everybody is called what everybody calls them, with a capital at the front of a line.
      expect(line).toMatch(/^[A-Z“]/);
    }
    expect(lines.some((l) => l.includes(calledBy(name)))).toBe(true);
  });
});

describe("what is read back", () => {
  it("is what was written, and nothing that is not one of these", () => {
    const c = coming(2, {
      kind: "friend",
      habit: "far",
      friend: { key: "a", name: "B", at: "g2" },
    });
    expect(readFeudComing(JSON.parse(JSON.stringify(c)))).toEqual(c);
    const m = met(2, { left: "arm", friend: "B" });
    expect(readFeudMeeting(JSON.parse(JSON.stringify(m)))).toEqual(m);
    for (const bad of [null, {}, { n: 1 }, { ...c, kind: "army" }, { ...c, n: "2" }])
      expect(readFeudComing(bad)).toBeNull();
    for (const bad of [null, {}, { ...m, how: "drew" }, { ...m, foe: "sleepy" }])
      expect(readFeudMeeting(bad)).toBeNull();
  });
});
