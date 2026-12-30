/** Tells a fight.
 *
 * The engine answers an action with a list of what happened. This turns the list into
 * something to watch: one person at a time, the camera on whoever it is about, a held breath
 * before a shot and a moment after it. It decides nothing. Hit Points, cover and who is down
 * only change here when the round that did it lands, so what is on the screen is always as
 * far as the story has got (`told`). */
import { dockLock } from "../dockWeather";
import {
  cardOf,
  centreOf,
  tileKey,
  tileOf,
  type CoverPiece,
  type Point,
  type Tile,
} from "@/engine";
import {
  bladeOf,
  dangerAt,
  dangersOf,
  groundOf,
  gunIn,
  gunOf,
  plans,
  stillToCome,
  bossOf,
  mateReady,
  roleOf,
  shieldsAt,
  sightLine,
  type Impact,
  type Skirmish,
  type SkirmishEvent,
  spent,
} from "@/engine/skirmish";
import type { Stage, StageBoard, StageFrame } from "@/features/play/courtyard/boardStage";
import { battlefieldProjection } from "@/features/play/battlefieldProjection";
import type { V } from "@/features/play/people/frames";
import { paceOf } from "../figures/gait";
import { barrel, eyePort, movingPart, sided } from "./implantPlayback";
import { changeHands, EXCHANGE } from "../figures/handling";
import { holdIt, JACK, REACH, RELOAD, SLIDE, STUMBLE } from "../figures/moves";
import { Flying } from "../figures/flying";
import { heldBy, kindOf, nameOf, partOf, type Casting } from "../skirmishCast";
import type { SkirmishSound } from "../sound/skirmishSound";
import { Flight } from "./flight";
import type { Insert } from "./closeUp";
import { foregroundTime, FrameBudget, motionSteps } from "./frameBudget";
import { graphicsMode, smallScreen } from "@/lib/sceneGraphics";
import { Camera, type Size } from "./camera";
import { byHand, going } from "./byHand";
import { Effects, unit, type Burning, type Spot } from "./effects";
import { FALLS, fallRate, type Fall } from "./falls";
import { artOf, contactSound, strikePoint, surfaceOf } from "./impact";
import { Lens } from "./lens";
import { drawPlan, meleeRisk, type PlanView } from "./planning";
import { pockets } from "./pockets";
import { routeOf, SLID } from "./route";
import { ease, Script, type Beat } from "./script";
import { arsenal, beam, goesThrough, leaves, runsOut, ruptures, wave } from "./arsenal";
import { aboutIt } from "./goals";
import { goesOff } from "./grenades";
import { drawGrenade, toss, type Grenade } from "./toss";
import { hazard } from "./hazards";
import { besides, bleeds } from "./beside";
import { done, fromTheShoulder, special } from "./special";
import { DIM, unseen } from "./unseen";
import { bash, LASER, theirs } from "./theirs";
import { tornBy, type Cause } from "./torn";
import { Troupe, type Actor } from "./troupe";
import { Words, type PopKind } from "./words";

const TALL = 1.8;
/** What a great many volts look like on the way across. */
const VOLTS = 0x8fe8ff;
/** Where the flames come off somebody who is on fire. */
const ALIGHT = ["chest", "pelvis", "head", "foreR", "foreL", "shinL"] as const;
/** Metres a second with the world slowed down round them. */
const RUSH = 19;
/** What there is no time to look at while several of them are being shot at once. */
const QUICK: ReadonlySet<SkirmishEvent["type"]> = new Set([
  "shot",
  "down",
  "stagger",
  "rush",
  "card",
  "freed",
]);
type Shot = Extract<SkirmishEvent, { type: "shot" }>;
type Told = {
  id: string;
  tenths: number;
  need: number;
  roll: number | null;
  grade?: Impact["grade"];
  mine: boolean;
};

export class Director implements Stage {
  readonly script = new Script();
  readonly camera: Camera;
  private readonly map;
  readonly troupe: Troupe;
  private readonly words: Words;
  effects: Effects | null = null;
  lens: Lens | null = null;
  private floor: Parameters<typeof drawPlan>[0] | null = null;
  private last = 0;
  private readonly budget = new FrameBudget();
  private airTime = 0;
  private airLevel = 1;
  /** Real milliseconds everything is stopped dead for, when something lands. */
  private frozen = 0;
  private rushing: Actor | null = null;
  pace = 1;
  lob: Grenade | null = null;
  /** One shot straight after another, with no time to look at any of them. */
  quick = false;
  /** Whoever is being told what to do: the player, or somebody who came with them. */
  private lead = "you";
  private aimAt: string | null = null;
  private pointed: string | null = null;
  private reached: readonly string[] = [];
  private opening = true;
  private plan: PlanView | null = null;
  private cine = false;
  private subject: string | undefined;
  private insert: {
    born: number;
    ms: number;
    side: number;
    fired?: number;
    duel?: Insert["duel"];
    gun?: Insert["gun"];
  } | null = null;
  private lastDuel: number | null = null;
  private lastInsert: number | null = null;
  private falling: { actor: Actor; born: number; close: number; roll: number } | null = null;
  /** Held down, the story hurries. */
  hurried = false;
  /** Which of them is acting, for whoever labels them. */
  acting: string | null = null;
  /** Whose turn is being told. */
  theirs = false;
  told: Skirmish;
  private readonly tellers = new Set<() => void>();
  private readonly frames = new Set<() => void>();

  constructor(
    state: Skirmish,
    private readonly layer: () => HTMLElement | null,
    readonly sound: SkirmishSound,
    readonly calm: () => boolean,
    /** Who everybody is drawn as. */
    cast: Casting = partOf,
  ) {
    this.told = state;
    this.map = battlefieldProjection(state.arena.extent.width, state.arena.extent.height);
    this.camera = new Camera(this.map, centreOf(state.fighters["you"]!.tile), calm);
    this.words = new Words(layer, this.camera);
    this.troupe = new Troupe(
      state.arena,
      () => this.told,
      cast,
      (id) => {
        const plan = !this.busy && this.plan?.plans.find((p) => p.id === id);
        return plan && plan.kind === "shoot" ? plan.targetId : undefined;
      },
    );
    this.gather();
  }
  private gather() {
    // A lost initiative check can start a room with a forced end turn.
    // Label that opening correctly even during the first camera move.
    this.theirs = !this.told.outcome && spent(this.told) && !mateReady(this.told);
    this.troupe.actors.clear();
    for (const id of this.told.order) this.troupe.enter(this.told.fighters[id]!);
    for (const actor of this.troupe.actors.values()) this.settle(actor);
    if (this.told.hidden) this.troupe.get("you").alpha = DIM;
    // Picked up again halfway through: whoever is out of it lies where they fell.
    for (const actor of this.troupe.actors.values()) {
      const f = this.told.fighters[actor.id]!;
      if (!f.down) continue;
      actor.down = true;
      if (f.gone || actor.thing) {
        actor.alpha = 0;
        continue;
      }
      if (f.gaveUp) {
        actor.body.kind = null;
        actor.body.mode = "yield";
        actor.body.settle();
        continue;
      }
      // Away from whoever is watching, so that nobody ends up under the near wall.
      const way = Math.PI * (0.5 + ((f.tile.col * 7 + f.tile.row * 3) % 10) / 20);
      const push: V = [Math.cos(way) * 1.1, Math.sin(way) * 1.1, 0];
      actor.body.drop(this.troupe.solid, push, [0, 0, 1.2], { slack: 0.6 });
      actor.body.update(2800);
    }
    const car = this.arena.cover?.filter((c) => c.id.startsWith("ride")) ?? [];
    if (car.length)
      this.troupe.props.set("ride", {
        kind: "car",
        at: {
          x: car.reduce((n, c) => n + c.rect.x + c.rect.width / 2, 0) / car.length,
          y: car.reduce((n, c) => n + c.rect.y + c.rect.height / 2, 0) / car.length,
        },
        heading: Math.PI + 0.07,
        colors: this.troupe.get("you").part.look.colors,
        alpha: 1,
        spin: 0,
        high: 0,
        tip: [0, 0],
        steer: 0.4,
      });
  }
  /** Somebody else walks in instead, in the same room and before anything has happened. They
   * change places once whoever it is can be drawn. */
  async recast(state: Skirmish) {
    this.next = state;
    try {
      await this.troupe.fetch(state);
    } catch {
      // The board says so for everybody, when it cannot draw them.
      return;
    }
    if (this.next !== state) return;
    this.told = state;
    this.gather();
    this.kindle();
    for (const tell of this.tellers) tell();
  }
  private next: Skirmish | null = null;
  private get arena() {
    return this.told.arena;
  }
  /** Straight to how they would be waiting, before anybody is looking. */
  settle(actor: Actor) {
    const { mode, face } = this.troupe.waiting(actor);
    actor.body.mode = mode;
    if (face !== null) actor.body.put(actor.body.at, face);
    actor.body.settle();
  }

  // --- what the screen asks -----------------------------------------------------------------
  /** Everybody's figures. Throws where nothing can be drawn. */
  load = () => this.troupe.load(this.next ?? this.told);
  dispose() {
    this.troupe.dispose();
    if (this.rushing) this.sound.rush(false);
  }
  onTold = (tell: () => void) => {
    this.tellers.add(tell);
    return () => void this.tellers.delete(tell);
  };
  onFrame = (tell: () => void) => {
    this.frames.add(tell);
    return () => void this.frames.delete(tell);
  };
  /** Whatever is burning burns, and whatever is not is put out: floor, cars, people. */
  private kindle() {
    const { effects } = this;
    if (!effects) return;
    const { fires, fuses, fighters } = this.told;
    const all = new Map<string, Burning>();
    for (const { tile, left } of fires) {
      const { x, y } = centreOf(tile);
      // The same places every time, and different ones on the next square.
      const from = [0, 1, 2, 3, 4].map((n) => {
        const way = n * 2.4 + tile.col * 2.3 + tile.row * 1.1;
        const out = 0.15 + 0.16 * n;
        return () => ({ x: x + Math.cos(way) * out, y: y + Math.sin(way) * out, z: 0 });
      });
      all.set(`floor ${tileKey(tile)}`, { from, big: left > 1 ? 0.76 : 0.5, wide: 1.2 });
    }
    for (const id of fuses.flatMap((f) => f.pieces)) {
      const { rect } = this.arena.cover!.find((c) => c.id === id)!;
      const [x, y] = [rect.x + rect.width / 2, rect.y + rect.height / 2];
      const from = [
        { x: x - 0.45, y: y + 0.3, z: 0.62 },
        { x: x + 0.4, y: y - 0.2, z: 0.75 },
        { x: x + 0.1, y: y + 0.55, z: 0.5 },
      ].map((p) => () => p);
      all.set(`fuse ${id}`, { from, big: 0.95, smoke: 0.8 });
    }
    for (const { id, thing, body } of this.troupe.actors.values()) {
      const f = fighters[id];
      if (!f?.burning || f.gone || f.hp <= 0 || thing) continue;
      all.set(`on ${id}`, {
        from: ALIGHT.map((bone) => () => body.spot(bone)),
        big: 0.4,
        wide: 0.7,
      });
    }
    for (const { tile } of this.told.flares ?? []) {
      const at = { ...centreOf(tile), z: 0.05 };
      all.set(`flare ${tileKey(tile)}`, { from: [() => at], big: 1, smoke: 0.7, flare: true });
    }
    effects.burning(all);
    effects.hanging(this.told.clouds.map((c) => ({ kind: c.kind, over: c.tiles.map(centreOf) })));
    this.sound.fire(Math.min(1, all.size / 9));
  }
  tell(change: (fighters: Skirmish["fighters"]) => void, more: Partial<Skirmish> = {}) {
    const fighters = Object.fromEntries(
      Object.entries(this.told.fighters).map(([id, f]) => [id, { ...f }]),
    );
    change(fighters);
    this.told = { ...this.told, ...more, fighters };
    this.kindle();
    for (const tell of this.tellers) tell();
  }
  get busy() {
    return this.script.busy;
  }
  /** Where somebody's feet are, or so high above them, on the screen. */
  placeOf(id: string, up = 0): Point | null {
    const actor = this.troupe.actors.get(id);
    return actor ? this.camera.toScreen(actor.body.at, up + actor.body.lift) : null;
  }
  /** The box somebody takes up on the screen. */
  boxOf(id: string) {
    const actor = this.troupe.actors.get(id);
    if (!actor) return null;
    const { at } = actor.body;
    const top = this.troupe.crown(actor);
    const [foot, head] = [this.camera.toScreen(at), this.camera.toScreen(top, top.z)];
    const tall = foot.y - head.y,
      width = Math.max(44, this.camera.scale * 1.05);
    return {
      x: (foot.x + head.x) / 2 - width / 2,
      y: head.y - tall * 0.05,
      width,
      height: tall * 1.16,
    };
  }
  tileAt(p: Point): Tile | null {
    const at = this.camera.toFloor(p);
    const { width, height } = this.arena.extent;
    if (at.x < 0 || at.y < 0 || at.x >= width || at.y >= height) return null;
    return tileOf(this.arena, at);
  }
  /** Whoever is under a pixel, with a little kindness for a finger. */
  personAt(p: Point, reach: number): string | null {
    let best: { id: string; far: number } | null = null;
    for (const { id, down, side } of this.troupe.actors.values()) {
      if (down || side !== "them" || this.told.fighters[id]?.down) continue;
      const foot = this.placeOf(id)!,
        head = this.placeOf(id, TALL)!;
      const half = Math.max(reach, this.camera.scale * 0.36);
      const dy = Math.max(head.y - reach * 0.5 - p.y, p.y - foot.y - reach * 0.3, 0);
      const dx = Math.abs(p.x - foot.x);
      if (dx > half || dy > 0) continue;
      const far = Math.hypot(p.x - foot.x, p.y - (foot.y + head.y) / 2);
      if (!best || far < best.far) best = { id, far };
    }
    return best?.id ?? null;
  }
  /** The outline of something standing about, on the screen: its footprint, stood up. */
  private hullOf(id: string): Point[] | null {
    const rect = this.arena.cover?.find((c) => c.id === id)?.rect;
    if (!rect) return null;
    const { x, y, width: w, height: h } = rect;
    const { tall } = groundOf(this.arena, this.told.cover);
    const up = tall.some((t) => t.id === id) ? 1.9 : 1.05;
    const on = (dx: number, dy: number, z = 0) => this.camera.toScreen({ x: x + dx, y: y + dy }, z);
    // Round it from the near corner: the right, over the top of the back, and the left.
    return [on(w, 0), on(w, h), on(w, h, up), on(0, h, up), on(0, 0, up), on(0, 0)];
  }
  boxOfThing(id: string) {
    const lying = this.told.lobs?.find((l) => l.id === id);
    if (lying) {
      const [p, r] = [this.camera.toScreen(centreOf(lying.at), 0.5), 0];
      return { ...p, width: r, height: r };
    }
    const hull = this.hullOf(id);
    if (!hull) return null;
    const [xs, ys] = [hull.map((p) => p.x), hull.map((p) => p.y)];
    const [x, y] = [Math.min(...xs), Math.min(...ys)];
    return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y };
  }
  /** Whatever is under a pixel that would do something, the nearest of them first. */
  thingAt(p: Point): string | null {
    let best: { id: string; low: number } | null = null;
    for (const id of dangersOf(this.arena).keys()) {
      if (!dangerAt(this.told, id)) continue;
      const hull = this.hullOf(id)!;
      const inside = hull.reduce((was, a, i) => {
        const b = hull.at(i - 1)!;
        const crosses =
          a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x;
        return crosses ? !was : was;
      }, false);
      const low = Math.max(...hull.map((q) => q.y));
      if (inside && (!best || low > best.low)) best = { id, low };
    }
    return best?.id ?? null;
  }
  /** What to draw on the floor while the player is deciding. */
  show(plan: PlanView | null) {
    this.plan = plan;
  }
  /** Somebody else is being told what to do. */
  follow(id: string) {
    if (this.lead === id) return;
    this.lead = id;
    if (!this.busy) this.rest(380);
  }
  /** Whoever does what the player says. */
  mine(id: string) {
    return id === "you" || id === this.told.mate?.id;
  }
  ours(id: string) {
    return this.told.fighters[id]?.side === "you";
  }
  /** Raise the gun at somebody and look at the two of them, or put it down again. Whoever has
   * to lean out to see or be seen does it now, so that the eye agrees with the chance. */
  aim(id: string | null) {
    if (this.aimAt === id) return;
    this.aimAt = id;
    this.relax();
    if (this.busy) return;
    if (id) this.square(this.troupe.get(this.lead), this.troupe.get(id));
    this.compose(320);
  }
  /** Look at something standing about, and at everybody it would reach, or stop looking. */
  consider(id: string | null, people: readonly string[]) {
    if (
      this.pointed === id &&
      this.reached.length === people.length &&
      this.reached.every((who, i) => who === people[i])
    )
      return;
    this.pointed = id;
    this.reached = people;
    if (!this.busy) this.compose(320);
  }
  /** A target card can change the available height after the aim command,
   * especially on a phone. Refit that selection, preserving a manual pan. */
  hudHeight(bottom: number) {
    if (this.camera.margin.bottom === bottom) return;
    this.camera.margin.bottom = bottom;
    if (!this.busy && !this.told.outcome && !this.camera.held) this.compose(220);
  }
  private compose(ms: number) {
    const you = this.troupe.get(this.lead);
    if (this.aimAt) {
      const target = this.troupe.get(this.aimAt);
      const a = you.lean ?? you.body.at,
        b = target.lean ?? target.body.at;
      const both = this.camera.shareAim(a, b);
      this.camera.frame(both ? [a, b] : [b], both ? 1.5 : 1, ms, { snap: true, roll: -1.1 });
    } else if (this.pointed) {
      const piece = this.arena.cover?.find((c) => c.id === this.pointed);
      if (!piece) return;
      const { x, y, width, height } = piece.rect;
      const it = [
        { x: x + width / 2, y: y + height / 2 },
        ...this.reached.map((id) => this.troupe.get(id).body.at),
      ];
      const all = [...it, you.body.at];
      this.camera.frame(this.camera.fit(all) > 0.62 ? all : it, 1.3, ms, {
        snap: true,
        roll: 1.1,
        fitAll: true,
      });
    } else this.rest(ms);
  }
  /** Nobody is aiming at anybody any more. */
  relax() {
    for (const actor of this.troupe.actors.values()) {
      actor.aiming = false;
      actor.lean = actor.eye = null;
    }
  }
  /** One of them squares up to another, out from behind whatever is in the way. */
  square(shooter: Actor, target: Actor) {
    const line = this.line(shooter.id, target.id);
    shooter.aiming = true;
    shooter.eye = target.id;
    const out = (actor: Actor, to: Point) => {
      if (actor.thing) return;
      const home = centreOf(this.told.fighters[actor.id]!.tile);
      actor.lean = Math.hypot(to.x - home.x, to.y - home.y) > 0.3 ? to : null;
    };
    out(shooter, line.from);
    out(target, line.to);
    if (target.lean) target.eye = shooter.id;
    return line;
  }
  line(a: string, b: string) {
    const { fighters, cover } = this.told;
    return sightLine(groundOf(this.arena, cover), fighters[a]!.tile, fighters[b]!.tile);
  }
  /** Keep the room in view where possible. On a small screen give the player,
   * a live lock and incoming melee attacks priority. */
  rest(ms = 620) {
    const you = this.troupe.get(this.lead).body.at;
    const others = [...this.troupe.actors.values()]
      .filter((a) => !a.down && a.id !== this.lead && a.side !== "nobody")
      .sort(
        (a, b) =>
          Math.hypot(a.body.at.x - you.x, a.body.at.y - you.y) -
          Math.hypot(b.body.at.x - you.x, b.body.at.y - you.y),
      );
    const lock = dockLock(this.told);
    const least = Math.min(0.56, 27 / this.camera.resting);
    const frame = [you];
    /** What this is about is worth a look at the start, wherever there is room for it. */
    const { goal } = this.told;
    const thing = this.arena.cover?.find((c) => c.id === goal?.work?.coverId)?.rect;
    // Use actual threats, never a hover forecast. Only request a plan when
    // the cast won't fit. A distant ally mustn't displace a blade or laser.
    if (this.camera.fit([you, ...others.map((a) => a.body.at)]) < least) {
      const attacks = new Set(
        plans(this.told)
          .filter(meleeRisk)
          .map((p) => p.id),
      );
      const rank = ({ id, side }: Actor) =>
        id === lock?.id
          ? 0
          : attacks.has(id)
            ? 1
            : side === "them" && !this.told.fighters[id]?.turned
              ? 2
              : 3;
      others.sort((a, b) => rank(a) - rank(b));
    }
    for (const actor of others) {
      const at = actor.body.at;
      if (frame.length === 1 || this.camera.fit([...frame, at]) >= least) frame.push(at);
    }
    if (thing && goal?.now === "on") {
      const at = { x: thing.x + thing.width / 2, y: thing.y + thing.height / 2 };
      if (this.camera.fit([...frame, at]) >= Math.min(least, 0.5)) frame.push(at);
    }
    // Open on the entrance beneath the sign. Only include the far wall
    // while the entire cast still reads at tactical scale.
    if (
      this.opening &&
      ["skirmish:club", "skirmish:tower"].includes(this.arena.key) &&
      this.told.round === 1
    ) {
      const tower = this.arena.key === "skirmish:tower";
      const inset = tower ? 0 : 2;
      const wide = [...frame, { x: inset, y: this.arena.extent.height - inset }];
      const threshold =
        tower && this.camera.size.width >= 1100 ? Math.min(least, 24 / this.camera.resting) : least;
      if (this.camera.fit(wide) >= threshold) this.camera.frame(wide, 1, ms);
      else this.camera.frame(frame, 1, ms);
    } else this.camera.frame(frame, 1, ms, { fitAll: !!lock });
  }

  // --- the board ----------------------------------------------------------------------------
  begin(board: StageBoard) {
    this.effects = new Effects(board, this.map, this.told.arena, this.calm);
    this.lens = new Lens(board.scene, (at, up) => this.camera.toScreen(at, up), this.calm);
    this.troupe.begin(board);
    this.floor = {
      paint: board.scene.add.graphics().setDepth(board.depth.floor),
      over: board.scene.add.graphics().setDepth(board.depth.over - 1),
      map: this.map,
    };
    // Whoever went down before anybody was looking has been bleeding since.
    for (const { id, down, body } of this.troupe.actors.values()) {
      const f = this.told.fighters[id];
      if (down && body.rag && f && !f.gone && !f.dozing) this.effects.pool(body.spot("chest"), 1.7);
    }
    this.kindle();
    this.last = performance.now();
    this.camera.scale = this.camera.resting * 0.8;
    this.rest(1400);
  }
  resetClock() {
    this.troupe.forgetPicture();
    this.last = performance.now();
  }
  frame(now: number, size: Size, ratio = 1): StageFrame {
    const elapsed = now - this.last;
    const mode = graphicsMode();
    const mobile = smallScreen(size);
    const lean = this.budget.sample(elapsed, mobile, mode);
    if (this.effects) this.effects.lean = lean;
    const real = foregroundTime(elapsed);
    this.last = now;
    const resized =
      size.width !== this.camera.size.width || size.height !== this.camera.size.height;
    this.camera.size = size;
    if (resized && !this.busy && !this.told.outcome && !this.camera.held) this.compose(0);
    const steps = motionSteps(real);
    for (let i = steps - 1; i >= 0; i--) this.advance(real / steps, now - i * (real / steps));
    this.lens?.step(real, size, this.camera.seen, lean, this.hurried);
    this.effects?.draw();
    const runner = this.rushing?.body;
    if (runner) {
      if (this.hurried || this.calm()) {
        this.troupe.plant();
        this.effects?.streak(this.script.now);
      } else {
        this.effects?.streak(this.script.now, [
          runner.spot("head", [0, 0.08, 0.04]),
          runner.spot("armL"),
          runner.spot("armR"),
        ]);
      }
    }
    if (this.floor) {
      const you = this.troupe.get(this.lead),
        aimed = this.aimAt && this.troupe.actors.get(this.aimAt);
      drawPlan(
        this.floor,
        this.busy ? null : this.plan,
        this.told,
        this.camera.scale,
        this.calm() ? 0 : now,
        aimed ? [this.troupe.muzzle(you), this.troupe.heart(aimed)] : null,
      );
      this.drawWeapons(now);
      const calm = this.calm() || this.hurried;
      for (const { at } of this.told.lobs ?? [])
        drawGrenade(this.floor, { ...centreOf(at), z: 0.09 }, this.camera.seen, now, calm);
      if (this.lob) drawGrenade(this.floor, this.lob, this.camera.seen, this.script.now, calm);
    }
    this.words.place(now, !this.busy);
    for (const tell of this.frames) tell();
    const view = this.camera.view();
    const near = this.camera.seen * 3;
    const since = this.insert?.fired === undefined ? -1 : this.script.now - this.insert.fired;
    if (
      this.hurried ||
      this.camera.held ||
      this.calm() ||
      since >= 62 ||
      (this.insert?.duel && this.script.now >= this.insert.born + this.insert.ms)
    )
      this.insert = null;
    const layer = this.insert && this.layer();
    const compact = lean && (mobile || mode === "performance");
    // Only resting poses can run more slowly. Keep the view, reticles,
    // actions and hit testing on the current frame, even when aiming.
    const idle =
      (mode === "performance" || (mobile && mode === "auto")) &&
      !this.busy &&
      !this.told.outcome &&
      !this.aimAt &&
      !this.pointed &&
      !this.cine &&
      !this.hurried &&
      !this.insert &&
      !resized &&
      elapsed > 0 &&
      elapsed <= 19 &&
      this.camera.settled;
    const { people, sheet, metre } = this.troupe.picture(
      this.script.now,
      {
        zoom: (view.zoom * Math.min(size.width / 1100, size.height / 680)) as number,
        seen: this.camera.seen,
        lean,
        idle: idle ? { at: now, plan: this.plan, x: view.x, y: view.y } : undefined,
        sheetBudget: compact ? "compact" : mobile && mode === "auto" ? "phone" : undefined,
        perMetre: this.map.pixelsPerMetre,
        inside: (at) => {
          const p = this.camera.toScreen(at);
          return p.x > -near && p.y > -near && p.x < size.width + near && p.y < size.height + near;
        },
      },
      ratio,
      this.effects,
      layer && this.insert
        ? {
            layer,
            size,
            side: this.insert.side,
            duel: this.insert.duel,
            gun: this.insert.gun,
            flash: since < 0 ? 0 : 1 - since / 62,
            t: Math.min(1, (this.script.now - this.insert.born) / this.insert.ms),
          }
        : undefined,
    );
    return {
      people,
      ...(this.cine && this.subject && { subject: this.subject }),
      cover: this.told.cover,
      camera: view,
      sheet,
      metre,
      lean,
      compact,
      burst: this.effects?.burst() ?? null,
      airTime: this.airTime,
      airLevel: this.airLevel,
    };
  }
  /** Re-evaluate hit pauses and deliberate slow motion between catch-up steps. */
  private advance(real: number, now: number) {
    if (this.hurried || this.calm()) this.frozen = 0;
    const stopped = Math.min(real, this.frozen);
    this.frozen -= stopped;
    const rate = this.hurried ? 4 : this.calm() ? 1 : this.pace;
    const ms = (real - stopped) * rate;
    this.script.step(ms);
    // With the world slowed down, only one of them is still moving at the speed they think.
    this.troupe.step(ms, this.fast ? 0.12 : 1, this.effects, !this.calm() && !this.hurried);
    this.effects?.step(ms * (this.fast ? 0.55 : 1), this.hurried ? 4 * real : real);
    // The smoke hangs in the same slow motion as the people. Ease the
    // brighter moving lights down when attention belongs on a shot.
    const attention = this.busy || this.aimAt || this.told.outcome;
    this.airTime += Math.min(ms, real) * (this.fast ? 0.12 : 1);
    this.airLevel += ((attention ? 0.39 : 1) - this.airLevel) * (1 - Math.exp(-real / 145));
    this.hover(ms, now);
    this.followFall(real);
    this.camera.step(this.hurried ? real * 3 : real, this.hurried);
  }
  /** The camera in the air keeps over whoever it is there for, and its light with it. */
  private hover(ms: number, now: number) {
    const drone = this.troupe.props.get("drone");
    if (!this.effects) return;
    this.effects.beams = [];
    if (!drone) return;
    drone.spin += ms * 0.05;
    const them = [...this.troupe.actors.values()].filter((a) => !a.down && a.side === "them");
    if (them.length && !this.busy) {
      const sum = them.reduce((n, a) => ({ x: n.x + a.body.at.x, y: n.y + a.body.at.y }), {
        x: 0,
        y: 0,
      });
      const k = 1 - Math.exp(-ms / 900);
      const [dx, dy] = [sum.x / them.length - drone.at.x, sum.y / them.length - drone.at.y];
      drone.at = { x: drone.at.x + dx * k, y: drone.at.y + dy * k };
      drone.tip = [
        Math.max(-0.3, Math.min(0.3, dy * 0.1)),
        Math.max(-0.3, Math.min(0.3, dx * 0.1)),
      ];
    }
    const bob = Math.sin(now / 620) * 0.05;
    this.effects.beams = them.map(({ body: { at } }) => ({
      from: { ...drone.at, z: drone.high + bob - 0.1 },
      to: at,
      wide: 0.95,
      color: 0xbfe6ff,
      alpha: 0.13 * drone.alpha,
    }));
  }
  /** Whether the player is moving through a world that is not. */
  private get fast() {
    return this.told.boosted && !this.calm() && (!this.busy || this.acting === "you");
  }
  /** The barrel darkens from the breech towards the muzzle during a vent. */
  cooling: { id: string; progress: number } | null = null;
  private steamAt = 0;
  private drawWeapons(now: number) {
    const dock = this.told.arena.key === "skirmish:yard";
    if (this.calm()) now = 0;
    const { over } = this.floor!;
    const px = this.map.pixelsPerMetre / this.camera.scale;
    const on = (p: Spot) => {
      const q = this.map.project(p);
      return { x: q.x, y: q.y - p.z * this.map.pixelsPerMetre };
    };
    for (const f of Object.values(this.told.fighters)) {
      const [who, target] = [this.troupe.actors.get(f.id), this.troupe.actors.get(f.marks ?? "")];
      if (!who || who.down) continue;
      if (dock && f.spent) {
        const [grip, tip] = this.troupe.edge(who);
        const a = on(grip),
          b = on(tip);
        const heat = this.cooling?.id === who.id ? 1 - this.cooling.progress : 1;
        const x = b.x + (a.x - b.x) * 0.72 * heat,
          y = b.y + (a.y - b.y) * heat;
        over.lineStyle(9 * px, 0xff4300, 0.36 * heat).lineBetween(x, y, b.x, b.y);
        over.lineStyle(2.6 * px, 0xff9328, heat).lineBetween(x, y, b.x, b.y);
        if (!this.cooling && !this.calm() && this.script.now >= this.steamAt) {
          this.steamAt = this.script.now + 220;
          this.effects?.smoke(tip, 2, 0.74, [0xd9e2ea, 0x9aa6b4]);
        }
      }
      if (!target || target.down) continue;
      const heart = this.troupe.heart(target);
      // It is somebody's hands, and they are breathing.
      const [a, b] = [
        on(this.troupe.muzzle(who)),
        on({ ...heart, z: heart.z + Math.sin(now / 340) * 0.03 }),
      ];
      if (dock) {
        over.lineStyle(10 * px, LASER, 0.13).lineBetween(a.x, a.y, b.x, b.y);
        over.lineStyle(3.6 * px, 0xff1425, 0.84).lineBetween(a.x, a.y, b.x, b.y);
        over.lineStyle(1.25 * px, 0xffc6ad, 1).lineBetween(a.x, a.y, b.x, b.y);
        // Each crossing flares briefly, then falls out of the light.
        const count = Math.min(36, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / (24 * px)));
        for (let i = 0; i < count; i++) {
          const cycle = now / 440 + i * 0.618;
          const age = cycle % 1;
          if (age > 0.4) continue;
          const t = (i + ((Math.floor(cycle) * 0.717 + i * 0.29) % 1)) / count;
          const x = a.x + (b.x - a.x) * t,
            y = a.y + (b.y - a.y) * t;
          over
            .lineStyle(1.5 * px, 0xff8472, 1 - age * 2.5)
            .lineBetween(x + px, y - 5 * px, x - px, y + 6 * px);
          over.fillStyle(0xfff2d6, 1 - age * 2.5).fillCircle(x, y, 1.85 * px);
        }
        for (const p of [a, b]) {
          over.fillStyle(LASER, 0.34).fillCircle(p.x, p.y, 9 * px);
          over.fillStyle(0xff523d, 1).fillCircle(p.x, p.y, 4 * px);
          over.fillStyle(0xfff2e8, 1).fillCircle(p.x, p.y, 2 * px);
        }
        continue;
      }
      const beat = 0.75 + 0.25 * Math.sin(now / 90);
      over.lineStyle(7 * px, LASER, 0.1 * beat).lineBetween(a.x, a.y, b.x, b.y);
      over.lineStyle(3.2 * px, LASER, 0.32 * beat).lineBetween(a.x, a.y, b.x, b.y);
      over.lineStyle(1.3 * px, 0xffb3a8, 0.95).lineBetween(a.x, a.y, b.x, b.y);
      over.fillStyle(LASER, 0.35).fillCircle(b.x, b.y, 7 * px);
      over.fillStyle(0xffd6cf, 1).fillCircle(b.x, b.y, 2.4 * px);
    }
  }
  pop(id: string, text: string, kind: PopKind, up?: number) {
    this.words.say(this.troupe.get(id).body.at, text, kind, this.last, up);
  }

  /** Said over something that is not anybody. */
  /** Somebody saying it, while everything else goes on. */
  speak(id: string, line: string) {
    this.words.say(this.troupe.get(id).body.at, line, "said", this.last);
  }
  shout(at: Spot, text: string, kind: PopKind) {
    this.words.say(at, text, kind, this.last, at.z);
  }

  // --- the story ----------------------------------------------------------------------------
  /** Tell what happened, and answer when it has all been seen. */
  async play(events: SkirmishEvent[], after: Skirmish): Promise<void> {
    this.opening = false;
    this.aimAt = this.pointed = null;
    this.reached = [];
    await this.script.run(this.story(events, after));
    this.pace = 1;
    this.falling = null;
    this.acting = null;
    this.told = after;
    this.kindle();
    this.relax();
    this.cinema(false);
    for (const actor of this.troupe.actors.values()) {
      actor.busy = false;
      actor.deploy = undefined;
      actor.body.pace = 0;
      if (actor.id === "you" && actor.alpha > 0) actor.alpha = after.hidden ? DIM : 1;
    }
    this.mood();
    // Back to the whole of it, to think.
    if (!after.outcome && (after.actions > 0 || mateReady(after)))
      this.rest(this.hurried ? 0 : 300);
    // A reduced-motion return can complete between frames. Reposition
    // the result before React puts the controls back over it.
    this.words.place(this.last, true);
    for (const tell of this.tellers) tell();
  }
  /** What the glass is held at while nothing in particular is happening. */
  mood() {
    const { boosted, hidden } = this.told;
    this.lens?.set(
      boosted ? { cold: 0.5, dark: 0.42, split: 0.012 } : hidden ? { cold: 0.22, dark: 0.4 } : {},
    );
  }
  /** Black at the top and the bottom while something is worth watching. */
  cinema(on: boolean) {
    if (this.cine === on) return;
    this.cine = on;
    if (!on) this.subject = undefined;
    this.camera.wide = on;
    this.layer()?.closest(".sk-screen")?.toggleAttribute("data-cine", on);
  }
  /** Whoever goes down with enough left of them to be got up again, while there is somebody
   * about to do it. Nothing comes off them. */
  private readonly whole = new Set<string>();
  /** Whoever is only out cold. There is nothing to clean up after them. */
  private readonly dozing = new Set<string>();
  private keep(events: SkirmishEvent[]) {
    this.whole.clear();
    this.dozing.clear();
    for (const e of events)
      if (
        (e.type === "takedown" && e.spares) ||
        (e.type === "strike" && bladeOf(e.blade).spares) ||
        (e.type === "shot" && gunOf(e.gun).spares)
      )
        this.dozing.add(e.targetId);
      else if (e.type === "drop") for (const id of e.ids) this.dozing.add(id);
      else if (e.type === "blast") for (const id of e.slept ?? []) this.dozing.add(id);
    // Anybody somebody might yet get up again falls in one piece.
    const raises = [...Object.values(this.told.fighters), ...stillToCome(this.told)].some(
      (f) => !f.down && (f.role === "medic" || bossOf(f.role)?.wakes),
    );
    const mate = this.told.mate?.id;
    for (const e of events)
      if (e.type === "down" && !e.beyond && (raises || e.bleeds || e.id === mate))
        this.whole.add(e.id);
  }
  private *story(events: SkirmishEvent[], after: Skirmish): Beat {
    this.keep(events);
    for (const [i, event] of events.entries()) {
      const next = events[i + 1];
      if (this.quick && !QUICK.has(event.type)) {
        this.quick = false;
        yield* this.after();
      }
      /** What comes of it for whoever it was done to, so that one runs into the other. */
      const then = (id: string) =>
        !next || !("id" in next) || next.id !== id
          ? null
          : next.type === "down"
            ? "down"
            : next.type === "stagger" || next.type === "effect" || next.type === "slept"
              ? "stagger"
              : null;
      // These actions use a hidden weapon for one beat without replacing
      // the current weapon selection. Clear the override at the end of the beat.
      const actor = "id" in event && event.id === "you" ? this.troupe.actors.get("you") : undefined;
      if (actor) {
        if (event.type === "shot" && event.gun === "popgun") actor.deploy = "popup_ranged";
        if (event.type === "blast" && event.by === "arm") actor.deploy = "popup_grenade_launcher";
        if (event.type === "strike" && event.blade === "talon") actor.deploy = "talon_foot";
        if (
          (event.type === "strike" && event.blade === "wolvers") ||
          (event.type === "takedown" && !event.spares && this.told.fitted.includes("wolvers"))
        )
          actor.deploy = "wolvers";
      }
      switch (event.type) {
        case "turn":
          yield* this.turn(event);
          break;
        case "move":
          yield* this.move(event, after);
          break;
        case "shot":
          yield* this.shot(event, after, then(event.targetId));
          break;
        case "strike":
          yield* event.blade === "shield"
            ? bash(this, event, then(event.targetId) === "down")
            : byHand(this, event, then(event.targetId) === "down");
          break;
        case "takedown":
        case "charge":
        case "parry":
          yield* byHand(this, event, true);
          break;
        case "flee":
        case "scatter":
        case "leave":
        case "deathsave":
          yield* going(this, event);
          break;
        case "blast":
          yield* this.blast(event, after);
          break;
        case "down":
          yield* this.fall(event.id);
          if (event.bleeds) yield* bleeds(this, event.id, event.bleeds);
          break;
        case "stagger":
          yield* this.stagger(event);
          break;
        case "steady":
          yield* this.steady(event.id);
          break;
        case "pinned":
          this.tell((f) => (f[event.id]!.pinnedBy = event.by));
          this.pop(event.id, "Pinned", "bad");
          yield 260;
          break;
        case "braced": {
          const at = centreOf(event.at);
          this.camera.frame([at, this.troupe.get(event.id).body.at], 1.6, 380);
          this.sound.play("blade_out", this.pan(event.id), 0.65);
          yield 180;
          this.tell(() => {}, { arena: after.arena, ...(after.items && { items: after.items }) });
          this.effects?.chips({ ...at, z: 0.15 }, 0xffba48, 7, true);
          this.pop(event.id, "Half cover", "good");
          yield 430;
          break;
        }
        case "freed":
          if (event.rabbit) {
            const start = centreOf(this.told.fighters["you"]!.tile);
            const to = centreOf(this.told.fighters[event.id]!.tile);
            this.sound.play("swing", this.pan(event.id), 0.5);
            this.script.tween(390, (t) => {
              const p = {
                x: start.x + (to.x - start.x) * t + Math.sin(t * Math.PI) * 1.2,
                y: start.y + (to.y - start.y) * t + 0.38 * t,
                z: 0.16,
              };
              this.effects?.glow(p, 0.45, 0xffb658, 100, 1);
              this.effects?.chips(p, 0xffdf92, 1, true);
            });
            yield 390;
            this.pop(event.id, "Pin broken", "good");
            yield 300;
          }
          this.tell((f) => (f[event.id]!.pinnedBy = null));
          break;
        case "stood":
          this.sound.play("rush");
          this.pop(event.id, "Still standing", "good");
          yield 420;
          break;
        case "rush":
          this.sound.play("rush");
          this.pop(event.id, "+1 action", "good");
          yield 200;
          break;
        case "card":
          this.sound.play("rush");
          this.pop(event.id, cardOf(event.card).name, "good");
          yield 260;
          break;
        case "boost":
          yield* this.boost(event.id);
          break;
        case "volley":
          yield* special(this, event, after);
          this.quick = true;
          break;
        case "hunker":
          this.tell((f) => (f[event.id]!.hunkered = true));
          this.sound.play("cloth", this.pan(event.id));
          this.pop(event.id, "Head down", "note");
          yield 420;
          break;
        case "watch":
          this.tell((f) => (f[event.id]!.watching = event.shots));
          this.sound.play("cock", this.pan(event.id));
          this.pop(event.id, "Waiting for them", "note");
          yield 460;
          break;
        case "reload":
          yield* this.reload(event.id, after);
          break;
        case "swap":
          if (!event.blade || !event.gun) yield* this.swap(event.id, after);
          break;
        case "warning":
          yield* this.warning(event);
          break;
        case "arrive":
          yield* this.arrive(event, after);
          break;
        case "mark":
        case "unmark":
        case "shove":
        case "cool":
        case "breach":
        case "raise":
        case "mend":
          yield* theirs(this, event, "targetId" in event && then(event.targetId) === "down");
          break;
        case "over":
          this.cinema(false);
          yield event.won ? 700 : 900;
          break;
        default:
          yield* special(this, event, after);
          yield* unseen(this, event, after);
          yield* hazard(this, event, after);
          yield* arsenal(this, event, after);
          yield* pockets(this, event, after);
          yield* aboutIt(this, event, after);
          yield* besides(this, event);
      }
      if (actor) actor.deploy = undefined;
    }
    if (this.quick) {
      this.quick = false;
      yield* this.after();
    }
  }
  /** A moment to see what all of that came to. */
  private *after(): Beat {
    this.slow(0.35);
    yield 260;
    this.pace = 1;
    this.relax();
    for (const a of this.troupe.actors.values()) if (!a.down) a.busy = false;
    this.cinema(false);
    this.mood();
    this.chance?.(null);
    yield 340;
  }
  pan(id: string) {
    const p = this.placeOf(id);
    return p ? (p.x / this.camera.size.width) * 2 - 1 : 0;
  }
  freeze(ms: number) {
    if (!this.calm() && !this.hurried) this.frozen = ms;
  }
  slow(to: number) {
    this.pace = this.calm() ? 1 : to;
  }
  /** Keep the middle of the glass on somebody. */
  stare(id: string) {
    this.subject = id;
    this.lens?.look(this.placeOf(id, 1.1), this.camera.size);
  }

  private *turn(e: { side: "you" | "them"; round: number }): Beat {
    this.theirs = e.side === "them";
    this.tell(() => {}, { round: e.round });
    if (e.side === "them") {
      this.sound.play("turn_them");
      if (this.told.boosted) this.tell(() => {}, { boosted: false });
      this.mood();
      yield 260;
      return;
    }
    this.acting = null;
    this.tell((f) => {
      for (const one of Object.values(f)) {
        if (!this.mine(one.id)) continue;
        one.hunkered = one.staggered = false;
        one.watching = 0;
      }
    });
    this.sound.play("turn_you");
    // The turn event closes the sequence. Let play() start one return
    // glide with controls live instead of waiting here and reframing again.
  }

  private *move(e: { id: string; path: Tile[]; fast?: boolean }, after: Skirmish): Beat {
    const actor = this.troupe.get(e.id);
    this.acting = e.id;
    if (e.id !== "you") {
      this.camera.frame([actor.body.at], 1.16, 420, { snap: true });
      yield 330;
    }
    yield* this.run(actor, e.path, !!e.fast, true);
    // Whoever has a shield puts it round to where they mean it to be.
    this.tell((f) => (f[e.id]!.facing = after.fighters[e.id]!.facing));
  }
  *run(
    actor: Actor,
    tiles: Tile[],
    fast: boolean,
    settles: boolean,
    /** Metres a second, when it is not how they would run. */
    speed = flies(actor) ? 6.4 : paceOf(actor.body.manner) * (actor.body.lame ? 0.56 : 1),
  ): Beat {
    const { body } = actor;
    const end = tiles.at(-1)!;
    const way = [
      { ...body.at },
      ...tiles.slice(1, -1).map(centreOf),
      settles ? this.troupe.spot(end) : centreOf(end),
    ];
    const covered = shieldsAt(groundOf(this.arena, this.told.cover), end).length > 0;
    const long = way
      .slice(1)
      .reduce((n, p, i) => n + Math.hypot(p.x - way[i]!.x, p.y - way[i]!.y), 0);
    if (long < 0.05) return;
    const air = flies(actor);
    const slides = settles && covered && long > 2.4 && !body.lame && speed > 4 && !air;
    const route = routeOf(way, fast ? RUSH : speed, slides && !fast);
    const trace = fast && !this.calm() && !this.hurried;
    const featured = trace && route.ms > 247;
    const travelling = !fast && actor.id === "you" && !air && !body.lame && route.total > 3;
    if (featured) this.cinema(true);
    actor.busy = true;
    actor.lean = null;
    body.look = null;
    body.brisk = fast ? 26 : 15;
    if (fast) {
      this.sound.play("sandevistan", this.pan(actor.id), 0.5);
      this.rushing = actor;
      this.sound.rush(true);
      this.lens?.set({ cold: 0.68, dark: 0.48 });
      if (trace) this.troupe.trace(actor, this.script.now);
      this.camera.thump(-0.06);
    }
    if (air) {
      body.brisk = 7;
      this.sound.play("rotors", this.pan(actor.id));
    }
    let stepped = body.runningStep;
    let slid = false;
    let previous = 0;
    let scuff: Point | null = null;
    // Look a short way along the path the player has already seen. A
    // glance round a bend stops at the last square, even in a sprint.
    this.camera.held = false;
    let running = true;
    this.script.tween(route.ms, (t) => {
      const elapsed = t * route.ms;
      const now = route.at(elapsed);
      body.at = now.point;
      if (now.heading !== null && (route.total > 0.6 || t < 0.5)) body.face = now.heading;
      body.crouched = 0.35;
      if (slides && !slid && now.left < SLID * (fast ? 1.6 : 1)) {
        slid = true;
        body.pace = 0;
        body.mode = "low";
        body.play(SLIDE, fast ? 1.7 : 1);
        this.sound.play("cloth", this.pan(actor.id), 1);
        this.effects?.dust(body.at, 1.1);
        if (!actor.thing) scuff = body.at;
      }
      if (slid) {
        if (Math.random() < 0.35) this.effects?.dust(body.at, 0.4);
      } else body.pace = t >= 1 ? 0 : Math.min(9.5, now.speed);
      if (!slid && !air && !fast && body.runningStep !== stepped) {
        stepped = body.runningStep;
        const hurt = body.lame && stepped % 2 === 0;
        if (this.effects && !actor.thing && now.heading !== null) {
          // Sample the lower sole from the fitted rig. Only grounded
          // steps get a print. No phantom feet on a drone or a leap.
          const l = body.spot("footL"),
            r = body.spot("footR");
          const foot = l.z <= r.z ? l : r;
          if (foot.z < 0.34) this.effects.stepOn(foot, now.heading);
        }
        this.sound.play("step", this.pan(actor.id), hurt ? 0.42 : actor.id === "you" ? 0.8 : 1);
        if (hurt) this.sound.play("cloth", this.pan(actor.id), 0.65);
        if (hurt || Math.random() < 0.4) this.effects?.dust(body.at, hurt ? 0.66 : 0.5);
      }
      const tracking = running && !this.hurried && !this.calm() && !this.camera.held;
      if (trace && tracking && now.left > 0.55) this.troupe.trace(actor, this.script.now);
      const look = tracking ? route.at(elapsed + (fast ? 106 : 278)).point : undefined;
      let close = fast ? 1.42 : 1.2;
      let bank = 0;
      if (tracking && now.heading !== null && (featured || travelling)) {
        const way = this.screenWay(Math.cos(now.heading), Math.sin(now.heading));
        const push = Math.min(1, now.speed / (fast ? RUSH : speed));
        const brake = ease.both(Math.max(0, (t - 0.64) / 0.36));
        bank = way.x * (fast ? 4.3 : slides ? 2.5 : 1.5) * push;
        close = fast ? 2.05 + 0.34 * brake : 1.42 + (slides ? 0.44 : 0) * brake;
        this.lens?.pan(body.at, way, push * (fast ? 1 - 0.6 * brake : 0.12));
        // Ease into the plant without moving a foot off the chosen path.
        if (fast) {
          this.subject = actor.id;
          this.slow(1 - 0.56 * brake);
        }
      }
      if (running)
        this.camera.follow(
          body.at,
          close,
          elapsed - previous,
          fast ? 62 : 154,
          look,
          slid ? 0.69 : 0.94,
          bank,
        );
      if (scuff && t >= 1) this.effects?.slide(scuff, body.at);
      previous = elapsed;
    });
    yield route.ms;
    running = false;
    if (fast) {
      this.slow(1);
      this.troupe.plant();
      this.effects?.streak(this.script.now);
      this.rushing = null;
      if (featured && !this.camera.held && !this.hurried) {
        this.camera.frame([body.at], 1.84, 183, { tight: true });
        this.camera.thump(0.045);
        this.effects?.dust(body.at, 0.72);
      }
      this.sound.rush(false);
      this.sound.play(slid ? "land" : "step", this.pan(actor.id), 0.95);
    }
    body.pace = 0;
    body.brisk = air ? 7 : 11;
    actor.busy = false;
    this.tell((f) => (f[actor.id]!.tile = end));
    if (slides) {
      this.effects?.dust(body.at, 1.3);
      this.camera.shake(3);
    }
    if (!air) this.sound.play("cloth", this.pan(actor.id));
    if (fast) this.mood();
    yield featured ? 100 : fast ? 60 : 130;
    if (featured) this.cinema(false);
  }

  private fired(e: Shot, after: Skirmish) {
    if (this.arena.key !== "skirmish:yard") return;
    // Firing a sniper rifle consumes the warning without a separate unmark event.
    const who = this.told.fighters[e.id]!;
    if (who.marks === e.targetId) this.tell((f) => (f[e.id]!.marks = null));
    if (gunOf(e.gun).kind === "gatling" && after.fighters[e.id]?.spent)
      this.tell((f) => (f[e.id]!.spent = true));
  }
  /** Lean out, raise the gun, hold it, fire, and see what it did. */
  private *shot(e: Shot, after: Skirmish, then: "down" | "stagger" | null): Beat {
    const kills = then === "down";
    const [shooter, target] = [this.troupe.get(e.id), this.troupe.get(e.targetId)];
    const mine = this.mine(e.id);
    const gun = gunOf(e.gun);
    this.acting = e.id;
    if (this.quick) return yield* this.snap(e, after, kills);
    const ready = shooter.aiming && shooter.eye === e.targetId;
    const line = this.square(shooter, target);
    const seat = { ...target.body.at };
    // When the two of them will not fit in one picture up close, it starts on the gun and goes
    // with the bullet.
    const away = !this.calm() && this.camera.fit([line.from, seat]) < 1.7;
    const near = Math.min(1, 3.4 / Math.hypot(seat.x - line.from.x, seat.y - line.from.y));
    const ahead = {
      x: line.from.x + (seat.x - line.from.x) * near,
      y: line.from.y + (seat.y - line.from.y) * near,
    };
    const follows = away && !e.reaction;
    // Tipped the way the gun points.
    const roll = this.screenWay(seat.x - line.from.x, seat.y - line.from.y).x > 0 ? -1 : 1;
    if (!e.reaction) this.cinema(true);
    this.camera.frame(
      !away ? [line.from, seat] : e.reaction ? [seat] : [line.from, ahead],
      mine ? 1.78 : 1.62,
      e.reaction ? 190 : 430,
      {
        snap: true,
        roll: roll * (mine ? 2.2 : 1.7),
        creep: 0.05,
        ...(away && e.reaction && { toward: line.from }),
      },
    );
    this.lens?.set({ dark: 0.55, split: 0.006, ...(this.told.boosted && { cold: 0.5 }) });
    if (e.reaction) {
      this.slow(0.5);
      this.pop(e.id, mine ? "Got you" : "Snap shot", mine ? "good" : "bad");
    }
    if (shooter.thing) shooter.body.face = Math.atan2(seat.y - line.from.y, seat.x - line.from.x);
    this.sound.play(
      e.fitted
        ? "claws"
        : gun.kind === "gatling"
          ? "spool"
          : gun.kind === "rail"
            ? "rail_up"
            : "raise",
      this.pan(e.id),
    );
    // Out of an arm, or an eye, with whatever is in their hands still in them.
    if (e.gun === "popgun") shooter.body.play(sided(REACH, movingPart(shooter), "left"));
    if (e.gun === "eyedart") {
      // All of it is in the look they give them.
      shooter.aiming = false;
      shooter.body.mode = "ready";
      const eye = () => eyePort(shooter);
      this.camera.frame([line.from], 3, 380, { snap: true, roll: 3.2, creep: 0.12, toward: seat });
      this.script.tween(620, (t) => this.effects?.glow(eye(), 0.2 + 0.4 * t, 0xff3b30, 60, 1));
      yield 460;
      this.camera.frame([line.from, seat], 1.78, 260, { snap: true, roll: roll * 2.2 });
    }
    yield e.fitted ? 340 : e.reaction ? 130 : ready ? 120 : 300;
    // The held breath. The number under the die is still turning.
    const hold = e.reaction ? 130 : mine ? 490 : 420;
    if (!e.fitted && !e.reaction && !shooter.thing && !this.calm() && !this.hurried) {
      const { body } = shooter;
      this.script.tween(hold + 190, (t) => {
        const ms = t * (hold + 190);
        body.brace = ease.both(Math.min(1, ms / (hold * 0.68), (hold + 190 - ms) / 190));
      });
    }
    // One cut to the player per round, whether the shot will hit or miss.
    // Keep a fitted gun, a reaction and a follow-up on the board.
    if (
      mine &&
      !e.fitted &&
      !e.reaction &&
      !this.calm() &&
      !this.hurried &&
      !this.camera.held &&
      this.told.round !== this.lastInsert &&
      gun.kind !== "gatling"
    ) {
      this.lastInsert = this.told.round;
      const kind = gun.kind;
      this.insert = {
        born: this.script.now,
        ms: hold,
        side: -roll,
        gun: {
          power: leaves(e.gun, e.round).heavy,
          charge: kind === "rail" || kind === "scream" || kind === "zap" ? kind : null,
        },
      };
    }
    this.chance?.({
      id: follows ? e.id : e.targetId,
      tenths: e.odds.tenths,
      need: e.odds.need,
      roll: null,
      mine,
    });
    if (mine && !e.reaction) this.sound.play("breath");
    for (let t = 0; t < hold; t += 70) {
      if (mine) this.sound.play("tick", 0, 0.35);
      yield 70;
    }

    if (this.insert && follows && leaves(e.gun, e.round).flash && gun.kind !== "rail")
      this.insert.fired = this.script.now;
    else this.insert = null;
    this.fired(e, after);
    if (gun.kind === "gatling") {
      // It is a while before anybody can look away from the end of that.
      this.sound.play("gatling", this.pan(e.id));
      this.hose(shooter, this.troupe.heart(target), 9);
      this.camera.shake(9);
      yield 250;
    }
    for (const [i, impact] of e.impacts.entries()) {
      const last = i === e.impacts.length - 1;
      yield* this.round(e, impact, i, kills && last, after, line, follows && !i);
      if (!last) yield 92;
    }
    this.pace = kills ? this.pace : 1;
    const best = e.impacts.some((i) => i.damage || i.lands || i.ward !== undefined);
    if (!best) this.missed(e);
    if (kills) return;
    // Whatever comes of it is told next, without looking away.
    if (then) return void (yield 90);
    yield best ? 460 : 380;
    this.relax();
    this.cinema(false);
    this.mood();
    this.chance?.(null);
    // The hit has already held for 460 ms. Let the player act as the
    // bars lift. Keep the separation between enemy volleys.
    if (!mine || e.reaction) yield gun.rounds > 1 ? 240 : 180;
  }
  private missed(e: Shot) {
    // A break already has its own callout at the point of contact.
    if (e.impacts.some((i) => i.cover?.destroyed)) return;
    const label = e.impacts.some((i) => i.cover)
      ? "Cover held"
      : e.targetId === "you"
        ? "Missed you"
        : "Miss";
    this.pop(e.targetId, label, "miss");
  }
  /** One of a row of them: up, at them, and on to the next. */
  private *snap(e: Shot, after: Skirmish, kills: boolean): Beat {
    const [shooter, target] = [this.troupe.get(e.id), this.troupe.get(e.targetId)];
    const line = this.square(shooter, target);
    shooter.lean = null;
    shooter.body.brisk = 22;
    shooter.body.face = Math.atan2(
      target.body.at.y - shooter.body.at.y,
      target.body.at.x - shooter.body.at.x,
    );
    yield 210;
    this.fired(e, after);
    for (const [i, impact] of e.impacts.entries()) {
      yield* this.round(e, impact, i, kills && i === e.impacts.length - 1, after, line, false);
      yield 60;
    }
    if (!e.impacts.some((i) => i.damage || i.lands || i.ward !== undefined)) this.missed(e);
    shooter.body.brisk = 11;
    yield 70;
  }
  /** Told what the die is doing, for the chip over whoever is being shot at. */
  chance: ((now: Told | null) => void) | null = null;

  /** One round leaving one gun, and wherever it goes. */
  private *round(
    e: Shot,
    impact: Impact,
    index: number,
    kills: boolean,
    after: Skirmish,
    line: { from: Point; to: Point },
    /** Whether the picture goes with this one. */
    follows: boolean,
  ): Beat {
    const [shooter, target] = [this.troupe.get(e.id), this.troupe.get(e.targetId)];
    const mine = this.mine(e.id);
    const kind = (!e.fitted && shooter.body.kind) || kindOf(e.gun);
    const out = leaves(e.gun, e.round);
    const { heavy } = out;
    const end = () =>
      !e.fitted
        ? this.troupe.muzzle(shooter)
        : e.gun === "popgun"
          ? barrel(shooter)
          : eyePort(shooter);
    const muzzle = end();
    const heart = this.mark(target, e.how);
    const [dx, dy] = unit(shooter.body.at, target.body.at);
    if (out.flash) this.effects?.muzzle(end, target.body.at, heavy);
    if (out.casing) this.effects?.casing(muzzle, { x: dy, y: -dx });
    // The big one is a single long noise, however many of them come out of it.
    if (kind !== "gatling") this.sound.play(out.sound, this.pan(e.id));
    else if (index % 3 === 1) this.sound.play("gatling", this.pan(e.targetId), 0.8);
    shooter.body.recoil(heavy);
    this.camera.shake(mine ? 6 * heavy : 4 * heavy);
    this.camera.thump(0.022 * heavy);
    this.lens?.look(this.camera.toScreen(muzzle, muzzle.z), this.camera.size);
    const kick = kind === "shotgun" || kind === "heavyPistol";
    if (!kick) this.lens?.hit({ split: 0.02 * heavy });
    // Ease off the shooter so the wrist or stock can move before the cut.
    const tracks =
      follows &&
      !this.camera.held &&
      !this.hurried &&
      out.flash &&
      !e.fitted &&
      kind !== "gatling" &&
      kind !== "rail" &&
      kind !== "flame" &&
      e.round !== "smart";
    const hard =
      kills || impact.grade === "critical" || impact.cover?.destroyed || kind === "sniper";
    let flight = follows ? (kick ? 210 : 150) : 85;
    if (tracks) {
      if (mine) flight = hard ? 354 : kick ? 260 : 224;
      else flight = kick ? 210 : 164;
    }
    const passage = tracks ? new Flight(flight) : undefined;
    if (passage)
      this.script.tween(flight, (t) => {
        passage.t = Math.max(passage.t, t);
      });
    const result: Told = {
      id: e.targetId,
      tenths: e.odds.tenths,
      need: impact.need,
      roll: impact.roll,
      grade: impact.grade,
      mine,
    };
    // On a long shot the target can still be a screen away at the flash.
    // Let the roll land beside them when the round arrives.
    this.chance?.(follows ? null : result);
    const stuns = !!gunOf(e.gun).spares;
    const rails = kind === "rail";
    const color = out.color ?? (mine ? 0x9ff6ff : 0xff9a6a);
    const hoses = kind === "gatling";
    const pellets = kind === "shotgun" ? 7 : 1;
    const wide = kind === "shotgun" ? 0.35 : 0;
    // Every one that counts has a great many round it that only fill the air.
    if (hoses) this.hose(shooter, heart, 5);
    const loose = () => (Math.random() - 0.5) * wide * 2;
    let lead = true;
    const streak = (to: Spot) => {
      if (rails) return beam(this, muzzle, to, 3.2);
      if (wave(this, e.gun, muzzle, to)) return;
      // It turns to follow them, the last of the way.
      if (e.round === "smart") return this.homes(muzzle, to, color, flight);
      if (passage && lead) this.lens?.follow(muzzle, to, passage);
      this.effects?.tracer(muzzle, to, color, flight, out.wide, passage, lead);
      lead = false;
    };
    // A rotary burst can tear through a piece and still hit someone on
    // the same round. Show both contacts, and defer the final damage map
    // until the last recorded strike against that particular piece.
    const piece = impact.cover && this.arena.cover!.find((c) => c.id === impact.cover!.id);
    const contact = piece && strikePoint(piece, artOf(this.arena, piece), muzzle, target.body.at);
    if (follows && !this.camera.held) {
      // Leave a little room on the side the shot came from. On a round
      // stopped by furniture, the dent and the person both belong in shot.
      this.camera.frame(
        contact ? [target.body.at, contact] : [target.body.at],
        passage ? Math.max(mine ? 2.35 : 1.96, 96 / this.camera.resting) : mine ? 1.8 : 1.65,
        flight,
        {
          round: passage ?? true,
          fitAll: true,
          toward: line.from,
          roll: passage ? -this.screenWay(dx, dy).x * 2.6 : 0,
        },
      );
    }
    const arrive = () => {
      if (passage) {
        passage.t = 1;
        this.camera.arrive(passage);
      }
      if (follows) this.chance?.(result);
      if (!piece || !contact || !impact.cover) return;
      const { id, destroyed } = impact.cover;
      this.thud(piece, contact, destroyed, muzzle, kind === "shotgun");
      if (!e.impacts.some((next, j) => j > index && next.cover?.id === id)) {
        this.tell(() => {}, {
          cover: {
            ...this.told.cover,
            [id]: Math.max(this.told.cover[id] ?? 0, after.cover[id] ?? 0),
          },
        });
      }
      if (destroyed) {
        this.camera.shake(11);
        this.shout({ ...contact, z: contact.z + 0.75 }, "Cover gone", mine ? "good" : "bad");
      }
    };
    if (impact.ward !== undefined) {
      streak(this.troupe.guarded(target));
      yield follows ? flight : 34;
      arrive();
      return this.stopped(target, impact.ward, { x: dx, y: dy });
    }
    if (impact.lands) {
      // What it does to them is told next.
      streak(heart);
      yield follows ? flight : 60;
      arrive();
      this.stare(e.targetId);
      target.body.jolt({ x: dx, y: dy }, 0.35, 1);
      if (e.how === "tank") this.sound.play("hit_metal", this.pan(e.targetId));
      return;
    }
    if (impact.damage) {
      for (let p = 0; p < pellets; p++)
        streak(p ? { x: heart.x + loose(), y: heart.y + loose(), z: heart.z + loose() } : heart);
      yield follows ? flight : 34;
      arrive();
      const big = impact.grade === "critical" || impact.damage >= 14;
      if (stuns) this.shock(target);
      else this.sound.play(big ? "flesh_big" : "flesh", this.pan(e.targetId));
      const metres = Math.hypot(target.body.at.x - muzzle.x, target.body.at.y - muzzle.y);
      const cause: Cause = {
        by: shooter.thing ? "turret" : kind,
        how: e.how,
        critical: impact.grade === "critical",
        metres,
      };
      const fall = kills ? (out.clean ? FALLS.double : this.fallOf(cause)) : null;
      this.land(target, impact, { x: dx, y: dy }, big, fall?.jolt ?? null, index, heart, out.clean);
      if (index === e.impacts.length - 1) goesThrough(this, e, { x: dx, y: dy });
      this.freeze(kills ? 120 : big ? 90 : e.impacts.length > 1 ? 26 : 60);
      this.camera.shake(big ? 8 : 4);
      if (fall) {
        if (!out.clean) this.tear(target, cause, { x: dx, y: dy });
        this.drop(target, fall, { x: dx, y: dy });
      }
      return;
    }
    // Wide, or into whatever they are behind.
    const stop = contact ?? this.wideOf(line.from, target);
    streak(stop);
    for (let p = 1; p < pellets; p++) {
      const spread = loose();
      const off = { x: stop.x - dy * spread, y: stop.y + dx * spread };
      const point = piece ? strikePoint(piece, artOf(this.arena, piece), muzzle, off) : off;
      streak({ ...point, z: stop.z + loose() * 0.5 });
    }
    yield follows ? flight + 5 : 38;
    arrive();
    if (!impact.cover) {
      this.effects?.chips(stop, 0xffc36b, 9, true);
      this.sound.play("ricochet", this.pan(e.targetId), 0.7);
    }
    // And whoever the player is up close with has just got in the way of it.
    if (e.stray && index === e.impacts.length - 1) goesThrough(this, e, { x: dx, y: dy });
    // Nobody stands still for that.
    if (!index)
      target.body.kick({ hip: [0.5, -0.4, -1.8], lean: [170], head: [90, 240], roll: [120] });
  }
  /** The part of them it is going for. */
  private mark(target: Actor, how: Shot["how"]): Spot {
    const { body } = target;
    if (target.thing) return this.troupe.heart(target);
    if (how === "tank") return body.spot("chest", [0, -0.24, 0]);
    if (how === "head") return body.spot("head", [0, 0, 0.09]);
    if (how === "arm") return body.spot("foreR", [0, 0.06, 0]);
    if (how === "leg") return body.spot("shinR", [0, 0.02, 0]);
    return this.troupe.heart(target);
  }
  /** A round with somewhere to be. */
  private homes(from: Spot, to: Spot, color: number, life: number) {
    const [dx, dy] = unit(from, to);
    const long = Math.hypot(to.x - from.x, to.y - from.y);
    const side = (Math.random() < 0.5 ? 1 : -1) * Math.min(1.5, long * 0.17);
    let was = from;
    for (let i = 1; i <= 9; i++) {
      const t = i / 9,
        out = side * Math.sin(Math.PI * t) * (1 - t * 0.35);
      const now = {
        x: from.x + dx * long * t - dy * out,
        y: from.y + dy * long * t + dx * out,
        z: from.z + (to.z - from.z) * t,
      };
      this.effects?.tracer(was, now, color, life + i * 26, 0.06);
      was = now;
    }
  }
  private fallOf({ by, how, critical, metres = 9 }: Cause): Fall {
    if (how === "head") return FALLS.head;
    if (by === "sniper" || by === "rail" || (by === "shotgun" && metres < 6.5)) return FALLS.thrown;
    if (how === "leg") return FALLS.double;
    const any = Math.random();
    if (critical) return any < 0.5 ? FALLS.head : FALLS.round;
    return any < 0.4 ? FALLS.back : any < 0.7 ? FALLS.round : FALLS.double;
  }
  /** Down they go, along `way`. */
  drop(target: Actor, fall: Fall, way: Point, close?: number) {
    const side = Math.random() < 0.5 ? 1 : -1;
    const [on, across, up] = fall.push;
    // Wait for the last blow in a combination. A knockdown gets one
    // exposure, even when three rounds or both blades got them there.
    if (
      !this.quick &&
      !this.hurried &&
      !this.calm() &&
      !this.camera.held &&
      !target.thing &&
      target.id !== "you" &&
      !this.dozing.has(target.id)
    )
      this.lens?.finish(this.screenWay(way.x, way.y));
    this.collapse(
      target,
      [way.x * on - way.y * across * side, way.y * on + way.x * across * side, up],
      fall.at,
      { slack: fall.slack, reach: fall.reach, spin: fall.spin * side },
      close,
    );
  }
  /** What comes off them, going the way they were pushed. */
  tear(target: Actor, cause: Cause, way: Point) {
    if (target.thing || this.whole.has(target.id)) return;
    const { limbs, burst } = tornBy(cause);
    const hard = cause.by === "blast" ? 4.6 : cause.by === "car" ? 6 : 2.4;
    const any = (by: number) => (Math.random() - 0.5) * 2 * by;
    for (const limb of limbs) {
      const heavy = limb === "legs" ? 0.35 : 1;
      const from = this.troupe.sever(target, limb, [
        (way.x * hard + any(1.3)) * heavy,
        (way.y * hard + any(1.3)) * heavy,
        (1.8 + Math.random() * 2.4 + (cause.by === "blast" ? 2 : 0)) * heavy,
      ]);
      if (from) this.effects?.gib(from, way, 0.55);
    }
    const head = burst && this.troupe.burst(target);
    if (head) this.effects?.gib(head, way, 1.4);
    if (!limbs.length && !head) return;
    this.sound.play("tear", this.pan(target.id));
    this.lens?.hit({ split: 0.1 });
  }
  /** Fifty thousand volts of it. */
  shock(target: Actor) {
    this.sound.play("zap", this.pan(target.id));
    const from = this.troupe.heart(target);
    for (let i = 0; i < 6; i++) {
      const by = () => (Math.random() - 0.5) * 0.8;
      const [x, y, z] = [by(), by(), by()];
      this.effects?.arc(
        () => this.troupe.heart(target),
        () => ({ x: from.x + x, y: from.y + y, z: from.z + z }),
        VOLTS,
        320,
        0.05,
      );
    }
    this.effects?.glow(from, 1.1, VOLTS, 240, 0.8);
  }
  /** Something goes into the shield instead of into whoever is behind it. */
  stopped(target: Actor, left: number, way: Point) {
    const at = this.troupe.guarded(target);
    const back = { x: -way.x, y: -way.y };
    this.sound.play("bash", this.pan(target.id));
    this.sound.play("hit_metal", this.pan(target.id));
    this.effects?.chips(at, 0xffc36b, left ? 12 : 26, true);
    this.effects?.contact(at, this.screenWay(back.x, back.y), left ? 0.68 : 1.2, VOLTS);
    if (!left) {
      this.sound.play("crash", this.pan(target.id));
      this.effects?.chips(at, 0xb9c6d2, 34, false);
      this.effects?.dust(target.body.at, 0.9);
      this.freeze(90);
    }
    this.effects?.ring(target.body.at, left ? 1.1 : 1.7, 0xbfe6ff, 240, 0.05);
    this.camera.shake(left ? 7 : 15);
    this.lens?.hit({ split: left ? 0.03 : 0.07 });
    this.tell(() => {}, { ward: left });
    this.pop(target.id, left ? "Shield" : "Shield gone", left ? "graze" : "bad", left ? 1 : 1.5);
    target.body.jolt(way, left ? 0.4 : 0.8, 1);
    const { at: stood } = target.body;
    target.body.at = { x: stood.x - back.x * 0.1, y: stood.y - back.y * 0.1 };
  }
  /** Something goes into somebody: Hit Points off, now that it has landed, and what it does to
   * them. */
  land(
    target: Actor,
    impact: Pick<Impact, "damage" | "hp" | "grade">,
    way: Point,
    big: boolean,
    /** How hard it knocks them, if that is the last thing they feel. */
    last: number | null,
    index = 0,
    where: Spot = this.troupe.heart(target),
    /** It leaves nothing on the floor, or on them. */
    clean = false,
  ) {
    const kills = last !== null;
    this.stare(target.id);
    if (!this.quick && !this.hurried) {
      const direction = this.screenWay(way.x, way.y);
      this.effects?.contact(
        where,
        direction,
        kills ? 1.3 : big ? 1 : index ? 0.37 : 0.72,
        clean ? VOLTS : big ? 0xff7f32 : 0xffcc86,
      );
      this.camera.shove(direction, Math.min(1, this.camera.size.width / 620) * (big ? 32 : 17));
      this.camera.thump(kills ? 0.072 : big ? 0.052 : 0.028);
    }
    this.lens?.hit({ split: big ? 0.075 : 0.035, dark: big ? 0.8 : 0.6 });
    if (target.id === "you") this.lens?.tint(1, 0.16, 0.14, big ? 0.5 : 0.32);
    if (target.thing) {
      this.effects?.chips(where, 0xffc36b, 16 + impact.damage, true);
      this.sound.play("hit_metal", this.pan(target.id));
    } else {
      if (!clean) {
        this.effects?.blood(where, way, Math.min(1, 0.2 + impact.damage / 20));
        this.troupe.wound(target, way, big);
      }
      this.sound.play(this.voiceOf(target, kills), this.pan(target.id), index ? 0.5 : 0.9);
    }
    this.tell((f) => (f[target.id]!.hp = impact.hp));
    const grade =
      impact.grade === "critical" ? "critical" : impact.grade === "graze" ? "graze" : "hurt";
    this.words.say(
      target.body.at,
      String(impact.damage),
      grade,
      this.last,
      undefined,
      grade === "critical" ? "Critical" : grade === "graze" ? "Graze" : undefined,
    );
    target.body.jolt(way, last ?? (big ? 1.15 : index ? 0.5 : 0.75), Math.random() < 0.5 ? 1 : -1);
    if (!kills && !target.thing) {
      const by = big ? 0.26 : 0.12;
      const { at } = target.body;
      target.body.at = { x: at.x + way.x * by, y: at.y + way.y * by };
    }
  }
  /** Nobody is holding them up any more, and everything goes slow. */
  collapse(
    actor: Actor,
    push: V,
    high: number,
    how: { slack?: number; spin?: number; reach?: number },
    close = actor.id === "you" ? 2.4 : 2.2,
  ) {
    if (actor.down) return;
    actor.down = true;
    actor.busy = true;
    actor.lean = null;
    if (actor.thing) return this.scrap(actor);
    if (this.told.fighters[actor.id]!.burning)
      for (const bone of ["chest", "pelvis", "shinL"] as const)
        this.effects?.burn(() => actor.body.spot(bone), 16000 + Math.random() * 9000, 0.75);
    actor.body.lift = 0;
    actor.body.drop(this.troupe.solid, push, [0, 0, high], how);
    if (this.quick) return;
    this.slow(fallRate(0));
    this.stare(actor.id);
    this.lens?.hit({ split: 0.083, dark: 0.83, smear: 0.084 });
    this.lens?.set({ dark: 0.62, split: 0.006 });
    this.cinema(true);
    if (this.camera.held) return;
    const roll = this.screenWay(push[0], push[1]).x * -5.4;
    if (!this.calm() && !this.hurried) {
      const { width, height } = this.camera.size;
      const scale = Math.max(137, this.camera.resting * (close + 0.97));
      close = Math.min(scale, width / 3, height / 3.8) / this.camera.resting;
      this.falling = { actor, born: this.script.now, close, roll };
    }
    this.camera.frame([actor.body.at], close, 255, { snap: true, tight: true, roll });
  }
  private followFall(dt: number) {
    if (!this.falling) return;
    if (this.hurried || this.calm() || this.camera.held) {
      this.falling = null;
      return;
    }
    const { actor, born, close, roll } = this.falling;
    const elapsed = this.script.now - born;
    if (elapsed < 85) return;
    const chest = actor.body.spot("chest");
    const hips = actor.body.spot("pelvis");
    const at = { x: (chest.x + hips.x) / 2, y: (chest.y + hips.y) / 2 };
    const up = (chest.z + hips.z) / 2;
    this.camera.descend(at, up, close, roll, (elapsed - 85) / 565, dt);
    this.lens?.look(this.camera.toScreen(at, up), this.camera.size);
  }
  /** A machine does not fall over. It goes off. */
  private scrap(actor: Actor) {
    const at = actor.body.at;
    if (actor.body instanceof Flying) return this.ditch(actor, actor.body);
    actor.alpha = 0;
    this.effects?.blast(at, 0.75);
    this.effects?.chips({ ...at, z: 0.6 }, 0xd8b13a, 26, false);
    this.effects?.burn(at, 6000, 0.8);
    this.sound.play("explosion", this.pan(actor.id), 0.45);
    this.camera.shake(14);
  }
  /** Round and round, and into the floor. What is left of it stays there. */
  private ditch(actor: Actor, body: Flying) {
    this.sound.play("zap", this.pan(actor.id));
    this.sound.play("rotors", this.pan(actor.id), 1.6);
    const way = { x: Math.cos(body.heading), y: Math.sin(body.heading) };
    const from = { ...body.at };
    this.script.tween(560, (t) => {
      body.crash(t);
      body.at = { x: from.x + way.x * 0.7 * t, y: from.y + way.y * 0.7 * t };
      const at = body.spot("chest");
      if (Math.random() < 0.7) this.effects?.smoke(at, 2, 0.7);
      if (Math.random() < 0.6) this.effects?.chips(at, 0xffc36b, 2, true);
      if (t < 1) return;
      // Enough to finish it, and not enough to look as if it reached anybody.
      this.effects?.glow(at, 1.7, 0xffc27a, 260, 1);
      this.effects?.ring(body.at, 1.3, 0xffa860, 240, 0.06);
      this.effects?.smoke(at, 12, 1.4);
      this.effects?.chips(at, 0xc3ccd6, 18, false);
      this.effects?.burn(body.at, 7000, 0.7);
      this.sound.play("explosion", this.pan(actor.id), 0.35);
      this.sound.play("hit_metal", this.pan(actor.id));
      this.camera.shake(12);
    });
  }
  voiceOf(actor: Actor, last: boolean) {
    const high = actor.part.voice === "high";
    return last ? (high ? "die_high" : "die_low") : high ? "hurt_high" : "hurt_low";
  }
  /** Only linger on a real pair about to meet, at most once a round. */
  duel(striker: Actor, defender: Actor, ms: number) {
    if (
      this.calm() ||
      this.hurried ||
      this.quick ||
      this.camera.held ||
      this.lastDuel === this.told.round ||
      striker.thing ||
      defender.thing ||
      (striker.id !== "you" && defender.id !== "you")
    )
      return false;
    const a = striker.body.at,
      b = defender.body.at;
    if (Math.hypot(b.x - a.x, b.y - a.y) > 3.25) return false;
    this.lastDuel = this.told.round;
    this.insert = {
      born: this.script.now,
      ms,
      side: this.screenWay(b.x - a.x, b.y - a.y).x > 0 ? 1 : -1,
      duel: { id: striker.id, target: defender.id },
    };
    return true;
  }
  /** Which way across the screen a direction on the floor goes. */
  screenWay(dx: number, dy: number): Point {
    const a = this.map.project({ x: 0, y: 0 }),
      b = this.map.project({ x: dx, y: dy });
    const far = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    return { x: (b.x - a.x) / far, y: (b.y - a.y) / far };
  }
  /** Rounds that nobody is counting, one after another, all round where they are meant. */
  private hose(shooter: Actor, to: Spot, n: number) {
    // The first burst climbs against the existing braced stance.
    const climbs =
      this.arena.key === "skirmish:yard" && shooter.body.kind === "gatling" && !this.calm();
    let shot = 0;
    this.script.tween(26 * n, (t) => {
      for (; shot < Math.min(n, Math.ceil(t * n)); shot++) {
        const loose = (by: number) => (Math.random() - 0.5) * by;
        const end = {
          x: to.x + loose(1.3),
          y: to.y + loose(1.3),
          z: Math.max(0.05, to.z + loose(1.3)),
        };
        const from = this.troupe.muzzle(shooter);
        this.effects?.muzzle(() => this.troupe.muzzle(shooter), end, 0.85 + Math.random() * 0.5);
        this.effects?.tracer(from, end, 0xffb46a, 90, 0.07);
        this.effects?.casing(from, { x: Math.random() - 0.5, y: Math.random() - 0.5 });
        if (shot % 2) this.effects?.chips(end, 0xffc36b, 5, true);
        shooter.body.recoil(climbs ? 0.32 + 0.46 * (shot / (n - 1)) : 0.5);
      }
    });
  }
  /** Where a round that hit nobody ends up. */
  private wideOf(from: Point, target: Actor): Spot {
    const goal = target.body.at;
    const [dx, dy] = unit(from, goal);
    const off = (Math.random() < 0.5 ? -1 : 1) * (0.45 + Math.random() * 0.5);
    const { width, height } = this.arena.extent;
    let far = 1;
    const at = (d: number) => ({ x: goal.x + dx * d - dy * off, y: goal.y + dy * d + dx * off });
    while (far < 9) {
      const p = at(far);
      if (p.x < 1.4 || p.y < 1.4 || p.x > width - 1.4 || p.y > height - 1.4) break;
      far += 0.5;
    }
    return { ...at(far), z: 0.7 + Math.random() * 0.9 };
  }
  /** Something other than a person takes it. */
  thud(piece: CoverPiece, at: Spot, breaks: boolean, from: Point, shotgun = false) {
    const surface = surfaceOf(piece, artOf(this.arena, piece));
    this.effects?.impact(at, from, surface, breaks, shotgun);
    if (breaks)
      this.effects?.contact(at, this.screenWay(at.x - from.x, at.y - from.y), 1.25, 0xffc76d);
    if (breaks) this.effects?.shatter(piece.id, from, surface === "masonry" ? 2.65 : 4.2);
    if (breaks && piece.id.startsWith("ride")) this.effects?.burn(at, 9000, 1.3);
    const pan = (this.camera.toScreen(at).x / this.camera.size.width) * 2 - 1;
    this.sound.play(contactSound[surface], pan);
    if (breaks) this.sound.play("break", pan);
  }

  /** They are down. Whatever did it has already taken their legs away. */
  private *fall(id: string): Beat {
    const actor = this.troupe.get(id);
    this.collapse(actor, [0, 0, 0], 1.2, { slack: 0.7 });
    const { rag } = actor.body;
    if (this.quick || !rag) {
      this.tell((f) => {
        f[id]!.down = true;
        f[id]!.staggered = false;
      });
      this.script.tween(1, () => {});
      if (rag && !this.dozing.has(id)) this.effects?.pool(actor.body.at, 1.7);
      this.sound.play(rag ? "body" : "break", this.pan(id));
      return void (yield rag ? 60 : 700);
    }
    const focus = this.falling?.actor === actor ? this.falling : null;
    let gone = 0,
      down = false;
    while (gone < 950 && !rag.asleep) {
      yield 16;
      gone += 16;
      if (focus && gone === 240) this.chance?.(null);
      if (!down && rag.landed > 0.013 && actor.body.spot("pelvis").z < 0.64) {
        down = true;
        this.sound.play("body", this.pan(id));
        this.effects?.dust(actor.body.at, 1);
        this.camera.shake(5);
        this.camera.shove({ x: 0, y: 1 }, 12);
        this.camera.thump(-0.026);
      }
      // Other falls can be secondary to a blast or have already landed.
      this.slow(!down && focus ? fallRate(this.script.now - focus.born) : 1);
    }
    if (focus) this.falling = null;
    this.tell((f) => {
      f[id]!.down = true;
      f[id]!.staggered = false;
    });
    const chest = actor.body.spot("chest");
    if (!this.dozing.has(id)) this.effects?.pool(chest, id === "you" ? 2 : 1.7);
    this.pace = 1;
    if (!this.ours(id)) this.sound.play("down");
    yield id === "you" ? 1100 : 190;
    this.relax();
    for (const a of this.troupe.actors.values()) if (!a.down) a.busy = false;
    if (id !== "you") this.cinema(false);
    this.mood();
    this.chance?.(null);
  }

  private *stagger(e: { id: string; to: Tile | null }): Beat {
    const actor = this.troupe.get(e.id);
    const { body } = actor;
    const home = { ...body.at };
    actor.busy = true;
    if (this.quick) {
      body.play(STUMBLE);
      this.tell((f) => (f[e.id]!.staggered = true));
      return void (yield 40);
    }
    this.stare(e.id);
    this.camera.frame([home], 1.9, 420, { snap: true, roll: 2.4, creep: 0.05 });
    body.play(STUMBLE);
    body.mode = "stagger";
    this.sound.play("stagger", this.pan(e.id));
    this.pop(
      e.id,
      this.mine(e.id) ? "Staggered" : "Staggered: loses a turn",
      this.ours(e.id) ? "bad" : "good",
    );
    const to = e.to ? this.troupe.spot(e.to) : home;
    this.script.tween(330, (t) => {
      const k = ease.out(t);
      body.at = { x: home.x + (to.x - home.x) * k, y: home.y + (to.y - home.y) * k };
    });
    yield 300;
    this.sound.play("body", this.pan(e.id), 0.5);
    this.effects?.dust(body.at, 0.8);
    this.tell((f) => {
      f[e.id]!.staggered = true;
      if (e.to) f[e.id]!.tile = e.to;
    });
    yield 340;
    this.chance?.(null);
    yield 240;
    actor.busy = false;
    this.relax();
    this.cinema(false);
    this.mood();
  }
  private *steady(id: string): Beat {
    const actor = this.troupe.get(id);
    this.acting = id;
    this.camera.frame([actor.body.at], 1.25, 380, { snap: true });
    yield 300;
    this.pop(id, "Gets back up", "note");
    this.sound.play("cloth", this.pan(id));
    this.tell((f) => {
      f[id]!.staggered = false;
      f[id]!.spent = false;
    });
    yield 520;
  }
  /** Everybody else stops. */
  private *boost(id: string): Beat {
    const actor = this.troupe.get(id);
    const { body } = actor;
    this.acting = id;
    this.cinema(true);
    this.camera.frame([body.at], 2.2, 520, { snap: true, roll: -4.5, creep: 0.14 });
    this.lens?.set({ dark: 0.9, split: 0.01 });
    this.sound.play("breath");
    body.play(JACK);
    yield 330;
    this.sound.play("sandevistan");
    this.stare(id);
    this.freeze(70);
    this.camera.shake(13);
    this.camera.thump(-0.14);
    this.lens?.hit({ split: 0.17, smear: 0.34, cold: 1 });
    this.lens?.tint(0.55, 1, 1, 0.5);
    this.lens?.wave(body.at, 0.9, 13, 0.05, 1150);
    this.effects?.glow({ ...body.at, z: 1.2 }, 2, 0x4ffff0, 180, 0.3);
    this.effects?.glow({ ...body.at, z: 0 }, 7, 0x28d8ff, 900, 0.5, true);
    this.tell(() => {}, { boosted: true });
    this.lens?.set({ cold: 0.85, dark: 0.7, split: 0.03 });
    this.pop(id, "Sandevistan", "good");
    // No invented directions. The echoes start when a boot leaves the ground.
    yield 620;
    this.cinema(false);
    this.mood();
  }
  private *reload(id: string, after: Skirmish): Beat {
    const { body } = this.troupe.get(id);
    this.sound.play("reload", this.pan(id));
    body.play(RELOAD[holdIt(body.kind) === "pistol" ? "pistol" : "long"]);
    yield 640;
    const { loaded, holds } = after.fighters[id]!;
    this.tell((f) => Object.assign(f[id]!, { loaded, holds }), { spare: after.spare });
    this.sound.play("cock", this.pan(id));
    yield 240;
  }
  private *swap(id: string, after: Skirmish): Beat {
    const { body } = this.troupe.get(id);
    this.sound.play("cloth", this.pan(id));
    const next = heldBy(after.fighters[id]!);
    body.play(changeHands(body.kind, next, body.behind));
    yield EXCHANGE;
    body.kind = next;
    const { gun, blade } = after.fighters[id]!;
    this.tell((f) => Object.assign(f[id]!, { gun, blade }));
    if (gunIn(after.fighters[id]!)) this.sound.play("cock", this.pan(id));
    yield 170;
  }
  private *warning(e: { at: Tile; count: number }): Beat {
    this.camera.frame([centreOf(e.at)], 1.35, 620, { snap: true, roll: 2 });
    yield 420;
    for (let i = 0; i < 3; i++) {
      this.sound.play("bang", 0.4, 0.8);
      this.effects?.dust(centreOf(e.at), 1.4);
      this.camera.shake(8);
      this.camera.thump(0.03);
      yield 260;
    }
    this.sound.play("alarm");
    yield 700;
  }
  private *arrive(e: { id: string; at: Tile }, after: Skirmish): Beat {
    const f = after.fighters[e.id]!;
    const door = this.told.door;
    const out = { col: door.col + 1, row: door.row };
    this.tell((all) => (all[e.id] = { ...f, tile: e.at }), {
      order: [...this.told.order, e.id],
    });
    const actor = this.troupe.enter(f, centreOf(out));
    actor.busy = true;
    actor.alpha = 0;
    this.settle(actor);
    this.acting = e.id;
    this.camera.frame([centreOf(door)], 1.6, 420, { snap: true, roll: -2.4 });
    yield 340;
    this.sound.play("bang", 0.4);
    this.effects?.dust(centreOf(door), 1.8);
    this.camera.shake(9);
    this.script.tween(200, (t) => (actor.alpha = t));
    const path = tileEq(door, e.at) ? [out, e.at] : [out, door, e.at];
    yield* this.run(actor, path, false, true);
    this.pop(e.id, nameOf(f), "bad");
    yield 420;
  }

  private *blast(e: Extract<SkirmishEvent, { type: "blast" }>, after: Skirmish): Beat {
    if (e.by === "launcher") return yield* special(this, e, after);
    const blows = e.kind === "frag" || e.kind === "rocket" || e.kind === "tank";
    if (e.by !== "hand") {
      if (e.by === "tube" || e.by === "arm") yield* fromTheShoulder(this, e);
      else if (e.by === "tank") yield* ruptures(this, e.at);
      else yield* runsOut(this, e.at);
      if (blows) yield* this.burst(e, after, centreOf(e.at), e.kind === "rocket" ? 4.2 : 3.2);
      else yield* goesOff(this, e, after);
      if (e.hurt.every((h) => h.hp > 0)) done(this);
      return;
    }
    const at = centreOf(e.at);
    this.acting = e.id;
    this.cinema(true);
    this.lens?.set({ dark: 0.5 });
    yield* toss(this, this.troupe.get(e.id), at, "hand");
    if (!this.camera.held && !this.calm() && !this.hurried)
      this.camera.frame([at], 2.64, 390, { tight: true, roll: -2.2, creep: 0.14 });
    for (const wait of [110, 90, 70, 60]) {
      this.sound.play("tick", 0, 0.9);
      yield wait;
    }
    this.lob = null;
    if (blows) yield* this.burst(e, after, at);
    else {
      if (!this.camera.held) this.camera.frame([at], 1.52, 300, { snap: true });
      yield* goesOff(this, e, after);
    }
  }
  /** It goes off, and takes the room with it. */
  *burst(
    e: Pick<Extract<SkirmishEvent, { type: "blast" }>, "cover" | "hurt">,
    after: Skirmish,
    at: Point,
    wide = 3.2,
  ): Beat {
    const subjects = e.hurt.map(({ id }) => this.troupe.get(id).body.at);
    for (const { id, destroyed } of e.cover) {
      const { rect } = this.arena.cover!.find((c) => c.id === id)!;
      const middle = { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2, z: 0.6 };
      if (destroyed) {
        if (!e.hurt.length) subjects.push(middle);
        this.effects?.shatter(id, at, 9);
        if (Math.random() < 0.7) this.effects?.burn(middle, 3000 + Math.random() * 4000, 0.9);
      } else this.effects?.chips(middle, 0x8d8a92, 14, false);
    }
    // Pull back with the shock front, wide enough to see who it reached.
    if (!this.camera.held)
      this.camera.frame([at, ...subjects], 1.66, 505, {
        snap: true,
        fitAll: true,
        roll: this.hurried ? 0 : 1.8,
      });
    this.effects?.blast(at, wide);
    this.sound.play("explosion");
    this.lens?.look(this.camera.toScreen(at, 0.5), this.camera.size);
    this.lens?.wave(at, 0.3, 11, 0.075, 720);
    this.lens?.hit({ split: 0.082, smear: 0.19 });
    this.lens?.tint(1, 0.79, 0.56, 0.4);
    this.freeze(44);
    this.camera.shake(24);
    this.camera.thump(-0.1);
    // A fast ignition, suspension while the pieces separate, then
    // the weight returns as they start coming down.
    this.script.tween(335, (t) => {
      const ramp = t < 0.26 ? 1 - t / 0.26 : (t - 0.26) / 0.74;
      this.slow(0.24 + 0.76 * ease.in(ramp));
    });
    const cover = { ...this.told.cover };
    for (const { id } of e.cover) cover[id] = after.cover[id] ?? cover[id] ?? 0;
    this.tell(
      (f) => {
        for (const h of e.hurt) f[h.id]!.hp = h.hp;
      },
      { cover, grenades: after.grenades },
    );
    for (const h of e.hurt) {
      const actor = this.troupe.get(h.id);
      const [ax, ay] = unit(at, actor.body.at);
      const way = { x: ax, y: ay };
      this.pop(h.id, `${h.damage}`, "critical");
      this.effects?.blood(this.troupe.heart(actor), way, 0.8);
      this.troupe.wound(actor, way, true);
      this.sound.play(this.voiceOf(actor, h.hp <= 0), this.pan(h.id), 0.8);
      if (h.hp <= 0) {
        // Off their feet, all of them at once.
        const near = Math.hypot(at.x - actor.body.at.x, at.y - actor.body.at.y);
        actor.down = actor.busy = true;
        actor.lean = null;
        if (actor.thing) {
          this.scrap(actor);
          continue;
        }
        this.tear(actor, { by: "blast", metres: near }, way);
        const hard = 8.2 - near;
        actor.body.drop(this.troupe.solid, [ax * hard, ay * hard, 4.6], [0, 0, 0.9], {
          slack: 0,
          reach: 1.5,
          spin: (Math.random() - 0.5) * 6,
        });
      } else {
        actor.body.jolt(way, 1.6, Math.random() < 0.5 ? 1 : -1);
        const { at: was } = actor.body;
        actor.body.at = { x: was.x + ax * 0.4, y: was.y + ay * 0.4 };
      }
    }
    yield 340;
    this.pace = 1;
    this.lens?.set({ dark: 0.4 });
    yield 520;
    this.cinema(false);
    this.mood();
    yield 160;
  }
}
const flies = (actor: Actor) => actor.body instanceof Flying;
const tileEq = (a: Tile, b: Tile) => a.col === b.col && a.row === b.row;
