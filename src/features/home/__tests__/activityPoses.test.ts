import { describe, expect, it } from "vitest";
import { goodOf, type Use } from "@/engine/homeRoom";
import { MAX_HEIGHT, MIN_HEIGHT } from "@/engine/likeness";
import { at, dot, len, mul, sub, unit } from "@/features/play/people/frames";
import { bearing } from "@/features/skirmish/figures/bearing";
import { Body } from "@/features/skirmish/figures/body";
import { grasp, fretting, strap } from "../stage/grasp";
import { ACTS, IDLE, settling } from "../stage/acts";

function dweller(cm: number, woman: boolean) {
  const b = new Body(
    { x: 0, y: 0 },
    0,
    { woman, build: woman ? 0.94 : 1.08 },
    "runner",
    null,
    cm / 180,
  );
  b.bearing = bearing("solo");
  b.strolls = true;
  b.as = IDLE(0);
  b.settle();
  return b;
}

describe.each([MIN_HEIGHT, MAX_HEIGHT])("home poses at %i cm", (height) => {
  function pose(b: Body, use: Use, item: string, seconds: number) {
    const furniture = goodOf(item)!;
    const z = furniture.sit?.[0]?.[2] ?? furniture.lie?.[2] ?? 0;
    return ACTS[use].pose(seconds, z / b.size, item, b.size);
  }

  it("sits at cushion height, leans in and brings a boot across the opposite knee", () => {
    for (const woman of [false, true]) {
      const b = dweller(height, woman);
      const cushion = goodOf("sofa")!.sit![0]![2];
      const sit = (t: number) => {
        b.as = { ...pose(b, "sit", "sofa", t), loose: true };
        b.settle();
        const { pelvis, head, handR, handL, footR, footL } = b.bones;
        expect(pelvis.o[2] * b.size - cushion).toBeGreaterThan(0.076);
        expect(pelvis.o[2] * b.size - cushion).toBeLessThan(0.116);
        expect(footL.o[2]).toBeCloseTo(0.08, 3);
        return { head: head.o[1], span: len(sub(handR.o, handL.o)), boot: footR.o };
      };
      const forward = sit(1),
        back = sit(11),
        cross = sit(20);
      expect(forward.head - back.head).toBeGreaterThan(0.23);
      expect(forward.span).toBeLessThan(back.span - 0.11);
      expect(cross.boot[0]).toBeLessThan(0);
      expect(cross.boot[2]).toBeGreaterThan(b.bones.shinL.o[2] + 0.04);
      b.as = pose(b, "sit", "teddy", 11);
      b.settle();
      expect(b.bones.head.o[1]).toBeGreaterThan(0.13);
    }
  });

  it("keeps both wrists on the bars, fingertips over the keys and boots inside the tub", () => {
    for (const woman of [false, true]) {
      const b = dweller(height, woman);
      for (const t of [0.1, 2.4, 6.4, 8.7]) {
        b.as = pose(b, "ride", "motorbike", t);
        b.settle();
        for (const side of ["R", "L"] as const) {
          const palm = mul(at(b.bones[`hand${side}`], [0, 0.066, 0]), b.size);
          expect(len(sub(palm, [side === "R" ? 0.306 : -0.306, 0.585, 1.022]))).toBeLessThan(0.085);
        }
        b.as = pose(b, "keys", "piano", t);
        b.settle();
        for (const wrist of [b.bones.handR, b.bones.handL]) {
          const fingers = mul(at(wrist, [0, 0.124, 0]), b.size);
          expect(fingers[1]).toBeGreaterThan(0.38);
          expect(fingers[1]).toBeLessThan(0.567);
          expect(fingers[2]).toBeGreaterThan(0.64);
          expect(fingers[2]).toBeLessThan(0.813);
        }
      }
      b.as = pose(b, "soak", "tub", 0);
      b.settle();
      for (const foot of [b.bones.footR, b.bones.footL]) {
        expect(at(foot, [0, 0.16, -0.08])[1] * b.size).toBeLessThan(0.59);
        expect(foot.o[2] * b.size).toBeGreaterThan(0.304);
      }
    }
  });
  it.each([
    ["sleep", "mattress"],
    ["sleep", "bed"],
    ["sit", "beanbag"],
    ["ride", "horse"],
    ["sit", "armchair"],
  ] as const)("releases the %s pose on the %s without snapping upright", (use, item) => {
    const b = dweller(height, true);
    const held = pose(b, use, item, use === "ride" ? 8 : 20);
    b.as = { ...held, loose: true };
    b.settle();
    let head = 1,
      hand = 1,
      hip = 0;
    for (let i = 1; i <= 60; i++) {
      const last = b.bones;
      b.as = settling(held, 1 - (1.23 * i) / (use === "sleep" ? 51 : 30));
      b.update(1000 / 60);
      head = Math.min(head, dot(unit(b.bones.head.y), unit(last.head.y)));
      hand = Math.min(hand, dot(b.bones.foreL.y, last.foreL.y), dot(b.bones.foreR.y, last.foreR.y));
      hip = Math.max(hip, Math.abs(last.pelvis.o[2] - b.bones.pelvis.o[2]));
    }
    expect(head).toBeGreaterThan(0.982);
    expect(hand).toBeGreaterThan(0.8);
    expect(hip).toBeLessThan(0.05);
    expect(b.bones.pelvis.o[2]).toBeGreaterThan(0.91);
  });

  it.each(["call", "shower", "look", "dance"] as const)(
    "reaches into %s and releases without flipping the arm",
    (use) => {
      const b = dweller(height, true);
      const act = ACTS[use];
      let closest = 1;
      for (let i = -30; i < 210; i++) {
        const last = b.bones;
        b.as =
          i < 0
            ? settling(act.pose(0, 0), (1 + i / 30) * 1.17, false)
            : i < 180
              ? { ...act.pose(i / 60, 0), loose: use === "dance" }
              : settling(act.pose(3, 0), 1 - (1.23 * (i - 180)) / 30, false);
        b.update(1000 / 60);
        for (const arm of ["foreR", "foreL", "handR", "handL"] as const) {
          closest = Math.min(
            closest,
            dot(b.bones[arm].y, last[arm].y),
            dot(b.bones[arm].z, last[arm].z),
          );
        }
      }
      expect(closest).toBeGreaterThan(Math.cos(Math.PI / 6));
    },
  );

  it("changes feet under the dancing hips, with a sole down throughout the phrase", () => {
    const b = dweller(height, false);
    let air = 0,
      right = 0,
      left = 0;
    for (let i = 0; i <= 24 * 12; i++) {
      b.as = { ...ACTS.dance.pose(i / 12, 0), loose: true };
      b.settle();
      const { footL, footR, pelvis } = b.bones;
      const l = footL.o[2] - 0.08,
        r = footR.o[2] - 0.08;
      air = Math.max(air, Math.min(l, r));
      if (pelvis.o[0] > 0.05) left = Math.max(left, l);
      if (pelvis.o[0] < -0.05) right = Math.max(right, r);
    }
    expect(air).toBeLessThan(0.002);
    expect(Math.min(right, left)).toBeGreaterThan(0.05);
  });

  it("keeps the cup in the hand through a sip, and the pages in sight", () => {
    for (const woman of [false, true]) {
      const b = dweller(height, woman);
      let furthest = 0,
        reach = 0;
      for (let i = 0; i <= 84; i++) {
        const t = i / 20;
        b.as = ACTS.drink.pose(t, 0, undefined, b.size);
        b.settle();
        const cup = grasp("cup", b.bones, b.size);
        const handle = at(cup, [0.062 / b.size, 0, 0]);
        const palm = at(b.bones.handR, [0, 0.074, 0]);
        reach = Math.max(reach, len(sub(handle, palm)) * b.size);
        if (t >= 2 && t <= 2.7) {
          const rim = at(cup, [0, -0.038 / b.size, 0.045 / b.size]);
          const mouth = at(b.bones.head, [0, 0.092, -0.061]);
          furthest = Math.max(furthest, len(sub(rim, mouth)));
        }
        b.as = ACTS.read.pose(t, 0, undefined, b.size);
        b.settle();
        const { head } = b.bones;
        const book = grasp("book", b.bones, b.size);
        expect(dot(unit(head.y), unit(sub(book.o, head.o)))).toBeGreaterThan(0.92);
      }
      expect(furthest).toBeLessThan(0.007);
      expect(reach).toBeLessThan(0.054);
    }
  });

  it("changes fret position and strums across the strings under the same shoulder strap", () => {
    for (const woman of [false, true]) {
      const b = dweller(height, woman);
      const frets: number[] = [],
        strokes: number[] = [];
      for (let i = 0; i < 64; i++) {
        b.as = ACTS.play.pose(i / 16, 0, undefined, b.size);
        b.settle();
        const { chest, handR, foreL } = b.bones;
        const guitar = grasp("guitar", b.bones, b.size);
        const { handL } = fretting(b.bones, 1);
        const front = strap(chest, guitar, b.size, false),
          back = strap(chest, guitar, b.size, true);
        const shoulder = at(chest, [-0.131, -0.008, 0.195]);
        for (const piece of [front, back]) {
          expect(len(sub(at(piece, [0, 0, 0.32 / b.size]), shoulder))).toBeLessThan(0.002);
        }
        expect(dot(handL.y, foreL.y)).toBeGreaterThan(0.48);
        const left = sub(at(handL, [0, 0.081, 0]), guitar.o);
        frets.push(dot(left, guitar.z) * b.size);
        expect(Math.hypot(dot(left, guitar.x), dot(left, guitar.y) + 0.029 / b.size)).toBeLessThan(
          0.098,
        );
        strokes.push(dot(sub(at(handR, [0, 0.116, 0]), guitar.o), guitar.x) * b.size);
      }
      expect(Math.min(...frets)).toBeGreaterThan(0.18);
      expect(Math.max(...frets)).toBeLessThan(0.56);
      expect(Math.max(...frets) - Math.min(...frets)).toBeGreaterThan(0.084);
      expect(Math.max(...strokes) - Math.min(...strokes)).toBeGreaterThan(0.064);
    }
  });
});
