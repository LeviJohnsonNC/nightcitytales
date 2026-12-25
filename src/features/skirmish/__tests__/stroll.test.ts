import { describe, expect, it } from "vitest";
import { BUILT } from "@/features/play/people/figureParts";
import { sub, type V } from "@/features/play/people/frames";
import { Body } from "../figures/body";
import { figureOf, CAST } from "../skirmishCast";
import { CHARACTERS } from "@/engine/skirmish";

const PACE = 1.5;
/** Two seconds of somebody walking along a straight line, once they have got going. */
function walked(who: (typeof CHARACTERS)[number], heading: number) {
  const { look, manner } = CAST[who];
  const body = new Body(
    { x: 0, y: 0 },
    heading,
    BUILT[figureOf(look, null).body]!,
    manner,
    null,
    look.size,
  );
  body.strolls = true;
  body.pace = PACE;
  const out: {
    at: V;
    bones: Body["bones"];
    steps: number | null;
    /** Each heel and ball, in the room. */
    soles: Record<"R" | "L", { heel: V; ball: V }>;
  }[] = [];
  for (let ms = 0; ms < 3000; ms += 10) {
    body.at = {
      x: body.at.x + Math.cos(heading) * PACE * 0.01,
      y: body.at.y + Math.sin(heading) * PACE * 0.01,
    };
    body.update(10);
    if (ms < 1000) continue;
    const spot = (bone: "footR" | "footL", p: V): V => {
      const s = body.spot(bone, p);
      return [s.x, s.y, s.z];
    };
    const sole = (bone: "footR" | "footL") => ({
      heel: spot(bone, [0, -0.05, -0.08]),
      ball: spot(bone, [0, 0.125, -0.08]),
    });
    out.push({
      at: [body.at.x, body.at.y, 0],
      bones: body.bones,
      steps: body.footfalls,
      soles: { R: sole("footR"), L: sole("footL") },
    });
  }
  return out;
}

describe("walking about at home", () => {
  it.each(CHARACTERS)("%s walks, and does not jog", (who) => {
    const walk = walked(who, 0.6);
    const seen = { R: [0, 0], L: [0, 0] };
    for (const { bones: b } of walk) {
      for (const side of ["R", "L"] as const) {
        const [shoulder, elbow, hand] = [b[`arm${side}`].o, b[`fore${side}`].o, b[`hand${side}`].o];
        // An arm that hangs: the elbow well under the shoulder, the hand well under the elbow.
        expect(shoulder[2] - elbow[2]).toBeGreaterThan(0.2);
        expect(elbow[2] - hand[2]).toBeGreaterThan(0.14);
        // It bends back, never forward, and does not stick out.
        const mid = (shoulder[1] + hand[1]) / 2;
        expect(elbow[1]).toBeLessThan(mid + 0.01);
        expect(Math.abs(elbow[0] - shoulder[0])).toBeLessThan(0.13);
        seen[side][0] = Math.min(seen[side][0]!, hand[1]);
        seen[side][1] = Math.max(seen[side][1]!, hand[1]);
      }
      // A knee only goes one way.
      for (const side of ["R", "L"] as const) {
        const [hip, knee, ankle] = [b[`thigh${side}`].o, b[`shin${side}`].o, b[`foot${side}`].o];
        const k = (hip[2] - knee[2]) / (hip[2] - ankle[2]);
        expect(knee[1]).toBeGreaterThan(hip[1] + (ankle[1] - hip[1]) * k - 0.01);
      }
      // The arm goes forward with the other leg.
      const legs = b.footL.o[1] - b.footR.o[1];
      if (Math.abs(legs) > 0.5)
        expect(Math.sign(b.handR.o[1] - b.handL.o[1])).toBe(Math.sign(legs));
    }
    for (const [back, front] of [seen.R, seen.L]) expect(front! - back!).toBeGreaterThan(0.15);
  });

  it.each(CHARACTERS)("%s always has a foot down, and it stays where it was put", (who) => {
    const walk = walked(who, 2.1);
    for (let i = 1; i < walk.length; i++) {
      const slips = (["R", "L"] as const).flatMap((side) =>
        (["heel", "ball"] as const).map((part) => {
          const [was, now] = [walk[i - 1]!.soles[side][part], walk[i]!.soles[side][part]];
          return now[2] < 0.03 ? Math.hypot(...sub(now, was)) / 0.01 : 99;
        }),
      );
      // Metres a second, against the one and a half they are going.
      expect(Math.min(...slips)).toBeLessThan(0.25);
    }
    // About two steps a second, each heard once.
    const steps = walk.at(-1)!.steps! - walk[0]!.steps!;
    expect(steps).toBeGreaterThanOrEqual(3);
    expect(steps).toBeLessThanOrEqual(5);
  });
});
