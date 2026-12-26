/** What they did at home before they came out, in the fight it was for. */
import { describe, expect, it } from "vitest";
import { seededRng } from "../../dice";
import { act, shotOdds, strikeOdds, youIn, type Skirmish, type Sure } from "..";
import { fightAt } from "./anywhere";
import { Turn } from "../turn";

const at = (ready: { extra?: number; sure?: Sure }): Skirmish =>
  fightAt("g2", ["pistol", "fists"], seededRng(3), { sheet: ready });
const label = "Clean guns";
const sure = (over: Partial<Sure> = {}): Sure => ({ label, tenths: 2, left: 1, ...over });
const foe = (s: Skirmish) => Object.values(s.fighters).find((f) => f.side === "them")!;
/** The nearest of them, and how hard they are to hit. */
const facing = (s: Skirmish, evade: number): Skirmish => {
  const them = { ...foe(s), evade };
  return { ...s, fighters: { ...s.fighters, [them.id]: them } };
};

describe("ready for a fight", () => {
  it("takes a meal's worth of damage before any of their own", () => {
    const s = at({ extra: 6 });
    const { hp } = youIn(s);
    const turn = new Turn(structuredClone(s), seededRng(1));
    const you = () => youIn(turn.state);
    turn.hurt(you(), 4, foe(turn.state));
    expect([you().hp, turn.state.extra, turn.state.tally.taken]).toEqual([hp, 2, 0]);
    turn.hurt(you(), 5, foe(turn.state));
    expect([you().hp, turn.state.extra, turn.state.tally.taken]).toEqual([hp - 3, 0, 3]);
  });
  it("makes the shot they were shown likelier, and says why", () => {
    const s = facing(at({}), 4);
    const before = shotOdds(s, youIn(s), foe(s))!;
    const ready = facing(at({ sure: sure() }), 4);
    const after = shotOdds(ready, youIn(ready), foe(ready))!;
    expect(after.tenths).toBe(before.tenths + 2);
    expect(after.parts.at(-1)).toEqual({ label, tenths: 2 });
    // It is theirs, and nobody else's.
    const back = shotOdds(ready, foe(ready), youIn(ready));
    expect(back?.parts.some((p) => p.label === label) ?? false).toBe(false);
    // One shot, and it is gone.
    const { state } = act(ready, { kind: "shoot", targetId: foe(ready).id }, seededRng(2));
    expect(state.sure!.left).toBe(0);
    const again = shotOdds(state, youIn(state), foe(ready))!;
    expect(again.parts.some((p) => p.label === label)).toBe(false);
  });
  it("is not used up on what could not have missed", () => {
    const ready = facing(at({ sure: sure() }), 0);
    const near = { ...foe(ready), tile: { ...foe(ready).tile, row: foe(ready).tile.row - 1 } };
    const close = { ...ready, fighters: { ...ready.fighters, [near.id]: near } };
    expect(shotOdds(close, youIn(close), near)).toMatchObject({ tenths: 10 });
    expect(shotOdds(close, youIn(close), near)!.parts.some((p) => p.label === label)).toBe(false);
    const { state } = act(close, { kind: "shoot", targetId: near.id }, seededRng(2));
    expect(state.sure!.left).toBe(1);
  });
  it("is in the hands of somebody who drilled, and not of somebody who cleaned a gun", () => {
    const [cleaned, drilled] = [sure(), sure({ label: "Drilled", left: 2, hands: true })].map((x) =>
      facing(at({ sure: x }), 0),
    ) as [Skirmish, Skirmish];
    const hit = (s: Skirmish) => strikeOdds({ ...youIn(s), hand: 3 }, foe(s), { sure: s.sure! })!;
    expect(hit(cleaned).parts.some((p) => p.label === label)).toBe(false);
    expect(hit(drilled).tenths).toBeGreaterThan(hit(cleaned).tenths);
  });
});
