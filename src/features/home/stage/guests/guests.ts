/** Whoever has come round: in by the door, about the room, and off home again. The stage asks it;
 * who may come and what makes a good evening are the engine's (`engine/homeRoom/guests.ts`).
 *
 * They never do anything to the room but switch on what they are using. */
import {
  belongings,
  finishRoutine,
  periodAt,
  routineAt,
  traditions,
  bringsToday,
  cameIn,
  cannotCome,
  doingOf,
  enjoyed,
  friendly,
  given,
  goodOf,
  groundOfHome,
  isGood,
  knocked,
  lookAt,
  onTheMat,
  openAt,
  planOf,
  seats,
  standingOf,
  withHousehold,
  offers,
  welcome,
  seeOut,
  leaveTable,
  rememberEvening,
  resumeStep,
  seatedNow,
  GUESTS_MOST,
  type Cue,
  type Table,
  type Occasion,
  type HomeSequence,
  type Companion,
  sitTogether,
  type Shared,
  takeKeyBack,
  type Offer,
  upTo,
  wayTo,
  wentHome,
  whoKnocks,
  wouldLike,
  type Caller,
  type Doing,
  type Enjoyed,
  type Guest,
  type HomeRoom,
  type Item,
  type KeptGuests,
  type Spot,
  type Use,
  type When,
} from "@/engine/homeRoom";
import {
  ALL_YOURS,
  BED,
  BOXES,
  BYE,
  CHATS,
  HELLO,
  HELLO_ALL,
  JOINS,
  KNOCKS,
  LIKED,
  MESS,
  NO_SEAT,
  PET,
  PLACE,
  shortName,
  TOGETHER,
  TROPHY,
} from "../../guestWords";
import { unavailableDuring, type HomeAction } from "../../homeActivity";
import { handedOver, routineWords } from "../../routineWords";
import { onTheirOwn, type SoloRoutine } from "./routine";
import { available, type AtHome } from "../../eveningChoices";
import { Ensemble, continuesAtTable } from "./ensemble";
import { exchange, noticesPicture } from "./exchanges";
import { Voices } from "./voices";
import { Performance } from "./perform";
import { enjoys, planAtHome, type Motion } from "./plan";
import type { Live } from "../painter";
import { Person, type Dweller } from "../person";
import { drawMug } from "../models/cup";
import { drawPersonal } from "../models/personal";
import { possessions } from "./things";
import type { Company, Host } from "../pets/company";
import { alreadyHome, sceneSpot, type Conversation, type SceneGuest } from "./scene";

/** Somebody who might come round, and what they look like. */
export type Friend = Caller & { dweller: Dweller; face: string | null };
export type Visiting = {
  kept: KeptGuests;
  friends: readonly Friend[];
  scene?: Conversation | undefined;
  /** A typed reply already saved by Life. Never write it again on playback. */
  answered?: { seq: number; kept: KeptGuests; passed: boolean } | undefined;
  routines?: boolean;
  address?: string;
  occasions?: readonly Occasion[];
  when: When;
  /** Whether anybody would turn up unasked: not in the middle of something. */
  open: boolean;
};
export const NOBODY: Visiting = {
  kept: { v: 1, here: [], people: {} },
  friends: [],
  when: { day: 1, minute: 0, visit: 0, seed: "" },
  open: false,
};
/** Who is there, for the page. */
export type AtHand = {
  key: string;
  name: string;
  short: string;
  /** What they are saying. */
  said: string | null;
  /** On their way out. */
  going: boolean;
};
/** Below the pets, which are below anything a room numbers. */
export const GUEST = -20;
const TALK = -30;
export const isGuest = (id: number) => id <= GUEST && id > TALK;

/** What they would do of their own accord. */
const THEIRS: ReadonlySet<Use> = new Set<Use>([
  "sit",
  "watch",
  "dance",
  "drink",
  "eat",
  "game",
  "play",
  "keys",
  "fortune",
  "look",
]);
/** How long they keep at something that has no end of its own. */
const LONG: Partial<Record<Use, number>> = {
  sit: 24,
  watch: 30,
  dance: 13,
  game: 16,
  keys: 18,
  play: 16,
};
/** How long somebody stays without a word said to them, in seconds. */
const PATIENCE = 420;
const one = <T>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)]!;
const apart = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.y - b.y);

type InRoom = {
  slot: number;
  /** Drawn, and in the room. */
  ready: boolean;
  friend: Friend;
  person: Person;
  saying: number;
};
type Round = InRoom & {
  /** In the doorway, about the place, or off. */
  phase: "in" | "here" | "out";
  /** Seconds till they think of something else. */
  next: number;
  /** And how long they mean to stand there, once they are. */
  long: number;
  /** Seconds since anybody took any notice of them. */
  quiet: number;
  /** Said already. */
  told: Set<string>;
  /** What to say on getting there, and what it counts as. */
  then: { words: string | null; what?: Enjoyed; pet?: "cat" | "dog" } | null;
  /** What the player has started on, for them to come and join in with. */
  join: Doing | null;
  chatted: number;
};
type Chat = { with: Round; lines: readonly string[]; at: number; t: number; mine: boolean };

export class Guests {
  seatedOn(id: number) {
    for (const r of this.everyone) {
      const using = r.person.using;
      if (using?.use === "sit" && using.item === id) return true;
    }
    return false;
  }
  private readonly round = new Map<string, Round>();
  // These people can be pointed at and spoken to, but cannot receive or
  // grant any of the effects of a saved visit.
  private readonly scene = new Map<string, InRoom & SceneGuest & { stand: Spot }>();
  private readonly sceneBodies = new Map<number, Person>();
  private get everyone(): InRoom[] {
    return [...this.round.values(), ...this.scene.values()];
  }
  private readonly voices = new Voices();
  get inConversation() {
    return this.scene.size > 0 || !!this.routine?.invite;
  }
  resumeAt(home: HomeRoom) {
    const { scene, kept } = this.house;
    return scene || kept.here.length
      ? alreadyHome(home, !!scene?.people.some((p) => p.by === "door"))
      : null;
  }
  /** People come back, and a body is dear to make. */
  private readonly bodies = new Map<string, Person>();
  private chat: Chat | null = null;
  private knock = 0;
  private door: { friend: Friend; left: number } | null = null;
  private coming: { friend: Friend; t: number }[] = [];
  private opened = false;
  /** Where on the page each of them speaks from. */
  readonly bubbles = new Map<string, HTMLElement>();
  /** Something about them is worth keeping. */
  kept: (kept: KeptGuests) => void = () => {};
  /** Somebody has come in, or is having a good evening and thinks better of the player for it. */
  news: (what: "came" | "good" | "warmer", friend: Friend) => void = () => {};
  shared: (name: string, activity: Shared) => void = () => {};
  /** The player has walked up to somebody to talk. Without this they find something to say. */
  talking: ((friend: Friend) => void) | null = null;

  constructor(
    private readonly host: Host & {
      switchOn: (d: Doing) => void;
      readonly company: Company;
      readonly gl: WebGL2RenderingContext | null;
    },
    private house: Visiting,
    private readonly still: boolean,
  ) {}

  // --- who is there --------------------------------------------------------------------------
  /** Everybody who could be asked, with why not if they cannot. */
  get book(): readonly {
    friend: Friend;
    no: string | null;
    likes: KeptGuests["people"][string] | null;
  }[] {
    const { kept, friends, when } = this.house;
    return friendly(friends).map((friend) => ({
      friend,
      no: this.scene.has(friend.key)
        ? `${shortName(friend.name)} is here.`
        : this.coming.some((c) => c.friend.key === friend.key)
          ? `${shortName(friend.name)} is on the way.`
          : cannotCome(kept, { ...friend, name: shortName(friend.name) }, when),
      likes: kept.people[friend.key] ?? null,
    }));
  }
  /** Somebody who is here, as they are getting on. */
  about(key: string): {
    friend: Friend;
    guest: Guest | null;
    known: KeptGuests["people"][string] | null;
    scene?: SceneGuest;
  } | null {
    const scene = this.scene.get(key);
    if (scene) return { friend: scene.friend, guest: null, known: null, scene };
    const friend = this.round.get(key)?.friend;
    if (!friend) return null;
    const { kept } = this.house;
    return {
      friend,
      guest: kept.here.find((g) => g.key === key) ?? null,
      known: kept.people[key] ?? null,
    };
  }
  get atDoor() {
    return this.door?.friend ?? null;
  }
  get spare() {
    return this.house.kept.spare;
  }
  offers(key: string) {
    const r = this.round.get(key);
    return r && r.phase !== "out" ? offers(this.house.kept, r.friend, this.house.when) : [];
  }
  offer(key: string, what: Offer) {
    const r = this.round.get(key);
    if (this.host.seen.locked || !r || !this.offers(key).includes(what)) return;
    this.keep(welcome(this.house.kept, r.friend, this.house.when, what));
    this.host.set({ guest: null });
    r.quiet = 0;
    this.speak(
      r,
      {
        stay: "I'll take the early coffee shift.",
        key: "I'll still knock sometimes.",
        move: "Our place. I like how that sounds.",
      }[what],
    );
  }
  takeBack(key: string) {
    if (this.host.seen.locked || this.spare?.key !== key) return;
    const name = shortName(this.spare.name);
    this.keep(takeKeyBack(this.house.kept, key));
    this.goodnight(key);
    this.host.tell(`You have ${name}’s key back.`);
  }
  /** Where everybody else is, and is about to be. */
  taken(but?: Round): Spot[] {
    const all = [...this.round.values()].filter((r) => r !== but).flatMap((r) => r.person.holds);
    for (const r of this.scene.values()) all.push(...(r.ready ? r.person.holds : [r.stand]));
    if (this.performance && this.performance.partner !== but?.person)
      all.push(...this.performance.reserved);
    return but && this.host.person ? [...all, ...this.host.person.holds] : all;
  }
  /** Keep both people in a close view during a conversation. */
  get talkingWith() {
    const company = this.group?.party;
    if (company?.length) return company[0]!.tall;
    if (this.performance?.partner) return this.performance.partner.tall;
    if (this.chat) return this.chat.with.person.tall;
    if (!this.host.person?.doing)
      return [...this.scene.values()].find((r) => r.speaking && r.ready)?.person.tall;
    return undefined;
  }
  /** Where they are standing, for whoever has to go round them. */
  get feet(): Spot[] {
    return this.everyone.filter((r) => r.ready).map((r) => r.person.tall.at);
  }
  hides(home: HomeRoom) {
    return [...this.round.values()].flatMap((r) => r.person.hides(home));
  }
  /** The clock has moved, or somebody has changed their mind about the player. */
  now(by: Partial<Omit<Visiting, "kept">>) {
    const was = this.house.when;
    const prior = this.house.scene;
    const answer = by.answered?.seq !== this.house.answered?.seq ? by.answered : undefined;
    this.house = { ...this.house, ...by, ...(answer && { kept: answer.kept }) };
    if (!this.opened) return;
    for (const r of this.round.values()) {
      const friend = this.house.friends.find((f) => f.key === r.friend.key);
      if (friend) r.friend = friend;
    }
    const { when, scene } = this.house;
    this.household();
    const moment = this.routine;
    if (moment) {
      if (answer?.passed) this.finishAlone(false);
      else if (
        scene?.action?.with !== moment.key &&
        (by.routines === false ||
          moment.day !== when.day ||
          moment.from !== periodAt(when.minute).from)
      )
        this.stopRoutine();
    }
    // A caller can pick up or a visitor can arrive without another line
    // of narration. Don't replay gestures on every keystroke in a draft.
    if (
      prior?.seq !== scene?.seq ||
      when.day !== was.day ||
      prior?.people.length !== scene?.people.length ||
      prior?.people.some((p, i) => p.friend.key !== scene?.people[i]?.friend.key)
    )
      this.placeScene();
    if (scene && scene.seq !== prior?.seq) this.heard(scene);
    if (this.group?.settled && (when.visit !== was.visit || when.day !== was.day || !this.table))
      this.interrupt();
    if (when.day !== was.day || when.minute !== was.minute) this.listen(6);
  }
  private heard(scene: Conversation) {
    const quotes = scene.action?.reply
      ? undefined
      : (scene.lines ?? (scene.reply ? [scene.reply] : undefined));
    this.voices.answer(scene.seq, quotes);
  }
  private keep(kept: KeptGuests) {
    if (kept === this.house.kept) return;
    this.house = { ...this.house, kept };
    this.kept(kept);
    this.host.set({});
  }
  /** The room is up: whoever was here still is, and somebody may have had the same idea. */
  open() {
    this.opened = true;
    this.household();
    this.placeScene(true);
    if (this.house.scene) this.heard(this.house.scene);
    this.listen(15);
  }
  private household() {
    const { kept, when, friends } = this.house;
    const next = withHousehold(kept, when, friends);
    this.keep(next);
    for (const r of this.round.values())
      if (!next.here.some((g) => g.key === r.friend.key)) this.off(r, true);
    for (const { key } of next.here) {
      if (this.round.has(key)) continue;
      const friend = friends.find((f) => f.key === key);
      if (friend) void this.enter(friend, true);
    }
  }
  /** Keep an actor through successive turns, including someone who has
   * finished speaking. A new guest can reuse one of four vacant slots. */
  private placeScene(opening = false) {
    const { home, gl, person } = this.host;
    if (!gl || !person) return;
    const next =
      this.house.scene?.people.filter(
        ({ friend }) =>
          !this.round.has(friend.key) &&
          this.door?.friend.key !== friend.key &&
          !this.coming.some((c) => c.friend.key === friend.key),
      ) ?? [];
    for (const [key, r] of this.scene) {
      if (next.some((p) => p.friend.key === key)) continue;
      if (this.engaged(r.person) && !this.group?.excuse(r.person, this.table)) this.interrupt();
      r.person.clear();
      this.scene.delete(key);
      if (this.host.seen.guest === key) this.host.set({ guest: null });
    }
    if (next.length) this.knock = 0;
    for (const p of next) {
      const key = p.friend.key;
      const old = this.scene.get(key);
      if (old) {
        let destination: Spot | undefined;
        if (old.by !== p.by && p.by !== "room") {
          const spot = sceneSpot(home, p.by, person.at, [person.at, ...this.taken()]);
          if (spot) destination = old.stand = spot;
        }
        Object.assign(old, p);
        if (old.ready && !this.engaged(old.person))
          this.face(old, 0, p.speaking ? "talk" : "listen", destination);
        continue;
      }
      const coming = this.house.scene?.sequence?.cast.some((g) => g.key === key && g.door);
      const stand = sceneSpot(home, coming ? "door" : p.by, person.at, [
        person.at,
        ...this.taken(),
      ]);
      const slot = [4, 5, 6, 7].find((slot) => !this.everyone.some((r) => r.slot === slot));
      if (!stand || slot === undefined) continue;
      const body = this.sceneBodies.get(slot) ?? new Person(gl, this.still);
      this.sceneBodies.set(slot, body);
      const r = { ...p, stand, slot, person: body, ready: false, saying: 0 };
      this.scene.set(key, r);
      void body
        .become(p.friend.dweller, stand)
        .then((ready) => {
          if (!ready || this.host.closed || this.scene.get(key) !== r) return;
          r.ready = true;
          r.person.faceNow(person.at);
          if (!this.rejoining || !this.table?.people.some((p) => p.key === key))
            this.face(r, 0, r.speaking ? "talk" : "listen", r.stand);
          this.show();
        })
        .catch(() => {
          if (this.scene.get(key) === r) this.scene.delete(key);
        });
    }
    const focus = next.find((p) => p.speaking) ?? next[0];
    const target = focus && this.scene.get(focus.friend.key)?.stand;
    if (target && !person.doing && !person.walking) {
      if (opening) person.faceNow(target);
      else person.goTo(home, person.at, Math.atan2(target.y - person.at.y, target.x - person.at.x));
    }
    this.show();
  }
  close() {
    for (const r of this.everyone) r.person.dispose();
    this.scene.clear();
  }
  private listen(after: number) {
    const { kept, friends, when, open } = this.house;
    if (!open || this.door || this.coming.length || this.round.size) return;
    if (whoKnocks(kept, friends, when)) this.knock = after;
  }
  private someoneKnocks() {
    const { kept, friends, when, open } = this.house;
    const friend = open && !this.round.size ? whoKnocks(kept, friends, when) : null;
    if (!friend) return;
    // The stray has the door.
    if (this.host.seen.stray !== null) return void (this.knock = 20);
    this.keep(knocked(kept, when.day));
    this.door = { friend, left: 90 };
    this.host.noise("knock");
    this.host.say(KNOCKS);
    this.host.tell(`${shortName(friend.name)} is at the door.`);
    this.host.set({ guest: "door", pet: null, picked: null });
    this.show();
  }
  letIn() {
    const friend = this.door?.friend;
    if (!friend) return;
    this.door = null;
    this.host.set({ guest: null });
    this.arrive(friend);
  }
  notTonight() {
    const friend = this.door?.friend;
    if (!friend) return;
    this.door = null;
    this.host.set({ guest: null });
    this.show();
    this.host.tell(`${shortName(friend.name)} says it can wait.`);
  }
  /** Over the phone. Hands back why not, or null if they are on their way. */
  ask(key: string): string | null {
    const entry = this.book.find((b) => b.friend.key === key);
    if (!entry) return "They wouldn't come.";
    if (this.door?.friend.key === key) {
      this.letIn();
      return null;
    }
    if (entry.no) return entry.no;
    this.coming.push({ friend: entry.friend, t: 3.5 });
    this.host.tell(`${shortName(entry.friend.name)} is on the way over.`);
    return null;
  }
  /** Here already, because the player has just said so and somebody has to be told. */
  comeNow(key: string): boolean {
    const no = this.ask(key);
    if (no !== null) {
      this.host.tell(no);
      return false;
    }
    const i = this.coming.findIndex((c) => c.friend.key === key);
    if (i >= 0) this.arrive(this.coming.splice(i, 1)[0]!.friend);
    return true;
  }
  private arrive(friend: Friend) {
    const { kept, when } = this.house;
    const gift = bringsToday(kept, friend);
    this.keep(cameIn(kept, friend, when));
    void this.enter(friend, false);
    this.news("came", friend);
    if (gift) {
      this.host.become(given(this.host.home, gift, friend.name), false);
      window.setTimeout(() => {
        if (!this.host.closed)
          this.host.tell(
            `${shortName(friend.name)} brought you something. It's in a box by the door.`,
          );
      }, 5200);
    }
  }
  private async enter(friend: Friend, already: boolean) {
    const { gl } = this.host;
    if (!gl || this.round.has(friend.key)) return;
    const person = this.bodies.get(friend.key) ?? new Person(gl, this.still);
    this.bodies.set(friend.key, person);
    const used = new Set([...this.round.values()].map((r) => r.slot));
    const r: Round = {
      slot: [0, 1, 2, 3].find((n) => !used.has(n))!,
      ready: false,
      friend,
      person,
      phase: already ? "here" : "in",
      next: already ? 2 + Math.random() * 4 : 0.2,
      long: 0,
      saying: 0,
      quiet: 0,
      told: new Set(),
      then: null,
      join: null,
      chatted: 0,
    };
    this.round.set(friend.key, r);
    const { door, width, depth } = planOf(this.host.home.plan);
    const mat = { x: door.at + door.wide / 2, y: 0.45 };
    person.footstep = () => this.host.noise("step", 0.45);
    person.hear = (what, hard = 1) => this.host.noise(what, hard * 0.7);
    person.arrived = (d) => this.reached(r, d);
    person.done = () => {
      r.next = 1 + Math.random() * 2.5;
    };
    if (!already) this.host.noise("door");
    try {
      person.clear();
      await person.become(friend.dweller, already ? this.somewhere(width, depth) : mat);
    } catch {
      // No picture of them to be had. They are not made to wait outside for one.
      this.round.delete(friend.key);
      return;
    }
    if (this.host.closed || this.round.get(friend.key) !== r) return;
    r.ready = true;
    if (
      already &&
      this.spare?.lives &&
      this.spare.key === friend.key &&
      !this.beginRoutine(r, true)
    )
      this.settleIn(r);
    if (!already) {
      const by = this.host.person;
      const way = by && this.beside(mat, by.at, this.taken(r));
      person.goTo(this.host.home, way ? way.stand : { x: width / 2, y: depth / 2 });
    }
    this.show();
  }
  private somewhere(width: number, depth: number): Spot {
    const g = groundOfHome(this.host.home);
    for (let i = 0; i < 40; i++) {
      const p = { x: 0.6 + Math.random() * (width - 1.2), y: 0.6 + Math.random() * (depth - 1.2) };
      if (openAt(g, p) && this.taken().every((t) => apart(t, p) > 0.8)) return p;
    }
    return onTheMat(this.host.home);
  }
  /** What the page needs to know, and nothing it does not. */
  private show() {
    const guests = this.everyone
      .filter((r) => r.ready)
      .map((r): AtHand => ({
        key: r.friend.key,
        name: r.friend.name,
        short: shortName(r.friend.name),
        said: this.host.seen.guests.find((g) => g.key === r.friend.key)?.said ?? null,
        going: this.round.get(r.friend.key)?.phase === "out",
      }));
    this.host.set({ guests, door: this.door ? shortName(this.door.friend.name) : null });
  }
  private speak(r: InRoom, words: string | readonly string[] | null | undefined) {
    const line = typeof words === "string" ? words : words?.length ? one(words) : null;
    if (!line) return;
    // An arriving guest can still have their greeting on screen when
    // someone starts a toast. Keep a single, legible speaker.
    for (const other of this.everyone) if (other !== r) other.saying = 0;
    r.saying = 2.4 + line.length * 0.042;
    this.host.set({
      guests: this.host.seen.guests.map((g) =>
        g.key === r.friend.key ? { ...g, said: line } : g.said ? { ...g, said: null } : g,
      ),
    });
  }
  private readonly spoken = new Set<string>();
  /** Nobody says what has just been said, themselves or anybody else, while there is another. */
  private oneOf(words: readonly string[]) {
    const left = words.filter((w) => !this.spoken.has(w));
    if (!left.length) for (const w of words) this.spoken.delete(w);
    const line = one(left.length ? left : words);
    this.spoken.add(line);
    return line;
  }
  private liked(r: Round, what: Enjoyed) {
    const { kept, good, warmer } = enjoyed(
      this.house.kept,
      r.friend.key,
      what,
      this.house.when.day,
    );
    this.keep(kept);
    if (!good) return;
    this.host.noise("rank");
    this.host.tell(`${shortName(r.friend.name)} is having a great time.`);
    this.news(warmer ? "warmer" : "good", r.friend);
  }

  // A resident can be busy before the player walks in. A visit or an
  // overnight stay alone never entitles somebody to the run of the place.
  private own: SoloRoutine | null = null;
  get routine() {
    return this.own?.moment;
  }
  get power() {
    return this.group?.power ?? this.performance?.power ?? this.own?.power;
  }
  get personalItems() {
    return belongings(this.house.kept, this.house.when.day);
  }
  get usual() {
    const key = this.spare?.key;
    return key && this.spare?.lives ? traditions(this.house.kept.people[key]) : [];
  }
  private beginRoutine(r: Round, opening = false) {
    const { kept, when, scene, routines } = this.house;
    const { home, person, seen } = this.host;
    if (
      routines === false ||
      this.own ||
      !kept.spare?.lives ||
      kept.spare.key !== r.friend.key ||
      r.phase !== "here" ||
      !person ||
      seen.locked ||
      this.chat ||
      !this.canChat() ||
      ((scene?.action || scene?.sequence) && scene.seq !== this.played)
    )
      return false;
    const moment = routineAt(home, kept, when);
    if (!moment || (moment.item !== undefined && person.doing?.item === moment.item)) return false;
    const own = onTheirOwn(
      moment,
      home,
      r.person.at,
      person.at,
      this.taken(r),
      kept.people[moment.key]?.seat,
    );
    if (!own) return false;
    r.told.add("seat");
    r.join = r.then = null;
    r.quiet = 0;
    this.own = own;
    if (opening) r.person.already(own.move, home);
    else r.person.use(own.move);
    this.host.set({});
    return true;
  }
  private stopRoutine() {
    if (!this.own) return;
    const r = this.round.get(this.own.moment.key);
    this.own = null;
    if (r) {
      r.person.stop();
      r.next = 2;
      r.saying = 0.01;
    }
    this.host.set({});
  }
  private finishAlone(save = true) {
    const own = this.own;
    if (!own) return;
    const { moment } = own;
    const { key, kind } = moment;
    const { person, home } = this.host;
    const r = this.round.get(key);
    this.own = null;
    if (save) this.keep(finishRoutine(this.house.kept, key, this.house.when));
    if (!r || !person) return;
    r.saying = 0.01;
    r.next = 8;
    // They go ahead with their own cup even if nobody wants the other.
    if (kind === "coffee" || kind === "dinner") {
      const end = onTheirOwn(
        moment,
        home,
        r.person.at,
        person.at,
        this.taken(r),
        this.house.kept.people[key]?.seat,
        true,
      );
      if (end) r.person.use(end.move);
      else r.person.stop();
    } else if (!moment.invite || own.power !== undefined) r.person.stop();
    this.host.set({});
  }
  private theirTurn(r: Round, dt: number) {
    const own = this.own;
    if (!own || own.moment.key !== r.friend.key) return false;
    const { seen } = this.host;
    // Sending with Enter leaves the empty field focused. Only pause while
    // somebody is actually writing a reply.
    const input = document.activeElement;
    if (!r.person.doing) {
      this.stopRoutine();
      return false;
    }
    if (
      r.person.using?.part !== own.move.part ||
      !this.canChat() ||
      seen.locked ||
      seen.guest ||
      this.chat ||
      (input?.matches("textarea, input") && "value" in input && input.value)
    )
      return true;
    own.elapsed += dt;
    if (!own.offered && own.elapsed > 0.9 && r.saying <= 0) {
      own.offered = true;
      this.speak(r, routineWords(own.moment).line);
    }
    if (own.elapsed > (own.moment.invite ? 42 : 22)) this.finishAlone();
    return true;
  }
  joinRoutine(key: string) {
    const moment = this.routine;
    return (
      !!moment?.invite &&
      moment.key === key &&
      this.perform({ activity: moment.invite, with: key, hosted: true }, true)
    );
  }
  passRoutine(key: string) {
    if (this.host.seen.locked || !this.routine?.invite || this.routine.key !== key) return;
    this.finishAlone();
    this.host.set({ guest: null });
    const r = this.round.get(key);
    if (r) this.speak(r, "Sure. Another time.");
  }
  usingTogether(id: number, use: Use) {
    const own = this.own;
    if (!own?.moment.invite) return false;
    const selected =
      (use === "watch" && own.moment.kind === "watch" && own.moment.item === id) ||
      ((use === "sit" || use === "dance") && own.move.item === id && own.move.use === use);
    return selected && this.joinRoutine(own.moment.key);
  }
  private performance: Performance | null = null;
  private played: number | undefined;
  private group: Ensemble | null = null;
  private rejoining = true;
  private changing = false;
  private variant = 0;
  private get address() {
    return this.house.address ?? this.host.home.plan;
  }
  get paused() {
    return this.group?.paused ?? false;
  }
  lit(home: HomeRoom) {
    return this.group?.lit(home) ?? home;
  }
  private engaged(person: Person) {
    return this.group?.has(person) || this.performance?.partner === person;
  }
  get table(): Table | undefined {
    const { kept, when } = this.house;
    const table = seatedNow(kept, when, this.address);
    if (!table) return;
    const people = table.people.filter(
      (p) =>
        p.visitor ||
        this.house.scene?.people.some((r) => r.friend.key === p.key && r.by !== "door"),
    );
    return people.length ? { ...table, people } : undefined;
  }
  get company(): AtHome {
    const { home, seen } = this.host;
    return {
      room: home,
      table: this.table,
      routine: this.routine,
      occasions: this.house.occasions ?? ["friends"],
      pets: seen.pets,
      people: this.everyone
        .filter((r) => r.ready && this.round.get(r.friend.key)?.phase !== "out")
        .map(({ friend }) => {
          const { key, name, disposition, trusted } = friend;
          return {
            key,
            name,
            disposition,
            ...(trusted && { trusted }),
            ...(this.round.has(key) && { visitor: true as const }),
            ...(this.scene.get(key)?.by === "door" && { door: true as const }),
          };
        }),
    };
  }
  picture: (
    people: Companion[],
    day: number,
    minute: number,
    occasion?: Occasion,
    source?: number,
  ) => void = () => {};
  get privateMoment() {
    const busy = [this.host.person, ...this.everyone.map((r) => r.person)];
    return (
      this.routine?.kind === "shower" ||
      busy.some((p) => p?.doing?.use === "shower" || p?.doing?.use === "soak")
    );
  }
  get gathering() {
    return this.group?.gathering ?? this.performance?.gathering ?? false;
  }
  get groupShot() {
    return this.group?.current;
  }
  get companyInView() {
    return this.group?.party.map((p) => p.tall) ?? [];
  }
  /** A deliberate choice from the room. Suspended or private actions can
   * never be interrupted by another person's invitation. */
  private toast: { cue: Cue; left: number } | null = null;
  get occasion() {
    return this.toast?.cue.occasion;
  }
  get leftOut() {
    return this.house.kept.evening?.address === this.address
      ? this.house.kept.evening.left
      : undefined;
  }
  cancelToast() {
    this.toast = null;
    this.host.set({});
  }
  celebrate(keys: string[], occasion: Occasion) {
    const { seen } = this.host;
    const context = this.company;
    if (
      !keys.length ||
      new Set(keys).size !== keys.length ||
      keys.length > GUESTS_MOST ||
      !context.occasions.includes(occasion) ||
      seen.locked ||
      seen.dark ||
      seen.mode !== "live" ||
      seen.doing === "sleep" ||
      this.toast
    )
      return false;
    const here = context.people;
    const away = keys.filter((k) => !here.some((p) => p.key === k));
    const together = { kind: "toast" as const, occasion, keys };
    if (!away.length) return this.together(together);
    if (
      this.house.kept.here.length + this.coming.length + away.length > GUESTS_MOST ||
      away.some((k) => !this.book.some((b) => b.friend.key === k && !b.no)) ||
      (!available({ ...together, keys: keys.filter((k) => !away.includes(k)) }, context) &&
        keys.length !== away.length)
    )
      return false;
    this.toast = { cue: together, left: 42 };
    for (const key of away) this.ask(key);
    this.host.tell(away.length === 1 ? "One more on the way." : "They’re on their way.");
    return true;
  }
  private raiseGlasses(dt: number) {
    const waiting = this.toast;
    if (!waiting || this.host.seen.locked || this.host.seen.mode !== "live") return;
    waiting.left -= dt;
    if (waiting.left <= 0) {
      this.cancelToast();
      this.host.tell("Still waiting on someone. Raise a glass when you’re ready.");
      return;
    }
    if (
      waiting.cue.keys.some((k) => {
        const r = this.round.get(k);
        return !this.scene.get(k)?.ready && (!r?.ready || r.phase !== "here");
      })
    )
      return;
    this.toast = null;
    if (!this.together(waiting.cue)) this.host.tell("Give everybody a moment to settle in.");
  }
  together(cue: Cue) {
    const context = this.company;
    if (
      cue.keys.length > GUESTS_MOST ||
      !available(cue, context) ||
      (cue.kind === "photo" && (this.gathering || this.privateMoment)) ||
      this.host.person?.doing?.use === "shower" ||
      this.host.person?.doing?.use === "soak"
    )
      return false;
    const cast = context.people
      .filter((p) => cue.keys.includes(p.key))
      .map(({ key, name, visitor }) => ({ key, name, ...(visitor && { visitor }) }));
    return this.play({ visit: this.house.when.visit, cast, steps: [cue] }, true);
  }
  private play(sequence: HomeSequence, manual = false, quiet = false) {
    const { seen, person } = this.host;
    if (
      !person ||
      seen.locked ||
      seen.dark ||
      seen.mode !== "live" ||
      (this.privateMoment && sequence.steps.some((s) => s.kind === "photo")) ||
      (!seen.playing && person.doing?.use === "sleep")
    )
      return false;
    const { kept, when } = this.house;
    const table = this.table;
    const continuing = continuesAtTable(sequence);
    const cast = [...sequence.cast];
    if (continuing && table)
      for (const p of table.people) if (!cast.some((g) => g.key === p.key)) cast.push(p);
    const actors = cast.flatMap((p) => {
      const r = this.round.get(p.key) ?? this.scene.get(p.key);
      if (!r?.ready || this.round.get(p.key)?.phase === "out") return [];
      if (
        p.key === this.routine?.key &&
        (this.routine.kind === "shower" || this.routine.kind === "doze")
      )
        return [];
      return [{ ...p, person: r.person, favourite: kept.people[p.key]?.seat }];
    });
    if (actors.length !== cast.length) return false;
    const preserve = [person, ...actors.map((a) => a.person)];
    this.changing = true;
    this.interrupt(false, preserve);
    this.host.busyNow();
    this.changing = false;
    this.chat = null;
    if (manual) {
      this.voices.clear();
      for (const r of this.everyone) if (r.saying > 0) r.saying = 0.01;
    }
    if (!quiet) this.host.set({ guest: null, picked: null, pet: null, bubble: null });
    for (const a of actors) {
      const r = this.round.get(a.key);
      if (this.routine?.key === a.key) this.own = null;
      if (!r) continue;
      r.phase = "here";
      r.join = r.then = null;
      r.quiet = r.long = 0;
      r.next = 5;
    }
    this.rejoining = false;
    const hooks = {
      others: (active: Person[]) =>
        this.everyone.filter((r) => r.ready && !active.includes(r.person)).map((r) => r.person),
      started: (cue: Cue, silent: boolean) => {
        if (silent) return;
        if (cue.kind === "welcome")
          for (const key of cue.keys) {
            const guest = this.scene.get(key);
            if (guest) guest.by = "room";
          }
        const members = cue.keys.flatMap((k) => actors.filter((a) => a.key === k));
        const lines = exchange(cue, members, this.variant++);
        if (lines.length) this.voices.smallTalk(lines);
        if (cue.kind === "pause" || cue.kind === "resume") {
          const to = actors[0]?.person;
          if (to && cue.kind === "pause") {
            person.react(to.tall.at, "talk", 3.7);
            to.react(person.tall.at, "listen", 3.7);
          }
        }
      },
      arrived: () => {
        if (!manual) return;
        const seats = new Map<string, number>();
        for (const a of actors)
          if (a.person.using?.use === "sit" && a.person.using.item >= 0)
            seats.set(a.key, a.person.using.item);
        this.keep(rememberEvening(this.house.kept, sequence, this.house.when, this.address, seats));
      },
      picture: () => {
        const { day, minute } = this.house.when;
        this.picture(cast, day, minute, this.table?.occasion, manual ? undefined : this.played);
      },
    };
    this.group = new Ensemble(this.host, actors, sequence, hooks, table, quiet);
    if (!this.group.active) {
      this.interrupt();
      return false;
    }
    return true;
  }
  interrupt(stopPlayer = true, preserve: Person[] = []) {
    const group = this.group;
    const playing = this.performance;
    this.group = this.performance = null;
    if (!this.changing && !stopPlayer) this.voices.clear();
    if (!this.changing && !stopPlayer && (group || playing || this.table)) {
      this.keep(leaveTable(this.house.kept));
      this.rejoining = false;
    }
    group?.end(stopPlayer, preserve);
    playing?.end(stopPlayer, preserve);
  }
  private fromLife() {
    const scene = this.house.scene;
    const { seen, person } = this.host;
    if (
      seen.locked ||
      seen.dark ||
      seen.mode !== "live" ||
      !person ||
      (!seen.playing && person.doing?.use === "sleep")
    )
      return;
    if (scene && (scene.action || scene.sequence) && scene.seq !== this.played) {
      const keys =
        scene.sequence?.cast.map((p) => p.key) ?? (scene.action?.with ? [scene.action.with] : []);
      if (keys.some((k) => !(this.scene.get(k) ?? this.round.get(k))?.ready)) return;
      if (
        scene.sequence &&
        continuesAtTable(scene.sequence) &&
        this.table?.people.some((p) => !(this.scene.get(p.key) ?? this.round.get(p.key))?.ready)
      )
        return;
      this.played = scene.seq;
      this.rejoining = false;
      scene.watched(scene.seq);
      if (scene.sequence) this.play(scene.sequence);
      else if (scene.action) {
        this.interrupt();
        this.perform(scene.action, false);
      }
      return;
    }
    if (!this.rejoining || this.performance || this.group) return;
    const table = this.table;
    if (!table || this.routine || person.doing || person.walking) {
      this.rejoining = false;
      return;
    }
    if (table.people.some((p) => !(this.scene.get(p.key) ?? this.round.get(p.key))?.ready)) return;
    this.rejoining = false;
    this.play({ visit: table.visit, cast: table.people, steps: [resumeStep(table)] }, false, true);
  }
  share(key: string, activity: Shared) {
    if (this.routine?.key === key && this.routine.invite === activity) return this.joinRoutine(key);
    return this.perform({ activity, with: key }, true);
  }
  private perform(action: HomeAction, manual: boolean) {
    const { home, person, seen, onPage } = this.host;
    if (
      !person ||
      seen.locked ||
      seen.dark ||
      seen.mode !== "live" ||
      (!seen.playing && person.doing?.use === "sleep")
    )
      return false;
    const key = action.with;
    const guest = key ? this.round.get(key) : undefined;
    const scene = key ? this.scene.get(key) : undefined;
    const actor = guest ?? scene;
    const current = this.own;
    if (unavailableDuring(current?.moment, action)) return false;
    if (key && (!actor?.ready || guest?.phase === "out" || scene?.by === "door")) return false;
    const taken = this.everyone
      .filter((r) => r !== actor && r.ready)
      .flatMap((r) => r.person.holds);
    const known = key ? this.house.kept.people[key] : undefined;
    const plan = planAtHome(
      home,
      action,
      person.at,
      actor?.person.at,
      taken,
      known?.seat,
      (a, b) => {
        const pa = onPage([a.x, a.y, 0]);
        const pb = onPage([b.x, b.y, 0]);
        return 4 * Math.max(0, 0.95 - Math.abs(pa.x - pb.x) / pa.metre);
      },
      current?.moment.key === key && action.hosted ? (actor?.person.using ?? undefined) : undefined,
    );
    if (!plan.length) {
      this.host.tell("There’s nowhere to do that here.", true);
      return false;
    }
    if (current && current.moment.key === key) this.own = null;
    this.changing = true;
    this.host.busyNow();
    this.changing = false;
    this.chat = null;
    this.host.set({ guest: null, picked: null, pet: null, bubble: null });
    if (guest) {
      guest.phase = "here";
      guest.join = guest.then = null;
      guest.long = guest.quiet = 0;
      guest.next = 4;
    }
    if (actor) actor.saying = 0.01;
    this.performance = new Performance(this.host, plan, action, actor?.person, (last) => {
      if (!actor || !last.guest) return;
      if (action.reply) this.speak(actor, action.reply);
      else if (manual && guest)
        this.speak(
          guest,
          action.hosted
            ? handedOver[action.activity as Shared]
            : this.oneOf(TOGETHER[enjoys[action.activity as Shared]] ?? TOGETHER.sit!),
        );
      // Remember seats for either kind of company. Only an invited
      // guest can earn a good evening, and playback never does either.
      if (!manual) return;
      const activity = action.activity as Shared;
      const { key, name } = actor.friend;
      this.keep(
        rememberEvening(
          this.house.kept,
          {
            visit: this.house.when.visit,
            cast: [{ key, name, ...(guest && { visitor: true }) }],
            steps: [{ kind: activity, keys: [key], ...(action.seat && { seat: action.seat }) }],
          },
          this.house.when,
          this.address,
          guest && last.guest.use === "sit" ? new Map([[key, last.guest.item]]) : undefined,
        ),
      );
      if (!guest) {
        if (!this.host.seen.locked) this.shared(name, activity);
        return;
      }
      this.liked(guest, activity === "talk" ? "talk" : `with:${enjoys[activity]}`);
    });
    return true;
  }

  // --- what they get up to -------------------------------------------------------------------
  live(dt: number) {
    if (!this.opened) return;
    this.fromLife();
    this.raiseGlasses(dt);
    for (const r of this.scene.values()) if (r.ready) r.person.update(dt * 1000, this.host.home);
    if (this.knock > 0 && this.canChat() && (this.knock -= dt) <= 0) this.someoneKnocks();
    if (this.door && (this.door.left -= dt) <= 0) {
      const { name } = this.door.friend;
      this.door = null;
      if (this.host.seen.guest === "door") this.host.set({ guest: null });
      this.host.tell(`${shortName(name)} has gone. Another time.`);
      this.show();
    }
    for (const c of this.coming) c.t -= dt;
    const here = this.coming.filter((c) => c.t <= 0);
    this.coming = this.coming.filter((c) => c.t > 0);
    for (const { friend } of here) {
      this.host.noise("knock");
      this.arrive(friend);
    }
    for (const r of this.round.values()) {
      r.person.update(dt * 1000, this.host.home);
      if (!this.engaged(r.person)) this.one(r, dt);
    }
    for (const r of this.everyone) {
      if (r.saying > 0 && (r.saying -= dt) <= 0)
        this.host.set({
          guests: this.host.seen.guests.map((g) =>
            g.key === r.friend.key ? { ...g, said: null } : g,
          ),
        });
    }
    if (this.performance) {
      const key = this.performance.action.with;
      const stay = !!key && this.table?.people.some((p) => p.key === key);
      if (!this.performance.live(dt, stay)) this.interrupt();
    }
    if (this.group && !this.group.live(dt)) this.interrupt();
    if (this.host.person && !this.host.seen.locked)
      this.voices.live(dt, this.host.person, this.everyone, (r, s) => this.speak(r, s));
    this.chatting(dt);
    this.room(dt);
  }
  private one(r: Round, dt: number) {
    const { person } = r;
    if (!r.ready) return;
    if (r.phase === "out") {
      if (!person.walking && !person.doing) this.gone(r);
      return;
    }
    if (this.theirTurn(r, dt)) return;
    r.quiet += dt;
    if (person.walking || (person.doing && !person.using)) return;
    if (r.phase === "in") {
      r.phase = "here";
      const { friend } = r;
      const picture = noticesPicture(this.host.home, friend.key);
      this.speak(
        r,
        picture?.line ??
          this.oneOf(HELLO[friend.who] ?? HELLO_ALL[friend.role] ?? HELLO_ALL["met"]!),
      );
      this.face(r, 4.5);
      if (picture) r.person.react(picture.at, "smile", r.saying);
      return;
    }
    if (this.chat?.with === r) return;
    if (r.join && !(this.host.person?.using === r.join)) r.join = null;
    r.next -= dt * (this.still ? 0.4 : 1);
    if (r.next > 0) return;
    if (person.using) {
      // Enough of that.
      r.next = 1.5;
      return person.stop();
    }
    if (r.quiet > PATIENCE && !r.join && !this.staying(r)) return this.off(r, true);
    if (!this.beginRoutine(r)) this.think(r);
  }
  /** Something to do next: what the player is doing, what is worth seeing, or a sit down. */
  private think(r: Round) {
    const { home, company, person: you } = this.host;
    const { person, told } = r;
    r.next = 5;
    if (r.join) return void this.joining(r, r.join);
    const from = person.at;
    const go = (d: Doing | null, then: Round["then"]) => {
      if (!d) return false;
      r.then = then;
      person.use(d);
      return true;
    };
    const see = (item: Item, words: string, what?: Enjoyed) =>
      go(lookAt(home, from, item.id, this.taken(r)), { words, ...(what && { what }) });
    if (!told.has("seat") && this.settleIn(r)) return;
    // What they like best comes first, and then they would like to sit down.
    if (!told.has("place") && !(this.spare?.lives && this.spare.key === r.friend.key)) {
      told.add("place");
      const { rank } = standingOf(home);
      const words =
        home.boxes.length > 3
          ? BOXES
          : home.mess.length
            ? MESS
            : (PLACE[Math.min(rank, PLACE.length - 1)] ?? PLACE[0]!);
      this.speak(r, this.oneOf(words));
      r.next = 3.4;
      return;
    }
    for (const { item, taste } of wouldLike(home, r.friend)) {
      if (told.has(`taste:${taste}`)) continue;
      // Another of the sort will do, if there is no getting to this one.
      if (!lookAt(home, from, item.id, this.taken(r))) continue;
      told.add(`taste:${taste}`);
      if (see(item, this.oneOf(LIKED[taste]), `taste:${taste}`)) return;
    }
    const roll = Math.random();
    const trophy = home.items.find(
      (it) =>
        ["trophy", "want"].includes(goodOf(it.good)!.given ?? "") && !told.has(`item:${it.id}`),
    );
    if (trophy && roll < 0.4) {
      told.add(`item:${trophy.id}`);
      if (see(trophy, this.oneOf(TROPHY))) return;
    }
    if (!told.has("pet") && roll < 0.75) {
      const pet = company.petFor(from);
      if (pet) {
        told.add("pet");
        if (go(pet.doing, { words: this.oneOf(PET[pet.kind]), what: "pet", pet: pet.kind })) return;
      }
    }
    // Come and say something, if the player is not in the middle of anything much.
    if (you && !this.chat && r.chatted < 3 && roll > 0.45 && !you.walking && this.canChat()) {
      if (this.over(r)) return;
    }
    const uses = home.items.flatMap((it) =>
      (goodOf(it.good)!.uses ?? []).filter((u) => THEIRS.has(u)).map((use) => ({ it, use })),
    );
    if (!uses.length || !uses.some((u) => u.use === "sit")) {
      if (!told.has("stand")) {
        told.add("stand");
        this.speak(r, this.oneOf(NO_SEAT));
        r.next = 6;
        return;
      }
    }
    for (let i = 0; i < 6 && uses.length; i++) {
      const sits = uses.filter((u) => u.use === "sit" || u.use === "watch");
      const { it, use } = one(sits.length && Math.random() < 0.55 ? sits : uses);
      const d = doingOf(home, from, it.id, use, this.taken(r));
      if (!("reason" in d) && go(d, null)) return;
    }
    const { width, depth } = planOf(home.plan);
    person.goTo(home, this.somewhere(width, depth));
  }
  private canChat() {
    const { seen, person } = this.host;
    return (
      !this.group &&
      !this.performance &&
      seen.mode === "live" &&
      !seen.dark &&
      person?.doing?.use !== "sleep"
    );
  }
  /** Beside the player, if there is room for two, and over to watch if there is not. */
  private joining(r: Round, d: Doing) {
    r.join = null;
    const { home } = this.host;
    const words = this.oneOf(TOGETHER[d.use] ?? TOGETHER.sit!);
    const then = { words, what: `with:${d.use}` as const };
    const from = r.person.at;
    const near = (it: Item) => apart(it, d.at);
    const chairs = home.items
      .filter((it) => goodOf(it.good)!.uses?.includes("sit") && seats(it).length)
      .sort((a, b) => near(a) - near(b));
    const sat = d.use === "sit" || d.use === "watch" || d.use === "keys" || d.use === "play";
    const with_ =
      d.use === "dance"
        ? doingOf(home, from, d.item, "dance", this.taken(r))
        : sat
          ? chairs
              .filter((it) => near(it) < 3.2)
              .map((it) => doingOf(home, from, it.id, "sit", this.taken(r)))
              .find((x) => !("reason" in x))
          : undefined;
    if (with_ && !("reason" in with_)) {
      r.then = then;
      return r.person.use(with_);
    }
    const by = this.beside(
      from,
      d.at,
      this.taken(r).filter((t) => apart(t, d.at) > 0.6),
    );
    if (!by) return;
    r.then = then;
    r.person.use({ item: TALK, use: "listen", ...by, at: { ...by.stand, z: 0 } });
  }
  /** Up to somebody, and beside them on the page rather than in front of them. */
  private beside(from: Spot, who: Spot, taken: readonly Spot[]) {
    const { onPage, home } = this.host;
    const b = onPage([who.x, who.y, 0]);
    const inFront = (p: Spot) =>
      1.6 * (1 - Math.min(1, Math.abs(onPage([p.x, p.y, 0]).x - b.x) / (0.75 * b.metre)));
    return upTo(home, from, who, taken, inFront);
  }
  /** Stand and look at the player for a bit. */
  private face(r: InRoom, long: number, use: "talk" | "listen" = "listen", destination?: Spot) {
    const you = this.host.person;
    if (!you || (r.person.using && "long" in r)) return;
    const at = destination ?? r.person.at;
    const way = destination ? wayTo(this.host.home, r.person.at, at, true) : [at];
    if (!way) return;
    const to = { x: you.at.x - at.x, y: you.at.y - at.y };
    const far = Math.hypot(to.x, to.y) || 1;
    r.person.use({
      item: TALK,
      use,
      stand: at,
      way,
      at: { ...at, z: 0 },
      face: { x: to.x / far, y: to.y / far },
    });
    if ("long" in r) r.long = long;
  }
  private reached(r: Round, d: Motion) {
    if (d.part && d.part.role !== "doze") return;
    r.next = r.long || (LONG[d.use] ?? 20) * (0.7 + Math.random() * 0.6);
    r.long = 0;
    if (d.item >= 0 && !d.part) this.host.switchOn(d);
    const { then } = r;
    r.then = null;
    if (then) {
      this.speak(r, then.words);
      if (then.pet) this.host.company.fussedBy(then.pet);
      if (then.what) this.liked(r, then.what);
      return;
    }
    if (d.use === "talk" && !this.chat) this.begin(r, false);
  }
  /** The player has started on something. Whoever is nearest and not busy comes to join in. */
  using(d: Doing) {
    if (!JOINS.has(d.use) || d.item < 0) return;
    const free = [...this.round.values()]
      .filter(
        (r) => r.phase === "here" && this.chat?.with !== r && this.routine?.key !== r.friend.key,
      )
      .sort((a, b) => apart(a.person.at, d.at) - apart(b.person.at, d.at));
    free.forEach((r, i) => {
      // Already next to them.
      const beside = r.person.using?.use === "sit" && apart(r.person.using.at, d.at) < 1.4;
      if (beside) return this.liked(r, `with:${d.use}`);
      r.join = d;
      if (r.person.doing && !r.person.using) return;
      r.person.stop();
      r.next = 0.9 + i * 1.6;
    });
  }
  /** Off that, then, if it is what the player wants. */
  makeWay(home: HomeRoom, from: Spot, id: number, use: Use): Doing | null {
    const you = doingOf(home, from, id, use);
    if ("reason" in you) return null;
    const on = [...this.round.values()].find((r) => r.person.doing?.item === id);
    if (!on) return null;
    if (this.routine?.key === on.friend.key) this.stopRoutine();
    on.join = null;
    on.then = null;
    on.person.stop();
    on.next = 2.5;
    this.speak(on, this.oneOf(ALL_YOURS));
    return you;
  }

  // --- a few words ---------------------------------------------------------------------------
  /** Somebody comes over to say something. */
  private over(r: Round): boolean {
    const you = this.host.person!;
    const to = this.beside(
      r.person.at,
      you.at,
      this.taken(r).filter((t) => apart(t, you.at) > 0.3),
    );
    if (!to) return false;
    r.then = null;
    r.person.use({ item: TALK, use: "talk", ...to, at: { ...to.stand, z: 0 } });
    return true;
  }
  /** The player goes over to say something. */
  talkTo(key: string) {
    if (this.routine?.key === key) {
      if (this.routine.kind === "shower") return;
      const r = this.round.get(key);
      if (r && this.talking) {
        this.host.set({ guest: null });
        return this.talking(r.friend);
      }
      this.stopRoutine();
    }
    const actor = this.scene.get(key);
    if (actor) {
      this.host.set({ guest: null, picked: null, pet: null });
      if (!this.engaged(actor.person)) this.face(actor, 0);
      this.talking?.(actor.friend);
      return;
    }
    const r = this.round.get(key);
    const { person: you, home } = this.host;
    if (!r || !you || r.phase !== "here") return;
    this.host.set({ guest: null, picked: null, pet: null });
    r.join = null;
    r.quiet = 0;
    if (this.engaged(r.person) && this.talking) return this.talking(r.friend);
    if (r.person.walking) r.person.stop();
    r.next = Math.max(r.next, 14);
    const { at } = r.person.tall;
    const near = apart(you.at, at) < 1.5;
    // Two people on one couch have no need to get up.
    if (near && you.using) return this.met(r);
    const to = this.beside(
      you.at,
      at,
      this.taken().filter((t) => apart(t, at) > 0.6),
    );
    if (!to) {
      // As near as it goes.
      return this.met(r);
    }
    this.host.busyNow();
    you.use({ item: GUEST - r.slot, use: "listen", ...to, at: { ...to.stand, z: 0 } });
  }
  /** The player has got to whoever it was. */
  met(of: Round | Doing) {
    const r =
      "person" in of ? of : [...this.round.values()].find((r) => GUEST - r.slot === of.item);
    if (!r) return;
    r.quiet = 0;
    if (this.talking) {
      if (!r.person.using) this.face(r, 40);
      return this.talking(r.friend);
    }
    if (!r.person.using) this.face(r, 12, "talk");
    this.begin(r, true);
  }
  private begin(r: Round, mine: boolean) {
    if (!this.canChat() || this.chat) return;
    const of = CHATS[r.friend.role] ?? CHATS["met"]!;
    const left = of.filter((c) => !this.spoken.has(c[0]!));
    if (!left.length && !mine) return;
    const lines = one(left.length ? left : of);
    this.spoken.add(lines[0]!);
    r.chatted++;
    const you = this.host.person!;
    if (!you.doing && !you.walking) {
      const { at } = r.person.tall;
      const to = { x: at.x - you.at.x, y: at.y - you.at.y };
      const far = Math.hypot(to.x, to.y) || 1;
      you.use({
        item: TALK,
        use: "listen",
        stand: you.at,
        way: [you.at],
        at: { ...you.at, z: 0 },
        face: { x: to.x / far, y: to.y / far },
      });
    }
    this.chat = { with: r, lines, at: 0, t: 0.5, mine };
  }
  private chatting(dt: number) {
    const { chat } = this;
    if (!chat || (chat.t -= dt) > 0) return;
    const { with: r, lines, at, mine } = chat;
    const you = this.host.person!;
    // Somebody has walked off in the middle of it.
    if (!this.round.has(r.friend.key) || r.phase === "out" || you.walking || !this.canChat()) {
      this.chat = null;
      return;
    }
    const line = lines[at];
    if (!line) {
      this.chat = null;
      r.next = 1.5;
      if (mine) this.liked(r, "talk");
      return;
    }
    if (at % 2) this.host.say(line);
    else this.speak(r, line);
    chat.at++;
    chat.t = 1.5 + line.length * 0.045;
  }
  /** Something has been said to them out loud, and answered. */
  spokenTo(key?: string) {
    if (this.scene.size && !key) return;
    for (const r of this.round.values()) {
      if (r.phase !== "here" || this.routine?.key === r.friend.key || (key && r.friend.key !== key))
        continue;
      r.quiet = 0;
      if (!this.engaged(r.person) && (!r.person.using || r.person.using.item < 0))
        this.face(r, 9, "talk");
      this.liked(r, "talk");
    }
  }

  // --- and home again ------------------------------------------------------------------------
  goodnight(key: string) {
    const r = this.round.get(key);
    if (r) {
      this.keep(seeOut(this.house.kept, key, this.house.when));
      this.off(r, true);
    }
    this.host.set({ guest: null });
  }
  private staying(r: Round) {
    const key = r.friend.key;
    return (
      (this.spare?.key === key && this.spare.lives) ||
      this.house.kept.here.some((g) => g.key === key && g.until)
    );
  }
  /** The player has gone to bed. */
  bed() {
    this.stopRoutine();
    for (const r of this.round.values())
      if (r.phase !== "out") {
        if (this.staying(r)) {
          r.quiet = 0;
          this.speak(r, "See you in the morning.");
          this.rest(r);
        } else {
          this.speak(r, BED);
          this.off(r, false);
        }
      }
    if (this.door) this.notTonight();
    this.coming = [];
  }
  /** Morning: anybody who was still finding their shoes has found them. */
  morning() {
    this.house = { ...this.house, scene: undefined };
    this.placeScene();
    for (const r of [...this.round.values()]) {
      if (!this.staying(r) || r.phase === "out") this.gone(r);
      else {
        if (r.person.doing?.part?.role === "doze") r.person.stop();
        r.next = 6;
        this.speak(r, "Morning. Sleep all right?");
      }
    }
  }
  /** Returning guests make for their usual chair if it's still free. */
  private settleIn(r: Round) {
    r.told.add("seat");
    const seat = this.house.kept.people[r.friend.key]?.seat;
    if (seat === undefined) return false;
    const d = doingOf(this.host.home, r.person.at, seat, "sit", this.taken(r));
    if ("reason" in d) return false;
    r.person.use(d);
    return true;
  }
  private rest(r: Round) {
    const { home } = this.host;
    r.join = r.then = null;
    if (this.chat?.with === r) this.chat = null;
    const preferred = this.house.kept.people[r.friend.key]?.seat;
    const rest = sitTogether(home, r.person.at, undefined, this.taken(r), {
      ...(preferred !== undefined && { favourite: preferred }),
      standOut: () => 0,
    });
    r.next = 10;
    if (!rest) return;
    r.long = 16;
    r.person.use({ ...rest.you, part: { role: "doze" } } as Motion);
  }
  private off(r: Round, words: boolean) {
    if (r.phase === "out") return;
    if (this.routine?.key === r.friend.key) this.stopRoutine();
    if (this.engaged(r.person) && !this.group?.excuse(r.person, this.table)) this.interrupt();
    const guest = this.house.kept.here.find((g) => g.key === r.friend.key);
    const good = !!guest && isGood(guest);
    r.phase = "out";
    r.join = r.then = null;
    if (this.chat?.with === r) this.chat = null;
    if (words) this.speak(r, this.oneOf(BYE[good ? "good" : "fair"]));
    this.keep(wentHome(this.house.kept, r.friend.key));
    const { door } = planOf(this.host.home.plan);
    if (!r.person.goTo(this.host.home, { x: door.at + door.wide / 2, y: 0.2 })) this.gone(r);
    this.show();
  }
  private gone(r: Round) {
    if (!this.round.delete(r.friend.key)) return;
    this.keep(wentHome(this.house.kept, r.friend.key));
    if (this.host.seen.guest === r.friend.key) this.host.set({ guest: null });
    this.host.noise("door");
    this.show();
  }

  // --- where they are ------------------------------------------------------------------------
  /** The room is not what it was. */
  changed(home: HomeRoom) {
    if (
      this.own?.fixtures.some((old) => {
        const current = home.items.find((it) => it.id === old.id);
        return (
          !current ||
          current.x !== old.x ||
          current.y !== old.y ||
          current.turn !== old.turn ||
          current.z !== old.z
        );
      })
    )
      this.stopRoutine();
    for (const { person } of this.everyone) {
      person.check(home);
      person.shove(home);
    }
  }
  /** Nobody stands in anybody. */
  private room(dt: number) {
    const all = this.everyone.filter((r) => r.ready).map((r) => r.person);
    const you = this.host.person;
    const g = groundOfHome(this.host.home);
    const open = (p: Spot) => openAt(g, p);
    const k = Math.min(1, dt * 6);
    all.forEach((a, i) => {
      for (const b of [you, ...all.slice(0, i)]) {
        if (!b) continue;
        const [p, q] = [a.tall.at, b.tall.at];
        const far = apart(p, q);
        if (far >= 0.52 || far < 0.001) continue;
        const by = ((0.52 - far) * k) / far;
        const [dx, dy] = [p.x - q.x, p.y - q.y];
        // A little to one side, or two people in a passage stand there all night.
        a.nudge({ x: (dx - dy * 0.5) * by, y: (dy + dx * 0.5) * by }, open);
      }
    });
  }
  /** Which of them is under the hand. */
  at(p: { x: number; y: number }, near: number): number {
    let best = { id: 0, far: Infinity };
    for (const r of this.everyone) {
      if (!r.ready) continue;
      const { at, feet, head } = r.person.tall;
      const [a, b] = [this.host.onPage([at.x, at.y, feet]), this.host.onPage([at.x, at.y, head])];
      const [dx, dy] = [b.x - a.x, b.y - a.y];
      const t = Math.max(
        0,
        Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy)),
      );
      const far = Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t);
      if (far < 0.2 * a.metre + near / 2 && far < best.far) best = { id: GUEST - r.slot, far };
    }
    return best.id;
  }
  pick(id: number) {
    const r = this.everyone.find((r) => GUEST - r.slot === id);
    if (!r || this.round.get(r.friend.key)?.phase === "out") return;
    const { key } = r.friend;
    this.host.set({ picked: null, pet: null, guest: this.host.seen.guest === key ? null : key });
  }
  /** Where a card about them, or what they are saying, hangs from. */
  top(key: string): [number, number, number] | undefined {
    if (key === "door") {
      const { door } = planOf(this.host.home.plan);
      return [door.at + door.wide / 2, 0, 1.9];
    }
    const r = this.round.get(key) ?? this.scene.get(key);
    if (!r) return;
    const { at, head } = r.person.tall;
    return [at.x, at.y, head + 0.22];
  }
  private decor?: { room: HomeRoom; kept: KeptGuests; day: number } & ReturnType<
    typeof possessions
  >;
  draw(live: Live, now: number) {
    const { home, seen } = this.host;
    const {
      kept,
      when: { day },
    } = this.house;
    if (this.decor?.room !== home || this.decor.kept !== kept || this.decor.day !== day)
      this.decor = { room: home, kept, day, ...possessions(home, kept, day, this.address) };
    const action = this.performance?.action;
    if (seen.mode === "live") {
      const meal = this.host.person?.doing?.part?.meal;
      const serving = (kind: "coffee" | "dinner" | "toast") =>
        action?.activity === kind || this.group?.serving(kind);
      drawPersonal(
        live,
        this.decor.things.filter((p) => {
          if (p.kind === "bowl") return meal !== "dinner" && !serving("dinner");
          if (p.kind === "cup") return meal !== "coffee" && !serving("coffee") && !serving("toast");
          if (p.kind === "cards" && this.group?.gathering && this.group.serving("cards"))
            return false;
          return true;
        }),
      );
      for (const mug of this.decor.mugs)
        if (
          !(action?.activity === "coffee" && action.with === mug.key) &&
          this.round.get(mug.key)?.person.doing?.part?.meal !== "coffee"
        )
          drawMug(live, mug);
    }
    for (const r of this.everyone) if (r.ready) r.person.draw(live, this.host.home, now);
  }
}
