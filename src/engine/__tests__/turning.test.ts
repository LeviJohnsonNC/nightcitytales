import { describe, expect, it } from "vitest";
import data from "@/data/rules/people-closer.json";
import {
  CAUSES,
  nextTurning,
  readTurning,
  turningSays,
  type Cause,
  type Turning,
} from "../turning";
import { seededRng } from "../dice";

const { bottom, days } = data.turning;

describe("somebody who trusted the player going over to the other side", () => {
  const cause: Cause = { kind: "word", day: 4 };
  const base = { now: null, trusted: true, disposition: -3, causes: [cause], day: 5 };

  it("takes all three: trust, feelings at the bottom and something the player did", () => {
    expect(nextTurning(base)).toEqual({ at: "warned", why: "word", day: 5, by: 5 + days });
    expect(nextTurning({ ...base, trusted: false })).toBeNull();
    expect(nextTurning({ ...base, disposition: bottom + 1 })).toBeNull();
    expect(nextTurning({ ...base, causes: [] })).toBeNull();
  });

  it("can be answered until the day it said, and holds nothing against anybody after", () => {
    const now = nextTurning(base)!;
    expect(nextTurning({ ...base, now, day: 4 + days })).toBeNull();
    const over = nextTurning({ ...base, now, disposition: bottom + 1, day: 7 })!;
    expect(over).toEqual({ at: "over", day: 7 });
    expect(nextTurning({ ...base, now: over, day: 20 })).toBeNull();
    expect(
      nextTurning({ ...base, now: over, causes: [{ kind: "harm", day: 12 }], day: 20 })?.at,
    ).toBe("warned");
    expect(nextTurning({ ...base, now, day: 5 + days })?.at).toBe("turned");
  });

  it("never happens without a cause and a warning that stood its days, whatever goes on", () => {
    const rng = seededRng(7);
    const roll = (n: number) => Math.floor(rng() * n);
    let turned = 0;
    for (let life = 0; life < 4000; life++) {
      let now: Turning | null = null;
      let warned: Extract<Turning, { at: "warned" }> | null = null;
      let feels = 2 - roll(5);
      let trusted = false;
      const causes: Cause[] = [];
      for (let day = 1; day < 60; day += 1 + roll(3)) {
        trusted ||= roll(6) === 0;
        feels = Math.max(-3, Math.min(3, feels + roll(4) - 2));
        if (roll(8) === 0) causes.push({ kind: CAUSES[roll(CAUSES.length)]!, day });
        const next = nextTurning({ now, trusted, disposition: feels, causes, day });
        if (!next) continue;
        if (next.at === "warned") {
          expect(trusted && feels <= bottom).toBe(true);
          expect(causes.some((c) => c.kind === next.why && c.day <= day)).toBe(true);
          expect(now?.at ?? "over").toBe("over");
          warned = next;
        } else if (next.at === "turned") {
          turned++;
          expect(now).toEqual(warned);
          expect(day - warned!.day).toBeGreaterThanOrEqual(days);
          expect(feels).toBeLessThanOrEqual(bottom);
        } else warned = null;
        now = next;
        expect(readTurning(JSON.parse(JSON.stringify(now)))).toEqual(now);
      }
    }
    expect(turned).toBeGreaterThan(100);
  });

  it("says why, and by when", () => {
    for (const why of CAUSES) {
      const { title, says } = turningSays({ at: "warned", why, day: 3, by: 7 }, "Wren");
      expect(`${title} ${says}`).not.toMatch(/[{}]|undefined/);
      expect(says).toContain("day 7");
    }
  });
});
