import { describe, expect, it } from "vitest";
import { netActionEventData, readLifeNetAction, readNetAction } from "../../ledger";
import { contest, jobAt, online, options, type Action } from "../afterHours";
import { resumeStadium, stadiumRun, stadiumTrace } from "../live";
import { perform } from "../turn";

describe("Eagle Rock Stadium", () => {
  const start = () => stadiumRun("camp-1", 1, 4, 40, []);
  const enter = () => perform(start(), "jack");
  const open = () => perform(perform(perform(enter(), "backdoor"), "control"), "open");
  it("uses the character's Interface and programs without loading the trial job", () => {
    const run = enter();
    expect(run.moves).toEqual([]);
    expect(run.left).toBe(2);
    expect(options(run)).toEqual(["backdoor", "pathfinder", "out", "pull"]);
    expect(contest(run, "pathfinder")).toEqual({ base: 4, dv: 6 });
    expect(stadiumRun("camp-1", 2, 4, 40, []).setup.seed).not.toBe(run.setup.seed);
    expect(stadiumRun("camp-2", 1, 4, 40, []).setup.seed).not.toBe(run.setup.seed);
  });
  it("maps the lower route and changes only the device it controls", () => {
    const searched = perform(enter(), "pathfinder");
    expect(searched.mapped).toBe(true);
    const gate = perform(perform(perform(searched, "backdoor"), "control"), "open");
    expect(jobAt(gate)).toMatchObject({ door: true, alarm: 0, lead: null });
    const down = perform(gate, "descend");
    expect(down.history.at(-1)?.checks).toEqual([]);
    expect(down.moves).toEqual([]);
  });
  it("keeps a physical opening after disconnect but never grants free guard intel", () => {
    const run = perform(open(), "pull");
    expect(jobAt(run)).toMatchObject({ door: true, alarm: 1, lead: null });
    expect(options(run)).toEqual([]);
    expect(stadiumTrace(run, true).crossed).toBe(true);
    expect(() => stadiumTrace(open(), true)).toThrow();
    expect(() => stadiumTrace(perform(enter(), "out"), true)).toThrow();
  });
  it("replays a painful run from the original HP even after the breaker cuts out", () => {
    let run = stadiumRun("camp-1", 2, 4, 40, ["sword", "armor"]);
    const path: Action[] = [
      "jack",
      "backdoor",
      "control",
      "control",
      "open",
      "descend",
      "slide",
      "slide",
      "sword",
      "identify",
    ];
    for (const action of path) {
      run = perform(run, action);
      const data = JSON.parse(JSON.stringify(netActionEventData(stadiumTrace(run))));
      expect(readNetAction(data)).toBeNull();
      expect(resumeStadium("camp-1", readLifeNetAction(data)!)).toEqual(run);
    }
    expect(run.hp).toBe(29);
    expect(run.exit).toBe("caught");
    expect(jobAt(run).alarm).toBe(1);
    expect(jobAt(run).lead).toBeTruthy();
    expect(online(run)).toBe(false);
  });
  it("rejects receipts from other sites and impossible transitions", () => {
    const trace = stadiumTrace(enter());
    for (const invalid of [
      { device: "back" },
      { place: "b9" },
      { crossed: true },
      { ended: true },
      { actions: ["jack", "open"] },
    ])
      expect(resumeStadium("camp-1", { ...trace, ...invalid })).toBeNull();
    for (const invalid of [
      { version: 3 },
      { crossed: "yes" },
      { hp: 0 },
      { rank: -1 },
      { actions: [null] },
    ])
      expect(readLifeNetAction({ net: { ...trace, ...invalid } })).toBeNull();
  });
});
