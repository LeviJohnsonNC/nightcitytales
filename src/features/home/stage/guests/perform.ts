import { BEDTIME_SHOUT } from "@/engine/homeRoom";
import type { HomeAction } from "../../homeActivity";
import type { Person } from "../person";
import type { Host } from "../pets/company";
import type { Step } from "./plan";

/** The walk, the handoff and the sit are gated by actual arrivals. A
 * late walker cannot miss their mug. Only the foreground stage clock runs. */
export class Performance {
  private index = 0;
  private elapsed = 0;
  private reached = false;
  private resting = false;
  get power() {
    return this.resting ? this.step.power : undefined;
  }
  private waiting = 0;
  constructor(
    private readonly host: Host,
    private readonly steps: Step[],
    readonly action: HomeAction,
    readonly partner: Person | undefined,
    private readonly settled: (last: Step) => void,
  ) {
    this.start();
  }
  get gathering() {
    return !this.reached || this.index !== this.steps.length - 1;
  }
  private get step() {
    return this.steps[this.index]!;
  }
  /** Save the seats while the pair are still in the kitchen. */
  get reserved() {
    const last = this.steps.at(-1)!;
    return last.guest ? [last.you.at, last.guest.at] : [last.you.at];
  }
  private start() {
    const step = this.step;
    this.waiting = this.elapsed = 0;
    this.reached = false;
    this.host.person!.use(step.you);
    // Joining someone already seated should not make them stand up or
    // turn off the show while the player walks over.
    const ongoing = step.guest && this.partner?.using === step.guest;
    if (step.guest && !ongoing) this.partner!.use(step.guest);
    if (ongoing && step.guest?.part?.role === "share") step.guest.part.towards = step.you.at;
    this.host.set({ playing: { title: step.title, power: ongoing ? (step.power ?? null) : null } });
  }
  /** False ends this performance. Don't start the next step until both people are there. */
  live(dt: number, holdSeat = false): boolean {
    const { you, guest, seconds, power } = this.step;
    const person = this.host.person!;
    const ready = person.using?.part === you.part;
    if (this.resting)
      return !!holdSeat && ready && !!guest && this.partner?.using?.part === guest.part;
    if (ready && power !== undefined && this.host.seen.playing?.power !== power)
      this.host.set({ playing: { title: this.step.title, power } });
    if (!ready || (guest && this.partner?.using?.part !== guest.part)) {
      // A prop might disappear or a visitor might leave mid-walk.
      this.waiting += dt;
      return (
        !this.reached && this.waiting < 40 && !!person.doing && (!guest || !!this.partner?.doing)
      );
    }
    if (!this.reached) {
      this.reached = true;
      if (this.action.shout) this.host.say(BEDTIME_SHOUT);
      if (this.index === this.steps.length - 1) {
        this.settled(this.step);
        this.host.set({});
      }
    }
    this.elapsed += dt;
    if ((you.part?.role === "pass" || you.part?.role === "take") && guest?.part)
      you.part.elapsed = guest.part.elapsed = this.elapsed;
    if (this.elapsed < seconds) return true;
    if (this.index === this.steps.length - 1) {
      if (!holdSeat || !guest) return false;
      this.resting = true;
      this.host.set({ playing: null });
      return true;
    }
    this.index++;
    this.start();
    return true;
  }
  end(stopPlayer: boolean, preserve: Person[] = []) {
    if (stopPlayer) this.host.person?.stop();
    if (this.partner && !preserve.includes(this.partner)) this.partner.stop();
    this.host.set({ playing: null });
  }
}
