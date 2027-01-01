/** Writes something down a moment after it changes, one write at a time and always the latest, and
 * goes on trying if it cannot. */
export class FlagKeeper<T> {
  private next: T | null = null;
  private going: Promise<boolean> | null = null;
  private later: ReturnType<typeof setTimeout> | undefined;
  constructor(
    private readonly save: (kept: T) => Promise<unknown>,
    private readonly wait = 500,
    private readonly idle?: () => void,
  ) {}
  change(kept: T) {
    this.next = kept;
    clearTimeout(this.later);
    this.later = setTimeout(() => void this.flush(), this.wait);
  }
  /** Everything so far, written down; or not, if it could not be. */
  async flush(): Promise<boolean> {
    clearTimeout(this.later);
    if (this.going) {
      await this.going;
      return this.next ? this.flush() : true;
    }
    const kept = this.next;
    if (!kept) return true;
    this.next = null;
    this.going = this.save(kept).then(
      () => true,
      () => {
        // Whatever has changed since is newer than this.
        this.next ??= kept;
        this.later = setTimeout(() => void this.flush(), this.wait * 8);
        return false;
      },
    );
    const done = await this.going;
    this.going = null;
    if (done && !this.next) this.idle?.();
    return done;
  }
}
