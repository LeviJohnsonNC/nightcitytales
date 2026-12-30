/** The fights that whoever wants the player dead starts, played out by the same hand that plays the
 * rest (`sensible.ts`). It plays worse than a person does, so these are floors and ceilings and
 * not what anybody should expect. */
import { describe, expect, it } from "vitest";
import { FEUD_NAMES } from "../../feud";
import { seededRng } from "../..";
import { playedOut } from "./sensible";
import { feudFight, type FeudFight } from "./feudFights";

const PLACES = ["g6", "a13", "d1", "g2", "x1"];
function many(from: Omit<FeudFight, "name">, times = 24) {
  return Array.from({ length: times }, (_, i) => {
    const rng = seededRng(i * 97 + 13);
    const start = feudFight(
      { ...from, name: FEUD_NAMES[i % FEUD_NAMES.length]!, place: PLACES[i % PLACES.length]! },
      rng,
    );
    return { start, end: playedOut(start, rng).state };
  });
}
const won = (all: ReturnType<typeof many>) =>
  all.filter((f) => f.end.outcome === "won").length / all.length;

describe("them coming for the player", () => {
  it("can be lost when they come in person, and is better not faced alone", () => {
    const alone = many({ danger: 2, n: 3, kind: "self", habit: "far" });
    const two = many({ danger: 2, n: 3, kind: "self", habit: "company", mate: "bruiser" });
    expect(won(alone)).toBeGreaterThan(0.2);
    expect(won(alone)).toBeLessThan(0.85);
    expect(won(two)).toBeGreaterThan(won(alone));
  });
  it("makes them harder to put down than anybody they send, and only them", () => {
    for (const { start } of many({ danger: 3, n: 3, kind: "self" }, 6)) {
      const boss = start.fighters[start.goal!.who!]!;
      const rest = Object.values(start.fighters).filter((f) => f.side === "them" && f !== boss);
      expect(rest.length).toBeGreaterThan(0);
      for (const f of rest) expect(boss.hpMax).toBeGreaterThan(f.hpMax);
      expect(boss.runs).toBeUndefined();
    }
  });
  it("is over once way or the other, and never with them simply standing there", () => {
    for (const { end } of many({ danger: 2, n: 3, kind: "self" }, 18)) {
      expect(end.outcome).toBeTruthy();
      const boss = end.fighters[end.goal!.who!]!;
      if (end.outcome === "won") expect(boss.down || boss.gone).toBeTruthy();
    }
  });
  it("goes for the friend when it is the friend they came for", () => {
    const all = many({ danger: 2, n: 2, kind: "friend", mate: "wirehead" }, 18);
    const lost = (of: "you" | "friend") =>
      all.reduce((n, { end }) => {
        const f = end.fighters[of]!;
        return n + (f.hpMax - Math.max(0, f.hp)) / f.hpMax;
      }, 0);
    expect(all.every(({ start }) => start.fighters["friend"]!.wanted)).toBe(true);
    expect(lost("friend")).toBeGreaterThan(lost("you"));
  });
});
