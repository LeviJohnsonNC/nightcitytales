/** Tells a fight.
 *
 * The engine answers an action with a list of what happened. This turns the list into
 * something to watch: one person at a time, the camera on whoever it is about, a held breath
 * before a shot and a moment after it. It decides nothing. Hit Points, cover and who is down
 * only change here when the round that did it lands, so what is on the screen is always as
 * far as the story has got (`told`). */
import {
  centreOf,
  coverDestroyed,
  tileOf,
  type Arena,
  type CoverPiece,
  type Point,
  type Tile,
} from "@/engine";
import {
  groundOf,
  gunOf,
  shieldsAt,
  sightLine,
  type Fighter,
  type Impact,
  type Skirmish,
  type SkirmishEvent,
} from "@/engine/skirmish";
import type {
  Stage,
  StageBoard,
  StageFrame,
  StagePerson,
} from "@/features/play/courtyard/boardStage";
import { facingFor, type Facing } from "@/features/play/courtyard/characterAnimation";
import { battlefieldProjection } from "@/features/play/battlefieldProjection";
import type { WeaponKind } from "@/features/play/people/appearance";
import { holdOf, muzzleAt, STRIDE } from "@/features/play/people/peoplePose";
import { PERSON_CELL, type PoseName } from "@/features/play/people/peopleSheet";
import { figureKeyOf, heldBy, lookOf, nameOf, PARTS } from "../skirmishCast";
import type { SkirmishSound } from "../sound/skirmishSound";
import { Camera, type Size } from "./camera";
import { Effects, unit } from "./effects";
import { drawPlan, type PlanView } from "./planning";
import { ease, Script, type Beat } from "./script";

const TALL = 1.8;
type Actor = {
  id: string;
  role: Fighter["role"];
  kind: WeaponKind | null;
  at: Point;
  facing: Facing;
  /** What they are doing right now, when that is not just waiting. */
  pose: PoseName | null;
  shift: Point;
  angle: number;
  alpha: number;
  flashed: number;
  laid: "dead" | "deadFront" | null;
};
export type PopKind = "hurt" | "critical" | "graze" | "miss" | "good" | "bad" | "note";
/** Metres up that words start, just clear of the plate with somebody's Hit Points on it. */
const OVER_HEAD = 2.15;
type Pop = {
  node: HTMLElement;
  at: Point;
  up: number;
  /** Pixels above that, clear of words already there, and how tall these are. */
  over: number;
  tall: number;
  born: number;
  life: number;
};
const RUN: PoseName[] = [1, 2, 3, 4, 5, 6].flatMap((n) => [`run${n}`, `run${n}b`] as PoseName[]);
const sum = (impacts: Impact[]) => impacts.reduce((n, i) => n + i.damage, 0);

export class Director implements Stage {
  readonly script = new Script();
  readonly camera: Camera;
  private readonly map;
  private readonly arena: Arena;
  private readonly actors = new Map<string, Actor>();
  private effects: Effects | null = null;
  private floor: Parameters<typeof drawPlan>[0] | null = null;
  private last = 0;
  /** Real milliseconds everything is stopped dead for, when something lands. */
  private frozen = 0;
  private pace = 1;
  private ghosts: { figure: string; at: Point; facing: Facing; pose: PoseName; born: number }[] =
    [];
  private pops: Pop[] = [];
  private lob: { at: Point; up: number } | null = null;
  private aimAt: string | null = null;
  private plan: PlanView | null = null;
  /** Held down, the story hurries. */
  hurried = false;
  /** Which of them is acting, for whoever labels them. */
  acting: string | null = null;
  told: Skirmish;
  private readonly tellers = new Set<() => void>();
  private readonly frames = new Set<() => void>();

  constructor(
    state: Skirmish,
    private readonly layer: () => HTMLElement | null,
    private readonly sound: SkirmishSound,
    private readonly calm: () => boolean,
  ) {
    this.told = state;
    this.arena = state.arena;
    this.map = battlefieldProjection(state.arena.extent.width, state.arena.extent.height);
    this.camera = new Camera(this.map, centreOf(state.fighters["you"]!.tile), calm);
    for (const id of state.order) this.enter(state.fighters[id]!);
    for (const actor of this.actors.values()) this.faceTheirWay(actor);
  }

  // --- what the screen asks -----------------------------------------------------------------
  onTold = (tell: () => void) => {
    this.tellers.add(tell);
    return () => void this.tellers.delete(tell);
  };
  onFrame = (tell: () => void) => {
    this.frames.add(tell);
    return () => void this.frames.delete(tell);
  };
  private tell(change: (fighters: Skirmish["fighters"]) => void, more: Partial<Skirmish> = {}) {
    const fighters = Object.fromEntries(
      Object.entries(this.told.fighters).map(([id, f]) => [id, { ...f }]),
    );
    change(fighters);
    this.told = { ...this.told, ...more, fighters };
    for (const tell of this.tellers) tell();
  }
  get busy() {
    return this.script.busy;
  }
  /** Where somebody's feet are, or so high above them, on the screen. */
  placeOf(id: string, up = 0): Point | null {
    const actor = this.actors.get(id);
    return actor ? this.camera.toScreen(actor.at, up) : null;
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
    for (const { id, laid } of this.actors.values()) {
      if (laid || id === "you" || this.told.fighters[id]?.down) continue;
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
  /** What to draw on the floor while the player is deciding. */
  show(plan: PlanView | null) {
    this.plan = plan;
  }
  /** Raise the gun at somebody and look at the two of them, or put it down again. */
  aim(id: string | null) {
    if (this.aimAt === id) return;
    this.aimAt = id;
    const you = this.actors.get("you")!;
    if (id && !this.busy) {
      const target = this.actors.get(id)!;
      you.facing = this.toward(you, target.at);
      const both = this.camera.fit([you.at, target.at]) > 0.55;
      this.camera.frame(both ? [you.at, target.at] : [target.at], both ? 1.45 : 1, 380);
    } else if (!this.busy) this.rest(420);
  }
  /** Look at the fight as a whole: everybody still in it. On a small screen, where that would
   * make ants of them, it is the player and whoever is nearest. */
  rest(ms = 620) {
    const you = this.actors.get("you")!.at;
    const others = [...this.actors.values()]
      .filter((a) => !a.laid && a.id !== "you")
      .map((a) => a.at)
      .sort((a, b) => Math.hypot(a.x - you.x, a.y - you.y) - Math.hypot(b.x - you.x, b.y - you.y));
    while (others.length > 1 && this.camera.fit([you, ...others]) < 0.66) others.pop();
    this.camera.frame([you, ...others], 1, ms);
  }

  // --- the board ----------------------------------------------------------------------------
  begin(board: StageBoard) {
    this.effects = new Effects(board, this.map, this.calm);
    this.floor = {
      paint: board.scene.add.graphics().setDepth(board.depth.floor),
      over: board.scene.add.graphics().setDepth(board.depth.over - 1),
      map: this.map,
    };
    this.last = performance.now();
    this.camera.scale = this.camera.resting * 0.8;
    this.rest(1400);
  }
  frame(now: number, size: Size): StageFrame {
    const real = Math.min(60, Math.max(0, now - this.last));
    this.last = now;
    this.camera.size = size;
    const stopped = this.frozen > 0;
    this.frozen = Math.max(0, this.frozen - real);
    const rate = stopped ? 0 : this.hurried ? 4 : this.pace;
    this.script.step(real * rate);
    this.effects?.step(real * rate);
    this.camera.step(this.hurried ? real * 3 : real);
    this.effects?.draw();
    if (this.floor)
      drawPlan(this.floor, this.busy ? null : this.plan, this.told, this.camera.scale, now);
    if (this.lob && this.floor) {
      const p = this.map.project(this.lob.at),
        m = this.map.pixelsPerMetre;
      this.floor.over.fillStyle(0x0c1116, 1).fillCircle(p.x, p.y - this.lob.up * m, 0.11 * m);
      this.floor.over.fillStyle(0xff4a3a, 1).fillCircle(p.x, p.y - this.lob.up * m, 0.045 * m);
    }
    this.placePops(now);
    for (const tell of this.frames) tell();
    return { people: this.people(now), cover: this.told.cover, camera: this.camera.view() };
  }
  private people(now: number): Record<string, StagePerson> {
    const people: Record<string, StagePerson> = {};
    this.ghosts = this.ghosts.filter((g) => this.script.now - g.born < 380);
    for (const [i, g] of this.ghosts.entries())
      people[`ghost_${i}`] = {
        ...g,
        alpha: 0.55 * (1 - (this.script.now - g.born) / 380),
        lying: true,
        echo: true,
      };
    for (const actor of this.actors.values()) {
      const pose = actor.pose ?? this.waiting(actor);
      const alive = !actor.laid && !actor.pose;
      people[actor.id] = {
        figure: figureKeyOf(actor, actor.kind),
        at: actor.at,
        facing: actor.facing,
        pose,
        angle: actor.angle,
        alpha: actor.alpha,
        flash: actor.flashed > now,
        lying: !!actor.laid,
        shift: {
          x: actor.shift.x,
          y: actor.shift.y + (alive ? Math.sin(now / 620 + actor.id.length * 2) * 0.012 : 0),
        },
      };
    }
    return people;
  }
  private placePops(now: number) {
    this.pops = this.pops.filter((pop) => {
      if (now - pop.born > pop.life) {
        pop.node.remove();
        return false;
      }
      const p = this.camera.toScreen(pop.at, pop.up);
      pop.node.style.transform = `translate(${p.x}px, ${p.y - pop.over}px)`;
      return true;
    });
  }
  /** A word or a number over somebody, for a moment. */
  private pop(id: string, text: string, kind: PopKind, up = OVER_HEAD) {
    const layer = this.layer();
    const actor = this.actors.get(id);
    if (!layer || !actor) return;
    const node = document.createElement("div");
    node.className = "sk-pop";
    const words = document.createElement("span");
    words.className = `sk-pop-${kind}`;
    words.textContent = text;
    node.append(words);
    layer.append(node);
    // Whatever is already said over them stays readable: the next words go above it.
    const tall = words.offsetHeight + 4;
    const over = this.pops
      .filter((p) => Math.hypot(p.at.x - actor.at.x, p.at.y - actor.at.y) < 0.6)
      .reduce(
        (top, p) => Math.max(top, p.over + (p.tall + tall) / 2),
        up === OVER_HEAD ? tall / 2 + 6 : 0,
      );
    this.pops.push({
      node,
      at: { ...actor.at },
      up,
      over,
      tall,
      born: this.last,
      life: kind === "critical" ? 1500 : 1150,
    });
  }

  // --- people -------------------------------------------------------------------------------
  private enter(f: Fighter, at?: Point): Actor {
    const actor: Actor = {
      id: f.id,
      role: f.role,
      kind: heldBy(f),
      at: at ?? this.spot(f.tile),
      facing: f.side === "you" ? "se" : "nw",
      pose: null,
      shift: { x: 0, y: 0 },
      angle: 0,
      alpha: 1,
      flashed: 0,
      laid: null,
    };
    this.actors.set(f.id, actor);
    return actor;
  }
  /** Where somebody stands on a square: up against whatever they are hiding behind. */
  private spot(tile: Tile): Point {
    const at = centreOf(tile);
    const sides = shieldsAt(groundOf(this.arena, this.told.cover), tile);
    if (!sides.length) return at;
    const lean = { col: 0, row: 0 };
    for (const { side } of sides) {
      lean.col += side.col;
      lean.row += side.row;
    }
    return { x: at.x + Math.sign(lean.col) * 0.38, y: at.y + Math.sign(lean.row) * 0.38 };
  }
  private toward(actor: Actor, at: Point): Facing {
    return facingFor(this.map.project(actor.at), this.map.project(at), actor.facing);
  }
  private faceTheirWay(actor: Actor) {
    if (actor.laid) return;
    const others = [...this.actors.values()].filter(
      (o) => !o.laid && (o.id === "you") !== (actor.id === "you"),
    );
    const near = others.sort(
      (a, b) =>
        Math.hypot(a.at.x - actor.at.x, a.at.y - actor.at.y) -
        Math.hypot(b.at.x - actor.at.x, b.at.y - actor.at.y),
    )[0];
    if (near) actor.facing = this.toward(actor, near.at);
  }
  private held(actor: Actor, pistol: PoseName, rifle: PoseName, melee: PoseName): PoseName {
    const hold = holdOf(actor.kind);
    return hold === "long" ? rifle : hold === "pistol" ? pistol : melee;
  }
  /** How somebody stands when nothing is happening to them. */
  private waiting(actor: Actor): PoseName {
    if (actor.laid) return actor.laid;
    const f = this.told.fighters[actor.id];
    if (!f) return "idle";
    if (f.staggered) return "kneel";
    if (actor.id === "you" && this.aimAt) return this.held(actor, "aimPistol", "aimRifle", "guard");
    const low = shieldsAt(groundOf(this.arena, this.told.cover), f.tile).some(
      (s) => s.level === "half",
    );
    if (low || f.hunkered) return this.held(actor, "crouchPistol", "crouchRifle", "crouchMelee");
    if (f.watching) return this.held(actor, "aimPistol", "aimRifle", "guard");
    return this.held(actor, "readyPistol", "readyRifle", "guard");
  }
  private muzzle(actor: Actor): Point & { z: number } {
    const size = (TALL / PERSON_CELL.tall) * lookOf(actor.role).size;
    const tip = muzzleAt(actor.kind, actor.facing);
    // Across the picture is a direction on the floor; up the picture is height.
    const p = this.map.project(actor.at);
    const out = this.map.unproject({
      x: p.x + (tip.x * size + actor.shift.x) * this.map.pixelsPerMetre,
      y: p.y,
    });
    return { ...out, z: -tip.y * size - actor.shift.y };
  }
  private heart(actor: Actor): Point & { z: number } {
    const low = this.waiting(actor).startsWith("crouch") && !actor.pose;
    return { ...actor.at, z: low ? 0.85 : 1.2 };
  }

  // --- the story ----------------------------------------------------------------------------
  /** Tell what happened, and answer when it has all been seen. */
  async play(events: SkirmishEvent[], after: Skirmish): Promise<void> {
    this.aimAt = null;
    await this.script.run(this.story(events, after));
    this.pace = 1;
    this.acting = null;
    this.told = after;
    for (const actor of this.actors.values()) {
      actor.pose = null;
      actor.shift = { x: 0, y: 0 };
      actor.angle = 0;
      const f = after.fighters[actor.id];
      if (f && !f.down) this.faceTheirWay(actor);
    }
    // Back to the whole of it, to think.
    if (!after.outcome) this.rest(520);
    for (const tell of this.tellers) tell();
  }
  private *story(events: SkirmishEvent[], after: Skirmish): Beat {
    for (const [i, event] of events.entries()) {
      const next = events[i + 1];
      /** What comes of it for whoever it was done to, so that one runs into the other. */
      const then = (id: string) =>
        (next?.type === "down" || next?.type === "stagger") && next.id === id ? next.type : null;
      switch (event.type) {
        case "turn":
          yield* this.turn(event);
          break;
        case "move":
          yield* this.move(event);
          break;
        case "shot":
          yield* this.shot(event, after, then(event.targetId));
          break;
        case "strike":
          yield* this.strike(event, then(event.targetId) === "down");
          break;
        case "takedown":
          yield* this.takedown(event);
          break;
        case "blast":
          yield* this.blast(event, after);
          break;
        case "down":
          yield* this.fall(event.id, events[i - 1]);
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
        case "freed":
          this.tell((f) => (f[event.id]!.pinnedBy = null));
          break;
        case "rush":
          this.sound.play("rush");
          this.pop(event.id, "+1 action", "good");
          yield 200;
          break;
        case "boost":
          yield* this.boost(event.id);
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
          yield* this.swap(event.id, after);
          break;
        case "warning":
          yield* this.warning(event);
          break;
        case "arrive":
          yield* this.arrive(event, after);
          break;
        case "over":
          yield event.won ? 500 : 900;
          break;
      }
    }
  }
  private pan(id: string) {
    const p = this.placeOf(id);
    return p ? (p.x / this.camera.size.width) * 2 - 1 : 0;
  }
  private freeze(ms: number) {
    if (!this.calm() && !this.hurried) this.frozen = ms;
  }

  private *turn(e: { side: "you" | "them"; round: number }): Beat {
    this.tell(() => {}, { round: e.round });
    if (e.side === "them") {
      this.sound.play("turn_them");
      yield 260;
      return;
    }
    this.acting = null;
    this.tell((f) => {
      f["you"]!.hunkered = false;
      f["you"]!.watching = 0;
    });
    this.sound.play("turn_you");
    this.rest(620);
    yield 420;
  }

  private *move(e: { id: string; path: Tile[]; fast?: boolean }): Beat {
    const actor = this.actors.get(e.id)!;
    this.acting = e.id;
    if (e.id !== "you") {
      this.camera.frame([actor.at], 1.12, 300);
      yield 330;
    }
    yield* this.run(actor, e.path, !!e.fast, true);
  }
  private *run(actor: Actor, tiles: Tile[], fast: boolean, settles: boolean): Beat {
    const end = tiles.at(-1)!;
    const way = [
      { ...actor.at },
      ...tiles.slice(1, -1).map(centreOf),
      settles ? this.spot(end) : centreOf(end),
    ];
    const legs = way.slice(1).map((p, i) => Math.hypot(p.x - way[i]!.x, p.y - way[i]!.y));
    const total = legs.reduce((a, b) => a + b, 0);
    if (total < 0.05) return;
    const speed = fast ? 21 : 6.3;
    // Half a metre to get going and half a metre to stop.
    const ms = ((total + (fast ? 0 : 1)) / speed) * 1000;
    const low = shieldsAt(groundOf(this.arena, this.told.cover), end).some(
      (s) => s.level === "half",
    );
    let stepped = 0;
    let ghosted = 0;
    this.script.tween(ms, (t) => {
      const gone = total * (fast ? t : run(t, total));
      let left = gone,
        i = 0;
      while (i < legs.length - 1 && left > legs[i]!) left -= legs[i++]!;
      const [a, b] = [way[i]!, way[i + 1]!];
      const by = legs[i] ? Math.min(1, left / legs[i]!) : 1;
      actor.at = { x: a.x + (b.x - a.x) * by, y: a.y + (b.y - a.y) * by };
      if (legs[i]! > 0.3)
        actor.facing = facingFor(this.map.project(a), this.map.project(b), actor.facing);
      const nearly = settles && low && total - gone < 0.62 && total > 1.5;
      actor.pose =
        t >= 1
          ? null
          : nearly
            ? "slide"
            : RUN[Math.floor((gone / STRIDE) * RUN.length) % RUN.length]!;
      if (gone - stepped > STRIDE / 2) {
        stepped += STRIDE / 2;
        this.sound.play("step", this.pan(actor.id), actor.id === "you" ? 0.8 : 1);
        if (stepped % STRIDE < 0.1) this.effects?.dust(actor.at, 0.6);
      }
      if (fast && gone - ghosted > 0.75) {
        ghosted = gone;
        this.ghosts.push({
          figure: figureKeyOf(actor, actor.kind),
          at: actor.at,
          facing: actor.facing,
          pose: actor.pose ?? "run1",
          born: this.script.now,
        });
      }
      this.camera.follow(actor.at, actor.id === "you" ? 1.12 : 1.16, 16);
    });
    yield ms;
    this.tell((f) => (f[actor.id]!.tile = end));
    if (low) this.effects?.dust(actor.at, 0.9);
    this.sound.play("cloth", this.pan(actor.id));
    yield fast ? 40 : 110;
  }

  /** Lean out, raise the gun, hold it, fire, and see what it did. */
  private *shot(
    e: Extract<SkirmishEvent, { type: "shot" }>,
    after: Skirmish,
    then: "down" | "stagger" | null,
  ): Beat {
    const kills = then === "down";
    const [shooter, target] = [this.actors.get(e.id)!, this.actors.get(e.targetId)!];
    const mine = e.id === "you";
    const gun = gunOf(e.gun);
    const ground = groundOf(this.arena, this.told.cover);
    const line = sightLine(
      ground,
      this.told.fighters[e.id]!.tile,
      this.told.fighters[e.targetId]!.tile,
    );
    const home = { ...shooter.at };
    this.acting = e.id;
    shooter.facing = this.toward(shooter, target.at);
    // When the two of them will not fit in one picture up close, it starts on the gun and goes
    // with the bullet.
    const away = !this.calm() && this.camera.fit([line.from, target.at]) < 1.15;
    const near = Math.min(1, 3.4 / Math.hypot(target.at.x - home.x, target.at.y - home.y));
    const ahead = {
      x: line.from.x + (target.at.x - line.from.x) * near,
      y: line.from.y + (target.at.y - line.from.y) * near,
    };
    this.camera.frame(
      !away ? [line.from, target.at] : e.reaction ? [target.at] : [line.from, ahead],
      mine ? 1.62 : 1.5,
      e.reaction ? 170 : 340,
    );
    const follows = away && !e.reaction;
    if (e.reaction) {
      this.pace = 0.55;
      this.pop(e.id, mine ? "Got you" : "Snap shot", mine ? "good" : "bad");
    }
    const step = { x: line.from.x - home.x, y: line.from.y - home.y };
    const leans = Math.hypot(step.x, step.y) > 0.5;
    this.script.tween(leans ? 210 : 120, (t) => {
      if (leans)
        shooter.at = { x: home.x + step.x * ease.out(t), y: home.y + step.y * ease.out(t) };
    });
    shooter.pose = this.held(shooter, "raisePistol", "raiseRifle", "guard");
    this.sound.play("raise", this.pan(e.id));
    yield leans ? 190 : 110;
    shooter.pose = this.held(shooter, "aimPistol", "aimRifle", "guard");
    // The held breath. The number under the die is still turning.
    const hold = e.reaction ? 130 : mine ? 560 : 420;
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

    for (const [i, impact] of e.impacts.entries()) {
      const last = i === e.impacts.length - 1;
      yield* this.round(e, impact, i, kills && last, after, line, follows && !i);
      if (!last) yield 92;
    }
    this.pace = 1;
    const best = e.impacts.some((i) => i.damage);
    if (!best) this.pop(e.targetId, mine ? "Miss" : "Missed you", "miss");
    if (!kills) yield then ? 90 : best ? 430 : 360;
    shooter.pose = null;
    this.script.tween(180, (t) => {
      if (leans)
        shooter.at = {
          x: line.from.x + (home.x - line.from.x) * t,
          y: line.from.y + (home.y - line.from.y) * t,
        };
    });
    if (!then) {
      yield 160;
      target.pose = null;
    }
    if (!kills) this.chance?.(null);
    if (gun.rounds > 1) yield 60;
  }
  /** Told what the die is doing, for the chip over whoever is being shot at. */
  chance:
    | ((
        now: {
          id: string;
          tenths: number;
          need: number;
          roll: number | null;
          grade?: Impact["grade"];
          mine: boolean;
        } | null,
      ) => void)
    | null = null;

  /** One round leaving one gun, and wherever it goes. */
  private *round(
    e: Extract<SkirmishEvent, { type: "shot" }>,
    impact: Impact,
    index: number,
    kills: boolean,
    after: Skirmish,
    line: { from: Point; to: Point },
    /** Whether the picture goes with this one. */
    follows: boolean,
  ): Beat {
    const [shooter, target] = [this.actors.get(e.id)!, this.actors.get(e.targetId)!];
    const mine = e.id === "you";
    const kind = shooter.kind;
    const heavy = kind === "shotgun" ? 1.7 : kind === "heavyPistol" ? 1.25 : 0.8;
    const muzzle = this.muzzle(shooter);
    const heart = this.heart(target);
    const [dx, dy] = unit(shooter.at, target.at);
    shooter.pose = this.held(shooter, "firePistol", "fireRifle", "strike");
    this.effects?.muzzle(muzzle, target.at, heavy);
    if (kind !== "shotgun") this.effects?.casing(muzzle, { x: dy, y: -dx });
    this.sound.play(
      kind === "heavyPistol" || kind === "shotgun" || kind === "smg" ? kind : "rifle",
      this.pan(e.id),
    );
    this.camera.shake(mine ? 5 * heavy : 3.4 * heavy);
    const flight = follows ? 150 : 85;
    if (follows) this.camera.frame([target.at], mine ? 1.62 : 1.5, 190);
    this.chance?.({
      id: e.targetId,
      tenths: e.odds.tenths,
      need: impact.need,
      roll: impact.roll,
      grade: impact.grade,
      mine,
    });
    const back = this.screenWay(-dx, -dy);
    this.script.tween(150, (t) => {
      const kick = Math.sin(t * Math.PI) * 0.09 * heavy;
      shooter.shift = { x: back.x * kick, y: back.y * kick * 0.5 };
      if (t > 0.6) shooter.pose = this.held(shooter, "aimPistol", "aimRifle", "guard");
    });

    const color = mine ? 0x9ff6ff : 0xff9a6a;
    const pellets = kind === "shotgun" ? 6 : 1;
    const wide = kind === "shotgun" ? 0.35 : 0;
    if (impact.damage) {
      for (let p = 0; p < pellets; p++)
        this.effects?.tracer(
          muzzle,
          {
            x: heart.x + (p ? (Math.random() - 0.5) * wide * 2 : 0),
            y: heart.y + (p ? (Math.random() - 0.5) * wide * 2 : 0),
            z: heart.z + (p ? (Math.random() - 0.5) * wide * 2 : 0),
          },
          color,
          flight,
        );
      yield follows ? 150 : 34;
      const big = impact.grade === "critical" || impact.damage >= 14;
      target.flashed = this.last + (big ? 75 : 48);
      this.effects?.blood(heart, { x: dx, y: dy }, Math.min(1, impact.damage / 20));
      this.sound.play(big ? "flesh_big" : "flesh", this.pan(e.targetId));
      this.sound.play(this.voiceOf(target, kills), this.pan(e.targetId), index ? 0.5 : 0.9);
      this.freeze(kills ? 110 : big ? 85 : e.impacts.length > 1 ? 24 : 55);
      this.camera.shake(big ? 13 : 7);
      this.hit(target, impact, { x: dx, y: dy }, big);
      if (kills) this.pace = this.calm() ? 1 : 0.32;
      return;
    }
    // Wide, or into whatever they are behind.
    const stop = this.stops(e, impact, line, target);
    for (let p = 0; p < pellets; p++)
      this.effects?.tracer(
        muzzle,
        { ...stop.at, x: stop.at.x + (p ? (Math.random() - 0.5) * 0.6 : 0) },
        color,
        flight,
      );
    yield follows ? 155 : 38;
    if (impact.cover) {
      const { id, destroyed } = impact.cover;
      const piece = this.arena.cover!.find((c) => c.id === id)!;
      this.thud(piece, stop.at, destroyed);
      this.tell(() => {}, {
        cover: {
          ...this.told.cover,
          [id]: Math.max(this.told.cover[id] ?? 0, after.cover[id] ?? 0),
        },
      });
      if (destroyed) {
        this.camera.shake(9);
        this.pop(e.targetId, "Cover gone", mine ? "good" : "bad", 1.5);
      }
    } else {
      this.effects?.chips(stop.at, 0xffc36b, 7, true);
      this.sound.play("ricochet", this.pan(e.targetId), 0.7);
    }
    if (index === 0) {
      // Nobody stands still for that.
      const away = this.screenWay(-dy, dx);
      this.script.tween(260, (t) => {
        const duck = Math.sin(t * Math.PI) * 0.1;
        target.shift = { x: away.x * duck, y: duck * 0.6 };
      });
    }
  }
  private voiceOf(actor: Actor, last: boolean) {
    const high = PARTS[actor.role].voice === "high";
    return last ? (high ? "die_high" : "die_low") : high ? "hurt_high" : "hurt_low";
  }
  /** Which way across the screen a direction on the floor goes. */
  private screenWay(dx: number, dy: number): Point {
    const a = this.map.project({ x: 0, y: 0 }),
      b = this.map.project({ x: dx, y: dy });
    const far = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    return { x: (b.x - a.x) / far, y: (b.y - a.y) / far };
  }
  /** Take the Hit Points off, now that it has landed, and rock them back. */
  private hit(target: Actor, impact: Impact, way: Point, big: boolean) {
    this.tell((f) => (f[target.id]!.hp = impact.hp));
    this.pop(
      target.id,
      `${impact.damage}`,
      impact.grade === "critical" ? "critical" : impact.grade === "graze" ? "graze" : "hurt",
    );
    if (impact.grade === "critical") this.pop(target.id, "Critical", "critical");
    else if (impact.grade === "graze") this.pop(target.id, "Graze", "graze");
    const push = this.screenWay(way.x, way.y);
    const far = big ? 0.24 : 0.13;
    target.pose = big ? "reel" : "hurt";
    this.script.tween(300, (t) => {
      const back = Math.sin(Math.min(1, t * 1.25) * Math.PI) * far;
      target.shift = { x: push.x * back, y: push.y * back };
      target.angle = Math.sin(t * Math.PI) * (push.x > 0 ? 5 : -5) * (big ? 1.5 : 1);
    });
  }
  /** Where a round that hit nobody ends up. */
  private stops(
    e: Extract<SkirmishEvent, { type: "shot" }>,
    impact: Impact,
    line: { from: Point; to: Point },
    target: Actor,
  ): { at: Point & { z: number } } {
    if (impact.cover) {
      const { rect } = this.arena.cover!.find((c) => c.id === impact.cover!.id)!;
      const near = {
        x: Math.max(rect.x + 0.1, Math.min(rect.x + rect.width - 0.1, line.from.x)),
        y: Math.max(rect.y + 0.1, Math.min(rect.y + rect.height - 0.1, line.from.y)),
      };
      const middle = { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
      return {
        at: {
          x: near.x + (middle.x - near.x) * 0.3 * Math.random(),
          y: near.y + (middle.y - near.y) * 0.3 * Math.random(),
          z: 0.5 + Math.random() * 0.5,
        },
      };
    }
    const [dx, dy] = unit(line.from, target.at);
    const off = (Math.random() < 0.5 ? -1 : 1) * (0.45 + Math.random() * 0.5);
    const { width, height } = this.arena.extent;
    let far = 1;
    const at = (d: number) => ({
      x: target.at.x + dx * d - dy * off,
      y: target.at.y + dy * d + dx * off,
    });
    while (far < 9) {
      const p = at(far);
      if (p.x < 1.4 || p.y < 1.4 || p.x > width - 1.4 || p.y > height - 1.4) break;
      far += 0.5;
    }
    return { at: { ...at(far), z: 0.7 + Math.random() * 0.9 } };
  }
  /** Something other than a person takes it. */
  private thud(piece: CoverPiece, at: Point & { z: number }, breaks: boolean) {
    const hard = ["steel", "metal"].includes(piece.material);
    const wood = piece.material === "wood";
    this.effects?.chips(at, hard ? 0xffc36b : wood ? 0x6d4a32 : 0x8d8a92, breaks ? 22 : 9, hard);
    if (breaks) this.effects?.dust(at, 1.8);
    const pan = (this.camera.toScreen(at).x / this.camera.size.width) * 2 - 1;
    this.sound.play(hard ? "hit_metal" : wood ? "hit_wood" : "hit_stone", pan);
    if (breaks) this.sound.play("break", pan);
  }

  private *strike(e: Extract<SkirmishEvent, { type: "strike" }>, kills: boolean): Beat {
    const [striker, target] = [this.actors.get(e.id)!, this.actors.get(e.targetId)!];
    this.acting = e.id;
    const home = { ...striker.at };
    const [dx, dy] = unit(striker.at, target.at);
    striker.facing = this.toward(striker, target.at);
    this.camera.frame([striker.at, target.at], 1.75, 260);
    striker.pose = "windup";
    this.chance?.({
      id: e.targetId,
      tenths: e.tenths,
      need: e.impact.need,
      roll: null,
      mine: false,
    });
    this.sound.play("blade_out", this.pan(e.id));
    yield 340;
    const reach = Math.max(0, Math.hypot(target.at.x - home.x, target.at.y - home.y) - 1.15);
    this.script.tween(120, (t) => {
      striker.at = { x: home.x + dx * reach * ease.in(t), y: home.y + dy * reach * ease.in(t) };
    });
    this.sound.play("swing", this.pan(e.id));
    yield 60;
    striker.pose = "swing";
    yield 55;
    striker.pose = "strike";
    const { impact } = e;
    this.chance?.({
      id: e.targetId,
      tenths: e.tenths,
      need: impact.need,
      roll: impact.roll,
      grade: impact.grade,
      mine: false,
    });
    if (impact.damage) {
      const heart = this.heart(target);
      target.flashed = this.last + 75;
      this.effects?.blood(heart, { x: dx, y: dy }, 0.8);
      this.sound.play("slice", this.pan(e.targetId));
      this.sound.play(this.voiceOf(target, kills), this.pan(e.targetId));
      this.freeze(kills ? 120 : 95);
      this.camera.shake(15);
      this.hit(target, impact, { x: dx, y: dy }, true);
      if (kills) this.pace = this.calm() ? 1 : 0.32;
    } else {
      this.pop(e.targetId, "Missed you", "miss");
      const away = this.screenWay(dx, dy);
      this.script.tween(300, (t) => {
        const duck = Math.sin(t * Math.PI) * 0.22;
        target.shift = { x: away.x * duck, y: away.y * duck + duck * 0.3 };
      });
    }
    yield 70;
    striker.pose = "swingEnd";
    yield kills ? 60 : 420;
    striker.pose = null;
    this.script.tween(200, (t) => {
      striker.at = {
        x: home.x + dx * reach * (1 - t),
        y: home.y + dy * reach * (1 - t),
      };
    });
    if (!kills) {
      yield 210;
      target.pose = null;
    }
    this.chance?.(null);
  }

  /** Close, quiet and certain. */
  private *takedown(e: { id: string; targetId: string }): Beat {
    const [you, target] = [this.actors.get(e.id)!, this.actors.get(e.targetId)!];
    this.acting = e.id;
    const home = { ...you.at };
    const [dx, dy] = unit(you.at, target.at);
    you.facing = this.toward(you, target.at);
    target.facing = this.toward(target, you.at);
    target.pose = "kneel";
    this.camera.frame([you.at, target.at], 2.05, 420);
    const near = Math.max(0, Math.hypot(target.at.x - home.x, target.at.y - home.y) - 1);
    this.script.tween(300, (t) => {
      you.at = { x: home.x + dx * near * ease.both(t), y: home.y + dy * near * ease.both(t) };
    });
    you.pose = this.held(you, "raisePistol", "raiseRifle", "guard");
    this.sound.play("cloth", this.pan(e.id));
    yield 300;
    you.pose = this.held(you, "downPistol", "downRifle", "strike");
    this.sound.play("cock", this.pan(e.id));
    this.sound.play("breath");
    yield 520;
    const heart = { ...target.at, z: 0.95 };
    const from = { x: you.at.x + dx * 0.62, y: you.at.y + dy * 0.62, z: 1.02 };
    this.effects?.muzzle(from, target.at, 1.5);
    this.effects?.blood(heart, { x: dx, y: dy }, 0.9);
    this.sound.play(you.kind === "shotgun" ? "shotgun" : "heavyPistol", this.pan(e.id));
    this.sound.play("flesh_big", this.pan(e.targetId));
    target.flashed = this.last + 90;
    this.camera.shake(14);
    this.freeze(130);
    this.tell((f) => (f[target.id]!.hp = 0));
    this.pop(e.targetId, "Finished", "critical");
    this.pace = this.calm() ? 1 : 0.42;
    this.script.tween(260, (t) => {
      const kick = Math.sin(t * Math.PI) * 0.1;
      const back = this.screenWay(-dx, -dy);
      you.shift = { x: back.x * kick, y: back.y * kick };
    });
    yield 60;
  }

  /** Go down, for good. */
  private *fall(id: string, by: SkirmishEvent | undefined): Beat {
    const actor = this.actors.get(id)!;
    const beside = by?.type === "takedown";
    const from = by && "id" in by && by.type !== "down" ? this.actors.get(by.id) : undefined;
    const [dx, dy] =
      by?.type === "blast"
        ? unit(centreOf(by.at), actor.at)
        : from
          ? unit(from.at, actor.at)
          : [0, 0];
    const hard =
      by?.type === "blast" || (by?.type === "shot" && by.gun !== "heavy_pistol" ? 1 : 0.7);
    const home = { ...actor.at };
    this.camera.frame([actor.at], id === "you" ? 1.9 : 1.62, 300);
    // Backward off a heavy hit, folding up otherwise.
    const backward = !beside && (by?.type !== "strike" || Math.random() < 0.5);
    const steps: [PoseName, number][] = backward
      ? [
          ["reel", 80],
          ["topple", 95],
          ["fall", 95],
          ["land", 110],
        ]
      : [
          ["kneel", 130],
          ["crumple", 150],
        ];
    const far = backward ? 0.95 * (hard === true ? 1.6 : Number(hard)) : 0.12;
    const ms = steps.reduce((n, [, t]) => n + t, 0);
    actor.shift = { x: 0, y: 0 };
    actor.angle = 0;
    if (from && backward) actor.facing = this.toward(actor, from.at);
    this.script.tween(ms * 1.5, (t) => {
      const e = ease.out(t);
      const to = { x: home.x + dx * far * e, y: home.y + dy * far * e };
      if (this.clearOf(to)) actor.at = to;
    });
    for (const [pose, t] of steps) {
      actor.pose = pose;
      yield t;
    }
    actor.laid = backward ? "dead" : "deadFront";
    actor.pose = null;
    this.tell((f) => {
      f[id]!.down = true;
      f[id]!.staggered = false;
    });
    this.sound.play("body", this.pan(id));
    this.effects?.dust(actor.at, 1.6);
    this.effects?.pool(actor.at);
    this.camera.shake(6);
    yield 150;
    this.pace = 1;
    if (id !== "you") this.sound.play("down");
    yield id === "you" ? 900 : 480;
    this.chance?.(null);
  }
  /** Whether a body can lie there without being inside a wall or a counter. */
  private clearOf(p: Point) {
    const solid = [
      ...(this.arena.environment?.structures.map((s) => s.rect) ?? []),
      ...(this.arena.cover ?? [])
        .filter((c) => !coverDestroyed(c, this.told.cover))
        .map((c) => c.rect),
    ];
    return !solid.some(
      (r) =>
        p.x > r.x - 0.3 &&
        p.x < r.x + r.width + 0.3 &&
        p.y > r.y - 0.3 &&
        p.y < r.y + r.height + 0.3,
    );
  }

  private *stagger(e: { id: string; to: Tile | null }): Beat {
    const actor = this.actors.get(e.id)!;
    const home = { ...actor.at };
    actor.pose = "reel";
    this.sound.play("stagger", this.pan(e.id));
    this.pop(
      e.id,
      e.id === "you" ? "Staggered" : "Staggered: loses a turn",
      e.id === "you" ? "bad" : "good",
    );
    const to = e.to ? this.spot(e.to) : home;
    this.script.tween(300, (t) => {
      actor.at = {
        x: home.x + (to.x - home.x) * ease.out(t),
        y: home.y + (to.y - home.y) * ease.out(t),
      };
    });
    yield 240;
    actor.pose = "kneel";
    this.sound.play("body", this.pan(e.id), 0.5);
    this.tell((f) => {
      f[e.id]!.staggered = true;
      if (e.to) f[e.id]!.tile = e.to;
    });
    yield 260;
  }
  private *steady(id: string): Beat {
    const actor = this.actors.get(id)!;
    this.acting = id;
    this.camera.frame([actor.at], 1.2, 280);
    yield 300;
    this.pop(id, "Gets back up", "note");
    this.sound.play("cloth", this.pan(id));
    actor.pose = "hurt";
    yield 190;
    this.tell((f) => (f[id]!.staggered = false));
    actor.pose = null;
    yield 260;
  }
  private *boost(id: string): Beat {
    const actor = this.actors.get(id)!;
    this.camera.frame([actor.at], 1.7, 240);
    this.sound.play("sandevistan");
    this.tell(() => {}, { boosted: true });
    actor.pose = this.held(actor, "raisePistol", "raiseRifle", "guard");
    this.effects?.glow({ ...actor.at, z: 1 }, 2.4, 0x4ffff0, 520, 0.9);
    this.effects?.glow({ ...actor.at, z: 0 }, 5, 0x28d8ff, 700, 0.8, true);
    this.camera.shake(8);
    this.pop(id, "Sandevistan", "good");
    yield 560;
    actor.pose = null;
    this.rest(420);
    yield 200;
  }
  private *reload(id: string, after: Skirmish): Beat {
    const actor = this.actors.get(id)!;
    actor.pose = "reload";
    this.sound.play("reload", this.pan(id));
    this.script.tween(620, (t) => {
      actor.shift = { x: 0, y: Math.sin(t * Math.PI * 2) * 0.03 };
    });
    yield 640;
    this.tell((f) => (f[id]!.loaded = after.fighters[id]!.loaded));
    this.sound.play("cock", this.pan(id));
    actor.pose = this.held(actor, "raisePistol", "raiseRifle", "guard");
    yield 140;
    actor.pose = null;
  }
  private *swap(id: string, after: Skirmish): Beat {
    const actor = this.actors.get(id)!;
    actor.pose = "reload";
    this.sound.play("cloth", this.pan(id));
    yield 90;
    actor.kind = heldBy(after.fighters[id]!);
    this.tell((f) => (f[id]!.gun = after.fighters[id]!.gun));
    this.sound.play("cock", this.pan(id));
    yield 110;
    actor.pose = null;
  }
  private *warning(e: { at: Tile; count: number }): Beat {
    this.camera.frame([centreOf(e.at)], 1.25, 520);
    yield 420;
    for (let i = 0; i < 3; i++) {
      this.sound.play("bang", 0.4, 0.8);
      this.effects?.dust(centreOf(e.at), 1.4);
      this.camera.shake(6);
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
    const actor = this.enter(f, centreOf(out));
    actor.alpha = 0;
    this.acting = e.id;
    this.camera.frame([centreOf(door)], 1.35, 320);
    yield 340;
    this.sound.play("bang", 0.4);
    this.script.tween(220, (t) => (actor.alpha = t));
    const path = tileEq(door, e.at) ? [out, e.at] : [out, door, e.at];
    yield* this.run(actor, path, false, true);
    this.pop(e.id, nameOf(f), "bad");
    this.faceTheirWay(actor);
    yield 420;
  }

  private *blast(e: Extract<SkirmishEvent, { type: "blast" }>, after: Skirmish): Beat {
    const you = this.actors.get(e.id)!;
    const at = centreOf(e.at);
    you.facing = this.toward(you, at);
    this.camera.frame([you.at, at], 1.32, 300);
    you.pose = "throwBack";
    this.sound.play("pin", this.pan(e.id));
    yield 330;
    you.pose = "throwOut";
    this.sound.play("swing", this.pan(e.id), 0.6);
    const from = { ...you.at };
    const flight = 380 + Math.hypot(at.x - from.x, at.y - from.y) * 26;
    const arc = (a: Point, b: Point, high: number, z0: number, ms: number) =>
      this.script.tween(ms, (t) => {
        this.lob = {
          at: { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t },
          up: z0 * (1 - t) + 4 * high * t * (1 - t) + 0.08,
        };
      });
    const [dx, dy] = unit(from, at);
    const first = { x: at.x - dx * 0.8, y: at.y - dy * 0.8 };
    arc(from, first, 2.1, 1.6, flight);
    yield flight;
    you.pose = null;
    this.sound.play("bounce", 0, 0.9);
    arc(first, at, 0.32, 0, 210);
    yield 210;
    this.sound.play("bounce", 0, 0.6);
    this.camera.frame([at], 1.45, 300);
    yield 330;
    this.lob = null;
    this.effects?.blast(at, 3.2);
    this.sound.play("explosion");
    this.freeze(70);
    this.camera.shake(24);
    this.pace = this.calm() ? 1 : 0.6;
    const cover = { ...this.told.cover };
    for (const { id } of e.cover) cover[id] = after.cover[id] ?? cover[id] ?? 0;
    this.tell(
      (f) => {
        for (const h of e.hurt) f[h.id]!.hp = h.hp;
      },
      { cover, grenades: after.grenades },
    );
    for (const { id, destroyed } of e.cover)
      if (destroyed) {
        const { rect } = this.arena.cover!.find((c) => c.id === id)!;
        this.effects?.dust({ x: rect.x + 1, y: rect.y + 1 }, 2);
      }
    for (const h of e.hurt) {
      const actor = this.actors.get(h.id)!;
      const [ax, ay] = unit(at, actor.at);
      actor.flashed = this.last + 90;
      actor.pose = "reel";
      this.pop(h.id, `${h.damage}`, "critical");
      this.effects?.blood(this.heart(actor), { x: ax, y: ay }, 0.6);
      this.sound.play(this.voiceOf(actor, h.hp <= 0), this.pan(h.id), 0.8);
      const push = this.screenWay(ax, ay);
      this.script.tween(320, (t) => {
        const back = Math.sin(t * Math.PI) * 0.3;
        actor.shift = { x: push.x * back, y: push.y * back };
      });
    }
    yield 420;
    this.pace = 1;
    for (const h of e.hurt) if (h.hp > 0) this.actors.get(h.id)!.pose = null;
    yield 260;
  }
}
const tileEq = (a: Tile, b: Tile) => a.col === b.col && a.row === b.row;
/** Half a metre to get up to speed, half a metre to stop, and steady in between. */
function run(t: number, total: number): number {
  const edge = Math.min(0.3, 0.75 / total);
  const flat = 1 - edge;
  const reach = (x: number) =>
    x < edge
      ? (x * x) / (2 * edge * flat)
      : x > flat
        ? 1 - (1 - x) ** 2 / (2 * edge * flat)
        : (x - edge / 2) / flat;
  return Math.max(0, Math.min(1, reach(t)));
}
