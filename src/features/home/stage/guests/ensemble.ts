/** One foreground clock, real destinations. Life has already recorded
 * its outcome. Only a manual activity gets a callback that can save it. */
import {
  resumeStep,
  switchLights,
  type Companion,
  type Cue,
  type HomeRoom,
  type HomeSequence,
  type Table,
} from "@/engine/homeRoom";
import type { Person } from "../person";
import type { Host, Company } from "../pets/company";
import type { Motion } from "./plan";
import { beatsFor, blocking, type Beat, type Blocking } from "./blocking";

export type Player = Companion & { person: Person; favourite?: number | undefined };
type Hooks = {
  others: (active: Person[]) => Person[];
  started: (cue: Cue, quiet: boolean) => void;
  arrived: () => void;
  picture: () => void;
};
type Shot = { beat: Beat; plan: Blocking; moves: { person: Person; move: Motion }[] };
/** Only these actions pick up an existing arrangement. A light at the
 * start of a new dinner must not seat everybody before the cooking. */
export function continuesAtTable({ steps }: HomeSequence) {
  const first = steps[0]?.kind;
  return (
    first === "pause" ||
    first === "resume" ||
    first === "photo" ||
    first === "comfort" ||
    first === "close" ||
    (first === "light" && steps.every((s) => s.kind === "light" || s.kind === "photo"))
  );
}
export class Ensemble {
  private queue: Beat[];
  private shot: Shot | undefined;
  private time = 0;
  private waiting = 0;
  private there = false;
  private resting = false;
  private room: HomeRoom;
  private lights: HomeRoom;
  private flash = false;
  private switched = false;
  private moved = new Set<Person>();
  private holdingPet: Cue["pet"];
  private sitting: Cue | undefined;
  paused = false;
  power: number | undefined;
  constructor(
    private readonly host: Host & { company: Company },
    readonly actors: Player[],
    sequence: HomeSequence,
    private readonly hooks: Hooks,
    table: Table | undefined,
    private readonly quiet = false,
  ) {
    this.queue = quiet ? sequence.steps.map((cue) => ({ cue })) : beatsFor(sequence.steps);
    this.room = host.home;
    this.lights = switchLights(host.home, sequence.steps, true);
    const first = sequence.steps[0]?.kind;
    const watching = table?.kind === "watch";
    const continuing = continuesAtTable(sequence);
    // Switching views while pausing an existing show starts on the couch.
    if (table && continuing && !quiet) {
      this.sitting = resumeStep(table);
      if (!this.host.person?.using) this.reseat(this.sitting);
      else {
        this.power = this.host.person.using.screen;
        this.moved.add(this.host.person);
        for (const p of actors) if (p.person.using) this.moved.add(p.person);
      }
    }
    if (watching && first !== "resume") this.paused = !!table.paused;
    this.next();
  }
  get active() {
    return !!this.shot;
  }
  get settled() {
    return this.resting;
  }
  get gathering() {
    return !this.there || this.queue.length > 0;
  }
  serving(kind: "coffee" | "dinner" | "toast" | "cards") {
    return this.current?.kind === kind || this.queue.some((beat) => beat.cue.kind === kind);
  }
  get atTable() {
    return this.sitting;
  }
  get current() {
    return this.shot?.beat.cue;
  }
  get party() {
    return this.actors.map((p) => p.person);
  }
  /** If the meal is already in progress, one goodbye shouldn't get
   * everybody else up, move their chairs or restart dinner. */
  excuse(person: Person, table: Table | undefined) {
    const i = this.actors.findIndex((a) => a.person === person);
    const shot = this.shot;
    if (
      i < 0 ||
      !table ||
      !this.sitting ||
      !shot ||
      this.gathering ||
      (!shot.plan.stay && !this.resting)
    )
      return false;
    const remaining = this.actors.filter((a) => a.person !== person);
    if (!remaining.some((a) => table.people.some((p) => p.key === a.key))) return false;
    const [gone] = this.actors.splice(i, 1);
    this.moved.delete(person);
    this.sitting = { ...this.sitting, keys: this.sitting.keys.filter((k) => k !== gone!.key) };
    shot.moves = shot.moves.filter((m) => m.person !== person);
    shot.beat = { cue: this.sitting };
    this.resting = true;
    this.host.set({ playing: null });
    return true;
  }
  has(p: Person) {
    return this.actors.some((a) => a.person === p);
  }
  lit(home: HomeRoom) {
    return home === this.room ? this.lights : home;
  }
  private arrange(beat: Beat): Shot | undefined {
    const { host } = this;
    const people = beat.cue.keys.map((k) => this.actors.find((a) => a.key === k));
    if (!host.person || people.some((p) => !p)) return;
    const actors = [host.person, ...people.map((p) => p!.person)];
    const others = this.hooks.others(actors);
    const plan = blocking(beat, {
      home: host.home,
      starts: actors.map((p) => p.at),
      taken: others.flatMap((p) => p.holds),
      favourite: people[0]?.favourite,
      screen: this.power,
      apart: (a, b) => {
        const pa = host.onPage([a.x, a.y, 0]),
          pb = host.onPage([b.x, b.y, 0]);
        return Math.max(0, 0.82 - Math.abs(pa.x - pb.x) / pa.metre) * 3;
      },
      pet: (from, kind) => {
        const pet = host.company.petFor(from, kind);
        if (pet) this.holdingPet = kind;
        return pet?.doing;
      },
    });
    if (!plan) return;
    const moves = plan.moves.flatMap((move, i) => (move ? [{ person: actors[i]!, move }] : []));
    return { beat, plan, moves };
  }
  private reseat(cue: Cue) {
    const shot = this.arrange({ cue });
    if (!shot) return;
    for (const { person, move } of shot.moves) {
      person.already(move, this.host.home);
      this.moved.add(person);
    }
    this.power = shot.plan.power;
  }
  private release() {
    if (this.holdingPet) this.host.company.release(this.holdingPet);
    this.holdingPet = undefined;
  }
  private next() {
    this.release();
    this.time = this.waiting = 0;
    this.flash = this.switched = this.there = false;
    this.shot = undefined;
    while (this.queue.length) {
      const beat = this.queue.shift()!;
      const shot = this.arrange(beat);
      if (!shot) {
        this.release();
        if (beat.prepare) continue; // cold supper
        if (!this.quiet) this.host.tell("There’s no clear spot for that here.", true);
        return;
      }
      this.shot = shot;
      const { kind } = beat.cue;
      if (kind === "stand") {
        if (this.host.person) this.moved.add(this.host.person);
        for (const p of this.moved) p.stop();
        this.moved.clear();
        this.sitting = undefined;
        this.power = undefined;
      }
      if (kind === "pause" || kind === "resume") this.paused = kind === "pause";
      if (kind === "welcome") this.host.noise("door");
      if (
        !beat.returning &&
        !["pause", "resume", "photo", "comfort", "close", "light"].includes(kind)
      )
        this.paused = false;
      for (const { person, move } of shot.moves) {
        this.moved.add(person);
        if (this.quiet) person.already(move, this.host.home);
        else if (!person.stay(move)) person.use(move);
      }
      if (!this.quiet)
        this.host.set({ playing: { title: shot.plan.title, power: this.power ?? null } });
      break;
    }
  }
  private arrived(shot: Shot) {
    const { beat, plan } = shot;
    this.there = true;
    if (beat.cue.kind === "light" && this.sitting) {
      if (!this.queue.length || this.queue[0]?.cue.kind === "photo")
        this.queue.unshift({ cue: this.sitting, returning: true });
    } else if (plan.power !== undefined || shot.moves.length) this.power = plan.power;
    if (plan.stay) this.sitting = beat.cue;
    else if (shot.moves.length && beat.cue.kind !== "light") this.sitting = undefined;
    if (beat.cue.kind === "pet" && this.holdingPet) this.host.company.fussedBy(this.holdingPet);
    if (!beat.prepare) {
      if (!beat.returning) this.hooks.started(beat.cue, this.quiet);
      if (!this.queue.length && beat.cue.kind !== "photo") this.hooks.arrived();
    }
    if (!this.quiet) this.host.set({ playing: { title: plan.title, power: this.power ?? null } });
  }
  live(dt: number) {
    const shot = this.shot;
    if (!shot) return false;
    const { beat, plan, moves } = shot;
    const cue = beat.cue;
    if (moves.some(({ person, move }) => person.using?.part !== move.part)) {
      this.waiting += dt;
      return !this.there && this.waiting < 42 && moves.every(({ person }) => !!person.doing);
    }
    if (!this.there) this.arrived(shot);
    if (this.resting) return true;
    this.time += dt;
    for (const { move } of moves) if (move.part) move.part.elapsed = this.time;
    if (cue.lamp && !this.switched && this.time >= 0.38) {
      this.switched = true;
      this.lights = switchLights(this.lights, [cue]);
      this.host.noise("switch");
    }
    if (cue.kind === "photo" && !this.flash && this.time >= 0.85) {
      this.flash = true;
      this.hooks.picture();
    }
    if (!this.quiet && this.time < (beat.returning ? 0.6 : plan.seconds)) return true;
    if (this.queue.length) {
      this.next();
      return this.active;
    }
    if (this.sitting) {
      this.resting = true;
      this.host.set({ playing: null });
      return true;
    }
    return false;
  }
  end(stopPlayer: boolean, preserve: Person[] = []) {
    this.release();
    for (const p of this.moved)
      if ((p !== this.host.person || stopPlayer) && !preserve.includes(p)) p.stop();
    this.host.set({ playing: null });
  }
}
