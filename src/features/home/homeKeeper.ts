/** Keeps a room saved while it is being done up.
 *
 * It waits for a pause, sends what there is, and carries on from what it is told. Only one
 * writing is ever on its way, and a writing that never came back is sent again as it was. */
import {
  switchLights,
  type Cue,
  newIn,
  type HomeRoom,
  type KeptHome,
  type Writing,
} from "@/engine/homeRoom";
import type { Saved } from "@/features/campaign/homeRoom";

type Page = {
  save: (now: Writing) => Promise<Saved>;
  /** The line in the record. */
  note: (kept: KeptHome, things: string[]) => Promise<KeptHome>;
  /** It is saved, and this is what there is left. */
  saved: (kept: KeptHome) => void;
  /** What there is to spend is not what it was. */
  purse: (eurobucks: number) => void;
  /** Somebody changed it from another page, or spent the money: this one is out of date. */
  behind: (why: "behind" | "short") => void;
  /** Whether everything that was done has been written down. */
  safe: (safe: boolean) => void;
};
const PAUSE = 1200;
const AGAIN = 4000;

export class HomeKeeper {
  /** An explicit command about a lamp is the only furnishing change a
   * Life reply can make. Save it even if the apartment is never opened.
   * A conflicting decoration or purchase always wins. */
  static async lights(
    start: { room: HomeRoom; rev: number; at: string },
    steps: readonly Cue[],
    save: Page["save"],
  ) {
    const room = switchLights(start.room, steps);
    if (room === start.room) return true;
    const result = await save({
      room,
      spent: 0,
      by: crypto.randomUUID(),
      rev: start.rev,
      at: start.at,
    });
    return result.ok;
  }
  /** A lamp changed through Life while this room was open. A later
   * purchase must use the same revision. Never drop a pending edit. */
  accept(found: { room: HomeRoom; rev: number; at: string }) {
    if (
      found.at !== this.start.at ||
      found.rev <= this.rev ||
      this.going ||
      this.changed ||
      this.over
    )
      return false;
    this.rev = found.rev;
    this.now = found.room;
    this.base = found.room.eurobucks;
    this.kept = null;
    return true;
  }
  private readonly by = crypto.randomUUID();
  private rev: number;
  /** What there was to spend, before anything since the last writing. */
  private base: number;
  private now: HomeRoom;
  /** As it was the last time a line was written about it. */
  private noted: HomeRoom;
  private kept: KeptHome | null = null;
  private changed = false;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private going: Promise<boolean> | null = null;
  private over = false;

  constructor(
    private readonly start: { room: HomeRoom; rev: number; at: string },
    private readonly page: Page,
  ) {
    this.rev = start.rev;
    this.now = this.noted = start.room;
    this.base = start.room.eurobucks;
  }
  /** The room is this now. */
  change(room: HomeRoom) {
    if (this.over) return;
    this.now = room;
    this.changed = true;
    this.page.safe(false);
    this.later(PAUSE);
  }
  /** What the campaign says there is to spend, which a job or a shop may have changed. */
  balance(eurobucks: number) {
    if (this.over || this.going || eurobucks === this.base) return;
    this.shift(eurobucks);
  }
  private shift(base: number) {
    const spent = this.base - this.now.eurobucks;
    this.base = base;
    if (this.now.eurobucks === base - spent) return;
    this.now = { ...this.now, eurobucks: base - spent };
    this.page.purse(this.now.eurobucks);
  }
  private later(ms: number) {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.flush(), ms);
  }
  /** Everything written down now. False if it could not be; it goes on trying. */
  async flush(): Promise<boolean> {
    clearTimeout(this.timer);
    while (this.changed || this.going) {
      if (this.over) return false;
      if (!(await (this.going ??= this.send().finally(() => (this.going = null))))) return false;
    }
    return !this.over;
  }
  private async send(): Promise<boolean> {
    const room = this.now;
    this.changed = false;
    try {
      const spent = this.base - room.eurobucks;
      const out = await this.page.save({
        room,
        spent,
        rev: this.rev,
        by: this.by,
        at: this.start.at,
      });
      if (!out.ok) {
        this.over = true;
        this.page.behind(out.reason);
        return false;
      }
      this.kept = out.kept;
      this.rev = out.kept.rev;
      // Whatever has been bought since it was sent is still to be paid for.
      const since = room.eurobucks - this.now.eurobucks;
      this.base = this.now.eurobucks + since;
      this.shift(out.kept.room.eurobucks);
      if (!this.changed) this.page.safe(true);
      this.page.saved(out.kept);
      return true;
    } catch {
      this.changed = true;
      this.page.safe(false);
      this.later(AGAIN);
      return false;
    }
  }
  /** Done for now: written down, with one line about it if any money went on it. */
  async done(): Promise<boolean> {
    if (!(await this.flush())) return false;
    if (!this.kept) return true;
    if (this.kept.tab !== 0) {
      const things = newIn(this.noted, this.kept.room);
      this.kept = await this.page.note(this.kept, things).catch(() => this.kept!);
    }
    this.noted = this.kept.room;
    return true;
  }
}
