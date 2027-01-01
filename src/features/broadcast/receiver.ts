import { channels, Artwork } from "./catalog";
import type { Edition } from "./feed";
import { paintFrame } from "./station";

/** A presentation clock shared by the furniture and its close-up. No timer
 * or global channel. The visible surface supplies its own frame timestamps. */
export class Receiver {
  private state = { index: 0, paused: false };
  private readonly listeners = new Set<() => void>();
  private last: number | null = null;
  seconds = 0;
  watching = false;

  constructor(readonly edition: Edition) {}
  read = () => this.state;
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => void this.listeners.delete(listener);
  };

  get current() {
    return this.edition.lineup[this.state.index]!;
  }
  private set(index: number, paused: boolean) {
    this.state = { index, paused };
    this.last = null;
    for (const listener of this.listeners) listener();
  }
  /** Paused tuning always lands on a composed end card, even for a spot
   * with an opening wipe. It takes a deliberate Play to start motion. */
  select(index: number) {
    const count = this.edition.lineup.length;
    const next = (index + count) % count;
    this.seconds = this.state.paused ? channels[this.edition.lineup[next]!.show].seconds * 0.77 : 0;
    this.set(next, this.state.paused);
  }
  pause(paused: boolean) {
    if (paused !== this.state.paused) this.set(this.state.index, paused);
  }
  private get endCard() {
    return channels[this.current.show].seconds * 0.77;
  }
  freeze() {
    this.suspend();
    if (!this.seconds) this.seconds = this.endCard;
  }
  still() {
    this.seconds = this.endCard;
    this.set(this.state.index, true);
  }
  suspend() {
    this.last = null;
  }
  advance(now: number) {
    if (this.state.paused) return;
    if (this.last !== null) this.seconds += Math.max(0, Math.min(250, now - this.last)) / 1000;
    this.last = now;
    if (this.seconds >= channels[this.current.show].seconds) this.select(this.state.index + 1);
  }
}

/** Keep uploads bounded. An image completing while paused invalidates only
 * that surface and never moves the clock. */
export class Picture {
  private dirty = true;
  private painted = -1;
  private previous: ReturnType<Receiver["read"]> | null = null;
  private readonly art: Artwork;
  constructor(
    private readonly ctx: CanvasRenderingContext2D,
    private readonly small: boolean,
    wake?: () => void,
  ) {
    this.art = new Artwork(() => {
      this.dirty = true;
      wake?.();
    });
  }
  draw(receiver: Receiver, fps: number) {
    const frame = Math.floor(receiver.seconds * fps);
    if (!this.dirty && this.previous === receiver.read() && this.painted === frame) return false;
    this.previous = receiver.read();
    this.painted = frame;
    this.dirty = false;
    paintFrame(this.ctx, this.art, receiver.current, receiver.seconds, this.small);
    return true;
  }
  release() {
    this.art.release();
  }
}
