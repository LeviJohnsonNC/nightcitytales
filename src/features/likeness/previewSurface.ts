import type { Transfer } from "./mounts";
import type { Frame, V } from "@/features/play/people/frames";

/** Move the centre of a full-length mirror towards a projected tip.
 * Reserve space for both the prop and the opposite shoulder. Small movements in a
 * relaxed pose stay inside the dead zone so breathing doesn't pan the camera. */
export function previewCentre(
  grip: Frame,
  reach: number,
  heading: number,
  scale: number,
  halfWidth: number,
  stow?: Transfer,
) {
  if (reach <= 0) return 0;
  const follow = (grip: Frame) => {
    const horizontal =
      (grip.o[0] + grip.y[0] * reach) * Math.sin(heading) +
      (grip.o[1] + grip.y[1] * reach) * Math.cos(heading);
    const span = Math.abs(horizontal) * scale;
    const ease = Math.max(0, span - 0.55) * 0.38;
    const clear = span + 0.105 - halfWidth;
    return Math.sign(horizontal) * Math.min(Math.max(0, halfWidth - 0.46), Math.max(ease, clear));
  };
  if (!stow) return follow(grip);
  // Meet each weapon from the same centred frame while it turns
  // around the shoulder. Following an empty hand swings the camera.
  const { amount: t, start, returning } = stow;
  const weight = 1 - t * t * (3 - 2 * t);
  const pan = follow(start.grip);
  if (!returning || t >= 0.5) return weight * pan;
  return weight * (pan + (follow(grip) - pan) * (1 - 2 * t));
}

/** Full figures only need the central portrait. At face distance the
 * shoulders continue into the sides of a wide phone panel. Render that
 * extra width within the same pixel budget, preserving the scale. */
export function previewSize(width: number, height: number, density: number, close = false) {
  if (close && width > 0 && height > 0) {
    const w = Math.min(width, height * 2);
    const h = Math.min(height, width * 1.8);
    const scale = Math.min(Math.max(1.22, density), Math.sqrt((1024 * 1152) / (w * h)));
    return {
      width: Math.max(1, Math.floor(w * scale)),
      height: Math.max(1, Math.floor(h * scale)),
    };
  }
  const units = Math.round(Math.min(width / 8, height / 9) * Math.max(1.22, density));
  const n = Math.min(128, Math.max(32, units));
  return { width: n * 8, height: n * 9 };
}

/** Keep the face as large as the 8 × 9 shot. On a taller screen,
 * place most of the extra room below the jaw. */
export function closeFrame(width: number, height: number) {
  const span = 0.548;
  const extra = span * Math.max(0, (8 * height) / (9 * width) - 1);
  return { span: span + extra, below: 0.034 + extra * 0.25 };
}

/** Camera just above eye height. Perspective separates the tip of the
 * nose, the brow and the ears during a turn. Keep a plane 36 mm in front
 * of the head pivot at the original framing size. Studio applies the
 * actor's scale to all three world axes, including perspective W. */
export function portraitView(width: number, height: number, head: V, scale: number) {
  const { span, below } = closeFrame(width, height);
  const sy = 2 / span,
    sx = (sy * height) / width;
  const distance = 1.58;
  const tilt = (3.5 * Math.PI) / 180;
  const c = Math.cos(tilt),
    s = Math.sin(tilt);
  const [x, y, z] = head;
  const level = z - below;
  const depth = y * c + level * s;
  const up: V = [0, -s, c];
  const to: V = [0, c, s];
  // Column-major. Z and W both use distance along the same optical axis.
  // prettier-ignore
  const matrix = [
    -sx / scale, 0, 0, 0,
    0, -sy * s / scale, -0.37 * c / scale, -c / (scale * distance),
    0, sy * c / scale, -0.37 * s / scale, -s / (scale * distance),
    sx * x * 0.84, -sy * (level * c - y * s), 0.37 * depth, 1 + (depth + 0.036) / distance,
  ];
  return { matrix, up, to };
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
