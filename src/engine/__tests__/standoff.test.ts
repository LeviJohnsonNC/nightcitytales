import { describe, expect, it } from "vitest";
import data from "@/data/rules/standoff.json";
import {
  bearsAGrudge,
  FACEDOWN_CHECK_ID,
  FIGHTER_KINDS,
  givingUp,
  payOff,
  standoffAfter,
  standoffAftermath,
  standoffLine,
  standoffMoves,
  standoffTarget,
  type LifeFight,
  type StandoffOver,
  type StandoffTry,
} from "@/engine";
import { DIFFICULTY_VALUES } from "@/engine/checkDV";
import { readStandoffRolled, standoffEventData } from "../ledger";

const who = (n: number, kind: LifeFight["against"][number]["kind"] = "fists") =>
  Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `The drunk ${i}`, kind }));
const fight = (over: Partial<LifeFight> = {}): LifeFight => ({
  against: who(1),
  others: [],
  crowd: "few",
  wants: "beat",
  ...over,
});
const tried = (move: StandoffTry["move"], won: boolean, margin = won ? 6 : -3): StandoffTry => ({
  move,
  won,
  margin,
  skillName: "Persuasion",
});

describe("a fight that has not started", () => {
  it("is a house rule, with printed DVs and somebody for every kind of fighter", () => {
    expect(data.houseRule).toBe(true);
    const printed = DIFFICULTY_VALUES.map((d) => d.dv);
    const dvs = [data.fits.good.dv, data.fits.fair.dv, data.fits.long.dv, ...data.ladder];
    for (const dv of dvs) expect(printed).toContain(dv);
    for (const kind of FIGHTER_KINDS) {
      expect(standoffAfter(fight({ against: who(1, kind) }), []).patience).toBeGreaterThan(0);
      for (const move of ["stare", "talk", "run", "strike"] as const)
        expect(
          standoffTarget({
            fight: fight(),
            now: standoffAfter(fight({ against: who(4, kind) }), []),
            move,
            skillId: move === "stare" ? FACEDOWN_CHECK_ID : "persuasion",
          }),
        ).toBeTruthy();
    }
  });

  it("uses up patience, and then they go first", () => {
    const once = standoffAfter(fight(), [tried("stare", false)]);
    expect(once).toMatchObject({ patience: 2, left: 1, edge: null, end: null });
    expect(standoffAfter(fight(), [tried("stare", false), tried("talk", false)])).toMatchObject({
      left: 0,
      edge: "late",
    });
    expect(standoffAfter(fight({ wants: "kill" }), [tried("talk", false)]).edge).toBe("late");
  });

  it("sends some of them home on a narrow win, and all of them on a clean one", () => {
    const three = fight({ against: who(3) });
    const some = standoffAfter(three, [tried("talk", true, 1)]);
    expect(some.end).toBeNull();
    expect(some.against.map((p) => p.id)).toEqual(["p0"]);
    expect(some.gone).toHaveLength(2);
    expect(standoffLine(standoffAfter(three, []), some)).toContain("think better of it and go");
    expect(standoffAfter(three, [tried("talk", true, 5)]).end).toEqual({ how: "talked" });
    expect(standoffAfter(fight(), [tried("stare", true, 1)]).end).toEqual({ how: "stared" });
  });

  it("starts the fight on a first move or a failed run, and nothing counts after that", () => {
    expect(standoffAfter(fight(), [tried("strike", true)]).edge).toBe("first");
    expect(standoffAfter(fight(), [tried("strike", false)]).edge).toBe("late");
    const caught = standoffAfter(fight(), [tried("run", false), tried("talk", true)]);
    expect(caught).toMatchObject({ edge: "door", end: null });
    expect(caught.tries).toHaveLength(1);
    expect(standoffAfter(fight(), [tried("run", true)]).end).toEqual({ how: "ran" });
  });

  it("offers what fits, and never what has already failed", () => {
    const start = (f: LifeFight, cash = 500) => standoffMoves(f, standoffAfter(f, []), cash);
    expect(start(fight())).toEqual(["stare", "talk", "pay", "run", "strike", "leave"]);
    expect(start(fight({ typed: true }))).toContain("undo");
    expect(start(fight({ against: who(1, "cop"), wants: "arrest" }))).toEqual([
      "stare",
      "talk",
      "surrender",
      "run",
      "strike",
      "leave",
    ]);
    // Nobody walks away from a killer for free, and no money would do it.
    const killer = fight({ against: who(1, "solo"), wants: "kill", typed: true });
    expect(start(killer)).toEqual(["stare", "talk", "run", "strike", "undo"]);
    const f = fight({ typed: true });
    const after = standoffMoves(f, standoffAfter(f, [tried("stare", false)]), 500);
    expect(after).not.toContain("stare");
    expect(after).not.toContain("undo");
    expect(standoffMoves(f, standoffAfter(f, [tried("run", false)]), 500)).toEqual([]);
  });

  it("prices them off, and lets a robber take what there is", () => {
    expect(payOff(fight(), who(2), 500)).toEqual({ ask: 40, can: true });
    expect(payOff(fight(), who(2), 30)).toEqual({ ask: 40, can: false });
    expect(payOff({ wants: "rob" }, who(1, "pistol"), 500)).toEqual({ ask: 120, can: true });
    expect(payOff({ wants: "rob" }, who(1, "pistol"), 35)).toEqual({ ask: 35, can: true });
    expect(payOff({ wants: "rob" }, who(1, "pistol"), 0)).toEqual({ ask: 10, can: false });
    expect(payOff({ wants: "kill" }, who(1), 9999)).toBeNull();
    expect(payOff({ wants: "beat" }, who(1, "cop"), 9999)).toBeNull();
    expect(givingUp(1000)).toEqual({ hours: 5, cash: 100 });
    expect(givingUp(0).cash).toBe(0);
  });

  it("is easier with somebody who likes you, and harder with friends at their back", () => {
    const level = (n: number, feels = 0, wants: LifeFight["wants"] = "beat") => {
      const t = standoffTarget({
        fight: { wants },
        now: standoffAfter(fight({ against: who(n) }), []),
        move: "talk",
        skillId: "persuasion",
        feels,
      });
      return "against" in t ? t.against.statValue + t.against.skillLevel : NaN;
    };
    expect(level(1, 2)).toBeLessThan(level(1));
    expect(level(1, -2)).toBeGreaterThan(level(1));
    expect(level(3)).toBeGreaterThan(level(1));
    expect(level(1, 0, "kill")).toBeGreaterThan(level(1));
  });

  it("holds an idea to somebody, or to the world, by how well it fits", () => {
    const now = standoffAfter(fight(), []);
    const at = (resisted: boolean, fit: "good" | "long") =>
      standoffTarget({
        fight: fight(),
        now,
        move: "idea",
        skillId: "acting",
        idea: { resisted, fit },
      });
    expect(at(false, "good")).toEqual({ dv: 13 });
    expect(at(false, "long")).toEqual({ dv: 17 });
    const [good, long] = [at(true, "good"), at(true, "long")];
    if (!("against" in good) || !("against" in long)) throw new Error("nobody to roll against");
    expect(good.against.skillLevel).toBeLessThan(long.against.skillLevel);
    expect(good.against.skillId).toBe("human_perception");
  });

  it("reads its own rolls back, and nothing else as one", () => {
    const row = {
      fight: "n1",
      move: "idea" as const,
      n: 1,
      idea: { said: "I sing", win: "They laugh.", lose: "They do not.", end: "they_go" as const },
    };
    expect(readStandoffRolled(standoffEventData(row))).toEqual(row);
    expect(readStandoffRolled({ standoff: { fight: "n1", move: "dance", n: 0 } })).toBeNull();
    expect(readStandoffRolled({ skill_id: "persuasion" })).toBeNull();
  });
});

describe("what a fight nobody had leaves behind", () => {
  const vic = { id: "vic", name: "Vic Salt", kind: "fists" as const };
  const after = (over: StandoffOver, more: Partial<LifeFight> = {}, home = false) => {
    const f = fight({ against: [vic], others: [{ id: "gio", name: "Gio" }], ...more });
    return standoffAftermath({
      fight: f,
      now: standoffAfter(f, []),
      over,
      place: { at: "g2", outside: false, home },
      day: 4,
      cash: 80,
    });
  };
  it("closes the door behind somebody who backed down, but not their own", () => {
    const left = after({ how: "leave" });
    expect(left.marks).toMatchObject({ barred: "Vic Salt", quiet: true, killed: 0 });
    expect(left.marks.stayed).toBeUndefined();
    expect(left.marks.warmer).toEqual([{ who: "vic", by: -1 }]);
    expect(left.report).toContain("not welcome back");
    expect(after({ how: "leave" }, {}, true).marks.barred).toBeUndefined();
  });
  it("takes a thought back as if it never was", () => {
    const { marks, minutes, cleared } = after({ how: "undo" });
    expect(marks).toMatchObject({ remember: [], warmer: [], undone: true, stayed: true });
    expect([minutes, cleared]).toEqual([0, []]);
  });
  it("is remembered, and somebody talked round thinks better of the player", () => {
    const talked = after({ how: "talked" });
    expect(talked.marks.remember[0]).toEqual({
      who: "vic",
      fact: "was about to fight the player, who talked them out of it, day 4",
    });
    expect(talked.marks.warmer[0]!.by).toBe(1);
    expect(talked.cleared).toEqual([vic]);
    expect(after({ how: "stared" }).marks.remember.map((r) => r.who)).toEqual(["vic", "gio"]);
  });
  it("lets some of the people stared down come back for more, the same ones every time", () => {
    const ids = Array.from({ length: 300 }, (_, i) => `somebody_${i}`);
    const share = ids.filter(bearsAGrudge).length / ids.length;
    expect(share).toBeGreaterThan(0.2);
    expect(share).toBeLessThan(0.47);
    expect(ids.map(bearsAGrudge)).toEqual(ids.map(bearsAGrudge));
  });
  it("charges for going quietly, and only what they have", () => {
    const held = after({ how: "surrender" }, { wants: "arrest" });
    expect(held).toMatchObject({ cash: 40, held: true, minutes: 300, left: true });
    expect(held.report).toContain("40eb");
  });
});
