/** A clock and the things that happen on it.
 *
 * Choreography is written as a generator that yields how long to wait, so a shot reads top
 * to bottom in the order it is seen. Time here can be slowed, hurried or stopped dead for
 * an instant, and everything written against it follows. */
export type Beat = Generator<number, void, void>;
type Tween = { born: number; ms: number; to: (t: number) => void };

export const ease = {
  linear: (t: number) => t,
  out: (t: number) => 1 - (1 - t) ** 3,
  in: (t: number) => t ** 2.4,
  /** Nearly there at once, and then a long time arriving. */
  snap: (t: number) => 1 - (1 - t) ** 5,
  both: (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2),
};

export class Script {
  /** Milliseconds of story told so far. */
  now = 0;
  private running: Beat | null = null;
  private wait = 0;
  private tweens: Tween[] = [];
  private done: (() => void) | null = null;

  get busy() {
    return !!this.running;
  }
  /** Tell something, and say when it has been told. */
  run(beat: Beat): Promise<void> {
    this.finish();
    this.running = beat;
    this.wait = 0;
    return new Promise((resolve) => (this.done = resolve));
  }
  /** Something that goes on while the story does. */
  tween(ms: number, to: (t: number) => void) {
    this.tweens.push({ born: this.now, ms, to });
  }
  step(ms: number) {
    // In small steps, so that being hurried along skips nothing.
    for (let left = ms; left > 0; left -= 16) this.tick(Math.min(16, left));
  }
  private tick(ms: number) {
    this.now += ms;
    this.tweens = this.tweens.filter((t) => {
      const at = Math.min(1, (this.now - t.born) / t.ms);
      t.to(at);
      return at < 1;
    });
    if (!this.running) return;
    this.wait -= ms;
    while (this.wait <= 0) {
      const next = this.running.next();
      if (next.done) return this.finish();
      this.wait += next.value;
    }
  }
  private finish() {
    this.running = null;
    const tell = this.done;
    this.done = null;
    tell?.();
  }
}
