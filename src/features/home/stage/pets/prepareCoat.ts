import type { Coat } from "./body";
import { catMade } from "./cat";

/** Prepare a single room's model. Never share mutable pose buffers between rooms. */
export async function prepareCoat(number: number, signal: AbortSignal): Promise<Coat | null> {
  if (signal.aborted) return null;
  const made = await new Promise<Coat | null>((resolve) => {
    let worker: Worker | undefined;
    const finish = (result: Coat | null) => {
      clearTimeout(timeout);
      signal.removeEventListener("abort", stop);
      worker?.terminate();
      resolve(result);
    };
    const stop = () => finish(null);
    const timeout = setTimeout(stop, 4000);
    signal.addEventListener("abort", stop);
    try {
      worker = new Worker(new URL("./cat.worker.ts", import.meta.url), { type: "module" });
      worker.onmessage = ({ data }: MessageEvent<Coat>) => finish(data);
      worker.onmessageerror = stop;
      worker.onerror = (error) => {
        error.preventDefault();
        stop();
      };
      worker.postMessage(number);
    } catch {
      stop();
    }
  });
  if (made || signal.aborted) return made;

  // A blocked, failed or stalled worker shouldn't reintroduce a single long
  // task. Yield between slices of the same geometry calculation instead.
  let start = performance.now();
  try {
    return await catMade(number, async () => {
      if (performance.now() - start >= 5) {
        await new Promise<void>((resume) => setTimeout(resume, 0));
        start = performance.now();
      }
      signal.throwIfAborted();
    });
  } catch (error) {
    if (signal.aborted) return null;
    throw error;
  }
}
