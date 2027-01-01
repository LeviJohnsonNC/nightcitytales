/** The home on the page: what the camera is looking at, what the hand is doing, and who is in
 * it. It asks the engine what may be done and draws what comes back; React only reads it. */
import {
  ALBUM_SIZE,
  keepPhoto,
  type Photo,
  type Wardrobe,
  BEDTIME_SHOUT,
  bedtimeShout,
  buy,
  doingOf,
  earn,
  FACES,
  finishPrice,
  fitOf,
  flip,
  cabOccupied,
  hiredCab,
  goodOf,
  holds,
  HOME_TALL,
  itemBox,
  move,
  moveIn,
  offersPreparation,
  pack,
  paint,
  paintPrice,
  planOf,
  recolor,
  sell,
  SIDES,
  squareUp,
  standingOf,
  sweep,
  TEST_JOB_PAY,
  turned,
  turnHere,
  unpack,
  wallLength,
  withTops,
  worthOf,
  type CityView,
  type Doing,
  type Fit,
  type HomeRoom,
  type Item,
  type Outcome,
  type Patch,
  type Side,
  type Standing,
  type Turn,
  type Use,
  type Wish,
  type Mark,
  rolePiece,
  type Ready,
  type ReadyChoice,
  type ReadyRequest,
  ROLE_PIECE_RANKS,
  withGiven,
  NO_PETS,
  type Pet,
} from "@/engine/homeRoom";
import type { Receiver } from "@/features/broadcast/receiver";
import type { Look } from "./models";
import { closeShot } from "./closeShot";
import { loadMaterials, materialImage } from "./surfaces";
import { BOXES, Painter, type Hour, type Live } from "./painter";
import { FrameBudget, foregroundTime, motionSteps } from "@/features/skirmish/stage/frameBudget";
import { graphicsMode, smallScreen } from "@/lib/sceneGraphics";
import { inMirror } from "../../likeness/style";
import { Person, type Dweller } from "./person";
import type { PetNoise } from "./pets/animal";
import { Company, WHO, whoIs, type Household, type Who } from "./pets/company";
import { groupCamera, printOf } from "./cameraRoll";
import { Guests, isGuest, NOBODY, type AtHand, type Visiting } from "./guests/guests";
import { onWall } from "./shell";
import { ABOUT, LINES } from "../homeWords";
import {
  flatten,
  meets,
  onScreen,
  sight,
  viewFrom,
  wallsSeen,
  type Camera,
  type V3,
  type View,
} from "./view";

export type Mode = "live" | "decorate";
export type Tinted = { color: number; second: number; glow: number };
export type Tool =
  | { kind: "hand" }
  /** Something new, or something of theirs out of `box`. */
  | ({ kind: "place"; good: string; turn: Turn; box?: number; mark?: Mark } & Tinted)
  /** Something already here, up in the air till it is put down. */
  | { kind: "move"; id: number; turn: Turn; dragged: boolean }
  | { kind: "paint"; what: "wall" | "floor"; finish: string; whole: boolean };
export type Said = { words: string; bad: boolean; at: number };
export type Seen = {
  ready: boolean;
  failed: string | null;
  home: HomeRoom;
  mode: Mode;
  tool: Tool;
  /** What is picked, and has its card open. */
  picked: number | null;
  /** Why it cannot go where the hand is, or what it would cost. */
  hint: { words: string; bad: boolean } | null;
  said: Said | null;
  bubble: string | null;
  standing: Standing;
  canUndo: boolean;
  canRedo: boolean;
  hour: Hour;
  before: boolean;
  following: boolean;
  clear: boolean;
  doing: Use | null;
  /** A presentation of something already settled, or a shared activity. */
  playing: { title: string; power: number | null } | null;
  /** Eyes shut. */
  dark: boolean;
  /** Nothing can be bought or moved for now. */
  locked: boolean;
  /** Who else lives here, and which of them has a card open. A stray has one too. */
  pets: readonly Pet[];
  stray: number | null;
  pet: Who | null;
  /** Who has come round, whose card is open, and who is at the door. */
  guests: readonly AtHand[];
  guest: string | null;
  door: string | null;
};
export type Noise =
  | "place"
  | "lift"
  | "buy"
  | "sell"
  | "paint"
  | "turn"
  | "no"
  | "sweep"
  | "switch"
  | "earn"
  | "rank"
  | "step"
  | "undo"
  | "pick"
  | "strum"
  | "punch"
  | "stir"
  | "pour"
  | "sip"
  | "page"
  | "snore"
  | "button"
  | "splash"
  | "key"
  | "knock"
  | "door"
  | PetNoise;
/** Things in the room that go on and off at a touch. */
export const switches = (it: Item) => {
  const good = goodOf(it.good)!;
  return !!good.light || !!good.glow || it.good === "tv" || it.good === "wallscreen";
};
/** What putting it down will cost. */
const costOf = (tool: Tool) =>
  tool.kind === "place" && tool.box === undefined ? goodOf(tool.good)!.price : 0;
/** One of theirs, by its place in the catalogue, and what it has been through. */
export type Gun = { id: string; name: string; says: string | null };
type Hand = { x: number; y: number; over: boolean };
type Drag = {
  id: number;
  x: number;
  y: number;
  far: number;
  what: "pan" | "wait" | "item";
  item: number;
  button: number;
};
const QUARTER = Math.PI / 2;
const quarter = (n: number) => (((n % 4) + 4) % 4) as Turn;
const ease = (t: number) => t * t * (3 - 2 * t);
const HISTORY = 80;

export class HomeStage {
  private painter: Painter | null = null;
  person: Person | null = null;
  seen: Seen;
  private readonly watchers = new Set<() => void>();
  private past: HomeRoom[] = [];
  private ahead: HomeRoom[] = [];
  private view: View = viewFrom(0);
  private yaw = 0;
  private spin: { from: number; to: number; t: number } | null = null;
  private quarters = 0;
  private readonly camera: Camera = { x: 0, y: 0, zoom: 60 };
  /** Where the camera is off to. */
  private readonly wanted = { x: 0, y: 0, zoom: 1 };
  private size = { width: 1, height: 1 };
  private inset = { top: 0, bottom: 0, left: 0 };
  private hand: Hand = { x: 0, y: 0, over: false };
  private looked = true;
  private over = 0;
  private wish: { wish: Wish; fit: Fit | { ok: false; reason: string } } | null = null;
  private brush: { patch: Patch; cells: readonly number[]; price: number } | null = null;
  private readonly touches = new Map<number, { x: number; y: number }>();
  private pinch: { far: number; zoom: number; x: number; y: number } | null = null;
  private drag: Drag | null = null;
  private readonly keys = new Set<string>();
  /** Just put down: how long ago, and which. */
  private landing: { id: number; t: number } | null = null;
  private dust: { at: V3; speed: V3; t: number; size: number }[] = [];
  private frames = 0;
  private last = 0;
  private readonly budget = new FrameBudget();
  closed = false;
  private bored = 0;
  private lastUse = 0;
  private freely: number | null = null;
  private bubbleFor = 0;
  private saidFor = 0;
  /** Where on the page the card and the bubble hang from. */
  card: HTMLElement | null = null;
  bubble: HTMLElement | null = null;
  label: HTMLElement | null = null;
  noise: (what: Noise, hard?: number) => void = () => {};
  /** Why something in the room cannot be used just now. */
  refuse: (use: Use) => string | null = () => null;
  /** Their head has gone down. Hands back the light they wake to, or null if nobody slept. */
  night: () => Promise<Hour | null> = async () => (this.seen.hour === "night" ? "day" : "night");
  kept: (home: HomeRoom) => void = () => {};
  /** Somebody wants to see what is in the boxes. */
  boxes: () => void = () => {};
  /** They have got to something and started on it, because they were asked to. */
  begun: (use: Use) => void = () => {};
  /** They have got ready for a job. Hands back what there is to say about it. */
  prepare: (ready: Ready, request: ReadyRequest) => Promise<string> = async (r) => r.done;
  private readying: { ready: Ready; request: ReadyRequest } | null = null;
  private savingReady = false;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    home: HomeRoom,
    private who: Dweller,
    hour: Hour,
    private readonly still: boolean,
    private readonly outside: CityView = "neon",
    /** Nobody is really paying, and everything in the city can be tried. */
    readonly playMoney = false,
    house: Household = { kept: NO_PETS, day: 1, seed: "" },
    visiting: Visiting = NOBODY,
    /** A read-only shop preview has a camera but no room keeper or daily events. */
    private readonly preview?: number,
  ) {
    this.company = new Company(this, house, still);
    this.guests = new Guests(this, visiting, still);
    this.guests.picture = (people, day, minute, occasion, source) => {
      if (
        this.closed ||
        this.guests.privateMoment ||
        this.print ||
        this.city ||
        this.inMirror ||
        this.preview !== undefined
      )
        return;
      if (source !== undefined && this.home.album?.some((p) => p.source === source)) return;
      if ((this.home.album?.length ?? 0) >= ALBUM_SIZE)
        return this.tell("Your album is full. Make room before taking another photo.", true);
      this.snapshot = {
        id: crypto.randomUUID(),
        frame: "walnut",
        day,
        minute,
        people: people.map(({ name, key }) => ({ name, key })),
        ...(occasion && { occasion }),
        ...(source !== undefined && { source }),
      };
    };
    this.seen = {
      ready: false,
      failed: null,
      home,
      mode: "live",
      tool: { kind: "hand" },
      picked: null,
      hint: null,
      said: null,
      bubble: null,
      standing: standingOf(home),
      canUndo: false,
      canRedo: false,
      hour,
      before: false,
      following: false,
      clear: false,
      doing: null,
      playing: null,
      dark: false,
      locked: false,
      pets: [],
      stray: null,
      pet: null,
      guests: [],
      guest: null,
      door: null,
    };
    void this.open();
  }
  private async open() {
    try {
      // Start the district alongside the materials. A slow image must not
      // delay the first frame or walking into the room.
      const view = materialImage(`/images/after-dark/${this.outside}.webp`);
      const [materials] = await Promise.all([loadMaterials(), this.company.prepare()]);
      if (this.closed) return;
      this.painter = new Painter(this.canvas, this.home, materials, this.outside);
      void view.then((image) => {
        if (image && !this.closed) this.painter?.setView(image);
      });
      this.painter.setHour(this.seen.hour);
      this.painter.setArms(this.guns.map((g) => g.id));
      this.person = new Person(this.painter.gl, this.still);
      this.person.footstep = () => this.noise("step");
      this.person.hear = (what, hard) => this.noise(what, hard);
      this.person.arrived = (d) => {
        if (d.part) this.set({ doing: d.use });
        else this.arrived(d);
      };
      this.person.done = () => {
        this.company.dot = null;
        this.set({ doing: null });
      };
      const plan = planOf(this.home.plan);
      const door = { x: plan.door.at + plan.door.wide / 2, y: 0.45 };
      const resume = this.guests.resumeAt(this.home);
      await this.person.become(this.dressed(), resume ?? door);
      if (this.closed) return;
      // Look back towards the doorway after coming in. Set this once for
      // the entrance so turning the room still reveals the back of the coat.
      const facing = Math.atan2(this.view.to[1], this.view.to[0]) + 0.33;
      if (!resume)
        this.person.goTo(this.home, { x: plan.width * 0.56, y: plan.depth * 0.46 }, facing);
      this.resize();
      // From a little way off, and then in.
      this.aim(0);
      this.camera.zoom = this.fit() * (this.still ? 1 : 0.82);
      this.set({ ready: true });
      this.canvas.addEventListener("webglcontextlost", (e) => {
        e.preventDefault();
        if (!this.closed)
          this.set({
            failed:
              "The picture was taken away by the browser. Reload to get it back; the room is kept.",
          });
      });
      if (this.preview !== undefined) {
        this.displayPiece(true);
        if (this.home.items.find((i) => i.id === this.preview)?.good === "dock")
          this.company.displayDock();
      } else {
        if (!resume) this.say(LINES.arrive[plan.shell]);
        this.company.cameIn();
        this.guests.open();
      }
      this.resetClock();
      document.addEventListener("visibilitychange", this.resetClock);
      this.frames = requestAnimationFrame(this.tick);
    } catch (e) {
      this.company.close();
      if (!this.closed)
        this.set({ failed: e instanceof Error ? e.message : "The room could not be drawn." });
    }
  }
  close() {
    this.closed = true;
    this.print = null;
    cancelAnimationFrame(this.frames);
    document.removeEventListener("visibilitychange", this.resetClock);
    this.company.close();
    this.guests.close();
    this.person?.dispose();
    this.painter?.dispose();
  }

  // --- what React reads --------------------------------------------------------------------
  readonly read = () => this.seen;
  readonly watch = (f: () => void) => {
    this.watchers.add(f);
    return () => void this.watchers.delete(f);
  };
  // Follow a performance from the untouched wide view. A manual camera
  // choice, including pressing F during a walk, always belongs to the player.
  private framed = false;
  set(by: Partial<Seen>) {
    this.wake();
    if (by.following !== undefined) this.framed = false;
    if (
      by.playing &&
      !this.seen.playing &&
      !this.still &&
      !this.seen.following &&
      this.wanted.zoom === 1 &&
      !this.wanted.x &&
      !this.wanted.y
    ) {
      this.framed = true;
      by = { ...by, following: true };
    } else if (by.playing === null && this.framed) {
      this.framed = false;
      by = { ...by, following: false };
    }
    this.seen = { ...this.seen, ...by };
    for (const f of this.watchers) f();
  }
  get home() {
    return this.seen.home;
  }
  /** At the bottom of the page. */
  tell(words: string, bad = false) {
    this.saidFor = 2600 + words.length * 22;
    this.set({ said: { words, bad, at: performance.now() } });
  }
  /** Out loud, over their head. */
  say(words: string | readonly string[] | undefined) {
    const line =
      typeof words === "string" ? words : words?.[Math.floor(Math.random() * words.length)];
    if (!line || this.seen.bubble === BEDTIME_SHOUT) return;
    if (line === BEDTIME_SHOUT && !this.seen.said?.bad) this.set({ said: null });
    this.bubbleFor = line === BEDTIME_SHOUT ? 3600 : 2200 + line.length * 38;
    this.set({ bubble: line });
  }

  // --- what is done to the room ------------------------------------------------------------
  /** The room is this now, and could be put back. */
  become(home: HomeRoom, undoable = true) {
    if (undoable) {
      this.past = [...this.past, this.home].slice(-HISTORY);
      this.ahead = [];
    }
    const changed = this.home.wardrobe !== home.wardrobe;
    const was = this.seen.standing;
    const standing = standingOf(home);
    this.set({ home, standing, canUndo: this.past.length > 0, canRedo: this.ahead.length > 0 });
    if (standing.rank > was.rank && undoable) {
      this.noise("rank");
      this.say(LINES.rank[standing.rank]);
    }
    if (changed) void this.be(this.who, true);
    this.person?.check(home);
    this.person?.shove(home);
    this.company.changed(home);
    this.guests.changed(home);
    this.kept(home);
    this.looked = true;
  }
  private settle(out: Outcome, noise: Noise): boolean {
    if (!out.ok) {
      this.noise("no");
      this.tell(out.reason, true);
      return false;
    }
    this.noise(noise);
    this.become(out.home);
    return true;
  }
  undo() {
    const was = this.past.at(-1);
    if (!was) return;
    this.past = this.past.slice(0, -1);
    this.ahead = [this.home, ...this.ahead];
    this.noise("undo");
    this.pick(null);
    this.become(was, false);
  }
  redo() {
    const [next, ...rest] = this.ahead;
    if (!next) return;
    this.ahead = rest;
    this.past = [...this.past, this.home];
    this.noise("undo");
    this.pick(null);
    this.become(next, false);
  }
  /** What there is to spend has changed for some other reason: so it has for every room that
   * could be put back. */
  purse(eurobucks: number) {
    const by = eurobucks - this.home.eurobucks;
    if (!by) return;
    const also = (list: HomeRoom[]) => list.map((h) => ({ ...h, eurobucks: h.eurobucks + by }));
    // Back past the last of the money is not somewhere anybody can go.
    const paid = (list: HomeRoom[]) =>
      list.slice(list.map((h) => h.eurobucks < 0).lastIndexOf(true) + 1);
    this.past = paid(also(this.past));
    this.ahead = paid(also(this.ahead).reverse()).reverse();
    this.set({
      home: { ...this.home, eurobucks },
      canUndo: this.past.length > 0,
      canRedo: this.ahead.length > 0,
    });
  }
  /** The room itself is this: somebody changed it from somewhere else. */
  replace(home: HomeRoom) {
    this.pick(null);
    this.drop();
    this.past = this.ahead = [];
    const kept = this.kept;
    this.kept = () => {};
    this.become(home, false);
    this.kept = kept;
    if (this.preview !== undefined) this.cutPreview = true;
  }
  paid() {
    this.noise("earn");
    this.become(earn(this.home, TEST_JOB_PAY));
    this.tell(`A job's pay: ${TEST_JOB_PAY}eb.`);
  }
  startOver() {
    this.pick(null);
    this.getUp();
    this.become(moveIn(this.home.plan, { look: this.home.look }));
    this.tell("Bare again. Undo puts it all back.");
  }

  // --- what the player has in their hand ---------------------------------------------------
  mode(mode: Mode) {
    if (mode === this.seen.mode || (mode === "decorate" && this.seen.locked)) return;
    this.set({
      mode,
      tool: { kind: "hand" },
      picked: null,
      pet: null,
      guest: null,
      hint: null,
      ...(mode === "decorate" && { following: false, clear: false }),
    });
    this.wish = this.brush = null;
    this.looked = true;
    if (mode === "decorate") this.getUp();
  }
  /** Not now: something else is going on, and what there is to spend may be about to change. */
  lock(locked: boolean) {
    if (locked === this.seen.locked) return;
    this.set({ locked });
    if (locked) this.mode("live");
  }
  /** Something out of the shop. Again puts it back. */
  hold(good: string, colors: Partial<Tinted> & { mark?: Mark } = {}, box?: number) {
    const { tool } = this.seen;
    const g = goodOf(good)!;
    const turn = tool.kind === "place" ? tool.turn : this.toward();
    this.set({
      tool: {
        kind: "place",
        good,
        turn,
        color: 0,
        second: 0,
        glow: 0,
        ...colors,
        ...(box === undefined ? {} : { box }),
      },
      picked: null,
      hint: null,
    });
    this.wish = null;
    this.looked = true;
    this.noise("pick");
    if (box === undefined && g.price > this.home.eurobucks)
      this.tell(`That's ${g.price}eb. You have ${this.home.eurobucks}eb.`, true);
  }
  /** Something of theirs out of its box. Again puts it back. */
  unbox(id: number) {
    const box = this.home.boxes.find((b) => b.id === id);
    if (!box) return;
    const { good, color, second, glow, mark } = box;
    this.hold(good, { color, second, glow, ...(mark ? { mark } : {}) }, id);
  }
  /** Off the floor and into a box, for later. */
  packIt(id: number) {
    const it = this.home.items.find((i) => i.id === id);
    if (!it || !this.settle(pack(this.home, id), "lift")) return;
    this.pick(null);
    this.drop();
    this.tell(`${goodOf(it.good)!.name}: in a box by the door.`);
  }
  tint(colors: Partial<Tinted>) {
    const { tool, picked } = this.seen;
    if (tool.kind === "place") return this.set({ tool: { ...tool, ...colors } });
    if (picked === null) return;
    const out = recolor(this.home, picked, colors);
    if (out.ok) {
      this.noise("switch");
      this.become(out.home);
    }
  }
  brushWith(what: "wall" | "floor", finish: string) {
    const { tool } = this.seen;
    this.set({
      tool: { kind: "paint", what, finish, whole: tool.kind === "paint" ? tool.whole : true },
      picked: null,
      hint: null,
    });
    this.brush = null;
    this.looked = true;
    this.noise("pick");
  }
  whole(whole: boolean) {
    const { tool } = this.seen;
    if (tool.kind === "paint") this.set({ tool: { ...tool, whole } });
    this.looked = true;
  }
  drop() {
    const { tool } = this.seen;
    this.wish = this.brush = null;
    this.drag = null;
    if (tool.kind !== "hand") this.set({ tool: { kind: "hand" }, hint: null });
    this.looked = true;
  }
  pick(id: number | null) {
    this.set({ picked: id, pet: null, guest: null });
  }
  /** Facing whoever is looking. */
  private toward(): Turn {
    return quarter(this.quarters);
  }
  turnIt(by: 1 | -1) {
    const { tool, picked } = this.seen;
    if (tool.kind === "place" || tool.kind === "move") {
      this.turnedByHand = true;
      this.set({ tool: { ...tool, turn: quarter(tool.turn + by) } });
      this.noise("turn");
      this.looked = true;
      return;
    }
    const it = this.home.items.find((i) => i.id === picked);
    if (!it) return;
    const turn = quarter(it.turn + by);
    const good = goodOf(it.good)!;
    if (good.on === "wall") {
      this.noise("no");
      return this.tell("It's on a wall. Move it to another one.", true);
    }
    // Round where it stands, or as near as it will go.
    const wish = { good: it.good, x: it.x, y: it.y, turn };
    const square = squareUp(this.home, wish);
    const fits = [
      square,
      ...[0.25, 0.5].flatMap((d) =>
        FACES.map((f) => ({ ...square, x: square.x + f.x * d, y: square.y + f.y * d })),
      ),
    ];
    const at = fits.find((w) => fitOf(this.home, w, it.id).ok) ?? square;
    if (this.settle(move(this.home, it.id, at), "turn")) this.landing = { id: it.id, t: 0.5 };
  }
  private turnedByHand = false;
  lift(id: number, dragged = false) {
    const it = this.home.items.find((i) => i.id === id);
    if (!it) return;
    this.noise("lift");
    this.turnedByHand = false;
    this.set({ tool: { kind: "move", id, turn: it.turn, dragged }, picked: null, hint: null });
    this.looked = true;
  }
  /** Whether there is another one to be had from here. */
  canCopy(it: Item) {
    const { shop, given } = goodOf(it.good)!;
    return !given && (!shop || this.playMoney);
  }
  /** On the test page, their Role's own piece as it is a few Ranks on, and round again. */
  rankUp(id: number) {
    const it = this.home.items.find((i) => i.id === id);
    const role = it && goodOf(it.good)!.id.slice(2);
    if (!it || !role) return;
    const rank = ROLE_PIECE_RANKS[((it.mark?.kind ?? 0) + 1) % ROLE_PIECE_RANKS.length]!;
    this.noise("rank");
    this.become(withGiven(this.home, [rolePiece(role, rank)!]));
  }
  /** What they own that a rack can show, dearest first. */
  guns: readonly Gun[] = [];
  owns(guns: readonly Gun[]) {
    this.guns = guns;
    this.painter?.setArms(guns.map((g) => g.id));
    this.set({});
  }
  another(id: number) {
    const it = this.home.items.find((i) => i.id === id);
    if (!it || !this.canCopy(it)) return;
    this.hold(it.good, { color: it.color, second: it.second, glow: it.glow });
  }
  sellIt(id: number) {
    const it = this.home.items.find((i) => i.id === id);
    if (!it) return;
    const good = goodOf(it.good)!;
    if (this.settle(sell(this.home, id), "sell")) {
      this.puffs({ x: it.x, y: it.y, z: it.z }, good.size);
      this.pick(null);
      this.drop();
      const eb = worthOf(it);
      this.tell(eb ? `Sold for ${eb}eb.` : "Gone. Nobody would pay for it.");
    }
  }
  private hired = new WeakMap<HomeRoom, HomeRoom>();
  private litForPlay: { source: HomeRoom; id: number; lit: HomeRoom } | null = null;
  private asLit(home: HomeRoom) {
    home = this.guests.lit(home);
    const power = this.seen.playing?.power ?? this.guests.power;
    if (power != null && home.items.some((it) => it.id === power && !it.on)) {
      if (this.litForPlay?.source !== home || this.litForPlay.id !== power)
        this.litForPlay = { source: home, id: power, lit: flip(home, power) };
      home = this.litForPlay.lit;
    }
    if (!cabOccupied(home, (id) => id === this.company.catSeat || this.guests.seatedOn(id)))
      return home;
    let lit = this.hired.get(home);
    if (!lit) this.hired.set(home, (lit = hiredCab(home)));
    return lit;
  }
  flipIt(id: number) {
    this.noise("switch");
    this.become(flip(this.home, id), false);
    const item = this.home.items.find((i) => i.id === id);
    if (item?.good === "cab_light")
      this.tell(
        this.asLit(this.home) !== this.home && !item.glow
          ? "VACANT as soon as the sofa clears."
          : item.glow
            ? "HIRED"
            : "VACANT",
      );
  }
  hour(hour: Hour) {
    this.painter?.setHour(hour);
    this.set({ hour });
  }
  /** What it was like on the first night, for as long as this is held. */
  before(on: boolean) {
    if (on !== this.seen.before) this.set({ before: on });
  }
  mirror: (() => void) | null = null;
  // The same player in the mirror is already using a second WebGL canvas.
  inMirror = false;
  private receiver: Receiver | null = null;
  get broadcast() {
    return this.receiver;
  }
  set broadcast(next: Receiver | null) {
    // An edition can change even while the viewer holds the room still.
    // Retire the old picture here instead of waiting for another draw.
    if (this.receiver && this.receiver !== next) this.painter?.releaseBroadcast();
    this.receiver = next;
  }
  // The projection keeps a single clean render of this room behind the
  // city. No second game loop, no hidden movement or clock advancement.
  private city: "paint" | "held" | "planner" | null = null;
  projectCity(mode: "project" | "planner" | null) {
    this.blur();
    this.city = mode === "project" ? "paint" : mode;
  }
  private projectionCamera(): Camera {
    const { width, height } = this.size;
    const { at, head, feet } = this.person!.tall;
    const center = flatten(this.view, [at.x, at.y, (head + feet) / 2]);
    const portrait = width < height * 0.9;
    const zoom = portrait
      ? Math.min(width * 0.33, height * 0.19)
      : Math.min(width * 0.226, height * 0.387);
    return {
      x: center.x + (width * (portrait ? 0.31 : 0.304)) / zoom,
      y: center.y + (height * (portrait ? 0.146 : 0.036)) / zoom,
      zoom,
    };
  }
  private dressed(): Dweller {
    return { ...this.who, look: inMirror(this.who, this.home.wardrobe) };
  }
  /** A change of clothes travels with the room without entering the furniture undo stack. */
  async wear(wardrobe: Wardrobe) {
    if (this.closed || this.seen.locked) return false;
    const withStyle = (home: HomeRoom) => ({ ...home, wardrobe });
    const next = { ...this.who, look: inMirror(this.who, wardrobe) };
    if (!this.person || !(await this.person.become(next, this.person.at, true))) return false;
    if (this.closed) return false;
    if (this.seen.locked) {
      await this.be(this.who, true);
      return false;
    }
    this.past = this.past.map(withStyle);
    this.ahead = this.ahead.map(withStyle);
    const home = withStyle(this.home);
    this.set({ home });
    this.kept(home);
    return true;
  }
  async be(who: Dweller, clothesOnly = false) {
    this.who = who;
    const plan = planOf(this.home.plan);
    await this.person?.become(
      this.dressed(),
      { x: plan.width / 2, y: plan.depth / 2 },
      clothesOnly,
    );
  }
  usesOf(id: number): readonly Use[] {
    const it = this.home.items.find((i) => i.id === id);
    return (it && goodOf(it.good)!.uses) ?? [];
  }
  use(id: number, use: Use, freely = false, preparing = false): boolean {
    if (!this.person) return false;
    this.pick(null);
    this.readying = null;
    const routine = this.guests.routine;
    if (routine?.kind === "shower" && routine.item === id) {
      if (!freely) this.tell("Shower’s occupied. Give them a minute.");
      return false;
    }
    if (!freely && !preparing && this.guests.usingTogether(id, use)) return true;
    const from = this.person.at;
    let doing = doingOf(this.home, from, id, use, this.guests.taken());
    // It is their house.
    if ("reason" in doing && !freely)
      doing = this.guests.makeWay(this.home, from, id, use) ?? doing;
    const reason = "reason" in doing ? doing.reason : freely ? null : this.refuse(use);
    if ("reason" in doing || reason) {
      if (freely) return false;
      this.noise("no");
      this.tell(reason!, true);
      return false;
    }
    this.busyNow();
    this.lastUse = id;
    this.freely = freely ? 12 + Math.random() * 14 : null;
    this.person.use(doing);
    return true;
  }
  getUp() {
    this.busyNow();
    this.person?.stop();
  }
  /** Go and do it, or say why they can't. It counts once they have got there and started. */
  getReady({ ready, how, short }: ReadyChoice, current: Ready | null): boolean {
    if (!how || short || this.seen.locked || this.savingReady || current?.id === ready.id)
      return false;
    if (!this.use(how.item, how.use, false, true)) return false;
    this.readying = { ready, request: { ...how, id: ready.id, replaces: current?.id ?? null } };
    return true;
  }
  private readied(ready: Ready, request: ReadyRequest) {
    if (this.seen.locked || this.savingReady)
      return this.tell("Not yet. Something is waiting on you.", true);
    this.savingReady = true;
    this.prepare(ready, request)
      .then((words) => {
        if (this.closed) return;
        this.noise("rank");
        this.say(ready.done);
        this.tell(words);
      })
      .catch((e: unknown) => {
        if (!this.closed) this.tell(e instanceof Error ? e.message : "That didn't take.", true);
      })
      .finally(() => {
        this.savingReady = false;
      });
  }
  private arrived(d: Doing) {
    const pending = this.readying;
    this.readying = null;
    this.set({ doing: d.use });
    if (d.use === "fuss") return this.company.reached(d);
    if (d.use === "talk" || d.use === "listen") return this.guests.met(d);
    this.company.using(d);
    this.guests.using(d);
    const ready = !this.freely && pending?.request.item === d.item && pending.request.use === d.use;
    if (ready) this.readied(pending.ready, pending.request);
    else if (!this.freely) this.begun(d.use);
    this.switchOn(d);
    // It may be a screen they asked for, and a seat they are in.
    const asked = this.home.items.find((i) => i.id === (d.use === "watch" ? d.screen : d.item));
    if (
      !ready &&
      !this.freely &&
      !this.seen.locked &&
      d.use === "look" &&
      (asked?.good === "mirror" || asked?.good === "wardrobe")
    )
      this.mirror?.();
    const bad = d.use === "sleep" && asked && goodOf(asked.good)!.price <= 50;
    const shout = d.use === "sleep" && !this.freely && bedtimeShout(Math.random);
    if (shout) this.say(shout);
    else if (!ready && Math.random() < 0.75)
      this.say(bad ? LINES.poorSleep : (ABOUT[asked?.good ?? ""] ?? LINES.use[d.use]));
    if (d.use === "sleep" && !this.freely) {
      this.nod = 4.2;
      this.guests.bed();
    }
  }
  private nod = 0;
  /** What anybody is using is on while they use it. */
  switchOn(d: Doing) {
    const turnOn =
      d.use === "dance" || d.use === "cook" || d.use === "game"
        ? d.item
        : d.use === "watch"
          ? (d.screen ?? d.item)
          : d.screen;
    const it = this.home.items.find((i) => i.id === turnOn);
    if (it && !it.on && turnOn !== undefined) this.flipIt(turnOn);
  }
  get gl() {
    return this.painter?.gl ?? null;
  }

  // --- the camera --------------------------------------------------------------------------
  resize() {
    if (this.city === "held") this.city = "paint";
    const box = this.canvas.getBoundingClientRect();
    this.size = { width: Math.max(1, box.width), height: Math.max(1, box.height) };
    this.backingStore(this.compact);
    this.looked = true;
  }
  private compact = false;
  private backingStore(compact: boolean) {
    // Resizing clears the canvas. Paint it this frame even in an idle room.
    this.wake();
    this.compact = compact;
    const { width, height } = this.size;
    this.painter?.resize(width, height, Math.min(compact ? 1.5 : 2, window.devicePixelRatio || 1));
  }
  /** What of the page is under the shelf and the bar. */
  room(top: number, bottom: number, left = 0) {
    this.inset = { top, bottom, left };
  }
  look(by: 1 | -1) {
    this.quarters += by;
    this.noise("turn");
    const to = this.quarters * QUARTER;
    if (this.still) this.yaw = to;
    else this.spin = { from: this.yaw, to, t: 0 };
    this.looked = true;
  }
  /** The last hand-framed view stays untouched until a drag, zoom or pan.
   * Turning the room in close view keeps the player as the pivot. */
  follow() {
    if (this.seen.mode !== "live" || !this.person) return;
    this.set({ following: !this.seen.following });
    this.looked = true;
  }
  private takeCamera() {
    if (!this.seen.following) return;
    Object.assign(this.wanted, this.was, { zoom: this.camera.zoom / this.fit() });
    this.set({ following: false });
  }
  private companion(): V3 | undefined {
    const friend = this.guests.talkingWith;
    if (friend) return [friend.at.x, friend.at.y, friend.head];
    const doing = this.person?.using;
    if (!doing) return;
    if (doing.use === "fuss") {
      const who = whoIs(doing.item);
      return who && this.company.top(who);
    }
    if (doing.use === "watch") {
      const screen = this.home.items.find((i) => i.id === doing.screen);
      if (screen) {
        const good = goodOf(screen.good);
        const height = good?.size[2] ?? 1;
        return [screen.x, screen.y, screen.z + height * (good?.on === "wall" ? 0.5 : 1)];
      }
    }
    return undefined;
  }
  zoom(by: number, at?: { x: number; y: number }) {
    this.takeCamera();
    const was = this.wanted.zoom;
    this.wanted.zoom = Math.max(0.75, Math.min(Math.max(4.2, was), was * by));
    if (at) {
      // Towards what is under the hand.
      const k = 1 / (this.fit() * was) - 1 / (this.fit() * this.wanted.zoom);
      this.wanted.x += (at.x - (this.size.width + this.inset.left) / 2) * k;
      this.wanted.y -= (at.y - this.middle()) * k;
    }
    this.leash();
  }
  centre() {
    if (this.seen.following) this.set({ following: false });
    Object.assign(this.wanted, { x: 0, y: 0, zoom: 1 });
  }
  private leash() {
    const { width, depth } = planOf(this.home.plan);
    const far = (width + depth) * 0.36;
    this.wanted.x = Math.max(-far, Math.min(far, this.wanted.x));
    this.wanted.y = Math.max(-far * 0.75, Math.min(far * 0.75, this.wanted.y));
  }
  private middle() {
    return this.inset.top + (this.size.height - this.inset.top - this.inset.bottom) / 2;
  }
  private fit() {
    const { width: W, depth: D } = planOf(this.home.plan);
    const across = (W + D) * Math.SQRT1_2 + 1.1,
      high = (W + D) * Math.SQRT1_2 * 0.577 + HOME_TALL * 0.82 + 0.9;
    const tall = Math.max(120, this.size.height - this.inset.top - this.inset.bottom);
    const wide = Math.max(160, this.size.width - this.inset.left);
    // On a phone the ends of the room go off the sides, and a thumb brings them back.
    return Math.max(
      Math.min(wide / across, tall / high),
      Math.min(wide / (across * 0.62), (tall / high) * 0.8),
    );
  }
  // Grab the next complete back buffer before WebGL discards it. No
  // second stage, permanent readback or change to the Life thumbnail.
  private print: BlobCallback | null = null;
  private snapshot: Omit<Photo, "jpeg"> | null = null;
  private develop() {
    const shot = this.snapshot;
    this.snapshot = null;
    if (!shot || this.closed || this.guests.privateMoment || this.seen.mode !== "live") return;
    try {
      const jpeg = printOf(this.canvas);
      if (jpeg) {
        const room = keepPhoto(this.home, { ...shot, jpeg });
        if (room !== this.home) {
          this.become(room);
          this.noise("switch");
          this.tell("Added to your photo album.");
          return;
        }
      }
    } catch {
      /* Keep playing if this browser can't read the frame. */
    }
    this.tell("Couldn’t take the photo. Try again.", true);
  }
  photo(done: BlobCallback) {
    if (this.closed || !this.seen.ready || this.seen.failed || this.print || this.inMirror)
      return done(null);
    this.print = done;
  }
  /** Reserve the largest bubble through the exchange so the camera
   * stays steady as speakers change. */
  private conversationHeight = 0;
  private detail = true;
  private cutPreview = false;
  displayPiece(detail: boolean) {
    this.detail = detail;
    const picked = this.home.items.find((i) => i.id === this.preview);
    if (picked && goodOf(picked.good)?.on === "wall") {
      this.quarters = picked.turn;
      this.yaw = this.quarters * QUARTER;
      this.spin = null;
    }
    this.looked = true;
  }
  private previewCamera(id: number) {
    const it = this.home.items.find((i) => i.id === id);
    if (!it) return;
    const good = goodOf(it.good)!;
    const plan = planOf(this.home.plan);
    const [w, d, h] = good.size;
    const dog = it.good === "dock";
    const height = dog ? 0.31 : good.on === "wall" ? it.z : it.z + h / 2;
    const focus = flatten(
      this.view,
      this.detail ? [it.x, it.y, height] : [plan.width / 2, plan.depth / 2, 0.85],
    );
    const across = (plan.width + plan.depth) * Math.SQRT1_2;
    const tall = across * 0.577 + HOME_TALL * 0.82;
    const tabletop = good.on === "top";
    const x = this.detail
      ? Math.max(dog ? 3 : tabletop ? 0.65 : 1.8, (w + d) * 1.04)
      : across + 0.4;
    const y = this.detail
      ? Math.max(dog ? 1.9 : tabletop ? 0.46 : 1.22, (w + d) * 0.48 + h * 1.12)
      : tall + 0.5;
    Object.assign(this.camera, focus, {
      zoom: Math.min(this.size.width / x, this.size.height / y),
    });
  }
  private aim(dt: number) {
    if (!this.guests.talkingWith || this.seen.clear || !this.seen.following)
      this.conversationHeight = 0;
    const { width: W, depth: D } = planOf(this.home.plan);
    const pan = (460 * dt) / this.camera.zoom;
    const go = (keys: string[], x: number, y: number) => {
      if (keys.some((k) => this.keys.has(k))) {
        this.takeCamera();
        this.wanted.x += x * pan;
        this.wanted.y += y * pan;
        this.leash();
      }
    };
    go(["a", "ArrowLeft"], -1, 0);
    go(["d", "ArrowRight"], 1, 0);
    go(["w", "ArrowUp"], 0, 1);
    go(["s", "ArrowDown"], 0, -1);
    const c = flatten(this.view, [W / 2, D / 2, 0.82]);
    const close =
      this.seen.following && this.person
        ? closeShot(
            this.view,
            {
              width: Math.max(160, this.size.width - this.inset.left),
              height: Math.max(120, this.size.height - this.inset.top - this.inset.bottom),
            },
            this.person.tall,
            this.person.facing,
            this.companion(),
            this.conversationHeight,
            this.guests.companyInView,
          )
        : null;
    const zoom = close ? close.zoom : this.fit() * this.wanted.zoom;
    const x = close ? close.x - c.x : this.wanted.x;
    const y = close ? close.y - c.y : this.wanted.y;
    const k = this.still || !this.painter ? 1 : 1 - Math.exp(-dt * (close ? 8 : 14));
    this.camera.zoom += (zoom - this.camera.zoom) * k;
    const off = (this.middle() - this.size.height / 2) / this.camera.zoom;
    const panBy = close && this.spin ? 1 : k;
    this.camera.x =
      c.x + (this.was.x += (x - this.was.x) * panBy) - this.inset.left / (2 * this.camera.zoom);
    this.camera.y = c.y + (this.was.y += (y - this.was.y) * panBy) + off;
  }
  private readonly was = { x: 0, y: 0 };

  /** Where on the page somewhere in the room is, and how many pixels a metre is. */
  readonly onPage = (at: V3) => ({
    ...onScreen(this.view, this.camera, this.size, at),
    metre: this.camera.zoom,
  });
  /** Everybody on their feet, for a cat to go round. */
  get feet() {
    return this.guests.feet;
  }
  /** Whatever they were on their way to do, they are doing something else. */
  busyNow() {
    this.guests.interrupt(false);
    this.nod = 0;
    this.readying = null;
    this.freely = null;
  }

  // --- the hand ----------------------------------------------------------------------------
  private sightAt(p: { x: number; y: number }) {
    return sight(this.view, this.camera, this.size, p);
  }
  private floorAt(p: { x: number; y: number }, z = 0): V3 {
    return meets(this.sightAt(p), 2, z)!;
  }
  private wallAt(p: { x: number; y: number }): { side: Side; along: number; z: number } | null {
    const plan = planOf(this.home.plan);
    const line = this.sightAt(p);
    let best: { side: Side; along: number; z: number; off: number } | null = null;
    for (const side of wallsSeen(this.view)) {
      const flat = side === "back" || side === "front";
      const hit = meets(
        line,
        flat ? 1 : 0,
        side === "back" ? plan.depth : side === "right" ? plan.width : 0,
      );
      if (!hit) continue;
      const along = flat ? hit[0] : hit[1];
      const long = wallLength(plan, side);
      // How far past the ends or the top of it: nearest wins.
      const off = Math.max(0, -along, along - long) + Math.max(0, -hit[2], hit[2] - HOME_TALL);
      if (!best || off < best.off)
        best = { side, along: Math.max(0, Math.min(long - 1e-3, along)), z: hit[2], off };
    }
    return best;
  }
  private static readonly TURN: Record<Side, Turn> = { back: 0, left: 1, front: 2, right: 3 };
  /** Where what is in the hand would go. */
  private reach() {
    const { tool } = this.seen;
    if (tool.kind !== "place" && tool.kind !== "move") return void (this.wish = null);
    if (!this.hand.over) return void (this.wish = null);
    const { home } = this;
    const it = tool.kind === "move" ? home.items.find((i) => i.id === tool.id) : undefined;
    const id = tool.kind === "place" ? tool.good : it?.good;
    if (!id) return void this.drop();
    const good = goodOf(id)!;
    const p = this.hand;
    let wish: Wish;
    if (good.on === "wall") {
      const on = this.wallAt(p);
      if (!on) return;
      const [x, y] = onWall(planOf(home.plan), on.side, on.along, 0);
      wish = { good: id, x, y, z: on.z, turn: HomeStage.TURN[on.side] };
    } else {
      let at = this.floorAt(
        p,
        good.on === "ceiling"
          ? HOME_TALL - good.size[2] * 0.7
          : good.on === "top"
            ? good.size[2] * 0.3
            : Math.min(0.4, good.size[2] * 0.35),
      );
      let on: Item | undefined;
      if (good.on === "top") {
        // A table under the hand, at the height its top is.
        for (const t of home.items) {
          const g = goodOf(t.good)!;
          if (g.holds === undefined || t.z || t.id === it?.id) continue;
          const q = this.floorAt(p, g.holds + good.size[2] * 0.3);
          const [w, d] = t.turn % 2 ? [g.size[1], g.size[0]] : [g.size[0], g.size[1]];
          if (Math.abs(q[0] - t.x) < w / 2 && Math.abs(q[1] - t.y) < d / 2) {
            const [iw, id2] =
              tool.turn % 2 ? [good.size[1], good.size[0]] : [good.size[0], good.size[1]];
            const keep = (v: number, mid: number, room: number) =>
              Math.max(mid - Math.max(0, room), Math.min(mid + Math.max(0, room), v));
            at = [keep(q[0], t.x, (w - iw) / 2), keep(q[1], t.y, (d - id2) / 2), 0];
            on = t;
          }
        }
      }
      const { width, depth } = planOf(home.plan);
      const spot = {
        x: Math.max(0, Math.min(width, at[0])),
        y: Math.max(0, Math.min(depth, at[1])),
      };
      const turn =
        this.turnedByHand || good.on !== "floor" ? tool.turn : turnHere(home, spot, tool.turn);
      wish = squareUp(home, { good: id, ...spot, turn });
      // The grid is the floor's: on a table a thing goes where the hand is.
      if (on) wish = { ...wish, x: Math.round(spot.x * 40) / 40, y: Math.round(spot.y * 40) / 40 };
    }
    if (good.on === "wall") wish = squareUp(home, wish);
    const fit = fitOf(home, wish, it?.id);
    this.wish = { wish, fit };
    const poor = costOf(tool) > home.eurobucks;
    this.hinted(
      !fit.ok
        ? { words: fit.reason, bad: true }
        : poor
          ? { words: `${good.price}eb. You have ${home.eurobucks}eb.`, bad: true }
          : null,
    );
  }
  private sweepOver() {
    const { tool } = this.seen;
    this.brush = null;
    if (tool.kind !== "paint" || !this.hand.over) return;
    const { home } = this;
    const plan = planOf(home.plan);
    const all = (n: number) => Array.from({ length: n }, (_, i) => i);
    const whole = tool.whole !== this.keys.has("Shift");
    let patch: Patch;
    if (tool.what === "floor") {
      const [x, y] = this.floorAt(this.hand);
      if (x < 0 || y < 0 || x >= plan.width || y >= plan.depth) return this.hinted(null);
      patch = {
        what: "floor",
        cells: whole ? all(plan.width * plan.depth) : [Math.floor(y) * plan.width + Math.floor(x)],
      };
    } else {
      const on = this.wallAt(this.hand);
      if (!on || on.z < -0.3 || on.z > HOME_TALL + 0.3) return this.hinted(null);
      patch = {
        what: "wall",
        side: on.side,
        cells: whole ? all(wallLength(plan, on.side)) : [Math.floor(on.along)],
      };
    }
    const { cells, price } = paintPrice(home, patch, tool.finish);
    this.brush = { patch, cells, price };
    const each = finishPrice(tool.what, tool.finish);
    this.hinted(
      !cells.length
        ? { words: "It's like that already.", bad: false }
        : {
            words: each
              ? `${price}eb for ${cells.length} m${tool.what === "floor" ? "²" : ""}`
              : "Free: it's what was there.",
            bad: price > home.eurobucks,
          },
    );
  }
  private hinted(hint: Seen["hint"]) {
    const was = this.seen.hint;
    if (was?.words !== hint?.words || was?.bad !== hint?.bad) this.set({ hint });
  }
  /** Let go of it, or lay it on. */
  private act(more: boolean) {
    const { tool } = this.seen;
    if (tool.kind === "paint") {
      this.sweepOver();
      if (!this.brush) return;
      const { patch } = this.brush;
      if (this.settle(paint(this.home, patch, tool.finish), "paint")) this.sweepOver();
      return;
    }
    if (tool.kind !== "place" && tool.kind !== "move") return;
    this.reach();
    const w = this.wish;
    if (!w) return;
    const good = goodOf(w.wish.good)!;
    if (tool.kind === "place" && tool.box !== undefined) {
      if (!this.settle(unpack(this.home, tool.box, w.wish), "place")) return;
      this.landed(tool.box, w.wish);
      this.drop();
      return;
    }
    if (tool.kind === "place") {
      const first = !this.home.items.some((i) => i.good === good.id);
      const out = buy(this.home, w.wish, tool, { anywhere: this.playMoney });
      if (!this.settle(out, "buy")) return;
      this.landed(out.ok ? out.id! : 0, w.wish);
      if (first && Math.random() < 0.6)
        this.say(good.price >= 500 ? LINES.big : LINES.buy[good.cat]);
      if (!more || good.price > this.home.eurobucks) this.drop();
      return;
    }
    if (this.settle(move(this.home, tool.id, w.wish), "place")) {
      this.landed(tool.id, w.wish);
      this.drop();
    } else if (tool.dragged) this.drop();
  }
  private landed(id: number, at: Wish) {
    this.landing = { id, t: 0 };
    const good = goodOf(at.good)!;
    this.noise("place", Math.min(1, good.size[0] * good.size[1] * good.size[2]));
    const it = this.home.items.find((i) => i.id === id);
    if (it && good.on !== "wall" && good.on !== "ceiling") this.puffs(it, good.size);
  }
  private puffs(at: { x: number; y: number; z: number }, [w, d]: readonly number[]) {
    if (this.still) return;
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + Math.random() * 0.3;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      this.dust.push({
        at: [at.x + (c * w!) / 1.9, at.y + (s * d!) / 1.9, at.z + 0.05],
        speed: [
          c * (0.5 + Math.random() * 0.5),
          s * (0.5 + Math.random() * 0.5),
          0.12 + Math.random() * 0.25,
        ],
        t: 0,
        size: 0.07 + Math.random() * 0.08,
      });
    }
  }

  down(e: PointerEvent) {
    this.wake();
    const p = this.place(e);
    this.bored = 0;
    this.touches.set(e.pointerId, p);
    this.canvas.setPointerCapture(e.pointerId);
    if (this.touches.size === 2) {
      this.takeCamera();
      const [a, b] = [...this.touches.values()] as [Hand, Hand];
      this.pinch = {
        far: Math.hypot(a.x - b.x, a.y - b.y),
        zoom: this.wanted.zoom,
        x: (a.x + b.x) / 2,
        y: (a.y + b.y) / 2,
      };
      this.drag = null;
      this.hand.over = false;
      this.wish = this.brush = null;
      return;
    }
    this.hand = { ...p, over: true };
    const { tool, mode } = this.seen;
    const item = this.under(p, e.pointerType === "mouse" ? 7 : 14);
    this.over = item;
    const holding = tool.kind === "place" || tool.kind === "move" || tool.kind === "paint";
    this.drag = {
      id: e.pointerId,
      ...p,
      far: 0,
      button: e.button,
      item,
      what:
        e.button === 0 && !holding && mode === "decorate" && this.isItem(item) ? "item" : "wait",
    };
    if (holding && e.pointerType !== "mouse") this.looked = true;
  }
  move(e: PointerEvent) {
    this.wake();
    const p = this.place(e);
    this.bored = 0;
    if (this.touches.has(e.pointerId)) this.touches.set(e.pointerId, p);
    if (this.pinch && this.touches.size >= 2) {
      const [a, b] = [...this.touches.values()] as [Hand, Hand];
      const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      const want = this.pinch.zoom * (Math.hypot(a.x - b.x, a.y - b.y) / this.pinch.far);
      this.zoom(want / this.wanted.zoom, mid);
      this.wanted.x -= (mid.x - this.pinch.x) / this.camera.zoom;
      this.wanted.y += (mid.y - this.pinch.y) / this.camera.zoom;
      Object.assign(this.pinch, mid);
      this.leash();
      return;
    }
    const d = this.drag;
    if (d && d.id === e.pointerId) {
      const [dx, dy] = [p.x - this.hand.x, p.y - this.hand.y];
      d.far = Math.max(d.far, Math.hypot(p.x - d.x, p.y - d.y));
      const { tool } = this.seen;
      const touch = e.pointerType !== "mouse";
      const carrying = tool.kind === "place" || tool.kind === "move";
      if (d.what === "item" && d.far > 7) {
        this.lift(d.item, true);
        d.what = "wait";
      } else if (
        d.what === "wait" &&
        d.far > 7 &&
        !(tool.kind === "move" && tool.dragged) &&
        !(touch && carrying)
      )
        d.what = "pan";
      if (d.what === "pan") {
        this.takeCamera();
        this.wanted.x -= dx / this.camera.zoom;
        this.wanted.y += dy / this.camera.zoom;
        this.leash();
        this.was.x = this.wanted.x;
        this.was.y = this.wanted.y;
      }
    }
    this.hand = { ...p, over: true };
    this.looked = true;
  }
  up(e: PointerEvent) {
    this.wake();
    const p = this.place(e);
    this.touches.delete(e.pointerId);
    if (this.pinch) {
      if (!this.touches.size) this.pinch = null;
      return;
    }
    const d = this.drag;
    this.drag = null;
    if (!d || d.id !== e.pointerId) return;
    this.hand = { ...p, over: true };
    const { tool } = this.seen;
    if (d.button === 2) {
      if (d.far < 7) {
        if (tool.kind === "place" || tool.kind === "move") this.turnIt(1);
        else if (tool.kind === "paint") this.drop();
      }
    } else if (d.what !== "pan") {
      if (tool.kind !== "hand") this.act(e.shiftKey);
      else this.tap(d.item, p);
    }
    if (e.pointerType !== "mouse") {
      this.hand.over = false;
      this.over = 0;
      this.wish = this.brush = null;
    }
  }
  /** It went somewhere else: a call, or the page took it. */
  cancel(e: PointerEvent) {
    this.touches.delete(e.pointerId);
    if (!this.touches.size) this.pinch = null;
    this.drag = null;
    const { tool } = this.seen;
    if (tool.kind === "move" && tool.dragged) this.drop();
  }
  away() {
    this.hand.over = false;
    this.over = 0;
    this.wish = this.brush = null;
    if (this.seen.hint) this.set({ hint: null });
  }
  wheel(e: WheelEvent) {
    this.wake();
    this.bored = 0;
    this.zoom(Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0014)), this.place(e));
  }
  private place(e: MouseEvent) {
    const box = this.canvas.getBoundingClientRect();
    return { x: e.clientX - box.left, y: e.clientY - box.top };
  }
  private isItem(id: number) {
    return this.home.items.some((i) => i.id === id);
  }
  /** What a click here is about. Somebody aiming at a chair leg means the chair, and somebody
   * aiming at a rug means to walk on it, unless they are decorating. */
  private under(p: { x: number; y: number }, near = 7) {
    if (!this.painter) return 0;
    const { mode } = this.seen;
    const who = mode === "live" && this.company.at(p, near);
    if (who) return WHO[who];
    const guest = mode === "live" && this.guests.at(p, near);
    if (guest) return guest;
    const good = (id: number) => goodOf(this.home.items.find((i) => i.id === id)?.good ?? "");
    const walked = (id: number) => mode === "live" && good(id)?.on === "rug";
    const id = this.painter.pickAt(this.camera, p.x, p.y);
    if (id && good(id)?.on !== "rug") return id;
    const by = this.painter.pickAt(this.camera, p.x, p.y, near);
    if (by && by !== id && !walked(by)) return by;
    const [x, y] = this.floorAt(p);
    const on = this.home.items.find(
      (i) => !i.z && goodOf(i.good)!.on === "floor" && holds(itemBox(i), { x, y }),
    );
    return on?.id ?? (walked(id) ? 0 : id);
  }
  /** A click with nothing in the hand. */
  private tap(id: number, p: { x: number; y: number }) {
    const { mode, picked } = this.seen;
    const who = whoIs(id);
    if (who) return this.company.pick(who);
    if (isGuest(id)) return this.guests.pick(id);
    if (id === BOXES) return void (this.seen.locked || this.boxes());
    const mess = this.home.mess.find((m) => m.id === id);
    if (mess) {
      const out = sweep(this.home, id);
      if (this.settle(out, "sweep")) {
        this.puffs({ ...mess, z: 0 }, [0.3, 0.3]);
        if (!this.home.mess.length) this.say(LINES.clean);
      }
      return;
    }
    const it = this.home.items.find((i) => i.id === id);
    if (mode === "decorate") return this.pick(it && it.id !== picked ? it.id : null);
    if (picked !== null || this.seen.pet || this.seen.guest) this.pick(null);
    if (!it) {
      const [x, y] = this.floorAt(p);
      const { width, depth } = planOf(this.home.plan);
      if (x > -0.2 && y > -0.2 && x < width + 0.2 && y < depth + 0.2) {
        if (this.person?.goTo(this.home, { x, y })) this.busyNow();
      }
      return;
    }
    const uses = this.usesOf(it.id);
    // Instant uses stay one tap. Show the card first for anything that can cost time.
    const good = goodOf(it.good)!;
    const about = !!it.mark || !!good.shows;
    if (!uses.length && switches(it) && !about) return this.flipIt(it.id);
    if (uses.length === 1 && !switches(it) && !offersPreparation(good))
      return void this.use(it.id, uses[0]!);
    if (uses.length || switches(it) || about) return this.pick(picked === it.id ? null : it.id);
    this.tell(good.line);
  }
  key(e: KeyboardEvent, down: boolean) {
    this.wake();
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (!down) {
      this.keys.delete(k);
      if (k === "Shift") this.looked = true;
      return;
    }
    this.bored = 0;
    const { mode, picked, tool } = this.seen;
    if (e.ctrlKey || e.metaKey) {
      if (k === "z") {
        e.preventDefault();
        if (e.shiftKey) this.redo();
        else this.undo();
      } else if (k === "y") {
        e.preventDefault();
        this.redo();
      }
      return;
    }
    if (k === "Shift") this.looked = true;
    if (!e.repeat) this.keys.add(k);
    if (e.repeat) return;
    if (k === "f" && !e.altKey) this.follow();
    else if (k === "q") this.look(-1);
    else if (k === "e") this.look(1);
    else if (k === "r" || k === "." || k === ",") this.turnIt(k === "," || e.shiftKey ? -1 : 1);
    else if (k === "b") this.mode(mode === "live" ? "decorate" : "live");
    else if (k === "c" && picked !== null && mode === "decorate") this.another(picked);
    else if ((k === "Delete" || k === "Backspace") && mode === "decorate") {
      const id = tool.kind === "move" ? tool.id : picked;
      if (id !== null) this.sellIt(id);
    } else if (k === "Escape") {
      if (this.seen.clear) this.set({ clear: false });
      else if (tool.kind !== "hand") this.drop();
      else if (picked !== null || this.seen.pet || this.seen.guest) this.pick(null);
      else if (mode === "decorate") this.mode("live");
      else if (this.seen.following) this.follow();
      else this.getUp();
    }
  }
  /** Whatever was held down is not any more. */
  blur() {
    this.keys.clear();
    this.before(false);
  }

  // --- every frame -------------------------------------------------------------------------
  private awakeUntil = 0;
  private pendingMs = 0;
  private wake() {
    this.awakeUntil = performance.now() + 650;
  }
  private readonly resetClock = () => {
    this.wake();
    this.pendingMs = 0;
    this.last = performance.now();
  };
  private readonly tick = (now: number) => {
    if (this.closed) return;
    this.frames = requestAnimationFrame(this.tick);
    const { painter, person } = this;
    if (!painter || !person) return;
    // A frame can be stamped from before the room was ready, and time never runs backwards here.
    const elapsed = now - this.last;
    this.last = now;
    if (
      document.hidden ||
      this.inMirror ||
      this.city === "held" ||
      this.city === "planner" ||
      this.broadcast?.watching
    ) {
      this.pendingMs = 0;
      return;
    }
    const mode = graphicsMode();
    const mobile = smallScreen(this.size);
    const lean = this.budget.sample(elapsed, mobile, mode);
    const compact = lean && (mobile || mode === "performance");
    if (compact !== this.compact && !this.print) this.backingStore(compact);
    // Sample real RAF gaps above, never an intentional gap between paints.
    // Keep the ambient motion and its clock at rest, but draw at most about
    // 30 times a second. The next interaction bypasses this immediately.
    const ms = Math.min(120, foregroundTime(elapsed) + this.pendingMs);
    if (
      ms < 31 &&
      now >= this.awakeUntil &&
      (mode === "performance" || (mobile && mode === "auto")) &&
      painter.finished &&
      !this.looked &&
      !this.spin &&
      !this.print &&
      !this.city &&
      !this.landing &&
      !this.keys.size &&
      !this.touches.size &&
      !this.company.dot &&
      this.seen.mode === "live" &&
      !this.seen.guests.length &&
      !person.doing &&
      !person.walking &&
      person.resting > 0.65
    ) {
      this.pendingMs = ms;
      return;
    }
    this.pendingMs = 0;
    const dt = ms / 1000;
    const turning = !this.city && !!this.spin;
    if (this.spin) {
      this.spin.t = Math.min(1, this.spin.t + dt / 0.42);
      const { from, to, t } = this.spin;
      this.yaw = from + (to - from) * ease(t);
      if (t >= 1) this.spin = null;
      this.looked = true;
    }
    // Keep the resident in profile facing the model, independent of the
    // camera they chose for decorating. The saved view never changes.
    const yaw = this.city ? person.facing - Math.PI / 4 + 0.42 : this.yaw;
    // Include the final angle in the cheap turn. Refine it in subsequent
    // frames while the displayed depth and selection still match that angle.
    const quick =
      !this.print &&
      !this.city &&
      (mode === "performance" || (mobile && mode === "auto" && turning));
    painter.setYaw(yaw, quick ? turning : !this.city && !!this.spin);
    this.view = viewFrom(yaw);
    if (!this.city) {
      if (this.preview !== undefined) {
        if (!this.still) this.company.live(dt);
        this.previewCamera(this.preview);
      } else {
        this.words(ms);
        const steps = motionSteps(ms);
        for (let i = 0; i < steps; i++) {
          this.alone(dt / steps);
          person.update(ms / steps, this.home);
          this.company.live(dt / steps);
          this.guests.live(dt / steps);
          this.aim(dt / steps);
        }
      }
    }
    if (this.looked && !this.spin) {
      this.looked = false;
      const { tool } = this.seen;
      if (tool.kind === "paint") this.sweepOver();
      else if (tool.kind !== "hand") this.reach();
      else this.over = this.hand.over && this.drag?.what !== "pan" ? this.under(this.hand) : 0;
      this.canvas.style.cursor = tool.kind !== "hand" ? "crosshair" : this.over ? "pointer" : "";
    }
    const { tool, before, picked } = this.seen;
    if (this.landing && (this.landing.t += dt) > 1.6) this.landing = null;
    const shown = before ? this.first() : this.home;
    const hidden = new Set([...person.hides(this.home), ...this.guests.hides(this.home)]);
    if (!before) {
      if (tool.kind === "move") for (const it of withTops(this.home, tool.id)) hidden.add(it.id);
      if (this.landing && this.landing.t < 0.2)
        for (const it of withTops(this.home, this.landing.id)) hidden.add(it.id);
    }
    const sleeper = !before && person.using?.use === "sleep" ? person.using.item : undefined;
    painter.setHome(before ? shown : this.asLit(shown), before ? undefined : hidden, sleeper);
    const over = before || tool.kind !== "hand" || this.over < BOXES ? 0 : this.over;
    const clean = this.seen.clear || !!this.print || !!this.city || !!this.snapshot;
    const group = this.snapshot
      ? groupCamera(this.view, this.size, [person.tall, ...this.guests.companyInView])
      : null;
    const { at } = person.tall;
    const right = this.view.right;
    painter.frame(
      now,
      this.city ? this.projectionCamera() : (group ?? this.camera),
      (live) => {
        if (before) return;
        if (!this.city) this.paintedOver(live, now);
        if (this.preview === undefined) person.draw(live, this.home, now, !!this.city);
        this.guests.draw(live, now);
        this.company.draw(live, now);
        this.inHand(live, now);
        this.inAir(live, dt);
      },
      {
        broadcast: this.broadcast,
        freeze: this.guests.paused,
        hold:
          !!this.city ||
          before ||
          this.seen.mode !== "live" ||
          this.seen.dark ||
          this.seen.doing === "sleep",
        projector: this.city
          ? {
              item: -1,
              at: [at.x + right[0] * 1.42, at.y + right[1] * 1.42, 1.14],
              color: [0.38, 10, 13],
              reach: 3.7,
              wide: [0.52, 0.52, 0.34],
              down: false,
            }
          : null,
        pick: clean ? 0 : (picked ?? 0),
        over: clean ? 0 : over,
        still: this.still,
        // A requested photograph gets the full soft shadows even on a slow screen.
        lean: lean && !this.print && !this.snapshot,
        quick,
        capture: !!this.print || !!this.snapshot,
        cutRoom: this.cutPreview,
      },
    );
    this.cutPreview = false;
    if (this.city) {
      this.city = "held";
      return;
    }
    if (this.snapshot) this.develop();
    if (this.print) {
      const done = this.print;
      this.print = null;
      try {
        this.canvas.toBlob(done, "image/png");
      } catch {
        done(null);
      }
    }
    this.hang();
  };
  private bare: HomeRoom | null = null;
  private first() {
    return (this.bare ??= moveIn(this.home.plan, { look: this.home.look }));
  }
  private words(ms: number) {
    if (this.seen.said && (this.saidFor -= ms) <= 0) this.set({ said: null });
    if (this.seen.bubble && (this.bubbleFor -= ms) <= 0) this.set({ bubble: null });
  }
  /** Left to themselves, people find something to do. */
  private alone(dt: number) {
    const { person } = this;
    if (!person || this.seen.mode !== "live" || this.seen.playing) return;
    if (person.using) {
      if (this.nod > 0 && (this.nod -= dt) <= 0 && person.using.use === "sleep") {
        // A night, in a second and a half.
        this.set({ dark: true });
        const shut = new Promise((go) => window.setTimeout(go, 900));
        void Promise.all([
          this.night().catch((e: unknown) => {
            this.tell(e instanceof Error ? e.message : "No sleep tonight.", true);
            return null;
          }),
          shut,
        ]).then(([hour]) => {
          if (this.closed) return;
          if (hour) this.hour(hour);
          this.guests.morning();
          person.stop();
          window.setTimeout(() => this.closed || this.set({ dark: false }), 500);
        });
      }
      if (this.freely !== null && (this.freely -= dt) <= 0) {
        this.freely = null;
        person.stop();
      }
      return;
    }
    if (
      person.doing ||
      person.walking ||
      this.still ||
      this.guests.inConversation ||
      this.guests.routine
    )
      return void (this.bored = 0);
    this.bored += dt;
    if (this.bored < 11) return;
    this.bored = 0;
    const list = this.home.items.flatMap(({ id }) => {
      if (id === this.lastUse) return [];
      const use = this.usesOf(id).find((u) => u !== "sleep" && u !== "shower" && u !== "soak");
      return use ? [{ id, use }] : [];
    });
    const it = list[Math.floor(Math.random() * list.length)];
    if (it) return void this.use(it.id, it.use, true);
    const { width, depth } = planOf(this.home.plan);
    person.goTo(this.home, {
      x: 0.6 + Math.random() * (width - 1.2),
      y: 0.6 + Math.random() * (depth - 1.2),
    });
    if (Math.random() < 0.5) this.say(LINES.empty);
  }
  /** Paint, before anybody has paid for it, and the grid while something is in the hand. */
  private paintedOver(live: Live, now: number) {
    const { tool } = this.seen;
    const plan = planOf(this.home.plan);
    const { brush } = this;
    if (tool.kind === "paint" && brush) {
      const dear = brush.price > this.home.eurobucks;
      const lit = 0.5 + 0.5 * Math.sin(now / 260);
      if (brush.patch.what === "floor") {
        const { width, depth } = plan;
        const list =
          brush.patch.cells.length > 1 && brush.cells.length === brush.patch.cells.length
            ? [[0, 0, width, depth]]
            : brush.cells.map((c) => [c % width, Math.floor(c / width), 1, 1]);
        for (const [x, y, w, h] of list as [number, number, number, number][]) {
          const z = 0.004;
          live.finish(
            [
              [x, y, z],
              [x + w, y, z],
              [x + w, y + h, z],
              [x, y + h, z],
            ],
            "floor",
            tool.finish,
            { u: x / 2, v: -y / 2, w: w / 2, h: -h / 2 },
          );
          if (dear)
            live.flat(
              [
                [x, y, z],
                [x + w, y, z],
                [x + w, y + h, z],
                [x, y + h, z],
              ],
              "ink",
              [0.9, 0.1, 0.12, 0.3],
            );
        }
      } else {
        const { side } = brush.patch;
        const holes = [
          ...(plan.door.side === side ? [{ from: 0, to: 2.15, ...plan.door }] : []),
          ...plan.windows.filter((w) => w.side === side),
        ];
        for (const c of brush.cells) {
          // A metre of it at a time, round any hole.
          const hole = holes.find((h) => c + 0.5 > h.at && c + 0.5 < h.at + h.wide);
          const bits = hole
            ? [
                [0, hole.from ?? 0],
                [hole.to ?? HOME_TALL, HOME_TALL],
              ]
            : [[0, HOME_TALL]];
          for (const [low, high] of bits as [number, number][]) {
            if (high - low < 0.01) continue;
            const flip = side === "left" || side === "front";
            const [a, b] = flip ? [c + 1, c] : [c, c + 1];
            const q = (along: number, z: number) => onWall(plan, side, along, z, -0.006);
            const corners = [q(a, low), q(b, low), q(b, high), q(a, high)] as const;
            live.finish(corners, "wall", tool.finish, {
              u: a / 2,
              v: 1 - low / HOME_TALL,
              w: (b - a) / 2,
              h: -(high - low) / HOME_TALL,
            });
            if (dear) live.flat(corners, "ink", [0.9, 0.1, 0.12, 0.3]);
          }
        }
      }
      // An edge on it, so it is clear how much is being talked about.
      this.edge(live, brush.patch, 0.3 + 0.3 * lit);
    }
    if ((tool.kind === "place" || tool.kind === "move") && this.wish) this.grid(live);
  }
  private edge(live: Live, patch: Patch, by: number) {
    const plan = planOf(this.home.plan);
    const ink = [1, 0.86, 0.5, by] as const;
    const wide = 0.02;
    if (patch.what === "floor") {
      const one = patch.cells.length === 1;
      const c = patch.cells[0]!;
      const [x, y, w, h] = one
        ? [c % plan.width, Math.floor(c / plan.width), 1, 1]
        : [0, 0, plan.width, plan.depth];
      this.frame(live, x!, y!, w!, h!, 0.008, wide, ink);
      return;
    }
    const [a, b] = [Math.min(...patch.cells), Math.max(...patch.cells) + 1];
    const q = (along: number, z: number) => onWall(plan, patch.side, along, z, -0.01);
    const strip = (x0: number, x1: number, z0: number, z1: number) =>
      live.flat([q(x0, z0), q(x1, z0), q(x1, z1), q(x0, z1)], "ink", ink);
    strip(a, b, 0, wide);
    strip(a, b, HOME_TALL - wide, HOME_TALL);
    strip(a, a + wide, 0, HOME_TALL);
    strip(b - wide, b, 0, HOME_TALL);
  }
  private frame(
    live: Live,
    x: number,
    y: number,
    w: number,
    h: number,
    z: number,
    wide: number,
    ink: readonly [number, number, number, number],
  ) {
    const strip = (a: number, b: number, c: number, d: number) =>
      live.flat(
        [
          [a, b, z],
          [c, b, z],
          [c, d, z],
          [a, d, z],
        ],
        "ink",
        ink,
      );
    strip(x, y, x + w, y + wide);
    strip(x, y + h - wide, x + w, y + h);
    strip(x, y + wide, x + wide, y + h - wide);
    strip(x + w - wide, y + wide, x + w, y + h - wide);
  }
  private grid(live: Live) {
    const { wish, fit } = this.wish!;
    const good = goodOf(wish.good)!;
    const plan = planOf(this.home.plan);
    const ink = (fit.ok ? [0.45, 1, 0.72, 0.5] : [1, 0.24, 0.26, 0.62]) as readonly [
      number,
      number,
      number,
      number,
    ];
    if (good.on === "wall") {
      const side = SIDES.find((s) => HomeStage.TURN[s] === wish.turn)!;
      const along = side === "back" || side === "front" ? wish.x : wish.y;
      const [w, h, z] = [good.size[0] / 2 + 0.05, good.size[2] / 2 + 0.05, wish.z ?? 1.5];
      const q = (a: number, up: number) => onWall(plan, side, along + a, z + up, -0.008);
      live.flat([q(-w, -h), q(w, -h), q(w, h), q(-w, h)], "ink", [ink[0], ink[1], ink[2], 0.2]);
      return;
    }
    const [w, d] = wish.turn % 2 ? [good.size[1], good.size[0]] : [good.size[0], good.size[1]];
    const z = (fit.ok ? fit.z : 0) + 0.012;
    if (z < 0.1)
      for (
        let x = Math.max(0, Math.floor(wish.x - w / 2) - 1);
        x <= Math.min(plan.width, Math.ceil(wish.x + w / 2) + 1);
        x += 0.5
      ) {
        const [low, high] = [
          Math.max(0, wish.y - d / 2 - 0.9),
          Math.min(plan.depth, wish.y + d / 2 + 0.9),
        ];
        live.flat(
          [
            [x - 0.006, low, z],
            [x + 0.006, low, z],
            [x + 0.006, high, z],
            [x - 0.006, high, z],
          ],
          "ink",
          [1, 1, 1, 0.12],
        );
      }
    if (z < 0.1)
      for (
        let y = Math.max(0, Math.floor(wish.y - d / 2) - 1);
        y <= Math.min(plan.depth, Math.ceil(wish.y + d / 2) + 1);
        y += 0.5
      ) {
        const [low, high] = [
          Math.max(0, wish.x - w / 2 - 0.9),
          Math.min(plan.width, wish.x + w / 2 + 0.9),
        ];
        live.flat(
          [
            [low, y - 0.006, z],
            [high, y - 0.006, z],
            [high, y + 0.006, z],
            [low, y + 0.006, z],
          ],
          "ink",
          [1, 1, 1, 0.12],
        );
      }
    const [x0, y0] = [wish.x - w / 2, wish.y - d / 2];
    live.flat(
      [
        [x0, y0, z],
        [x0 + w, y0, z],
        [x0 + w, y0 + d, z],
        [x0, y0 + d, z],
      ],
      "ink",
      [ink[0], ink[1], ink[2], 0.2],
    );
    this.frame(live, x0, y0, w, d, z + 0.002, 0.025, ink);
    // Which way is its front.
    if (good.on === "floor" || good.on === "top") {
      const f = FACES[wish.turn]!;
      const far = good.size[1] / 2;
      const [cx, cy] = [wish.x + f.x * (far + 0.18), wish.y + f.y * (far + 0.18)];
      const [sx, sy] = [-f.y * 0.09, f.x * 0.09];
      const tip: V3 = [cx + f.x * 0.1, cy + f.y * 0.1, z + 0.003];
      live.flat(
        [[cx + sx, cy + sy, z + 0.003], [cx - sx, cy - sy, z + 0.003], tip, tip],
        "ink",
        ink,
      );
    }
  }
  /** What is up in the air, and what has just come down. */
  private inHand(live: Live, now: number) {
    const { tool } = this.seen;
    const { home, landing } = this;
    if (landing && landing.t < 1.6) {
      const it = home.items.find((i) => i.id === landing.id);
      // Down with a bounce, and then left to the picture once the picture has it.
      const t = Math.min(1, landing.t / 0.2);
      const z = this.still || t >= 1 ? 0 : (1 - t * t) * 0.16;
      const caught = landing.t > 0.2 && this.painter!.settled;
      if (!it || caught) this.landing = null;
      if (it)
        for (const one of withTops(home, it.id))
          live.thing(one, { x: one.x, y: one.y, z: one.z + z, turn: one.turn * QUARTER });
    }
    if (!this.wish || (tool.kind !== "place" && tool.kind !== "move")) return;
    const { wish, fit } = this.wish;
    const good = goodOf(wish.good)!;
    const poor = costOf(tool) > home.eurobucks;
    const good2go = fit.ok && !poor;
    const bob = this.still ? 0 : 0.015 * Math.sin(now / 240);
    const z =
      (fit.ok ? fit.z : good.on === "wall" ? (wish.z ?? 1.5) : 0) +
      (good.on === "wall" || good.on === "ceiling" ? 0 : 0.05 + bob);
    const how = {
      tint: (good2go ? [0.6, 1, 0.8, 0.07] : [1, 0.16, 0.2, 0.5]) as [
        number,
        number,
        number,
        number,
      ],
      clear: good2go ? 0.94 : 0.72,
    };
    if (tool.kind === "place") {
      live.thing(
        { ...tool, on: true, dog: true },
        { x: wish.x, y: wish.y, z, turn: wish.turn * QUARTER },
        how,
      );
      return;
    }
    const it = home.items.find((i) => i.id === tool.id);
    if (!it) return;
    const by = quarter(wish.turn - it.turn);
    for (const one of withTops(home, it.id)) {
      const off = one === it ? { x: 0, y: 0 } : turned([one.x - it.x, one.y - it.y], by);
      live.thing(
        one,
        {
          x: wish.x + off.x,
          y: wish.y + off.y,
          z: z + (one === it ? 0 : one.z),
          turn: quarter(one.turn + by) * QUARTER,
        },
        how,
      );
    }
  }
  private inAir(live: Live, dt: number) {
    for (const d of this.dust) {
      d.t += dt / 0.75;
      d.at = [d.at[0] + d.speed[0] * dt, d.at[1] + d.speed[1] * dt, d.at[2] + d.speed[2] * dt];
      d.speed = [d.speed[0] * (1 - dt * 3), d.speed[1] * (1 - dt * 3), d.speed[2]];
      if (d.t < 1)
        live.spot(d.at, d.size * (1 + d.t * 1.6), [0.62, 0.54, 0.46, 0.3 * (1 - d.t) ** 1.4]);
    }
    this.dust = this.dust.filter((d) => d.t < 1);
  }
  /** The card by what is picked, and the bubble by whoever is talking. */
  private hang() {
    const { picked, pet, guest } = this.seen;
    const { width, height } = this.size;
    if (this.card && (pet || guest)) {
      const at = pet ? this.company.top(pet) : this.guests.top(guest!);
      if (at) {
        const p = onScreen(this.view, this.camera, this.size, at);
        if (guest)
          this.card.style.setProperty(
            "--guest-space",
            `${Math.max(130, height - this.inset.bottom - this.inset.top - 8)}px`,
          );
        const [w, h] = [this.card.offsetWidth, this.card.offsetHeight];
        const [first, last] = [this.inset.top + 4, height - this.inset.bottom - h - 4];
        const up = p.y - h - 16;
        // Over it, or under it where there is no room over it.
        const down = p.y + (pet ? 44 : 190);
        const y = up >= first ? up : Math.max(first, Math.min(last, down));
        let x = Math.max(8, Math.min(width - w - 8, p.x - w / 2));
        // A tall guest card can cover both people on the sofa. When it
        // fits beside the pair, keep their faces in view while reading.
        if (guest && this.person && up < first && down > last) {
          const player = onScreen(this.view, this.camera, this.size, this.person.aboveHead);
          const gap = Math.max(48, this.camera.zoom * 0.44);
          const right = Math.max(p.x, player.x) + gap;
          const left = Math.min(p.x, player.x) - gap - w;
          if (right >= this.inset.left + 8 && right + w <= width - 8) x = right;
          else if (left >= this.inset.left + 8 && left + w <= width - 8) x = left;
        }
        this.card.style.transform = `translate(${Math.round(x)}px,${Math.round(y)}px)`;
      }
      return this.speak(width);
    }
    if (this.card) {
      const it = this.home.items.find((i) => i.id === picked);
      if (it) {
        const good = goodOf(it.good)!;
        const low =
          good.on === "wall"
            ? it.z - good.size[2] / 2
            : good.on === "ceiling"
              ? HOME_TALL - good.size[2]
              : it.z;
        const at = (z: number) => onScreen(this.view, this.camera, this.size, [it.x, it.y, z]);
        const [w, h] = [this.card.offsetWidth, this.card.offsetHeight];
        const over = at(low + good.size[2]);
        const between = (v: number, from: number, to: number) =>
          Math.max(from, Math.min(Math.max(from, to), v));
        const [first, last] = [this.inset.top + 4, height - this.inset.bottom - h - 4];
        let [x, y] = [over.x - w / 2, over.y - h - 14];
        const decorating = this.seen.mode === "decorate";
        // Over it, unless that would be on top of it.
        const hides = y < first;
        if ((decorating || hides) && width > 700) {
          // Beside it, so that the room and the thing itself can still be seen.
          const half = ((good.size[0] + good.size[1]) / 2) * Math.SQRT1_2 * this.camera.zoom + 22;
          const right = over.x + half + w < width - 8;
          x = right ? over.x + half : over.x - half - w;
          y = at(low + good.size[2] / 2).y - h / 2;
        } else if (decorating) {
          // On a phone the drawer is where the thumb is, and the room is all there is to see.
          this.card.style.transform = `translate(${Math.round((width - w) / 2)}px,${Math.round(height - h - 10)}px)`;
          return this.speak(width);
        } else if (hides) y = last;
        this.card.style.transform = `translate(${Math.round(between(x, 8, width - w - 8))}px,${Math.round(between(y, first, last))}px)`;
      }
    }
    this.speak(width);
  }
  private speak(width: number) {
    const said: { x: number; y: number; w: number; h: number }[] = [];
    if (this.label && this.seen.hint) {
      // By the hand, on whichever side of it there is room.
      const w = this.label.offsetWidth;
      const x = this.hand.x + 20 + w > width - 8 ? this.hand.x - 20 - w : this.hand.x + 20;
      const y = Math.max(this.inset.top + 4, this.hand.y - 34);
      this.label.style.transform = `translate(${Math.round(Math.max(8, x))}px,${Math.round(y)}px)`;
    }
    if (
      this.seen.clear ||
      !this.person ||
      (!this.seen.bubble && !this.seen.guests.some((g) => g.said))
    )
      return;
    const player = onScreen(this.view, this.camera, this.size, this.person.aboveHead);
    const heads = [player];
    const guest = this.guests.talkingWith;
    if (guest)
      heads.push(
        onScreen(this.view, this.camera, this.size, [guest.at.x, guest.at.y, guest.head + 0.22]),
      );
    const put = (el: HTMLElement, p: { x: number; y: number }) => {
      const [w, h] = [el.offsetWidth, el.offsetHeight];
      const x = Math.max(8, Math.min(width - w - 8, Math.max(this.inset.left + 8, p.x - w / 2)));
      let y = p.y - h - 6;
      // In close view a foreground speaker's words can land right on
      // the face behind them. Leave both faces clear wherever possible.
      if (this.seen.following)
        for (const q of heads)
          if (x < q.x + this.camera.zoom * 0.2 && x + w > q.x - this.camera.zoom * 0.2)
            y = Math.min(y, q.y - h - 6);
      for (const o of said)
        if (x < o.x + o.w && o.x < x + w && y < o.y + o.h && o.y < y + h) y = o.y - h - 10;
      y = Math.max(this.inset.top + 4, y);
      el.style.transform = `translate(${Math.round(x)}px,${Math.round(y)}px)`;
      el.style.setProperty("--hm-tail", Math.round(Math.max(12, Math.min(w - 12, p.x - x))) + "px");
      said.push({ x, y, w, h });
    };
    if (this.bubble && this.seen.bubble) put(this.bubble, player);
    for (const g of this.seen.guests) {
      const el = this.guests.bubbles.get(g.key);
      const spot = g.said && this.guests.top(g.key);
      if (el && spot) put(el, onScreen(this.view, this.camera, this.size, spot));
    }
    if (guest && this.seen.following) {
      const words = said.reduce((sum, box) => sum + box.h + (sum ? 10 : 0), 0);
      this.conversationHeight = Math.max(words, this.conversationHeight);
    }
  }

  // --- who else lives here -----------------------------------------------------------------
  /** The cat and the dog, and all that is done with them. */
  readonly company: Company;
  /** And whoever has come round. */
  readonly guests: Guests;

  /** For the pictures in the shop. */
  portrait(good: string, colors: Partial<Omit<Look, "good">>, size: number) {
    return (
      this.painter?.portrait({ good, color: 0, second: 0, glow: 0, ...colors, on: true }, size) ??
      null
    );
  }
  swatch(what: "floor" | "wall", finish: string) {
    return this.painter?.swatch(what, finish) ?? null;
  }
}
