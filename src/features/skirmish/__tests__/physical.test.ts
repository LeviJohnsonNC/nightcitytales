import { describe, expect, it, vi } from "vitest";
import { seededRng } from "@/engine";
import { act, startSkirmish, type Skirmish } from "@/engine/skirmish";
import { dot, sub } from "@/features/play/people/frames";
import { Body } from "../figures/body";
import { BACKHAND, CUT, grabOf, RIP } from "../figures/moves";
import { sided } from "../stage/implantPlayback";
import { SkirmishSound } from "../sound/skirmishSound";
import { Director } from "../stage/director";
import { artOf, strikePoint, surfaceOf } from "../stage/impact";
import { whatHappened } from "../fightReport";
import type { LiveEncounter } from "@/features/campaign/encounterState";

vi.mock("@/assets/neon-storm-front.mp3.asset.json", () => ({ default: { url: "music.mp3" } }));

function stage(state: Skirmish, mode = "normal") {
  const sound = new SkirmishSound();
  const sounds = vi.spyOn(sound, "play");
  const mix = vi.spyOn(sound, "rush");
  const d = new Director(
    state,
    () => null,
    sound,
    () => mode === "calm",
  );
  d.hurried = mode === "hurried";
  let now = performance.now();
  async function play(result: ReturnType<typeof act>) {
    const frames = [];
    let done = false;
    const playback = d.play(result.events, result.state).then(() => {
      done = true;
    });
    for (let i = 0; i < 1800 && !done; i++) {
      const { people } = d.frame((now += 20), { width: 1440, height: 900 });
      frames.push({
        echoes: Object.values(people).filter((p) => p.echo),
        at: { ...people["you"]!.at },
        pace: d.pace,
        bank: d.camera.roll,
      });
      await Promise.resolve();
    }
    expect(done).toBe(true);
    await playback;
    expect(d.told).toEqual(result.state);
    return frames;
  }
  return { play, d, mix, sounds };
}
const bodyOf = (kind: "heavyPistol" | "shotgun") =>
  new Body({ x: 0, y: 0 }, 0, { woman: false, build: 1 }, "runner", kind);

describe("physical combat", () => {
  it.each([false, true])(
    "winds the sword up with the support hand on the hilt and elbow clear of the ribs (woman %s)",
    (woman) => {
      const blade = new Body({ x: 0, y: 0 }, 0, { woman, build: 1 }, "rusher", "sword");
      blade.settle();
      blade.play(CUT);
      for (let ms = 16; ms <= 384; ms += 16) {
        blade.update(16);
        if (ms < 80) continue;
        // A valid two-handed grip can still fold the upper arm straight
        // through the jacket. Project in the turning chest's own frame.
        const { chest, foreL } = blade.bones;
        expect(dot(sub(foreL.o, chest.o), chest.y)).toBeGreaterThan(0.15);
        const palm = blade.spot("handL", [0, 0.045, 0]);
        const hilt = blade.spot("grip", [0, -0.105, 0]);
        expect(Math.hypot(palm.x - hilt.x, palm.y - hilt.y, palm.z - hilt.z)).toBeLessThan(0.08);
      }
      // The off hand releases gradually. Keep the blade crossing the
      // line at the frame used by the strike director.
      blade.update(16);
      expect(blade.spot("grip", [0, 0.93, 0]).y).toBeLessThan(0);
      blade.update(16);
      expect(blade.spot("grip", [0, 0.93, 0]).y).toBeGreaterThan(0);
    },
  );

  it.each(["both", "left", "right"] as const)(
    "crosses the target on both cuts with blades on %s",
    (side) => {
      const single = side !== "both";
      const device = single ? { kind: "wolvers" as const, side, name: "Wolvers" } : undefined;
      for (const woman of [false, true]) {
        const b = new Body({ x: 0, y: 0 }, Math.PI / 2, { woman, build: 1 }, "rusher", "claws");
        b.settle();
        b.play(sided(single ? BACKHAND : RIP, device));
        for (let ms = 16; ms <= 416; ms += 16) {
          b.update(16);
          // Sample either side of 215 and 405 ms. The contact sits
          // on the blade, not on an invisible weapon on the other hand.
          if (ms !== 208 && ms !== 224 && ms !== 400 && ms !== 416) continue;
          const hand = side === "left" || (!single && ms > 300) ? "handL" : "handR";
          const edge = b.spot(hand, single ? [0, 0.19, -0.043] : [0, 0.26, 0.03]);
          expect(Math.abs(edge.x)).toBeLessThan(0.18);
          expect(edge.y).toBeGreaterThan(single ? 0.87 : 1);
          expect(edge.z).toBeGreaterThan(1);
          expect(edge.z).toBeLessThan(1.5);
        }
      }
    },
  );

  it.each([
    ["rifle", 0.32, 0.03, 0.8],
    ["shotgun", 0.27, -0.03, 1.7],
    ["sniper", 0.378, 0.024, 2.1],
    ["rail", 0.36, 0.02, 2.4],
  ] as const)("shoulders the %s clear of the visor even in cover", (kind, stock, drop, kick) => {
    for (const mode of ["aim", "lowAim"] as const)
      for (const woman of [false, true]) {
        const b = new Body({ x: 0, y: 0 }, Math.PI / 2, { woman, build: 1 }, "runner", kind);
        b.mode = mode;
        b.quiet = true;
        b.settle();
        b.brace = 1;
        for (let i = 0; i < 26; i++) b.update(16);
        for (let frame = 0; frame < 5; frame++) {
          const face = b.spot("head", [0, 0.055, 0]);
          const shoulder = b.spot("armR");
          const heel = b.spot("grip", [0, -stock, drop]);
          const palm = b.spot("handL", [0, 0.055, 0]);
          const barrel = b.spot("grip", [0, grabOf(kind), 0.016]);
          if (!frame)
            expect(
              Math.hypot(heel.x - shoulder.x, heel.y - shoulder.y, heel.z - shoulder.z),
            ).toBeLessThan(0.09);
          expect(Math.hypot(palm.x - barrel.x, palm.y - barrel.y, palm.z - barrel.z)).toBeLessThan(
            0.08,
          );
          for (const y of [-0.25, -0.125, 0, 0.125]) {
            const sight = b.spot("grip", [0, y, kind === "shotgun" ? 0.07 : 0.12]);
            expect(
              Math.hypot(face.x - sight.x, face.y - sight.y, face.z - sight.z),
            ).toBeGreaterThan(0.13);
          }
          if (!frame) b.recoil(kick);
          b.update(16);
        }
      }
  });

  it("lifts the pistol at the wrist and loads the stock into the shoulder, then recovers", () => {
    function recoil(kind: "heavyPistol" | "shotgun") {
      const b = bodyOf(kind);
      b.mode = "aim";
      b.settle();
      const muzzle = () => b.spot("grip", [0, 0.6, 0]).z;
      const chest = b.spot("chest").x;
      const z = muzzle();
      b.recoil(1);
      for (let i = 0; i < 3; i++) b.update(16);
      const peak = { lift: muzzle() - z, push: chest - b.spot("chest").x };
      for (let i = 0; i < 34; i++) b.update(16);
      expect(Math.abs(muzzle() - z)).toBeLessThan(0.025);
      expect(Math.abs(chest - b.spot("chest").x)).toBeLessThan(0.025);
      return peak;
    }
    const pistol = recoil("heavyPistol"),
      stock = recoil("shotgun");
    expect(pistol.lift).toBeGreaterThan(2 * stock.lift);
    expect(stock.push).toBeGreaterThan(2 * pistol.push);
  });
  it("reads the upholstery over the wooden frame and the actual material elsewhere", () => {
    const { arena } = startSkirmish("club", seededRng(5), "solo");
    const material = (label: string) => {
      const piece = arena.cover!.find((p) => p.label === label)!;
      return surfaceOf(piece, artOf(arena, piece));
    };
    expect(material("Booth")).toBe("vinyl");
    expect(material("The bar")).toBe("wood");
    expect(material("Speaker stack")).toBe("steel");
    expect(material("Planter")).toBe("masonry");
  });
  it.each(["normal", "hurried", "calm"])(
    "hits the near face and breaks only the confirmed planter in %s playback",
    async (mode) => {
      const rng = seededRng(25);
      const initial = startSkirmish("club", rng, "tech");
      const state = act(initial, { kind: "move", to: { col: 3, row: 4 } }, rng).state;
      const { play, d, sounds } = stage(state, mode);
      const shot = act(state, { kind: "shoot", targetId: "foe_2" }, rng);
      const before = structuredClone(shot.state);
      const thud = vi.spyOn(d, "thud");
      const labels = vi.spyOn(d, "pop");
      const atCover = vi.spyOn(d, "shout");
      await play(shot);
      expect(thud).toHaveBeenCalledOnce();
      expect(atCover.mock.calls.map((c) => c[1])).toContain("Cover gone");
      expect(labels.mock.calls.map((c) => c[1])).not.toContain("Miss");
      const [piece, where, destroyed] = thud.mock.calls[0]!;
      expect(piece.label).toBe("Planter");
      expect(destroyed).toBe(true);
      expect(where.z).toBeLessThan(0.95);
      expect(sounds.mock.calls.map(([key]) => key)).toEqual(
        expect.arrayContaining(["shotgun", "hit_stone", "break"]),
      );
      const { x, y, width } = piece.rect;
      expect(strikePoint(piece, "planter", { x: x - 3, y: y + 1 }, { x: x + 4, y: y + 1 }).x).toBe(
        x,
      );
      expect(strikePoint(piece, "planter", { x: x + 4, y: y + 1 }, { x: x - 3, y: y + 1 }).x).toBe(
        x + width,
      );
      expect(shot.state).toEqual(before);
      expect(state.cover).toEqual(initial.cover);
    },
  );
  it.each(["normal", "hurried", "calm"])(
    "keeps sprint echoes on the route and clears them at the plant in %s playback",
    async (mode) => {
      const rng = seededRng(5);
      const state = startSkirmish("club", rng, "solo");
      const { play, mix } = stage(state, mode);
      const boost = act(state, { kind: "chrome", piece: "sandevistan" }, rng);
      expect((await play(boost)).every((f) => !f.echoes.length)).toBe(true);
      const run = act(boost.state, { kind: "move", to: { col: 6, row: 6 } }, rng);
      const frames = await play(run);
      expect(Math.max(...frames.map((f) => f.echoes.length))).toBe(mode === "normal" ? 2 : 0);
      const rate = Math.min(...frames.map((f) => f.pace));
      const bank = Math.max(...frames.map((f) => Math.abs(f.bank)));
      if (mode === "normal") {
        expect(rate).toBeLessThan(0.55);
        expect(bank).toBeGreaterThan(0.03);
      } else {
        expect(rate).toBe(1);
        expect(bank).toBe(0);
      }
      expect(frames.at(-1)!.pace).toBe(1);
      const path = [frames[0]!.at];
      for (const { echoes, at } of frames) {
        path.push(at);
        for (const echo of echoes) {
          expect(Math.hypot(at.x - echo.at.x, at.y - echo.at.y)).toBeGreaterThan(0.8);
          expect(path.some((p) => Math.hypot(p.x - echo.at.x, p.y - echo.at.y) < 0.4)).toBe(true);
        }
      }
      expect(frames.at(-1)!.echoes).toEqual([]);
      expect(mix.mock.calls).toEqual([[true], [false]]);
    },
  );
  it("drops the exposures on the first hurried frame and lands on the same square", async () => {
    const rng = seededRng(5);
    const boosted = act(
      startSkirmish("club", rng, "solo"),
      { kind: "chrome", piece: "sandevistan" },
      rng,
    );
    const run = act(boosted.state, { kind: "move", to: { col: 6, row: 6 } }, rng);
    const { d } = stage(boosted.state);
    const play = d.play(run.events, run.state);
    let now = performance.now();
    for (let i = 0; d.busy && i < 60; i++) {
      const { people } = d.frame((now += 16), { width: 390, height: 844 });
      const echoes = Object.values(people).some((p) => p.echo);
      if (d.hurried) expect(echoes).toBe(false);
      else if (echoes) d.hurried = true;
    }
    expect(d.hurried).toBe(true);
    expect(d.busy).toBe(false);
    await play;
    expect(d.told).toEqual(run.state);
    expect(d.pace).toBe(1);
  });

  it.each([1, 2])("keeps open hits and misses clear of cover effects on seed %i", async (seed) => {
    const rng = seededRng(seed);
    const initial = startSkirmish("club", rng, "tech");
    const { play, d } = stage(initial);
    const shot = act(initial, { kind: "shoot", targetId: "foe_1" }, rng);
    const thud = vi.spyOn(d, "thud");
    const labels = vi.spyOn(d, "pop");
    await play(shot);
    expect(thud).not.toHaveBeenCalled();
    expect(labels.mock.calls.some((c) => c[1] === "Miss")).toBe(seed === 2);
    expect(d.told.fighters["foe_1"]!.hp).toBe(seed === 1 ? 0 : 22);
    expect(d.told.fighters["you"]!.loaded[0]).toBe(initial.fighters["you"]!.loaded[0]! - 1);
  });
  it("resumes the hurt stride only for the injured player and reports the same leg", async () => {
    const rng = seededRng(5);
    const state: Skirmish = { ...startSkirmish("club", rng, "solo"), injury: "leg" };
    const { play, d, sounds } = stage(state);
    expect(d.troupe.get("you").body.lame).toBe(true);
    expect(d.troupe.get("foe_1").body.lame).toBe(false);
    await play(act(state, { kind: "move", to: { col: 5, row: 4 } }, rng));
    const steps = sounds.mock.calls.filter(([key]) => key === "step");
    expect(steps.length).toBeGreaterThan(2);
    expect(steps[0]![2]).toBeGreaterThan(steps[1]![2]!);
    expect(steps[2]![2]).toEqual(steps[0]![2]);
    const from = { sp: 0, guns: [], was: [], rounds: [], grenades: [], injury: null };
    const live = { state: { combatants: {} }, data: {} } as unknown as LiveEncounter;
    expect(whatHappened(state, { live, saved: { from } }).injury).toBe("leg");
    expect(
      whatHappened(state, { live, saved: { from: { ...from, injury: "leg" } } }).injury,
    ).toBeNull();
  });
});
