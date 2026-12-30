import { afterEach, describe, expect, it, vi } from "vitest";
import { SkirmishSound, SOUNDS, soundUrl } from "../sound/skirmishSound";

vi.mock("@/assets/neon-storm-front.mp3.asset.json", () => ({ default: { url: "local.mp3" } }));

function rig() {
  const started = vi.fn();
  const decode = vi.fn(async () => ({}));
  const opened = vi.fn();
  const closed = vi.fn();
  const node = () => ({
    connect: (to: unknown) => to,
    start: started,
    gain: { setTargetAtTime: vi.fn() },
    playbackRate: {},
    pan: {},
    frequency: {},
    threshold: {},
    ratio: {},
    attack: {},
    release: {},
  });
  vi.stubGlobal("document", { hidden: false });
  vi.stubGlobal(
    "AudioContext",
    class {
      constructor() {
        opened();
      }
      createGain = node;
      createBufferSource = node;
      createStereoPanner = node;
      createBiquadFilter = node;
      createDynamicsCompressor = node;
      createConvolver = node;
      sampleRate = 100;
      createBuffer = () => ({ getChannelData: () => new Float32Array(12) });
      decodeAudioData = decode;
      resume = async () => {};
      close = closed;
    },
  );
  const request = vi.fn(
    async (_url: string, _options: RequestInit) => new Response(new ArrayBuffer(1)),
  );
  vi.stubGlobal("fetch", request);
  return { request, opened, closed, decode, started, sound: new SkirmishSound(() => {}) };
}
afterEach(() => vi.unstubAllGlobals());

describe("combat sound loading", () => {
  it("does no work when muted, bounds decoding and ignores a late result after mute", async () => {
    const { request, opened, decode, started, sound } = rig();
    sound.mute(true);
    sound.unlock();
    expect(opened).not.toHaveBeenCalled();
    expect(request).not.toHaveBeenCalled();
    let finish!: () => void;
    const blocked = new Promise<void>((resolve) => (finish = resolve));
    decode.mockImplementation(async () => {
      await blocked;
      return {};
    });
    sound.mute(false);
    sound.unlock();
    sound.unlock();
    await vi.waitFor(() => expect(decode).toHaveBeenCalledTimes(3));
    expect(opened).toHaveBeenCalledTimes(1);
    expect(request.mock.calls.map(([url]) => url)).toEqual([
      soundUrl("turn_you", 0),
      soundUrl("step", 0),
      soundUrl("cloth", 0),
    ]);
    sound.mute(true);
    expect(request.mock.calls.every(([, opts]) => opts.signal?.aborted)).toBe(true);
    finish();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(request).toHaveBeenCalledTimes(3);
    sound.mute(false);
    sound.play("step");
    expect(started).not.toHaveBeenCalled();
    expect(request).toHaveBeenCalledTimes(6);
    sound.dispose();
    expect(request.mock.calls.every(([, opts]) => opts.signal?.aborted)).toBe(true);
  });

  it("plays a ready take while alternate recordings load, without duplicating requests", async () => {
    const { request, decode, started, closed, sound } = rig();
    sound.unlock();
    await vi.waitFor(() => expect(decode).toHaveBeenCalledTimes(Object.keys(SOUNDS).length));
    const urls = () => request.mock.calls.map(([url]) => url);
    expect(urls()).not.toContain(soundUrl("step", 1));
    sound.play("step");
    sound.play("step");
    expect(started).toHaveBeenCalledTimes(2);
    await vi.waitFor(() => expect(urls()).toContain(soundUrl("step", 5)));
    expect(urls().filter((url) => url.includes("/step-"))).toHaveLength(6);
    expect(urls()).not.toContain(soundUrl("cloth", 1));
    sound.dispose();
    expect(closed).toHaveBeenCalledTimes(1);
  });
});
