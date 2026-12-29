/** What a ripperdoc who would bleed for the player left in their chest. */
import { describe, expect, it } from "vitest";
import { seededRng } from "../../dice";
import { act, SKIRMISH, youIn, type Skirmish, type SkirmishEvent } from "..";
import { fightAt } from "./anywhere";
import { sensible } from "./sensible";

const only = (events: readonly SkirmishEvent[], type: SkirmishEvent["type"]) =>
  events.filter((e) => e.type === type);
const start = (seed: number, kick?: { from: string }, hp?: number): Skirmish => {
  const s = fightAt("a13", ["pistol", "smg", "pistol"], seededRng(seed), {
    ...(kick && { kick }),
  });
  if (hp === undefined) return s;
  return { ...s, fighters: { ...s.fighters, you: { ...s.fighters["you"]!, hp } } };
};
/** Stand there and take it, for as long as it takes. */
function endure(s: Skirmish, rounds: number, seed: number) {
  const rng = seededRng(seed);
  const events: SkirmishEvent[] = [];
  for (let n = 0; n < rounds && !s.outcome; n++) {
    const done = act(s, { kind: "end" }, rng);
    s = JSON.parse(JSON.stringify(done.state)) as Skirmish;
    events.push(...done.events);
  }
  return { s, events };
}

describe("a ripperdoc's work", () => {
  it("has them up again the first time, for another turn, and never a second time", () => {
    let kicked = 0;
    for (let seed = 1; seed < 40; seed++) {
      const without = endure(start(seed, undefined, 4), 30, seed);
      const { s, events } = endure(start(seed, { from: "Ana" }, 4), 30, seed);
      const kicks = only(events, "kick");
      if (without.s.outcome === "lost") expect(kicks, `seed ${seed}`).toHaveLength(1);
      expect(kicks.length).toBeLessThanOrEqual(1);
      expect(only(without.events, "kick")).toHaveLength(0);
      if (!kicks.length) continue;
      kicked++;
      expect(kicks[0]).toMatchObject({ id: "you", from: "Ana" });
      expect((kicks[0] as { hp: number }).hp).toBeLessThanOrEqual(SKIRMISH.kick.hp);
      expect(s.kick?.used).toBeGreaterThan(0);
      const at = events.findIndex((e) => e.type === "kick");
      // Nothing puts them down before they have had their turn.
      const mine = events.findIndex((e, i) => i > at && e.type === "turn" && e.side === "you");
      const down = events.findIndex((e) => e.type === "down" && e.id === "you");
      expect(mine).toBeGreaterThan(at);
      expect(kicks[0]).toMatchObject({ hp: 1 });
      if (down >= 0) expect(down).toBeGreaterThan(mine);
    }
    expect(kicked).toBeGreaterThan(20);
  });

  it("leaves them one action for the turn after, and the usual two from then on", () => {
    let seen = 0;
    for (let seed = 1; seed < 20; seed++) {
      const rng = seededRng(seed);
      let s = start(seed, { from: "Ana" }, 4);
      while (!s.outcome && !s.kick?.used) s = act(s, { kind: "end" }, rng).state;
      if (s.outcome) continue;
      seen++;
      expect(s.actions).toBe(SKIRMISH.actions - SKIRMISH.kick.costs);
      s = act(s, { kind: "end" }, rng).state;
      if (!s.outcome) expect(s.actions).toBe(SKIRMISH.actions);
    }
    expect(seen).toBeGreaterThan(5);
  });

  it("is only ever the player's, and leaves a fight without it as it was", () => {
    for (let seed = 1; seed < 12; seed++) {
      const plain = endure(start(seed), 4, seed);
      const { s, events } = endure(start(seed, { from: "Ana" }), 4, seed);
      if (only(events, "kick").length) continue;
      expect({ ...s, kick: undefined }).toEqual({ ...plain.s, kick: undefined });
    }
  });

  it("wins fights that would have been lost, and not all of them", () => {
    const FIGHTS = 120;
    const won = (kick?: { from: string }) => {
      let n = 0;
      for (let seed = 1; seed <= FIGHTS; seed++) {
        const rng = seededRng(seed);
        let s = start(seed, kick, 14);
        for (let i = 0; i < 400 && !s.outcome; i++) s = act(s, sensible(s), rng).state;
        if (s.outcome === "won" && !youIn(s).down) n++;
      }
      return n;
    };
    const [without, withIt] = [won(), won({ from: "Ana" })];
    expect(withIt).toBeGreaterThan(without + 3);
    expect(withIt).toBeLessThan(FIGHTS);
  });
});
