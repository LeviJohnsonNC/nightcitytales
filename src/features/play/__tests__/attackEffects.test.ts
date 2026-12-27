import { describe, expect, it } from "vitest";
import type { Point } from "@/engine";
import type { PlaybackFrame } from "../combatPlayback";
import { attackCamera } from "../combatBoard/reactionCamera";
import { attackCue } from "../courtyard/attackEffects";
import { SHOT_TIMING } from "../courtyard/characterAnimation";
import { muzzleAt } from "../people/peoplePose";

const { fire, impact } = SHOT_TIMING;
const from = { x: 550, y: 432 };
const to = { x: 614, y: 395 };
const frame = {
  sequence: 1,
  kind: "attack",
  actorId: "h",
  targetId: "p",
  hit: true,
  impact: "MISS",
  text: "",
  live: { data: { h: { position: from }, p: { position: to } } },
} as unknown as PlaybackFrame;
const project = (p: Point) => p;

describe("effects on the original board", () => {
  it("uses the saved outcome and the same clock as poses and sound", () => {
    expect(attackCue(frame, fire - 1, false)).toBeNull();
    expect(attackCue(frame, fire, false)?.progress).toBe(0);
    expect(attackCue(frame, (fire + impact) / 2, false)?.progress).toBeCloseTo(0.5);
    expect(attackCue(frame, impact - 1, false)?.landed).toBe(false);
    expect(attackCue(frame, impact, false)).toEqual({ progress: 1, age: 0, landed: true });
    expect(attackCue({ ...frame, hit: false, impact: "8 through" }, impact, false)?.landed).toBe(
      false,
    );
    expect(attackCue({ ...frame, kind: "cover" }, impact, false)?.landed).toBe(true);
    expect(attackCue(frame, SHOT_TIMING.settle, false)).toBeNull();
  });

  it("skips cues and framing for static results, moves or reduced motion", () => {
    const board = { width: 390, height: 640 };
    for (const saved of [
      { ...frame, animate: false },
      { ...frame, kind: "move" as const },
    ]) {
      expect(attackCue(saved, impact, false)).toBeNull();
      expect(attackCamera(saved, impact, project, board, 40)).toBeNull();
    }
    expect(attackCue(frame, impact, true)).toBeNull();
    expect(attackCamera(frame, null, project, board, 40)).toBeNull();
  });

  it("registers a strike on the appropriate side of the illustrated hand", () => {
    for (const weapon of ["knife", "sword", "club", null] as const) {
      const a = muzzleAt(weapon, "se", true);
      const b = muzzleAt(weapon, "sw", true);
      const c = muzzleAt(weapon, "ne", true);
      expect(a.x).toBeGreaterThan(0);
      expect(b).toEqual({ x: -a.x, y: a.y });
      expect(c.y).toBeLessThan(a.y);
      expect(muzzleAt(weapon, "nw", true)).toEqual({ x: -c.x, y: c.y });
    }
    expect(muzzleAt("sword", "se", true).x).toBeGreaterThan(muzzleAt("knife", "se", true).x);
  });

  it.each([
    [1320, 608],
    [390, 684],
    [320, 391],
    [740, 222],
  ])("leaves space for both figures and the impact at %i × %i", (width, height) => {
    for (const aim of [to, { x: 240, y: 560 }, { x: 552, y: 130 }]) {
      const shot = { ...frame, aim };
      const before = structuredClone(shot);
      const peak = attackCamera(shot, impact, project, { width, height }, 40)!;
      for (const at of [0, fire, impact, impact + 60, SHOT_TIMING.settle]) {
        const cam = attackCamera(shot, at, project, { width, height }, 40)!;
        const zoom = cam.zoom * Math.min(width / 1100, height / 680);
        expect(cam.zoom).toBeLessThanOrEqual(peak.zoom);
        for (const point of [from, aim]) {
          const x = width / 2 + (point.x - 550 - cam.x) * zoom;
          const feet = height / 2 + (point.y - 340 - cam.y) * zoom;
          expect(x).toBeGreaterThan(34);
          expect(x).toBeLessThan(width - 34);
          expect(feet - 40 * zoom).toBeGreaterThan(40);
          expect(feet).toBeLessThan(height - 45);
        }
      }
      expect(shot).toEqual(before);
    }
  });
});
