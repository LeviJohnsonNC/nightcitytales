/** Count sustained slow frames, not one expensive load or a backgrounded
 * tab. A long healthy run restores the decorative passes. This only changes
 * the cost of painting a frame, never how far the story clock advances. */
export class FrameBudget {
  private pressure = 0;
  private lean = false;
  sample(elapsed: number, narrow: boolean) {
    if (elapsed <= 0 || elapsed >= 1000) return this.lean;
    const target = 1000 / (narrow ? 30 : 60);
    if (this.lean) {
      this.pressure = elapsed <= target * 1.1 ? this.pressure - 1 : 90;
      if (this.pressure <= 0) this.lean = false;
    } else {
      this.pressure = Math.max(0, this.pressure + (elapsed > target * 1.25 ? 1 : -1));
      if (this.pressure >= 12) {
        this.lean = true;
        this.pressure = 90;
      }
    }
    return this.lean;
  }
}
