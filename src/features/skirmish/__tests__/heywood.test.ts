import { describe, expect, it, vi } from "vitest";
import { seededRng } from "@/engine";
import { act, startSkirmish, type SkirmishAction } from "@/engine/skirmish";
import { freightFace } from "@/features/play/courtyard/freightFace";
import { dockLock, dockRain } from "../dockWeather";
import { ailing } from "../skirmishWords";
import { Director } from "../stage/director";
import type { SkirmishSound } from "../sound/skirmishSound";
import { rainBuffer } from "../sound/rain";

vi.mock("@/assets/neon-storm-front.mp3.asset.json", () => ({ default: { url: "music.mp3" } }));

function fight(seed: number, mode: string) {
  const rng = seededRng(seed);
  let state = startSkirmish("yard", rng, "solo");
  const director = new Director(
    state,
    () => null,
    { play: () => {} } as unknown as SkirmishSound,
    () => mode === "calm",
  );
  director.hurried = mode === "hurried";
  let now = performance.now();
  async function play(action: SkirmishAction) {
    const result = act(state, action, rng);
    state = result.state;
    let done = false;
    const story = director.play(result.events, state).then(() => {
      done = true;
    });
    const frames = [];
    for (let i = 0; !done && i < 2000; i++) {
      director.frame((now += 40), { width: 390, height: 844 });
      const { told } = director;
      // Observe the individual beats before play installs the final engine snapshot.
      if (told !== state)
        frames.push({
          lock: dockLock(told)?.id,
          hot: told.fighters["foe_2"]!.spent,
          cooling: director.cooling?.progress,
          hp: told.fighters["you"]!.hp,
          rain: dockRain(told),
        });
      await Promise.resolve();
    }
    expect(done).toBe(true);
    await story;
    expect(director.told).toEqual(state);
    return frames;
  }
  return { director, play };
}

describe("Heywood Docks", () => {
  it.each(["normal", "hurried", "calm"])(
    "shows the confirmed mark, interruption and cooling in %s playback",
    async (mode) => {
      const { play, director } = fight(3, mode);
      expect(dockLock(director.told)).toBeUndefined();
      expect(dockRain(director.told)).toBe(1);
      const marked = await play({ kind: "end" });
      expect(marked.some((f) => f.lock === "foe_1" && f.rain < 1)).toBe(true);
      expect(dockLock(director.told)?.id).toBe("foe_1");
      const broken = await play({ kind: "shoot", targetId: "foe_1" });
      expect(broken.some((f) => !f.lock && f.rain === 1)).toBe(true);
      expect(dockLock(director.told)).toBeUndefined();
      const burst = await play({ kind: "end" });
      expect(burst.some((f) => f.hot)).toBe(true);
      const ox = director.told.fighters["foe_2"]!;
      expect(ailing(ox)).toContain("Too hot");
      expect(ailing(ox, true)).not.toContain("Too hot");
      const cooled = await play({ kind: "end" });
      expect(cooled.some((f) => f.hot && f.cooling && f.cooling < 1)).toBe(true);
      expect(cooled.some((f) => !f.hot && f.lock === "foe_1")).toBe(true);
      expect(director.cooling).toBeNull();
      expect(director.told.fighters["you"]!.hp).toBe(18);
    },
  );
  it("cuts the beam when the shot fires even without an interruption", async () => {
    const { play, director } = fight(12, "normal");
    await play({ kind: "end" });
    expect(dockLock(director.told)?.id).toBe("foe_1");
    const shot = await play({ kind: "end" });
    expect(shot.some((f) => !f.lock && f.hp > 0 && !f.hot)).toBe(true);
    expect(dockRain(director.told)).toBe(0);
  });
  it("uses independent, bounded rain channels only in the yard", () => {
    expect(dockRain(startSkirmish("tower", seededRng(3), "solo"))).toBe(0);
    const channels: Float32Array[] = [];
    rainBuffer({
      sampleRate: 44100,
      createBuffer: (n: number, size: number) => ({
        getChannelData: (index: number) => (channels[index] = new Float32Array(size)),
      }),
    } as unknown as AudioContext);
    expect(channels).toHaveLength(2);
    expect(channels[0]![500]).not.toBe(channels[1]![500]);
    for (const c of channels) {
      const rms = Math.sqrt(c.reduce((a, b) => a + b * b, 0) / c.length);
      expect(rms).toBeGreaterThan(0.05);
      expect(rms).toBeLessThan(0.2);
      expect(c.every((v) => Math.abs(v) <= 1)).toBe(true);
    }
  });
  it("spans three adjacent cover panels with one continuous freight face", () => {
    const drawImage = vi.fn(),
      noop = () => {};
    const ctx = {
      drawImage,
      save: noop,
      restore: noop,
      translate: noop,
      scale: noop,
    } as unknown as CanvasRenderingContext2D;
    const image = { naturalWidth: 1080, naturalHeight: 864 } as HTMLImageElement;
    for (let i = 0; i < 3; i++) freightFace(ctx, image, false, 0, 0, 2, 2, i);
    expect(drawImage.mock.calls.map((args) => args.slice(1, 5))).toEqual([
      [0, 432, 360, 432],
      [360, 432, 360, 432],
      [720, 432, 360, 432],
    ]);
  });
});
