import type { Frame } from "@/features/play/people/frames";

/** Move the centre of a full-length mirror towards a projected tip.
 * Reserve space for both the prop and the opposite shoulder. Small movements in a
 * relaxed pose stay inside the dead zone so breathing doesn't pan the camera. */
export function previewCentre(
  grip: Frame,
  reach: number,
  heading: number,
  scale: number,
  halfWidth: number,
) {
  if (reach <= 0) return 0;
  const horizontal =
    (grip.o[0] + grip.y[0] * reach) * Math.sin(heading) +
    (grip.o[1] + grip.y[1] * reach) * Math.cos(heading);
  const span = Math.abs(horizontal) * scale;
  const ease = Math.max(0, span - 0.55) * 0.38;
  const clear = span + 0.105 - halfWidth;
  return Math.sign(horizontal) * Math.min(Math.max(0, halfWidth - 0.46), Math.max(ease, clear));
}

/** Match the visible 8:9 rectangle inside object-fit: contain. A small
 * allowance keeps fine hair and embroidery sharp at normal density. */
export function previewSize(width: number, height: number, density: number) {
  const units = Math.round(Math.min(width / 8, height / 9) * Math.max(1.22, density));
  const n = Math.min(128, Math.max(32, units));
  return { width: n * 8, height: n * 9 };
}

/** Automatic breathing is ornamental in the editor. Below five frames per
 * second a new idle image can hold up a choice for longer than a click.
 * A cold shader or a single late frame should never stop the preview. */
export class PreviewPace {
  private late = 0;
  private automatic = true;
  private resume = 0;
  /** Give input and layout a chance between exceptionally expensive frames.
   * Only applies to the automatic tick. Dragging, toggling or changing clothes
   * always paints immediately. The next tick resumes the same animation. */
  yieldToInput(now: number, elapsed: number) {
    if (this.resume) {
      if (now < this.resume) return true;
      this.resume = 0;
      return false;
    }
    if (elapsed < 200 || elapsed > 3000) return false;
    this.resume = now + Math.min(180, elapsed / 3);
    return true;
  }
  optIn() {
    this.automatic = false;
  }
  hold(ms: number, inspecting: boolean) {
    if (!inspecting || !this.automatic || ms < 200 || ms > 3000) {
      this.late = 0;
      return false;
    }
    return ++this.late >= 3;
  }
}
