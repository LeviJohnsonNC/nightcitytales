import type { GraphicsMode } from "@/lib/sceneGraphics";

/** Keep up with brief foreground stalls, but don't replay a suspended tab.
 * Both scenes advance in small steps and draw just once per browser frame.
 * The walker's own integrator accepts at most 50 ms at a time. */
export function foregroundTime(elapsed: number) {
  return elapsed > 0 && elapsed < 1000 ? Math.min(elapsed, 120) : 0;
}
export function motionSteps(ms: number) {
  return Math.max(1, Math.ceil(ms / 50));
}

/** Count sustained slow frames, not one expensive load or a backgrounded
 * tab. Leave headroom before restoring detail to avoid cycling near 30 Hz. */
export class FrameBudget {
  private pressure = 0;
  private lean = false;
  private mode: GraphicsMode = "auto";

  sample(elapsed: number, narrow: boolean, mode: GraphicsMode = "auto") {
    if (mode !== this.mode) {
      this.mode = mode;
      this.pressure = 0;
      this.lean = mode === "performance";
    }
    if (mode !== "auto" || !(elapsed > 0 && elapsed < 1000)) return this.lean;
    if (this.lean) {
      const headroom = narrow ? 27 : (1000 / 60) * 1.1;
      this.pressure = elapsed <= headroom ? this.pressure - 1 : 90;
      if (this.pressure <= 0) this.lean = false;
    } else {
      const limit = narrow ? 35 : (1000 / 60) * 1.25;
      this.pressure = Math.max(0, this.pressure + (elapsed > limit ? 1 : -1));
      if (this.pressure >= (narrow ? 8 : 12)) {
        this.lean = true;
        this.pressure = 90;
      }
    }
    return this.lean;
  }
}
