import { describe, expect, it, vi } from "vitest";
import { centreOf, seededRng } from "@/engine";
import { act, startSkirmish, type Skirmish } from "@/engine/skirmish";
import { SkirmishSound } from "../sound/skirmishSound";
import { Director } from "../stage/director";
import { arc } from "../stage/toss";

vi.mock("@/assets/neon-storm-front.mp3.asset.json", () => ({ default: { url: "music.mp3" } }));

function stage(state: Skirmish, width: number, height: number, calm = false) {
  const d = new Director(
    state,
    () => null,
    new SkirmishSound(),
    () => calm,
  );
  let now = performance.now();
  const tick = (ms = 16) => d.frame((now += ms), { width, height });
  tick();
  d.rest(0);
  return { d, tick };
}

describe("hand throws", () => {
  it("has a continuous height and a level bounce along the actual path", () => {
    const hand = { x: 3, y: 4, z: 1.5 };
    const first = { x: 5, y: 7.2, z: 0.08 };
    const stop = { x: 5, y: 8, z: 0.08 };
    const thrown = arc(hand, first, 1.7);
    const rebound = arc(first, stop, 0.32);
    expect(thrown(0)).toEqual(hand);
    expect(thrown(0.5).x).toEqual(4);
    expect(thrown(0.5).z).toBeGreaterThan(hand.z);
    expect(thrown(1).z).toBeCloseTo(rebound(0).z);
    expect(rebound(0.5).z).toBeCloseTo(0.4);
    expect(rebound(1)).toEqual(stop);
  });

  it.each([
    [1440, 900, 16],
    // A 17 ms frame advances the script by 16 ms and then a 1 ms remainder.
    [390, 844, 17],
    [390, 844, 16],
    [320, 568, 60],
    [667, 375, 33],
  ])("keeps the fuse in frame at %i × %i in %i ms steps", async (width, height, ms) => {
    const rng = seededRng(5);
    const state = startSkirmish("club", rng, "solo");
    const { d, tick } = stage(state, width, height);
    const at = state.fighters["foe_1"]!.tile;
    const action = act(state, { kind: "throw", at }, rng);
    const original = structuredClone(action);
    const play = d.play(action.events, action.state);
    let highest = 0;
    let lowest = 1;
    let rest;
    for (let i = 0; i * ms < 6000 && d.busy; i++) {
      tick(ms);
      if (d.lob) {
        rest = d.lob;
        if (d.lob.flight) {
          const p = d.camera.toScreen(d.lob, d.lob.z);
          expect(p.x).toBeGreaterThan(12);
          expect(p.x).toBeLessThan(width - 12);
          expect(p.y).toBeGreaterThan(45);
          expect(p.y).toBeLessThan(height - 25);
          highest = Math.max(highest, d.lob.z);
        }
      }
      lowest = Math.min(lowest, d.pace);
    }
    expect(d.busy).toBe(false);
    await play;
    expect(rest).toEqual({ ...centreOf(at), z: 0.08 });
    expect(highest).toBeGreaterThan(2);
    expect(lowest).toBeLessThan(0.35);
    expect(d.lob).toBeNull();
    expect(d.pace).toBe(1);
    expect(action).toEqual(original);
    expect(d.told).toEqual(original.state);
  });

  it.each(["pan", "reduce", "hurry"])("respects a request to %s during flight", async (mode) => {
    const rng = seededRng(5);
    const state = startSkirmish("club", rng, "solo");
    const { d, tick } = stage(state, 390, 844, mode === "reduce");
    const action = act(state, { kind: "throw", at: { col: 5, row: 5 } }, rng);
    const play = d.play(action.events, action.state);
    let seen = false;
    let held;
    for (let i = 0; d.busy && i < 500; i++) {
      const frame = tick();
      if (mode === "reduce") {
        expect(d.pace).toBe(1);
        expect(frame.camera.roll).toBe(0);
      }
      if (d.lob?.flight && !seen) {
        seen = true;
        if (mode === "hurry") d.hurried = true;
        if (mode === "pan") {
          d.camera.pan(40, 20);
          const { x, y, scale } = d.camera;
          held = { x, y, scale };
        }
      }
      if (held && d.lob) expect(d.camera).toMatchObject({ ...held, held: true });
    }
    expect(seen).toBe(true);
    expect(d.busy).toBe(false);
    await play;
    expect(d.told).toEqual(action.state);
    expect(d.lob).toBeNull();
    expect(d.pace).toBe(1);
  });
});

describe("the hydraulic arm", () => {
  it.each([390, 1440])(
    "keeps the thrown fighter in view through the crossing at %i",
    async (width) => {
      const rng = seededRng(5);
      const start = startSkirmish("club", rng, "tech");
      const state = act(start, { kind: "move", to: { col: 5, row: 5 } }, rng).state;
      const { d, tick } = stage(state, width, 844);
      const action = act(state, { kind: "chrome", piece: "cyberarm", targetId: "foe_1" }, rng);
      const play = d.play(action.events, action.state);
      let airborne = 0;
      for (let i = 0; d.busy && i < 360; i++) {
        tick();
        const { body } = d.troupe.get("foe_1");
        if (body.lift > 0.15) {
          airborne++;
          const at = d.camera.toScreen(body.at, body.lift + 1);
          expect(at.x).toBeGreaterThan(32);
          expect(at.x).toBeLessThan(width - 32);
          expect(at.y).toBeGreaterThan(80);
          expect(at.y).toBeLessThan(764);
        }
      }
      expect(airborne).toBeGreaterThan(12);
      expect(d.busy).toBe(false);
      await play;
      expect(d.told).toEqual(action.state);
      expect(d.pace).toBe(1);
    },
  );
});
