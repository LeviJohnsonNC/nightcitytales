import { describe, expect, it, vi } from "vitest";
import { seededRng } from "@/engine";
import { act, plans, startSkirmish, type Skirmish } from "@/engine/skirmish";
import { lookAt } from "../skirmishModel";
import { SkirmishSound } from "../sound/skirmishSound";
import { Director } from "../stage/director";
import { FrameBudget, foregroundTime, motionSteps } from "../stage/frameBudget";
import { smallScreen } from "@/lib/sceneGraphics";
import { meleeRisk } from "../stage/planning";

vi.mock("@/assets/neon-storm-front.mp3.asset.json", () => ({ default: { url: "music.mp3" } }));

function floor(state: Skirmish) {
  return lookAt(state, {
    mode: "move",
    tile: null,
    person: null,
    thing: null,
    way: "body",
    how: null,
    rig: null,
    what: null,
    item: null,
    round: null,
    luck: 0,
  }).view;
}

function scene(calm = false) {
  const rng = seededRng(5);
  const state = startSkirmish("club", rng, "solo");
  const d = new Director(
    state,
    () => null,
    new SkirmishSound(),
    () => calm,
  );
  let now = performance.now();
  const tick = (ms = 1000 / 60, width = 390, ratio = 1) =>
    d.frame((now += ms), { width, height: 844 }, ratio);
  tick();
  d.hudHeight(220);
  d.rest(0);
  return { state, rng, d, tick };
}

describe("reading the room", () => {
  it("holds only the matching idle sheet, never a new selection, aim, pan or shot", async () => {
    const { state, d, rng, tick } = scene();
    const canvas = {};
    let paints = 0;
    const draw = () => new Map([["you", { x: ++paints }]]);
    const studio = { canvas, draw, scale: 0.8, tip: () => 0.4, streamDetails: () => false };
    Reflect.set(d.troupe, "studio", studio);
    const first = tick();
    expect(first.sheet).toBe(canvas);
    studio.scale = 0.7;
    const held = tick();
    expect(held.sheet).toBeNull();
    expect(held.people).toBe(first.people);
    expect(held.metre).toBe(first.metre);
    expect(paints).toBe(1);
    expect(tick().people["you"]?.patch?.x).toBe(2);
    d.show(floor(state));
    expect(tick().sheet).toBe(canvas);
    d.resetClock();
    expect(tick().sheet).toBe(canvas);
    expect(tick(16, 390, 2).sheet).toBe(canvas);
    expect(tick(16, 400, 2).sheet).toBe(canvas);
    expect(tick(33).sheet).toBe(canvas);
    d.aim("foe_1");
    for (let i = 0; i < 40; i++) expect(tick().sheet).toBe(canvas);
    d.aim(null);
    d.camera.pan(42, 0);
    expect(tick().sheet).toBe(canvas);
    expect(tick().sheet).toBe(canvas);
    const shot = act(state, { kind: "shoot", targetId: "foe_1" }, rng);
    const story = d.play(shot.events, shot.state);
    for (let i = 0; d.busy && i < 200; i++) expect(tick().sheet).toBe(canvas);
    expect(d.busy).toBe(false);
    await story;
    expect(d.told).toEqual(shot.state);
  });
  it("reserves the blade warning for an actual attack on you", () => {
    const { state } = scene();
    const attacks = plans(state).filter(meleeRisk);
    expect(attacks.map((p) => p.id)).toEqual(["foe_1"]);
    const blade = attacks[0]!;
    expect(meleeRisk({ ...blade, kind: "bash" })).toBe(true);
    expect(meleeRisk({ ...blade, kind: "close" })).toBe(false);
    expect(meleeRisk({ ...blade, targetId: "foe_2" })).toBe(false);
  });
  it("loses the power stencil with the lighting rack", () => {
    const { state, rng } = scene();
    const moved = act(state, { kind: "move", to: { col: 6, row: 6 } }, rng).state;
    const before = act(moved, { kind: "end" }, rng).state;
    const id = before.arena.environment!.props.find((p) => p.art === "server")!.coverId;
    expect(floor(before).powered).toEqual([id]);
    expect(floor(act(before, { kind: "wreck", coverId: id }, rng).state).powered).toEqual([]);
    expect(floor(startSkirmish("yard", seededRng(5), "solo")).powered).toEqual([]);
  });
  it.each([false, true])(
    "refits the aim above a growing card and respects a pan, calm %s",
    (calm) => {
      const { d, tick } = scene(calm);
      d.aim("foe_1");
      d.hudHeight(490);
      for (let i = 0; i < 22; i++) tick();
      const onScreen = () => {
        const feet = d.placeOf("foe_1")!;
        expect(feet.y).toBeLessThan(844 - 490);
        expect(d.placeOf("foe_1", 2)!.y).toBeGreaterThan(d.camera.margin.top);
        expect(feet.x).toBeGreaterThan(20);
        expect(feet.x).toBeLessThan(390 - 20);
      };
      onScreen();
      tick(16, 760);
      tick();
      onScreen();
      d.camera.pan(26, 0);
      // Aim roll settles even when held. Compare the actual camera pose.
      const { x, y, scale } = d.camera;
      d.hudHeight(280);
      for (let i = 0; i < 22; i++) tick();
      expect(d.camera.held).toBe(true);
      expect(d.camera).toMatchObject({ x, y, scale });
    },
  );
  it.each([
    [568, 320, 192],
    [667, 375, 192],
    [844, 390, 192],
    [320, 568, 377],
  ])("keeps both ends of a short sight line above the card at %i × %i", (width, height, card) => {
    const { d } = scene(true);
    d.frame(performance.now() + 500, { width, height });
    d.hudHeight(card);
    d.aim("foe_1");
    for (const id of ["you", "foe_1"]) {
      const head = d.placeOf(id, 2)!;
      const foot = d.placeOf(id)!;
      expect(head.x).toBeGreaterThan(24);
      expect(head.x).toBeLessThan(width - 24);
      expect(head.y).toBeGreaterThan(32);
      expect(foot.y).toBeLessThan(height - card + 16);
    }
  });
  it("stops reserving the action card for plates while it is folded away", () => {
    const { d } = scene();
    const anchor = { x: 361, y: 115 };
    d.camera.size = { width: 568, height: 320 };
    d.hudHeight(245);
    d.cinema(true);
    expect(d.camera.inside(anchor, 44)).toEqual(anchor);
    d.cinema(false);
    expect(d.camera.inside(anchor, 44).y).toBeLessThan(anchor.y);
    d.camera.scale = 14;
    expect(d.camera.plateLift + 2.08 * d.camera.seen).toBeCloseTo(50);
    d.camera.scale = 40;
    expect(d.camera.plateLift).toBe(0);
  });
  it.each([
    [390, 16, false],
    [1440, 60, false],
    [390, 116, false],
    [390, 16, true],
  ] as const)(
    "shows the result beside the target at %i px, %i ms, calm %s",
    async (width, ms, calm) => {
      const { state, rng, d, tick } = scene(calm);
      tick(ms, width);
      d.aim("foe_1");
      const action = act(state, { kind: "shoot", targetId: "foe_1" }, rng);
      const result = action.events.find((e) => e.type === "shot")!;
      let landed = false;
      d.chance = (die) => {
        if (die?.roll != null) {
          expect(die.id).toBe("foe_1");
          expect(die.roll).toBe(result.impacts[0]!.roll);
          landed = true;
        }
      };
      const playback = d.play(action.events, action.state);
      let frames = 0;
      for (; d.busy && frames < 150; frames++) {
        tick(ms, width);
        if (landed) {
          const target = d.placeOf("foe_1", 1.25)!;
          expect(target.x).toBeGreaterThan(0);
          expect(target.x).toBeLessThan(width);
          expect(target.y).toBeGreaterThan(32);
          expect(target.y).toBeLessThan(844 - 32);
          break;
        }
      }
      expect(landed).toBe(true);
      while (d.busy && ++frames < 150) tick(ms, width);
      expect(d.busy).toBe(false);
      await playback;
      expect(d.told).toEqual(action.state);
    },
  );
  it.each(["shot", "turn"] as const)(
    "returns once after the %s, keeping the engine result",
    async (kind) => {
      const { state, rng, d, tick } = scene();
      const action = act(
        state,
        kind === "shot" ? { kind: "shoot", targetId: "foe_1" } : { kind: "end" },
        rng,
      );
      const rest = vi.spyOn(d, "rest");
      const story = d.play(action.events, action.state);
      let frames = 0;
      while (d.busy && frames < 1500) {
        tick();
        frames++;
      }
      expect(d.busy).toBe(false);
      await story;
      expect(d.told).toEqual(action.state);
      expect(rest).toHaveBeenCalledTimes(1);
      if (kind === "shot") {
        expect(d.told.actions).toBe(1);
        expect(d.told.fighters["foe_1"]!.hp).toBeLessThan(state.fighters["foe_1"]!.hp);
        // At a steady 60 Hz, a single body shot hands back in under 1.67 s.
        expect(frames).toBeLessThan(100);
      } else expect(d.told.round).toBe(2);
    },
  );
});

describe("rendering under load", () => {
  it("bounds catch-up, splits long frames and ignores suspended time", () => {
    expect(foregroundTime(-3)).toBe(0);
    expect(foregroundTime(116)).toBe(116);
    expect(foregroundTime(420)).toBe(120);
    expect(foregroundTime(2000)).toBe(0);
    for (const ms of [0, 16, 33, 50, 60, 116, 120]) {
      const steps = motionSteps(ms);
      expect(ms / steps).toBeLessThanOrEqual(50);
      expect(steps).toBeLessThanOrEqual(3);
    }
  });

  it("keeps the same phone budget in landscape and needs headroom to recover", () => {
    const budget = new FrameBudget();
    for (const [width, height] of [
      [390, 844],
      [844, 390],
    ] as const)
      expect(smallScreen({ width, height })).toBe(true);
    expect(smallScreen({ width: 1440, height: 700 })).toBe(false);
    for (let i = 0; i < 7; i++) expect(budget.sample(38, true)).toBe(false);
    expect(budget.sample(38, true)).toBe(true);
    for (let i = 0; i < 100; i++) expect(budget.sample(33, true)).toBe(true);
    for (let i = 0; i < 89; i++) expect(budget.sample(22, true)).toBe(true);
    expect(budget.sample(22, true)).toBe(false);
  });

  it("respects manual selections immediately and starts Auto with a fresh budget", () => {
    const budget = new FrameBudget();
    for (let i = 0; i < 100; i++) expect(budget.sample(16, true, "performance")).toBe(true);
    for (let i = 0; i < 100; i++) expect(budget.sample(58, true, "quality")).toBe(false);
    expect(budget.sample(58, true, "auto")).toBe(false);
  });

  it.each([false, true])(
    "returns control after one shot at 116 ms intervals, hurry %s",
    async (hurry) => {
      const { state, rng, d, tick } = scene();
      const shot = act(state, { kind: "shoot", targetId: "foe_1" }, rng);
      d.aim("foe_1");
      const story = d.play(shot.events, shot.state);
      d.hurried = hurry;
      tick(5000);
      expect(d.busy).toBe(true);
      let frames = 0;
      while (d.busy && frames < 40) {
        tick(116);
        frames++;
      }
      expect(d.busy).toBe(false);
      await story;
      expect(d.told).toEqual(shot.state);
      expect(frames * 116).toBeLessThan(hurry ? 800 : 1750);
    },
  );

  it("ignores isolated stalls and long gaps, and waits for a sustained recovery", () => {
    const b = new FrameBudget();
    expect(b.sample(300, false)).toBe(false);
    for (let i = 0; i < 60; i++) expect(b.sample(1000 / 60, false)).toBe(false);
    for (let i = 0; i < 11; i++) expect(b.sample(32, false)).toBe(false);
    expect(b.sample(2500, false)).toBe(false);
    expect(b.sample(32, false)).toBe(true);
    for (let i = 0; i < 89; i++) expect(b.sample(16, false)).toBe(true);
    expect(b.sample(16, false)).toBe(false);
  });
  it("keeps full detail at 30 fps on a narrow screen, reducing it only under pressure", () => {
    const { tick } = scene();
    for (let i = 0; i < 30; i++) expect(tick(1000 / 30).lean).toBe(false);
    for (let i = 0; i < 12; i++) tick(54);
    expect(tick(54).lean).toBe(true);
  });
});
