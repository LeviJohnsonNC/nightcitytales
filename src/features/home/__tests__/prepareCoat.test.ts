import { afterEach, describe, expect, it, vi } from "vitest";
import type { Coat } from "../stage/pets/body";
import { catMade } from "../stage/pets/cat";
import { prepareCoat } from "../stage/pets/prepareCoat";

function intercept() {
  const post = vi.fn();
  const terminate = vi.fn();
  let deliver: (model: Coat) => void;
  vi.stubGlobal(
    "Worker",
    class {
      onmessage!: (event: MessageEvent<Coat>) => void;
      postMessage = post;
      terminate = terminate;
      constructor() {
        deliver = (data) => this.onmessage(new MessageEvent("message", { data }));
      }
    },
  );
  return {
    post,
    terminate,
    deliver: (data: Coat) => deliver(data),
  };
}
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("room model preparation", () => {
  it("sends only the coat number and retires the worker as soon as it replies", async () => {
    const { post, terminate, deliver } = intercept();
    const controller = new AbortController();
    const warm = prepareCoat(3, controller.signal);
    expect(post).toHaveBeenCalledExactlyOnceWith(3);
    const result = {} as Coat;
    deliver(result);
    expect(await warm).toBe(result);
    controller.abort();
    expect(terminate).toHaveBeenCalledTimes(1);
  });

  it("leaves no model behind when a room closes during preparation", async () => {
    const { terminate, post } = intercept();
    const controller = new AbortController();
    const warm = prepareCoat(1, controller.signal);
    controller.abort();
    expect(await warm).toBeNull();
    expect(await prepareCoat(1, controller.signal)).toBeNull();
    expect(post).toHaveBeenCalledTimes(1);
    expect(terminate).toHaveBeenCalledTimes(1);
  });

  it("bounds a stalled worker and allows cancellation during fallback", async () => {
    vi.useFakeTimers();
    const { terminate } = intercept();
    const controller = new AbortController();
    const warm = prepareCoat(2, controller.signal);
    vi.advanceTimersByTime(4000);
    await Promise.resolve();
    expect(terminate).toHaveBeenCalledTimes(1);
    controller.abort();
    expect(await warm).toBeNull();
  });

  it("builds identical geometry in slices when workers are unavailable", async () => {
    vi.stubGlobal("Worker", undefined);
    const fallback = await prepareCoat(3, new AbortController().signal);
    const full = await catMade(3);
    expect(fallback?.mesh.corners).toBe(full.mesh.corners);
    expect(fallback?.rest).not.toBe(fallback?.mesh.data);
    for (const [one, two] of [
      [fallback!.mesh.data, full.mesh.data],
      [fallback!.mesh.index.buffer, full.mesh.index.buffer],
      [fallback!.bones.buffer, full.bones.buffer],
      [fallback!.weights.buffer, full.weights.buffer],
      [fallback!.rest, full.rest],
    ] as const)
      expect(Buffer.compare(new Uint8Array(one), new Uint8Array(two))).toBe(0);
  });
});
