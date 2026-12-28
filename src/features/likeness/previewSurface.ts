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
