import { describe, expect, it } from "vitest";
import { checkPercent, opposedPercent } from "../../checkOdds";
import {
  actionsFor,
  brainRange,
  contest,
  cutoff,
  defaults,
  jobAt,
  newRun,
  odds,
  online,
  options,
  remaining,
  rules,
  type Action,
  type Run,
} from "../afterHours";
import { perform } from "../turn";

function play(start: Run, ...moves: Action[]) {
  return moves.reduce((state, move) => perform(state, move), start);
}
const start = newRun();
const vault = play(start, "scan", "jack");
const switchOn = play(vault, "backdoor", "control");
const open = perform(switchOn, "open");
const hunter = perform(open, "descend");
const bypass = perform(hunter, "slide");
const file = play(hunter, "sword", "zap");

describe("After Hours • the shop", () => {
  it("ties the reader to a real retrieval, keeps secrets until earned and leaves the original job alone", () => {
    expect(jobAt(start)).toMatchObject({
      door: false,
      inside: false,
      left: ["way", "eyes", "hold"],
      target: "the crate",
      lead: null,
      taken: false,
    });
    expect(jobAt(switchOn).door).toBe(false);
    expect(jobAt(open)).toMatchObject({
      door: true,
      inside: false,
      left: ["eyes", "hold"],
      alarm: 0,
    });
    expect(jobAt(file).lead).toBeNull();
    expect(jobAt(perform(file, "out")).inside).toBe(false);
    const read = perform(file, "identify");
    expect(jobAt(read).lead).toBeTruthy();
    expect(() => perform(read, "slip")).toThrow();
    const outside = perform(read, "out");
    expect(options(outside)).toEqual(["slip"]);
    const inside = perform(outside, "slip");
    expect(jobAt(inside)).toMatchObject({ left: ["hold"], inside: true, taken: false });
    expect(options(inside)).toEqual([]);
    expect(jobAt(start).lead).toBeNull();
    expect(start.moves).toHaveLength(1);
  });

  it("charges NET actions only after scanning, enforces the two trial ranks", () => {
    expect([1, 3, 4, 6, 7, 9, 10].map(actionsFor)).toEqual([2, 2, 3, 3, 4, 4, 5]);
    expect(perform(start, "scan").left).toBe(3);
    expect(vault.left).toBe(2);
    expect(play(newRun({ ...defaults, rank: 7 }), "scan", "jack").left).toBe(3);
    expect(() => newRun({ ...defaults, rank: 5 })).toThrow();
    expect(() => newRun({ ...defaults, seed: -1 })).toThrow();
    expect(() => perform(start, "jack")).toThrow();
    expect(() => perform(vault, "open")).toThrow();
    expect(() => perform(open, "open")).toThrow();
  });

  it("a quiet exit keeps the open door without awarding a path past the guards", () => {
    const done = perform(open, "out");
    expect(done.exit).toBe("safe");
    expect(jobAt(done)).toMatchObject({ door: true, alarm: 0, inside: false });
    expect(online(done)).toBe(false);
    expect(() => perform(done, "out")).toThrow();
  });

  it.each(["control", "backdoor"] as const)("a failed %s grants one paid retry", (move) => {
    const from = move === "control" ? perform(vault, "backdoor") : vault;
    const failure = perform(from, move, () => 0);
    expect(failure.fault).toBe(move);
    expect(odds(failure, move)).toBeNull();
    expect(options(failure)).not.toContain("worm");
    const pass = perform(failure, move, () => {
      throw Error("no reroll");
    });
    expect(pass.fault).toBeNull();
    expect(remaining(pass)).toBe(remaining(from)! - 2);
    expect(options(pass)).not.toContain(move);
  });

  it("Worm changes the very roll whose odds the card shows, including critical tails", () => {
    const boosted = perform(vault, "worm");
    expect(options(boosted)).not.toContain("worm");
    for (const run of [vault, boosted]) {
      let hits = 0;
      for (let d = 0; d < 10; d++)
        for (let crit = 0; crit < 10; crit++) {
          const rolls = [d / 10, crit / 10];
          if (!perform(run, "backdoor", () => rolls.shift()!).fault) hits++;
        }
      expect(hits).toBe(odds(run, "backdoor"));
    }
    expect(odds(boosted, "backdoor")).toBe(checkPercent(4 + rules.worm, rules.password));
    expect(odds(boosted, "backdoor")).toBeGreaterThan(odds(vault, "backdoor")!);
  });

  it("a diversion leaves a mark and only extends the breaker once", () => {
    const extra = perform(open, "divert");
    expect(jobAt(extra).alarm).toBe(1);
    expect(cutoff(extra)).toBe(4);
    expect(options(extra)).not.toContain("divert");
    const quiet = { ...open, setup: { ...defaults, pressure: false } };
    expect(remaining(quiet)).toBeNull();
    expect(options(quiet)).not.toContain("divert");
    expect(perform({ ...quiet, turn: 3, left: 1 }, "armor")).toMatchObject({ exit: null, turn: 4 });
  });
});

describe("The Hunter", () => {
  it("Pathfinder spends one action to remove the entry contest, movement is free either way", () => {
    const mapped = perform(open, "pathfinder");
    expect(mapped.mapped).toBe(true);
    expect(odds(mapped, "descend")).toBeNull();
    expect(perform(mapped, "descend")).toMatchObject({
      hp: 16,
      left: mapped.left,
      dice: mapped.dice,
    });
    expect(hunter).toMatchObject({ hp: 10, left: open.left });
    const failed = perform(open, "pathfinder", () => 0);
    expect(options(failed)).not.toContain("pathfinder");
    expect(odds(failed, "descend")).toBe(opposedPercent(4, rules.hunter.speed));
  });

  it("opposed previews and rolls use the same bonuses and defender wins ties", () => {
    expect(contest(hunter, "sword")).toEqual({ base: 6, opponent: 3 });
    expect(odds(hunter, "sword")).toBe(opposedPercent(6, 3));
    expect(odds(hunter, "bite")).toBe(opposedPercent(6, 4));
    const tied = perform(hunter, "slide", () => 0.5);
    expect(tied.floor).toBe("aisle");
    expect(tied.history.at(-1)?.rolls.join(" ")).toContain("tie to defender");
    expect(options(tied)).not.toContain("slide");
    const missed = perform(tied, "zap", () => 0);
    expect(missed.turn).toBe(tied.turn + 1);
    expect(options(missed)).toContain("slide");
  });

  it("Sword recharges on a new turn, Zap can finish the job first and a dead Hunter cannot bite", () => {
    const cut = perform(hunter, "sword");
    expect(cut.rez).toBe(1);
    expect(options(cut)).not.toContain("sword");
    expect(perform(cut, "armor").sword).toBe(false);
    expect(file).toMatchObject({ rez: 0, floor: "archive", hp: hunter.hp });
    expect(perform(file, "pull").hp).toBe(file.hp);
  });

  it("Armor also protects against the last bite after sliding", () => {
    expect(bypass.floor).toBe("archive");
    expect(brainRange(bypass)).toBe("2–12");
    const armored = { ...bypass, armor: true };
    expect(brainRange(armored)).toBe("0–8");
    const pulled = perform(armored, "pull", () => 0.5);
    expect(pulled.hp).toBe(armored.hp - 4);
    expect(pulled.exit).toBe("pulled");
    expect(perform(armored, "out").hp).toBe(armored.hp);
  });

  it("the breaker gives one final bite instead of a regular attack, and no free exit", () => {
    const last = { ...hunter, turn: 3, left: 1 };
    const cut = perform(last, "armor", () => 0.5);
    expect(cut.exit).toBe("caught");
    expect(cut.hp).toBe(last.hp - 4);
    expect(cut.history.at(-1)?.rolls.filter((r) => r.includes("1d10"))).toHaveLength(0);
    expect(jobAt(cut)).toMatchObject({ door: true, alarm: 1 });
    const clean = perform(last, "out");
    expect(clean).toMatchObject({ exit: "safe", left: 0, hp: last.hp });
    expect(jobAt(clean).alarm).toBe(0);
    expect(options(perform({ ...bypass, turn: 3, left: 1 }, "identify"))).toEqual([]);
  });

  it("a knockout leaves one HP and makes noise exactly once even on cutoff", () => {
    for (const action of ["pull", "armor"] as const) {
      const down = perform({ ...hunter, turn: 3, left: 1, hp: 1 }, action, () => 0.8);
      expect(down).toMatchObject({ exit: "overload", hp: 1 });
      expect(jobAt(down).alarm).toBe(1);
    }
  });

  it("a mid-run save restores both the dice and the effects without reapplying them", () => {
    const restored: Run = JSON.parse(JSON.stringify(hunter));
    expect(play(restored, "sword", "zap", "identify", "out")).toEqual(
      play(file, "identify", "out"),
    );
    expect(restored).toEqual(hunter);
  });

  it("the door and a clean exit are reachable even with the worst gate luck", () => {
    for (let seed = 0; seed < 200; seed++) {
      let run = newRun({ ...defaults, seed });
      for (let i = 0; i < 8 && !run.exit; i++) {
        const move = (["scan", "jack", "backdoor", "control", "open", "out"] as const).find((a) =>
          options(run).includes(a),
        )!;
        run = perform(run, move);
      }
      expect(run.exit).toBe("safe");
      expect(jobAt(run)).toMatchObject({ door: true, alarm: 0 });
    }
  });
});

describe("NET roll playback", () => {
  it("shows the rolled faces, bonuses and actual critical die with no added dice", () => {
    const gate = perform(vault, "backdoor").history.at(-1)!.checks;
    expect(gate).toMatchObject([
      { player: { base: 7, modifier: 4, total: 11 }, dv: 7, playerWon: true, enemy: null },
    ]);
    expect(hunter.history.at(-1)!.checks).toMatchObject([
      { move: "descend", player: { total: 6 }, enemy: { total: 14 }, playerWon: false },
    ]);
    const attack = perform(hunter, "sword");
    expect(attack.history.at(-1)!.checks).toMatchObject([
      {
        move: "sword",
        player: { base: 8, modifier: 6, total: 14 },
        enemy: { base: 1, critical: "failure", criticalDie: 10, total: -6 },
        playerWon: true,
      },
    ]);
    expect(attack.dice).toBe(hunter.dice + 1);
  });
  it("records an end-turn counterattack from the runner’s perspective", () => {
    const counter = perform({ ...hunter, left: 1 }, "zap", () => 0.5).history.at(-1)!;
    expect(counter.checks).toMatchObject([
      { move: "zap", playerWon: true },
      { move: "bite", player: { modifier: 4 }, enemy: { modifier: 6 }, playerWon: false },
    ]);
    expect(counter.damage).toBe(8);
  });
});
