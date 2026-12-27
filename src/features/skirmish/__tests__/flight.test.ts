import { describe, expect, it, vi } from "vitest";
import { seededRng } from "@/engine";
import { act, startSkirmish } from "@/engine/skirmish";
import { battlefieldProjection } from "@/features/play/battlefieldProjection";
import { SkirmishSound } from "../sound/skirmishSound";
import { Camera } from "../stage/camera";
import { Director } from "../stage/director";
import { fallRate } from "../stage/falls";
import { Flight } from "../stage/flight";
import { Lens } from "../stage/lens";

vi.mock("@/assets/neon-storm-front.mp3.asset.json", () => ({ default: { url: "music.mp3" } }));

describe("the round and the camera on one clock", () => {
  const muzzle = { x: 3, y: 4 },
    end = { x: 28, y: 22 };
  function follow(width: number, height: number) {
    const cam = new Camera(battlefieldProjection(32, 32), muzzle, () => false);
    cam.size = { width, height };
    cam.wide = true;
    const flight = new Flight(354);
    cam.frame([muzzle], 1.78, 0);
    cam.frame([end], Math.max(2.35, 96 / cam.resting), flight.ms, {
      round: flight,
      fitAll: true,
      toward: muzzle,
    });
    return { cam, flight };
  }
  it.each([
    [1440, 900],
    [390, 844],
    [320, 568],
    [667, 375],
  ])("keeps the projectile in picture during a long pan at %i × %i", (width, height) => {
    const { cam, flight } = follow(width, height);
    const start = cam.view();
    cam.step(500);
    expect(cam.view()).toEqual(start);
    let last = -1;
    for (let i = 0; i <= 60; i++) {
      flight.t = i / 60;
      cam.step(i % 2 ? 7 : 60);
      const t = flight.head;
      expect(t).toBeGreaterThan(last);
      expect(t).toBeLessThanOrEqual(1);
      last = t;
      const p = cam.toScreen(
        { x: muzzle.x + (end.x - muzzle.x) * t, y: muzzle.y + (end.y - muzzle.y) * t },
        1.38,
      );
      expect(p.x).toBeGreaterThan(0);
      expect(p.x).toBeLessThan(width);
      expect(p.y).toBeGreaterThan(height * 0.09);
      expect(p.y).toBeLessThan(height * 0.91);
    }
    expect(last).toBe(1);
  });
  it("respects taking the camera in hand during a shot and its fall", () => {
    const { cam, flight } = follow(390, 844);
    flight.t = 0.45;
    cam.step(60);
    cam.pan(32, 10);
    const held = cam.view();
    cam.arrive(flight);
    cam.descend(end, 0.8, 2.5, -4, 0.7, 40);
    cam.shove({ x: 1, y: 0 }, 20);
    cam.step(60);
    expect(cam.view()).toEqual(held);
  });
});

describe("the instant of a finishing shot", () => {
  it("opens up for the separation and is at normal speed before landing", () => {
    expect(fallRate(0)).toBeGreaterThan(fallRate(86));
    expect(fallRate(86)).toBeCloseTo(0.18);
    expect(fallRate(175)).toBeGreaterThan(fallRate(86));
    expect(fallRate(330)).toBe(1);
    expect(fallRate(900)).toBe(1);
  });
  it.each(["normal", "hurry in flight", "reduce", "slow frames"] as const)(
    "keeps the shot, the die and the saved facts together with %s playback",
    async (mode) => {
      const rng = seededRng(1);
      const before = startSkirmish("club", rng, "tech");
      const action = act(before, { kind: "shoot", targetId: "foe_1" }, rng);
      const expected = structuredClone(action);
      const hit = action.events.find((e) => e.type === "shot")!.impacts[0]!;
      expect(hit.grade).toBe("critical");
      const director = new Director(
        before,
        () => null,
        new SkirmishSound(),
        () => mode === "reduce",
      );
      // No WebGL context is required to observe what the director sends to the lens.
      const board = { cameras: { main: {} }, renderer: {} } as unknown as Phaser.Scene;
      const lens = new Lens(board, (p, z) => director.camera.toScreen(p, z), director.calm);
      director.lens = lens;
      const finish = vi.spyOn(lens, "finish");
      const exposure = () => {
        const v = lens.read().find((u) => u.name === "uStrike")?.value;
        return Array.isArray(v) ? v[2]! : 0;
      };
      let now = performance.now();
      const size = { width: 390, height: 844 };
      director.frame(now, size);
      director.aim("foe_1");
      director.frame((now += 400), size);
      const at = now;
      const seen: number[] = [];
      director.chance = (chip) => {
        if (chip?.roll != null) seen.push(chip.roll);
      };
      const play = director.play(action.events, action.state);
      let minPace = 1,
        shown = 0;
      while (director.busy && now - at < 4800) {
        director.hurried = mode === "hurry in flight" && now - at >= 735;
        const frame = director.frame((now += mode === "slow frames" ? 60 : 16), size);
        minPace = Math.min(minPace, director.pace);
        if (exposure() > 0) {
          shown++;
          expect(director.told.fighters["foe_1"]!.hp).toBe(hit.hp);
          expect(seen).toEqual([hit.roll]);
        }
        if (director.told.fighters["foe_1"]!.hp === hit.hp) {
          expect(seen).toEqual([hit.roll]);
        }
        if (mode === "reduce") expect(frame.camera.roll).toBe(0);
      }
      expect(director.busy).toBe(false);
      await play;
      expect(seen).toEqual([hit.roll]);
      expect(director.told).toEqual(expected.state);
      expect(action).toEqual(expected);
      const show = mode === "normal" || mode === "slow frames";
      expect(finish).toHaveBeenCalledTimes(show ? 1 : 0);
      expect(shown > 0).toBe(show);
      expect(exposure()).toBe(0);
      expect(director.pace).toBe(1);
      expect(now - at).toBeLessThan(mode === "hurry in flight" ? 1500 : 3500);
      if (mode === "normal") expect(minPace).toBeLessThan(0.22);
      if (mode === "reduce") expect(minPace).toBe(1);
    },
  );
});
