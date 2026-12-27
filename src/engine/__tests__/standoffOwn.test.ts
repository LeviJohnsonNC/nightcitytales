import { describe, expect, it } from "vitest";
import gameplay from "@/data/atlas/places.gameplay.json";
import rolesData from "@/data/rules/roles.json";
import data from "@/data/rules/standoff.json";
import {
  besideNow,
  catalogItem,
  composeLifeFight,
  FACEDOWN_CHECK_ID,
  FIGHTER_KINDS,
  getPlace,
  ownMoves,
  standoffAfter,
  standoffAftermath,
  standoffEdges,
  standoffLine,
  STANDOFF_ROLES,
  standoffTarget,
  thingBreaks,
  thingsAbout,
  whatWasTried,
  type LifeFight,
  type OwnMove,
  type StandoffThing,
  type StandoffTry,
} from "@/engine";
import { DIFFICULTY_VALUES } from "@/engine/checkDV";
import { SKILLS } from "@/engine/rulesData";
import { readStandoffRolled, standoffEventData } from "../ledger";

type Kind = LifeFight["against"][number]["kind"];
const who = (n: number, kind: Kind = "pistol") =>
  Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `The drunk ${i}`, kind }));
const fight = (over: Partial<LifeFight> = {}): LifeFight => ({
  against: who(1),
  others: [{ id: "gio", name: "Gio" }],
  crowd: "few",
  wants: "beat",
  ...over,
});
const SHELF: StandoffThing = { how: "tip", name: "the loaded shelving bay", piece: "c1" };
const mine = (
  role: string,
  f = fight(),
  tries: StandoffTry[] = [],
  more: Partial<Parameters<typeof ownMoves>[0]> = {},
) =>
  ownMoves({
    fight: f,
    now: standoffAfter(f, tries),
    role: { id: role, rank: 4, ability: "Knack" },
    friend: null,
    things: [],
    ...more,
  });
const rolled = (own: OwnMove, won: boolean, margin = won ? 6 : -3): StandoffTry => ({
  move: own.move,
  won,
  margin,
  skillName: "Skill",
  idea: own.idea,
  ...(own.role && { role: own.role }),
  ...(own.thing && { thing: own.thing }),
});
const theirBase = (own: OwnMove, f: LifeFight) => {
  const target = standoffTarget({
    fight: f,
    now: standoffAfter(f, []),
    move: own.move,
    skillId: own.skills[0]!,
    idea: own.idea,
    bend: own.bend,
  });
  return "dv" in target ? target.dv : target.against.statValue + target.against.skillLevel;
};

describe("a move for every Role", () => {
  const known = new Set(SKILLS.map((s) => s.id));
  const printed = DIFFICULTY_VALUES.map((d) => d.dv);

  it("has one, fully written, with real skills and printed DVs", () => {
    expect([...STANDOFF_ROLES].sort()).toEqual(Object.keys(rolesData.roles).sort());
    for (const role of STANDOFF_ROLES)
      for (const kind of FIGHTER_KINDS) {
        const f = fight({ against: who(2, kind) });
        const [own] = mine(role, f);
        expect(own, `${role} against ${kind}`).toBeTruthy();
        expect(JSON.stringify(own)).not.toMatch(/[{][a-z]+[}]/i);
        expect(own!.skills.every((s) => known.has(s))).toBe(true);
        if (own!.bend.dv) expect(printed).toContain(own!.bend.dv);
        expect(own!.edges).toEqual(role === "nomad" ? [] : [{ label: "Knack", value: 1 }]);
      }
    for (const how of ["scare", "tip", "spark", "drink"] as const) {
      expect(data.room[how].skills.every((s) => known.has(s))).toBe(true);
      const dv = (data.room[how] as { dv?: number }).dv;
      if (dv) expect(printed).toContain(dv);
    }
  });

  it("sits nobody down for a drink who came to kill", () => {
    const things = [{ how: "drink", name: "the bar", piece: "c2" } as const, SHELF];
    const near = (wants: LifeFight["wants"]) =>
      mine("", fight({ wants }), [], { role: null, things })[0]?.thing?.how;
    expect(near("beat")).toBe("drink");
    expect(near("kill")).toBe("tip");
  });

  it("is not offered again once it has failed, and a crowd is needed to turn one", () => {
    const [solo] = mine("solo");
    expect(mine("solo", fight(), [rolled(solo!, false)])).toEqual([]);
    expect(mine("rockerboy", fight({ others: [], crowd: "empty" }))).toEqual([]);
    expect(mine("rockerboy", fight({ others: [], crowd: "packed" }))).toHaveLength(1);
  });

  it("does what it says it does", () => {
    const three = fight({ against: who(3) });
    const after = (role: string, won: boolean, margin?: number, f = three) => {
      const [own] = mine(role, f);
      return standoffAfter(f, [rolled(own!, won, margin)]);
    };
    // Any win turns the whole room, where anybody else would have sent one of them home.
    expect(after("rockerboy", true, 1).end).toMatchObject({ how: "idea" });
    expect(after("fixer", true, 1).end).toBeNull();
    // Being filmed uses up nobody's patience.
    expect(after("media", false)).toMatchObject({ left: 2, edge: null });
    expect(after("solo", false).left).toBe(1);
    // Gone is gone.
    expect(after("netrunner", true, 1).end).toMatchObject({ idea: { end: "player_gets_away" } });
    expect(after("nomad", true, 1).end).toMatchObject({ idea: { end: "player_gets_away" } });
    // Win or lose, the weapon jams, and a killer is still a killer.
    expect(after("tech", false).against.map((p) => p.kind)).toEqual(["fists", "pistol", "pistol"]);
    const killer = fight({ against: who(1, "solo"), wants: "kill" });
    expect(after("tech", false, -3, killer).against[0]!.kind).toBe("blade");
    // Win or lose, somebody is on the way.
    const called = after("lawman", false);
    expect(besideNow(three, called, {}).map((p) => p.kind)).toEqual(["cop"]);
    expect(besideNow(three, called, { gio: 2 }).map((p) => p.id)).toEqual(["gio", "backup"]);
    expect(whatWasTried(called)).toContain("There is an officer on the way.");
    const cops = fight({ against: who(2, "cop"), wants: "arrest" });
    expect(after("lawman", false, -3, cops).backup).toBeNull();
  });

  it("bends what the other side brings to it", () => {
    const [one, four] = [fight(), fight({ against: who(4) })];
    const base = (role: string, f: LifeFight) => theirBase(mine(role, f)[0]!, f);
    expect(base("solo", four)).toBe(base("solo", one));
    expect(base("fixer", four)).toBeGreaterThan(base("fixer", one));
    expect(base("exec", four)).toBeLessThan(base("exec", one));
    const kill = fight({ wants: "kill" });
    expect(base("fixer", kill)).toBe(base("fixer", one));
    expect(base("solo", kill)).toBeGreaterThan(base("solo", one));
  });

  it("is thought better of afterwards, where it says so", () => {
    const over = (role: string) => {
      const f = fight({ against: [{ id: "rook", name: "Rook", kind: "pistol" }] });
      const now = standoffAfter(f, [rolled(mine(role, f)[0]!, true)]);
      if (now.end?.how !== "idea") throw new Error("no end");
      return standoffAftermath({
        fight: f,
        now,
        over: now.end,
        place: { at: "g2", outside: false, home: false },
        day: 3,
        cash: 0,
      });
    };
    expect(over("medtech").marks.warmer).toEqual([{ who: "rook", by: 1 }]);
    expect(over("solo").marks.warmer).toEqual([]);
    expect(over("solo").report).toContain("The player set out to tell Rook");
  });
});

describe("somebody who is there, and something that is", () => {
  it("lets a friend step in, for what they are worth, and they get the credit", () => {
    const f = fight();
    const [own] = mine("solo", f, [], {
      role: null,
      friend: { id: "gio", name: "Gio", feels: 3 },
    });
    expect(own).toMatchObject({ name: "Let Gio talk to them", edges: [{ value: 3 }] });
    const now = standoffAfter(f, [rolled(own!, true)]);
    const { marks } = standoffAftermath({
      fight: f,
      now,
      over: now.end as { how: "idea"; idea: OwnMove["idea"] },
      place: { at: "g2", outside: false, home: false },
      day: 3,
      cash: 0,
      friend: "gio",
    });
    expect(marks.remember.find((r) => r.who === "gio")!.fact).toContain("talked the drunk 0 out");
  });

  it("smashes what it pulls down, either way, and only once", () => {
    const f = fight({ against: who(3) });
    const [own] = mine("solo", f, [], { role: null, things: [SHELF] });
    expect(own!.name).toBe("Pull the loaded shelving bay down");
    const now = standoffAfter(f, [rolled(own!, false)]);
    expect(now.wrecked).toEqual([SHELF]);
    expect(standoffLine(standoffAfter(f, []), now)).toContain("The loaded shelving bay comes down");
    expect(mine("solo", f, [rolled(own!, false)], { role: null, things: [SHELF] })).toEqual([]);
    const won = standoffAfter(f, [rolled(own!, true)]);
    const { marks, report } = standoffAftermath({
      fight: f,
      now: won,
      over: won.end as { how: "idea"; idea: OwnMove["idea"] },
      place: { at: "g2", outside: false, home: false },
      day: 3,
      cash: 0,
    });
    expect(marks).toMatchObject({ broken: [SHELF.name], wrecked: ["c1"] });
    expect(report).toContain("The loaded shelving bay got wrecked.");
    expect(thingBreaks("scare")).toBe(false);
  });

  it("finds something to use in most of the city, called what it is called", () => {
    const names = new Set<string>();
    let without = 0;
    for (const key of Object.keys(gameplay.places)) {
      const { layout } = composeLifeFight({
        id: "x",
        locationKey: key,
        name: getPlace(key)!.name,
        where: "",
        fight: fight(),
      });
      const things = thingsAbout(layout.arena);
      if (!things.length) without++;
      for (const { name, piece } of things) {
        names.add(name);
        expect(layout.arena.cover!.some((c) => c.id === piece)).toBe(true);
      }
    }
    expect(without).toBeLessThan(40);
    for (const name of names) expect(name).toMatch(/^the /);
  }, 20_000);
});

describe("what they have on them", () => {
  const on = (...ids: [Parameters<typeof catalogItem>[0], string][]) =>
    ids.map(([kind, id]) => ({ kind, id }));
  const edges = (
    move: "stare" | "talk" | "run" | "strike" | "idea",
    skillId: string,
    items: ReturnType<typeof on>,
    police = false,
  ) => standoffEdges({ move, skillId, on: items, police });

  it("names nothing the shops do not know", () => {
    const { stare, manner, run, strike } = data.shows;
    const kinds = ["weapon", "armor", "cyberware", "gear"] as const;
    for (const { ids } of [stare, manner, run, strike].flatMap(
      (s) => s.groups as { ids: object }[],
    ))
      for (const id of Object.keys(ids)) {
        if (id.endsWith(":")) expect(catalogItem("fashion", `${id}Jacket`).name).toBeTruthy();
        else
          expect(
            kinds.some((kind) => {
              try {
                return !!catalogItem(kind, id);
              } catch {
                return false;
              }
            }),
            id,
          ).toBe(true);
      }
  });

  it("counts the best of each kind, and no more than the most in all", () => {
    const wolvers = on(["cyberware", "wolvers"], ["cyberware", "scratchers"]);
    expect(edges("stare", FACEDOWN_CHECK_ID, wolvers)).toEqual([{ label: "Wolvers", value: 2 }]);
    const everything = on(
      ["cyberware", "wolvers"],
      ["cyberware", "implanted_linear_frame_sigma"],
      ["weapon", "rocket_launcher"],
      ["armor", "metalgear"],
    );
    const all = edges("stare", FACEDOWN_CHECK_ID, everything);
    expect(all.reduce((sum, e) => sum + e.value, 0)).toBe(data.shows.most);
    expect(edges("stare", FACEDOWN_CHECK_ID, on(["weapon", "shotgun"]), true)).toEqual([]);
    expect(edges("talk", "persuasion", wolvers)).toEqual([]);
    expect(edges("idea", "interrogation", wolvers)).toHaveLength(1);
    expect(edges("talk", "persuasion", on(["fashion", "fashion:high_fashion:Jacket"]))).toEqual([
      { label: catalogItem("fashion", "fashion:high_fashion:Jacket").name, value: 2 },
    ]);
    expect(edges("run", "athletics", on(["cyberware", "skate_foot"]))[0]!.value).toBe(2);
    expect(edges("strike", "stealth", on(["cyberware", "sandevistan"]))[0]!.value).toBe(2);
  });
});

describe("the row it is saved on", () => {
  it("keeps whose move it was and what was used", () => {
    const [own] = mine("tech", fight(), [], { role: null, things: [SHELF] });
    const row = { fight: "n1", move: "room" as const, n: 0, idea: own!.idea, thing: SHELF };
    expect(readStandoffRolled(standoffEventData(row))).toMatchObject({ thing: SHELF });
    const role = standoffEventData({ fight: "n1", move: "role", n: 1, role: "tech" });
    expect(readStandoffRolled(role)).toMatchObject({ role: "tech" });
  });
});
