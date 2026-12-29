import { describe, expect, it } from "vitest";
import { Director } from "../../stage/director";
import { SkirmishSound } from "../../sound/skirmishSound";
import { atTheRail, barFight, opening, takeDice, takes, type Take } from "../case";

function run(take: Take) {
  const { seed, moves } = takes[take];
  const dice = takeDice(seed);
  const start = opening();
  const offer = atTheRail(barFight(start));
  return moves.reduce(
    (now, move) =>
      offer(now)
        .find((o) => o.move === move)!
        .roll(dice).now,
    start,
  );
}

describe("At the Totentanz rail", () => {
  it("labels initiative from the first combat frame, before the camera settles", () => {
    for (const [now, theirs] of [
      [opening(), false],
      [run("draw"), true],
    ] as const) {
      const { state, cast } = barFight(now);
      const d = new Director(
        state,
        () => null,
        new SkirmishSound(),
        () => false,
        cast,
      );
      expect(d.theirs).toBe(theirs);
      d.dispose();
    }
  });
  it("uses the bar, the chosen Solo and two hostile actors", () => {
    const start = opening();
    const game = barFight(start);
    expect(game.where).toBe("Totentanz");
    expect(game.state.who).toBe("solo");
    expect(game.live.state.combatants["player"]!.name).toBe("Ember");
    expect(start.against.map((a) => a.id)).toEqual(["krail", "pin"]);
    expect(atTheRail(game)(start).map((o) => o.move)).toEqual(["stare", "talk", "strike", "run"]);
  });
  it("can end it cleanly before either side draws", () => {
    expect(run("win")).toMatchObject({ end: { how: "stared" }, edge: null });
  });
  it("lets Pin leave, then continues against Krail alone even if the player fights", () => {
    const split = run("split");
    expect(split).toMatchObject({
      end: null,
      edge: null,
      gone: [{ id: "pin" }],
      against: [{ id: "krail" }],
    });
    const strike = atTheRail(barFight(opening()))(split).find((o) => o.move === "strike")!;
    const now = strike.roll(takeDice(12)).now;
    expect(now.edge).toBe("first");
    const next = barFight(now);
    expect(next.state.fighters["pin"]).toBeUndefined();
    expect(next.state.fighters["krail"]).toBeDefined();
    expect(next.state.actions).toBeGreaterThan(barFight(opening()).state.actions);
  });
  it("burns patience one try at a time and opens the real enemy turn", () => {
    const start = opening(),
      offers = atTheRail(barFight(start));
    const one = offers(start)[0]!.roll(takeDice(takes.draw.seed)).now;
    expect(one.left).toBe(start.left - 1);
    expect(offers(one).map((o) => o.move)).not.toContain("stare");
    const now = run("draw");
    expect(now).toMatchObject({ edge: "late", left: 0, end: null });
    const state = barFight(now).state;
    expect(state.actions).toBe(0);
    expect(state.fighters).toHaveProperty("pin");
    expect(state.fighters).toHaveProperty("krail");
    expect(opening()).toEqual(start);
  });
});
