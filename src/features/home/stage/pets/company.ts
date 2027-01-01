/** Everybody in the home who is not a person: who ought to be here, what is done with them, and
 * what of it is worth keeping. The stage asks it; the rules are the engine's. */
import {
  broughtHome,
  dockIn,
  foundToday,
  goodOf,
  groundOfHome,
  holds,
  homeAgain,
  itemBox,
  kindTo,
  nameKept,
  newPet,
  onTheMat,
  openAt,
  ownThings,
  perchesIn,
  petsIn,
  petWill,
  planOf,
  sentAway,
  strayHere,
  strayOf,
  wayTo,
  wayUpTo,
  withPet,
  type Doing,
  type HomeRoom,
  type KeptPets,
  type Kindness,
  type Pet,
  type PetKind,
  type Spot,
} from "@/engine/homeRoom";
import { LINES } from "../../homeWords";
import type { Live } from "../painter";
import type { Person } from "../person";
import type { Noise, Seen } from "../stage";
import type { V3 } from "../view";
import { Animal } from "./animal";
import type { Coat } from "./body";
import { prepareCoat } from "./prepareCoat";

/** Who else lives there, as it is kept: the day decides what still counts today. */
export type Household = { kept: KeptPets; day: number; seed: string };
/** What the hand is over, when it is not a thing: below anything a room numbers. */
export const WHO = { cat: -10, dog: -11, stray: -12 } as const;
export type Who = keyof typeof WHO;
export const whoIs = (id: number) => (Object.keys(WHO) as Who[]).find((k) => WHO[k] === id);

/** The room, as far as any of them is concerned. */
export type Host = {
  readonly home: HomeRoom;
  readonly person: Person | null;
  readonly seen: Seen;
  readonly closed: boolean;
  noise: (what: Noise, hard?: number) => void;
  tell: (words: string, bad?: boolean) => void;
  say: (words: string | readonly string[] | undefined) => void;
  set: (by: Partial<Seen>) => void;
  become: (home: HomeRoom, undoable?: boolean) => void;
  onPage: (at: V3) => { x: number; y: number; metre: number };
  busyNow: () => void;
  /** Where anybody else is standing. */
  readonly feet: readonly Spot[];
};

export class Company {
  constructor(
    private readonly host: Host & { readonly guests: { readonly inConversation: boolean } },
    private house: Household,
    private readonly still: boolean,
  ) {}
  /** Picked, or put down again if it was already. */
  pick(who: Who) {
    this.host.set({ picked: null, guest: null, pet: this.host.seen.pet === who ? null : who });
  }
  /** Where one of them is, for a card to hang over. */
  top(who: Who): V3 | undefined {
    return this.animals.get(who)?.top;
  }
  /** The room is not what it was. */
  changed(home: HomeRoom) {
    for (const { is } of this.about()) is.check(home);
    if (this.host.seen.ready) this.together();
  }
  /** Somebody has started on something that one of them will want to know about. */
  using({ use, item, at }: Doing) {
    if (use === "fill") this.feedingAt = { item, t: 1.8 };
    if (use === "tease") this.throwDot(at, 0.9);
  }
  get catSeat() {
    return this.animals.get("cat")?.perchedOn;
  }
  private readonly animals = new Map<Who, Animal>();
  dot: (Spot & { t: number; side: Spot }) | null = null;
  private feedingAt: { item: number; t: number } | null = null;
  private knock: number | null = null;
  private readonly lifetime = new AbortController();
  private warming?: Promise<void>;
  private cat: Coat | null = null;

  // There can be only one cat in a household. Adoption keeps its exact coat.
  private warm(coat: number) {
    return (this.warming ??= prepareCoat(coat, this.lifetime.signal).then((made) => {
      if (!this.lifetime.signal.aborted) this.cat = made;
    }));
  }
  /** Existing residents come in with the room. A later arrival never holds it up. */
  prepare() {
    const { cat } = this.house.kept;
    if (cat) return this.warm(cat.coat);
    return undefined;
  }
  close() {
    this.lifetime.abort();
    this.cat = null;
  }
  /** Something about one of them is worth keeping. */
  kept: (kept: KeptPets) => void = () => {};
  private about() {
    return [...this.animals].map(([who, is]) => ({ who, is }));
  }
  /** The day it is by now. A new one starts itself off. */
  today(day: number) {
    if (day === this.house.day) return;
    this.house = { ...this.house, day };
    if (!this.host.seen.ready) return;
    this.newDay();
    this.together();
  }
  private keepPets(kept: KeptPets) {
    if (kept === this.house.kept) return;
    this.house = { ...this.house, kept };
    this.kept(kept);
  }
  private petNow(kind: PetKind): Pet | undefined {
    const { kept, day, seed } = this.house;
    return petsIn(kept, this.host.home, day, seed).find((p) => p.kind === kind);
  }
  private change(kind: PetKind, by: (pet: Pet) => Pet): Pet | undefined {
    const was = this.petNow(kind);
    if (!was) return;
    const pet = by(was);
    if (pet !== was) {
      this.keepPets(withPet(this.house.kept, pet));
      this.together();
    }
    return pet;
  }
  private kind(kind: PetKind, what: Kindness) {
    return this.change(kind, (pet) => kindTo(pet, what, this.house.day));
  }
  /** Another day here with them, and whatever one of them has been out and found. */
  private newDay() {
    const { day } = this.house;
    for (const kind of ["cat", "dog"] as const) {
      const pet = this.change(kind, (p) => homeAgain(p, day));
      if (!pet) continue;
      const good = foundToday(pet, this.host.home, day);
      if (!good) continue;
      this.change(kind, (p) => ({ ...p, found: day }));
      this.host.become(broughtHome(this.host.home, good), false);
      window.setTimeout(() => {
        if (this.host.closed) return;
        this.host.tell(`${pet.name} brought you something. It's in a box by the door.`);
        if (!this.host.guests.inConversation) this.host.say(LINES.pets.found);
      }, 5200);
    }
    const { kept, seed } = this.house;
    this.knock = strayHere(kept, day) && !this.animals.has("stray") ? 3.2 : null;
    if (this.knock !== null)
      void this.warm(strayOf(seed)).catch(() => {
        if (!this.host.closed) this.host.tell("The cat couldn't be drawn.", true);
      });
  }
  /** In a preview no day passes and nothing can be brought home. */
  displayDock() {
    this.together();
    const dog = this.animals.get("dog");
    const perch =
      dog && perchesIn(this.host.home, dog.pet).find((p) => p.item === dockIn(this.host.home)?.id);
    if (dog && perch) dog.showDock(perch, this.startFor(dog.pet));
  }
  cameIn() {
    this.newDay();
    this.together();
    const { person } = this.host;
    if (!person) return;
    for (const { is } of this.about())
      if (petWill(is.pet).greet) is.greet(this.host.home, person.at);
  }
  /** Everybody who ought to be here is, and nobody who ought not. */
  private together() {
    const { day, seed } = this.house;
    let pets = petsIn(this.house.kept, this.host.home, day, seed);
    for (const pet of pets) {
      const { pet: next, new: fresh } = ownThings(pet, this.host.home);
      if (next === pet) continue;
      // The dog's bed is a cat's bed too: whoever gets to it.
      this.keepPets(withPet(this.house.kept, next));
      if (pet.kind === "cat" && fresh.length && this.host.seen.ready && !next.sulk)
        this.host.tell(`${next.name} is very interested in the ${fresh[0]!.name.toLowerCase()}.`);
    }
    pets = petsIn(this.house.kept, this.host.home, day, seed);
    for (const kind of ["cat", "dog"] as const) {
      const pet = pets.find((p) => p.kind === kind);
      const is = this.animals.get(kind);
      if (!pet) {
        this.animals.delete(kind);
        if (this.host.seen.pet === kind) this.host.set({ pet: null });
      } else if (is) {
        is.pet = pet;
        if (kind === "dog") is.shine(this.dogLight());
      } else {
        const made = this.animal(pet, this.startFor(pet));
        this.animals.set(kind, made);
        if (kind === "dog" && !this.house.kept.dog) {
          this.keepPets(withPet(this.house.kept, pet));
          made.wake();
          this.host.set({ pet: "dog", picked: null });
          this.host.tell("It's awake. It seems to want a name.");
        }
      }
    }
    if (
      pets.length !== this.host.seen.pets.length ||
      pets.some((p, i) => p !== this.host.seen.pets[i])
    )
      this.host.set({ pets });
  }
  private dogLight() {
    const dock = dockIn(this.host.home);
    return goodOf(dock?.good ?? "")?.glow?.[dock!.glow] ?? "#35e0ff";
  }
  private animal(pet: Pet, at: Spot): Animal {
    const is = new Animal(pet, at, this.still, this.dogLight());
    is.hear = (what, hard) => this.host.noise(what, hard);
    is.ate = () => void this.kind(pet.kind, "fed");
    is.caught = () => {
      this.kind(pet.kind, "play");
      if (this.dot) this.throwDot(is.at, 1.7);
    };
    is.ready(this.cat);
    return is;
  }
  private startFor(pet: Pet): Spot {
    const dock = pet.kind === "dog" && dockIn(this.host.home);
    if (dock) {
      const way = wayUpTo(this.host.home, this.host.person?.at ?? onTheMat(this.host.home), {
        item: dock.id,
        at: { ...dock, z: 0 },
      });
      if (way) return way.at(-1)!;
    }
    const { width, depth } = planOf(this.host.home.plan);
    const from = onTheMat(this.host.home);
    const best = perchesIn(this.host.home, pet)[0]?.at ?? { x: width * 0.6, y: depth * 0.6 };
    return wayTo(this.host.home, from, best)?.at(-1) ?? from;
  }
  /** Which of them is under the hand. */
  at(p: { x: number; y: number }, near: number): Who | undefined {
    let best: { who: Who; far: number } | undefined;
    for (const { who, is } of this.about()) {
      const { x, y, z } = is.at;
      const at = this.host.onPage([x, y, z + 0.13 * is.size]);
      const far = Math.hypot(p.x - at.x, (p.y - at.y) * 1.2);
      if (far < 0.2 * is.size * at.metre + near && far < (best?.far ?? Infinity))
        best = { who, far };
    }
    return best?.who;
  }
  live(dt: number) {
    const person = this.host.person!;
    const who = { at: person.at, using: person.using, walking: person.walking };
    const night = this.host.seen.hour === "night";
    if (this.dot) this.dot.t += dt;
    const both = this.animals.has("cat") && this.animals.has("dog");
    for (const { who: one, is } of this.about()) {
      // The cat has it. The dog comes at it from beside.
      const dot = this.dot && both && one === "dog" ? this.dot.side : this.dot;
      is.update(dt, { home: this.host.home, who, night, dot: is.stray ? null : dot });
    }
    this.apart([person.at, ...this.host.feet], dt);
    if (this.feedingAt && (this.feedingAt.t -= dt) <= 0) {
      this.animals.get("cat")?.eatAt(this.host.home, this.feedingAt.item);
      this.feedingAt = null;
    }
    // Leave the current line and the bedtime bubble clear.
    if (
      this.knock !== null &&
      !this.host.seen.playing &&
      !this.host.seen.dark &&
      person.doing?.use !== "sleep" &&
      (this.knock -= dt) <= 0 &&
      this.cat
    ) {
      this.knock = null;
      this.scratchAtDoor();
    }
  }
  draw(live: Live, now = 0) {
    let mark = 16;
    for (const { is } of this.about()) mark = is.draw(live, mark);
    const { dot } = this;
    if (!dot) return;
    const [x, y] = [
      dot.x + Math.sin(now / 210) * 0.035 + Math.sin(now / 87) * 0.012,
      dot.y + Math.cos(now / 260) * 0.035,
    ];
    live.spot([x, y, 0.02], 0.13, [0.7, 0.03, 0.05, 0.4], true);
    live.spot([x, y, 0.025], 0.035, [1, 0.5, 0.5, 1], true);
  }
  /** Round each other, and round whoever is standing there, and never through them. */
  private apart(who: readonly Spot[], dt: number) {
    const down = this.about().filter(({ is }) => is.at.z < 0.02);
    const g = groundOfHome(this.host.home);
    const nudge = (is: Animal, from: Spot, room: number) => {
      const by = { x: is.at.x - from.x, y: is.at.y - from.y };
      const far = Math.hypot(by.x, by.y);
      if (far >= room || far < 0.001) return;
      // A bit to one side as well, or two of them nose to nose stay there.
      const k = ((room - far) * Math.min(1, dt * 7)) / far;
      const to = { x: is.at.x + (by.x - by.y * 0.5) * k, y: is.at.y + (by.y + by.x * 0.5) * k };
      if (openAt(g, to)) Object.assign(is.at, to);
    };
    for (const { is } of down) {
      for (const p of who) nudge(is, p, 0.27);
      for (const { is: other } of down) if (other !== is) nudge(is, other.at, 0.46);
    }
  }
  /** Somewhere else on the floor, not too far off. */
  private throwDot(from: Spot, far: number) {
    const g = groundOfHome(this.host.home);
    let at: Spot = { x: from.x, y: from.y };
    for (let i = 0; i < 24; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = far * (0.6 + Math.random() * 0.5);
      const p = { x: from.x + Math.cos(a) * r, y: from.y + Math.sin(a) * r };
      if (openAt(g, p)) {
        at = p;
        break;
      }
    }
    // Somewhere beside it that the other of two can come down on.
    const way = Math.atan2(at.y - from.y, at.x - from.x);
    const side = [0.5, -0.5, 0.35, -0.35, 0.8]
      .map((k) => way + Math.PI * k)
      .map((a) => ({ x: at.x + Math.cos(a) * 0.55, y: at.y + Math.sin(a) * 0.55 }))
      .find((p) => openAt(g, p));
    this.dot = { ...at, t: 0, side: side ?? at };
  }
  /** Go over and make a fuss of it. */
  fussOver(kind: PetKind) {
    const { person } = this.host;
    const is = this.animals.get(kind);
    if (!person || !is) return;
    this.host.set({ pet: null, picked: null });
    const stood = { x: is.at.x, y: is.at.y };
    // It is already on them.
    if (person.using && person.using.use !== "fuss" && is.at.z > 0.2) {
      const { at } = person.using;
      if (Math.hypot(at.x - stood.x, at.y - stood.y) < 0.6) return this.petted(kind);
    }
    is.hold(person.at);
    const way = is.at.z > 0.02 ? this.beside(person.at, is.at) : this.shortOf(person.at, stood);
    const stand = way?.at(-1);
    if (!way || !stand || Math.hypot(stand.x - stood.x, stand.y - stood.y) > 1.3) {
      is.letGo();
      this.host.noise("no");
      return this.host.tell(`You can't get to ${is.pet.name}.`, true);
    }
    const to = { x: stood.x - stand.x, y: stood.y - stand.y };
    const long = Math.hypot(to.x, to.y) || 1;
    this.host.busyNow();
    person.use({
      item: WHO[kind],
      use: "fuss",
      stand,
      way,
      at: { ...stand, z: is.at.z },
      face: { x: to.x / long, y: to.y / long },
    });
  }
  /** How somebody else would go over and make a fuss of whoever is about, if they can. */
  petFor(from: Spot, only?: PetKind): { kind: PetKind; doing: Doing } | null {
    for (const kind of ["cat", "dog"] as const) {
      if (only && kind !== only) continue;
      const is = this.animals.get(kind);
      if (!is || is.at.z > 0.02 || is.pet.sulk) continue;
      const way = this.shortOf(from, is.at);
      const stand = way?.at(-1);
      if (!way || !stand) continue;
      const to = { x: is.at.x - stand.x, y: is.at.y - stand.y };
      const long = Math.hypot(to.x, to.y);
      if (long > 1.3 || long < 0.05) continue;
      is.hold(from);
      const face = { x: to.x / long, y: to.y / long };
      const at = { ...stand, z: 0 };
      return { kind, doing: { item: WHO[kind], use: "fuss", stand, way, at, face } };
    }
    return null;
  }
  /** Somebody else has made one. It is nice, and it is not the same. */
  release(kind: PetKind) {
    this.animals.get(kind)?.letGo();
  }
  fussedBy(kind: PetKind) {
    this.animals.get(kind)?.fussed(4.2, false);
  }
  private beside(from: Spot, at: Spot & { z: number }): Spot[] | null {
    const on = this.host.home.items.find(
      (it) => goodOf(it.good)!.on === "floor" && holds(itemBox(it), at),
    );
    return on ? wayUpTo(this.host.home, from, { item: on.id, at }) : this.shortOf(from, at);
  }
  /** Near enough to put a hand down to it. */
  private shortOf(from: Spot, to: Spot): Spot[] | null {
    const way = wayTo(this.host.home, from, to);
    if (!way) return null;
    let left = 0.5;
    while (way.length > 1) {
      const [a, b] = [way.at(-2)!, way.at(-1)!];
      const long = Math.hypot(b.x - a.x, b.y - a.y);
      if (long > left) {
        const k = (long - left) / long;
        way[way.length - 1] = { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k };
        break;
      }
      left -= long;
      way.pop();
    }
    return way;
  }
  reached({ item }: Doing) {
    const who = whoIs(item);
    if (who === "cat" || who === "dog") this.petted(who);
  }
  private petted(kind: PetKind) {
    const is = this.animals.get(kind);
    if (!is) return;
    const was = is.pet.sulk;
    const pet = this.kind(kind, "fuss");
    is.fussed(4.2, was > 1);
    if (was > 1) this.host.say(LINES.pets.sulk);
    else if (was === 1) {
      this.host.say(LINES.pets.forgiven);
      this.host.tell(`${pet!.name} has decided to forgive you.`);
    } else if (Math.random() < 0.7) this.host.say(LINES.use.fuss);
  }
  /** Something on the other side of the door. */
  private scratchAtDoor() {
    const { kept, day, seed } = this.house;
    if (this.animals.has("stray") || !strayHere(kept, day)) return;
    const is = this.animal(newPet("cat", "", strayOf(seed), day), onTheMat(this.host.home));
    is.stray = true;
    this.animals.set("stray", is);
    this.host.set({ stray: is.pet.coat });
    this.host.noise("scratch");
    // The scratch and the persistent door button still announce the cat.
    // Leave the speaker's face and the player's half of the reply clear.
    if (this.host.guests.inConversation) return;
    this.host.tell("There's a cat at your door. It has come in to look at you.");
    this.host.say(LINES.pets.stray);
  }
  takeIn(name: string) {
    const is = this.animals.get("stray");
    if (!is) return;
    const { day, seed, kept } = this.house;
    const pet = newPet("cat", nameKept("cat", name, seed), is.pet.coat, day);
    is.pet = pet;
    is.stray = false;
    this.animals.delete("stray");
    this.animals.set("cat", is);
    is.fussed(2.6, false);
    this.keepPets(withPet(kept, pet));
    this.host.set({ stray: null, pet: null });
    this.together();
    this.host.noise("rank");
    this.host.say(LINES.pets.taken);
    this.host.tell(`${pet.name} lives here now.`);
  }
  sendOff() {
    const is = this.animals.get("stray");
    if (!is) return;
    this.host.set({ pet: null, stray: null });
    this.keepPets(sentAway(this.house.kept, this.house.day));
    const { door } = planOf(this.host.home.plan);
    is.leave(this.host.home, { x: door.at + door.wide / 2, y: 0.12 }, () =>
      this.animals.delete("stray"),
    );
    this.host.tell("Off it goes. It may be back.");
  }
  rename(kind: PetKind, name: string) {
    const pet = this.change(kind, (p) => {
      const next = nameKept(kind, name, this.house.seed);
      return next === p.name ? p : { ...p, name: next };
    });
    if (pet) this.host.tell(`${pet.name} it is.`);
  }
  collar(kind: PetKind, collar: number | null) {
    this.host.noise("switch");
    this.change(kind, (p) => ({ ...p, collar }));
  }
  /** On the test page, where nobody else is counting: a day goes by. */
  passed: (day: number) => void = () => {};
  dayPasses() {
    const day = this.house.day + 1;
    this.passed(day);
    this.today(day);
  }
}
