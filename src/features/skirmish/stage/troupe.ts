import { presenceOf } from "@/features/likeness/models/stance";
import { ball, heel } from "../figures/stroll";
import { contactAt } from "../../play/people/lightReach";
import { builtIn, movingPart, setStroke } from "./implantPlayback";
import type { Mechanism, Device } from "../../likeness/chrome";
import { clothing } from "@/features/likeness/dress";
/** Everybody on the floor: a body each, how they are waiting, what has been done to them, and
 * the picture of all of them for the board to stand up. */
import {
  centreOf,
  coverDestroyed,
  type Arena,
  type CoverDamage,
  type Point,
  type Tile,
} from "@/engine";
import { groundOf, shieldsAt, wardUp, type Fighter, type Skirmish } from "@/engine/skirmish";
import type { StageBoard, StageLight, StagePerson } from "@/features/play/courtyard/boardStage";
import { composedUnitMetrics } from "@/features/play/courtyard/courtyardPresentation";
import { CASTER_HEIGHT } from "@/features/play/courtyard/lampShadow";
import { SCENE_PERSON_HEIGHT } from "@/features/play/courtyard/sceneArtMetrics";
import type { Bone, Bones } from "@/features/play/people/bones";
import { BUILT, type HeldKind } from "@/features/play/people/figureParts";
import type { V } from "@/features/play/people/frames";
import type { Colors } from "@/features/play/people/peoplePaint";
import {
  figureOf,
  heldBy,
  isThing,
  partOf,
  wardrobeOf,
  type Casting,
  type Part,
} from "../skirmishCast";
import { bearing } from "../figures/bearing";
import { castBearing } from "../figures/castBearing";
import { photograph, machinePhoto, sitterForCard } from "../figures/portrait";
import { Body, SQUARE } from "../figures/body";
import { CUTS, type Limb, type Piece } from "../figures/gore";
import { GATLING_AXIS, type Mode } from "../figures/moves";
import type { Solid } from "../figures/ragdoll";
import { Flying } from "../figures/flying";
import { Standing } from "../figures/standing";
import { KEY, Studio, type Dressed, type SheetBudget, type Sitter } from "../figures/studio";
import {
  charging,
  duelAngle,
  firingAngle,
  portraitAngle,
  lightCloseUp,
  type Insert,
} from "./closeUp";
import { carBones, droneBones, ROOM, STILL } from "../figures/thing";
import { unit, type Effects } from "./effects";
import type { PlanView } from "./planning";

type Idle = { at: number; plan: PlanView | null; x: number; y: number };

export type Actor = {
  id: string;
  side: Fighter["side"];
  /** Who they are drawn as. */
  part: Part;
  /** One stable palette per Magpie, so the studio can cache its colours. */
  captured?: Colors;
  /** Nobody: a gun on legs, or one that flies. */
  thing: boolean;
  body: Body;
  /** Told what to do with themselves by the story, and not just waiting. */
  busy: boolean;
  /** With a gun up, at whoever they have their eye on. */
  aiming: boolean;
  /** Where they have leaned to, to see or to be seen. */
  lean: Point | null;
  /** Whoever they have their eye on. */
  eye: string | null;
  alpha: number;
  /** Where they have been hit, and how far it has got and is going to. */
  wounds: { at: readonly [number, number, number]; r: number; to: number }[];
  /** Nothing in their hands for the moment. */
  empty: boolean;
  deploy?: Mechanism | undefined;
  strokes?: Map<Device, number>;
  down: boolean;
  /** Blood left behind since the last of it. */
  walked: number;
  /** What has come off them, in what they were wearing. */
  pieces: { piece: Piece; parts: Dressed[] }[];
  /** Where it is still coming out of them, and for how much longer. */
  open: { bone: Bone; left: number; beat: number }[];
};
/** Something that is not in the fight and is on the floor: a camera in the air, a car. */
export type Prop = {
  kind: "drone" | "car";
  at: Point;
  heading: number;
  colors: Colors;
  alpha: number;
  /** How far it has turned its fans or its wheels, how high it is, and how far it is tipped. */
  spin: number;
  high: number;
  tip: [number, number];
  steer: number;
};
type Ghost = {
  sitter: Omit<Sitter, "low" | "high">;
  at: Point;
  born: number;
  color?: readonly [number, number, number];
  sprint?: boolean;
};
/** Milliseconds an afterimage hangs in the air. */
const LINGER = 620;
/** What color it goes, from the moment it is left behind. */
const FADE: readonly (readonly [number, number, number])[] = [
  [0.35, 1, 1],
  [0.1, 0.55, 1],
  [0.55, 0.2, 1],
  [1, 0.12, 0.6],
];
const angle = (a: Point, b: Point) => Math.atan2(b.y - a.y, b.x - a.x);

export class Troupe {
  readonly actors = new Map<string, Actor>();
  private studio: Studio | null = null;
  private glass?: HTMLCanvasElement;
  private closed = false;
  private board: StageBoard | null = null;
  private ghosts: Ghost[] = [];
  private trail: Ghost[] = [];
  private ghostId = 0;
  private lastPose: Ghost | null = null;
  /** Sample the live rig at actual positions. Keep two exposures per sprint. */
  trace(actor: Actor, now: number) {
    const at = actor.body.at;
    const last = this.lastPose?.at;
    if (last && Math.hypot(at.x - last.x, at.y - last.y) < 1.05) return;
    // Release each exposure only once the runner has cleared it.
    if (this.lastPose) {
      if (this.trail.length === 2) this.trail.shift();
      this.trail.push(this.lastPose);
    }
    this.lastPose = { ...this.exposure(actor, now), sprint: true };
  }
  plant() {
    this.trail.length = 0;
    this.lastPose = null;
  }
  private ghosted: Point = { x: -9, y: -9 };
  private loading: Promise<void> = Promise.resolve();
  readonly props = new Map<string, Prop>();

  constructor(
    /** The room as it was before anything happened to it. */
    private readonly room: Arena,
    /** The fight, as far as it has been told. */
    private readonly told: () => Skirmish,
    private readonly cast: Casting = partOf,
    private readonly targetOf?: (id: string) => string | undefined,
  ) {}
  private get arena() {
    return this.told().arena;
  }
  /** Fetch everything anybody could be wearing. Throws where nothing can be drawn. */
  load(state: Skirmish) {
    return (this.loading = this.open(state));
  }
  /** And what somebody else would be, on top of that. */
  async fetch(state: Skirmish) {
    await this.loading;
    if (this.studio) await this.prepare(this.studio, state);
  }
  private prepare(studio: Studio, state: Skirmish) {
    const looks = new Set<import("../skirmishCast").Look>();
    const wardrobe = wardrobeOf(state, this.cast, looks);
    return studio.load(wardrobe, looks);
  }
  private async open(state: Skirmish) {
    this.closed = false;
    const studio = new Studio(512, 256);
    try {
      await this.prepare(studio, state);
    } catch (error) {
      studio.dispose();
      throw error;
    }
    if (this.closed) studio.dispose();
    else {
      this.studio = studio;
      studio.canvas.addEventListener("webglcontextlost", this.forgetPicture);
      studio.canvas.addEventListener("webglcontextrestored", this.forgetPicture);
    }
  }
  begin(board: StageBoard) {
    this.forgetPicture();
    this.board = board;
  }

  // One request from the selected target. Only borrow the stage between
  // frames, when neither the shot insert nor the board needs its pixels.
  private target: { id: string; canvas: HTMLCanvasElement } | null = null;
  private photos = new WeakMap<Actor, { turned: boolean; photo: HTMLCanvasElement }>();
  poseForTarget(id: string, canvas: HTMLCanvasElement) {
    const request = { id, canvas };
    this.target = request;
    return () => {
      if (this.target === request) this.target = null;
    };
  }

  private showTarget(studio: Studio, sitters: Sitter[]) {
    if (!this.target) return;
    const { id, canvas } = this.target;
    this.target = null;
    const actor = this.actors.get(id);
    if (!actor) return;
    const turned = !!this.told().fighters[id]?.turned;
    const { width, height } = canvas;
    try {
      let cached = this.photos.get(actor);
      if (!cached || cached.turned !== turned) {
        const sitter = sitters.find((s) => s.id === id);
        if (!sitter) return;
        const photo = actor.thing
          ? machinePhoto(studio, sitter, actor.body instanceof Flying, width, height)
          : photograph(studio, sitterForCard(actor.part.look), width, height);
        this.photos.set(actor, (cached = { photo, turned }));
      }
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.clearRect(0, 0, width, height);
      ctx.drawImage(cached.photo, 0, 0);
      canvas.dataset["ready"] = "";
    } catch {
      // The name and firing controls work even if the surface was lost.
      delete canvas.dataset["ready"];
    }
  }

  dispose() {
    this.forgetPicture();
    this.target = null;
    this.closed = true;
    this.glass?.remove();
    this.studio?.canvas.remove();
    this.studio?.dispose();
    this.studio = null;
  }

  enter(f: Fighter, at?: Point): Actor {
    this.forgetPicture();
    const part = this.cast(f, this.told().who);
    const { body } = figureOf(part.look, null);
    const { manner, look } = part;
    const [stand, heading] = [at ?? this.spot(f.tile), f.side === "you" ? 0 : Math.PI];
    const actor: Actor = {
      id: f.id,
      side: f.side,
      part,
      ...(f.role === "drone" && { captured: { ...look.colors, trim: "#0ceaf5", glow: "#3affff" } }),
      thing: isThing(f),
      body:
        f.role === "turret"
          ? new Standing(stand, heading)
          : f.role === "drone"
            ? new Flying(stand, heading)
            : new Body(stand, heading, BUILT[body]!, manner, heldBy(f), look.size),
      busy: false,
      aiming: false,
      lean: null,
      eye: null,
      alpha: 1,
      wounds: [],
      empty: false,
      down: false,
      walked: 0,
      pieces: [],
      open: [],
    };
    actor.body.lame = f.lame || (f.id === "you" && this.told().injury === "leg");
    if (f.id === "you")
      actor.body.bearing = bearing(
        this.told().who,
        look.kit,
        look.style?.wardrobe.attitude,
        this.told().injury,
      );
    else if (!actor.thing) actor.body.bearing = castBearing(look, manner, f.id);
    if (actor.body.bearing) actor.body.bearing.presence = presenceOf(look);
    this.actors.set(f.id, actor);
    return actor;
  }
  get(id: string) {
    return this.actors.get(id)!;
  }

  // --- where and how ------------------------------------------------------------------------
  private sides(tile: Tile) {
    const { cover } = this.told();
    return shieldsAt(groundOf(this.arena, cover), tile);
  }
  /** Where somebody stands on a square: up against whatever they are hiding behind. */
  spot(tile: Tile): Point {
    const at = centreOf(tile);
    const lean = { x: 0, y: 0 };
    for (const { side } of this.sides(tile)) {
      lean.x += side.col;
      lean.y += side.row;
    }
    return { x: at.x + Math.sign(lean.x) * 0.42, y: at.y + Math.sign(lean.y) * 0.42 };
  }
  /** What somebody has beside them, tallest first, on the side whoever they mind is. */
  private behind(tile: Tile, from: Point | null) {
    const at = centreOf(tile);
    const worth = (s: ReturnType<Troupe["sides"]>[number]) => {
      const toward = from ? unit(at, from) : [0, 0];
      return toward[0]! * s.side.col + toward[1]! * s.side.row + (s.level === "full" ? 0.35 : 0);
    };
    return this.sides(tile).sort((a, b) => worth(b) - worth(a))[0];
  }
  /** Whoever they would be minding: the nearest of the other lot. */
  minds(actor: Actor): Actor | null {
    let best: Actor | null = null,
      least = Infinity;
    for (const o of this.actors.values()) {
      if (o.down || o.side === actor.side || o.side === "nobody") continue;
      const far = Math.hypot(o.body.at.x - actor.body.at.x, o.body.at.y - actor.body.at.y);
      if (far < least) [best, least] = [o, far];
    }
    return best;
  }
  /** How somebody waits when nothing is happening to them, and which way they look. */
  waiting(actor: Actor): { mode: Mode; face: number | null; look: Point | null } {
    const f = this.told().fighters[actor.id];
    // Under a hack, the nearest enemy to this body would be its controller.
    // Only turn to a target chosen by an engine plan or the shot being played.
    const captured = actor.body instanceof Flying && f?.turned;
    const target = captured ? this.targetOf?.(actor.id) : f?.marks;
    const other =
      (actor.eye && this.actors.get(actor.eye)) ||
      (target && target !== actor.id && this.actors.get(target)) ||
      (!captured && this.minds(actor));
    const look = other && !other.down ? other.body.at : null;
    const face = look ? angle(actor.body.at, look) : null;
    if (f?.side === "nobody") return { mode: f.hunkered ? "hunker" : "fright", face, look };
    if (!f || !other) return { mode: "calm", face, look };
    if (f.staggered) return { mode: "stagger", face, look: null };
    if (actor.body instanceof Flying) return { mode: "ready", face, look };
    // A shield points where the rules say it does, whoever is walking round it.
    if (f.facing && actor.part.manner === "shield")
      return {
        mode: actor.aiming ? "aim" : "ready",
        face: Math.atan2(f.facing.row, f.facing.col),
        look,
      };
    const by = this.behind(f.tile, look);
    const low = by?.level === "half";
    if (actor.aiming || f.watching || f.marks) return { mode: low ? "lowAim" : "aim", face, look };
    // Nobody keeps their back to a wall with a blade coming at them.
    if (actor.eye && look && Math.hypot(look.x - actor.body.at.x, look.y - actor.body.at.y) < 3.2)
      return { mode: "ready", face, look };
    if (f.hunkered) return { mode: "hunker", face, look };
    // Nobody can see them, and they mean to keep it that way.
    if (low || (actor.id === "you" && this.told().hidden && !by))
      return { mode: "low", face, look };
    if (by && look) {
      // Back to it, turned toward the end they would come round.
      const { side } = by;
      const at = actor.body.at;
      const way = (look.x - at.x) * side.row + (look.y - at.y) * side.col >= 0 ? 1 : -1;
      const along = { x: side.row * way, y: side.col * way };
      const out = { x: along.x * 0.8 - side.col * 0.6, y: along.y * 0.8 - side.row * 0.6 };
      return {
        mode: "tall",
        face: Math.atan2(out.y, out.x),
        look: { x: at.x + along.x * 2 + side.col, y: at.y + along.y * 2 + side.row },
      };
    }
    return { mode: "ready", face, look };
  }
  /** Everything a body falling there would come up against. */
  readonly solid: Solid = (x, y, z, by) => {
    const { cover } = this.told();
    for (const box of this.boxes(cover)) {
      if (z > box.top + by) continue;
      const [l, r, t, b] = [
        x - (box.x - by),
        box.x + box.width + by - x,
        y - (box.y - by),
        box.y + box.height + by - y,
      ];
      const up = box.top + by - z;
      if (l <= 0 || r <= 0 || t <= 0 || b <= 0) continue;
      const least = Math.min(l, r, t, b, up);
      if (least === up) return [0, 0, up];
      if (least === l) return [-l, 0, 0];
      if (least === r) return [r, 0, 0];
      if (least === t) return [0, -t, 0];
      return [0, b, 0];
    }
    return null;
  };
  private kept: {
    arena: Arena;
    cover: CoverDamage;
    list: { x: number; y: number; width: number; height: number; top: number }[];
  } | null = null;
  private boxes(cover: CoverDamage) {
    const { arena } = this;
    if (this.kept?.cover === cover && this.kept.arena === arena) return this.kept.list;
    const art = new Map(arena.environment?.props.map((p) => [p.coverId, p.art]) ?? []);
    const list = [
      ...(arena.environment?.structures ?? []).map((s) => ({ ...s.rect, top: 9 })),
      ...(arena.cover ?? []).map((c) => {
        const known = CASTER_HEIGHT[art.get(c.id) ?? ""];
        const broken = coverDestroyed(c, cover);
        return {
          x: c.rect.x + 0.12,
          y: c.rect.y + 0.12,
          width: c.rect.width - 0.24,
          height: c.rect.height - 0.24,
          top: broken ? 0.16 : (known?.height ?? 1),
        };
      }),
    ];
    this.kept = { arena, cover, list };
    return list;
  }

  // --- parts of them ------------------------------------------------------------------------
  private gripLong(actor: Actor) {
    const { held } = figureOf(actor.part.look, actor.body.kind);
    return held && this.studio ? this.studio.tip(held) : actor.body.kind === "sword" ? 0.8 : 0.4;
  }
  muzzle(actor: Actor): Point & { z: number } {
    if (actor.body instanceof Standing || actor.body instanceof Flying) return actor.body.mouth();
    const z = actor.body.kind === "gatling" ? GATLING_AXIS : 0.05;
    return actor.body.spot("grip", [0, this.gripLong(actor), z]);
  }
  /** Both ends of the blade that comes out of one of their arms. */
  claw(actor: Actor, bone: "handR" | "handL"): [Point & { z: number }, Point & { z: number }] {
    const d = movingPart(actor);
    if (d) {
      const hand = d.side === "left" ? "handL" : "handR";
      return [
        actor.body.spot(hand, [0, 0.045, -0.043]),
        actor.body.spot(hand, [
          0,
          d.kind === "scratchers" ? 0.149 : d.kind === "rippers" ? 0.193 : 0.339,
          -0.043,
        ]),
      ];
    }
    return [actor.body.spot(bone, [0, 0.06, 0.08]), actor.body.spot(bone, [0, 0.6, 0.03])];
  }
  /** Somewhere over their head. */
  crown(actor: Actor): Point & { z: number } {
    if (actor.body instanceof Flying) return actor.body.spot("chest", [0, 0, 0.34]);
    return actor.thing
      ? actor.body.spot("pelvis", [0, 0, 0.95])
      : actor.body.spot("head", [0, 0, 0.2]);
  }
  /** The edge of what they are holding, from the guard to the point. */
  edge(actor: Actor): [Point & { z: number }, Point & { z: number }] {
    const start: V = actor.body.kind === "gatling" ? [0, 0.32, GATLING_AXIS] : [0, 0.16, 0];
    return [actor.body.spot("grip", start), this.muzzle(actor)];
  }
  heart(actor: Actor): Point & { z: number } {
    if (actor.body instanceof Flying) return actor.body.spot("chest");
    if (actor.thing) return actor.body.spot("chest", [0, 0, 0.72]);
    return actor.body.spot("chest", [0, 0, -0.03]);
  }
  /** The middle of the shield somebody has up. */
  guarded(actor: Actor): Point & { z: number } {
    return actor.body.spot("foreL", [0, 0.12, 0.06]);
  }
  hand(actor: Actor): Point & { z: number } {
    return actor.body.spot("handR", [0, 0.09, 0]);
  }
  wound(actor: Actor, way: Point, big: boolean) {
    if (actor.thing) return;
    actor.wounds.push({
      at: actor.body.mark(way),
      r: 0.02,
      to: (big ? 0.13 : 0.085) * (0.85 + Math.random() * 0.4),
    });
    if (big)
      actor.wounds.push({ at: actor.body.mark(way), r: 0.01, to: 0.05 + Math.random() * 0.04 });
  }
  /** Some of them goes somewhere else. Answers where it came away, if it did. */
  sever(actor: Actor, limb: Limb, speed: V): (Point & { z: number }) | null {
    if (actor.thing) return null;
    // A shield is strapped to the arm it goes with.
    const parts = this.dressed(actor).filter(
      ({ part }) => !part.startsWith("held-") || part === actor.part.carries,
    );
    const any = (by: number) => (Math.random() - 0.5) * 2 * by;
    const piece = actor.body.sever(limb, speed, [any(9), any(6), any(16)], this.solid);
    if (!piece) return null;
    actor.pieces.push({ piece, parts });
    const bone = CUTS[limb].joint;
    actor.open.push({ bone, left: limb === "legs" ? 5200 : 4200, beat: 0 });
    return actor.body.spot(bone);
  }
  /** There is no head any more, and nothing of it to see. */
  burst(actor: Actor): (Point & { z: number }) | null {
    if (actor.thing || actor.body.gone.has("head")) return null;
    const at = actor.body.spot("head", [0, 0, 0.08]);
    actor.body.gone.add("head");
    actor.open.push({ bone: "head", left: 4600, beat: 0 });
    return at;
  }
  /** Leave a picture of them behind, as they are this instant. */
  ghost(actor: Actor, now: number, gap = 0.62) {
    const { at } = actor.body;
    if (Math.hypot(at.x - this.ghosted.x, at.y - this.ghosted.y) < gap) return;
    this.ghosted = { ...at };
    this.leave(actor, now);
  }
  /** One of them going its own way, in its own color. */
  leave(actor: Actor, now: number, own: Pick<Ghost, "color"> = {}) {
    this.ghosts.push({ ...this.exposure(actor, now), ...own });
  }
  private exposure(actor: Actor, now: number): Ghost {
    return {
      at: { ...actor.body.at },
      born: now,
      sitter: {
        id: `ghost_${this.ghostId++}`,
        parts: this.dressed(actor),
        bones: structuredClone(actor.body.bones) as Bones,
        rest: actor.body.rest,
        heading: actor.body.heading,
        size: actor.body.size,
      },
    };
  }
  private wears = new WeakMap<Part, Map<string, Dressed[]>>();
  /** The player's own shield, up in front of them for as long as there is one and a hand to
   * hold it in. */
  private guard() {
    const actor = this.actors.get("you");
    if (!actor || !(actor.body instanceof Body)) return;
    const up = wardUp(this.told()) && !actor.down;
    if (actor.body.behind === up) return;
    actor.body.behind = up;
    const { carries: _, ...part } = actor.part;
    actor.part = up ? { ...part, carries: "held-shield" } : part;
  }
  private dressed(actor: Actor): Dressed[] {
    const { look, thing, carries } = actor.part;
    if (actor.thing)
      return [
        {
          part: thing ?? "thing-turret",
          colors:
            actor.captured && this.told().fighters[actor.id]?.turned ? actor.captured : look.colors,
        },
      ];
    // A throw stows and redraws a physical weapon on the actor's
    // clock. A long flight can outlast the return to guard.
    const retract = actor.empty && actor.body.kind === "claws";
    const kind: HeldKind | null = retract || actor.body.dropped ? null : actor.body.kind;
    let worn = this.wears.get(actor.part);
    if (!worn) this.wears.set(actor.part, (worn = new Map()));
    const struck = look.kit?.ablates ? this.told().tally.struck : 0;
    const carried = look.kit ? (actor.body.dropped?.kind ?? actor.body.kind) : null;
    // Fitted blades stay attached even when a stagger or fall retracts them.
    const replaces = !!builtIn(look, kind);
    const key = look.kit ? [kind, carried, struck, replaces].join("/") : (kind ?? "");
    let list = worn.get(key);
    if (!list) {
      const { body, head, held } = figureOf(look, kind);
      const { colors } = look;
      list = [
        ...clothing(look, body, head, carried, struck),
        ...(held && !replaces ? [{ part: held, colors }] : []),
        ...(carries ? [{ part: carries, colors }] : []),
      ];
      worn.set(key, list);
    }
    if (actor.strokes)
      for (const layer of list)
        if (layer.device) layer.extension = actor.strokes.get(layer.device) ?? 0;
    return list;
  }

  // --- time, and the picture ----------------------------------------------------------------
  /** `others` is how fast time goes for everybody but the player. */
  step(whole: number, others: number, effects: Effects | null, detailed = true) {
    if (whole <= 0) return;
    this.guard();
    for (const actor of this.actors.values()) {
      const { body } = actor;
      const ms = actor.id === "you" || actor.down ? whole : whole * others;
      if (body.bearing) {
        const state = this.told();
        const self = state.fighters[actor.id];
        body.quiet = !detailed;
        if (self)
          body.bearing.hurt = Math.min(1, Math.max(0, 1 - self.hp / Math.max(1, self.hpMax)));
        // The player's injury is global. An opponent's limp is already
        // accounted for by their own gait and must never borrow that injury.
        if (actor.id === "you") body.bearing.injury = state.injury;
      }
      const devices = actor.part.look.chrome?.devices;
      if (devices?.length) {
        const active = movingPart(actor);
        const strokes = (actor.strokes ??= new Map());
        for (const d of devices) strokes.set(d, setStroke(strokes.get(d) ?? 0, d === active, ms));
      }
      if (!actor.busy && !actor.down) {
        const f = this.told().fighters[actor.id];
        const { mode, face, look } = this.waiting(actor);
        body.mode = mode;
        body.look = look;
        if (face !== null) body.face = face;
        const to = actor.lean ?? (f ? this.spot(f.tile) : body.at);
        const by = 1 - Math.exp(-ms / 105);
        body.at = {
          x: body.at.x + (to.x - body.at.x) * by,
          y: body.at.y + (to.y - body.at.y) * by,
        };
      }
      const was = body.at;
      if (body instanceof Flying) body.update(ms, detailed);
      else body.update(ms);
      this.leak(actor, ms, effects);
      for (const w of actor.wounds) w.r += (w.to - w.r) * (1 - Math.exp(-ms / 420));
      if (actor.down || !effects || actor.thing) continue;
      // Somebody badly hurt leaves some of it behind them.
      const f = this.told().fighters[actor.id];
      actor.walked += Math.hypot(body.at.x - was.x, body.at.y - was.y) + body.pace * (ms / 1000);
      if (f && actor.wounds.length && f.hp < f.hpMax * 0.6 && actor.walked > 0.55) {
        actor.walked = Math.random() * 0.2;
        effects.drip(body.at);
      }
    }
  }
  /** What is coming out of them, and what has come off them. */
  private leak(actor: Actor, ms: number, effects: Effects | null) {
    for (const { piece } of actor.pieces) {
      if (piece.asleep) continue;
      piece.step(ms / 1000);
      const { at } = piece.now();
      const spot = { x: at[0], y: at[1], z: at[2] };
      const hard = piece.hit();
      if (hard > 0.012) effects?.slap(spot, hard);
      else if (Math.random() < ms / 26) effects?.drop(spot);
    }
    for (const o of actor.open) {
      if (o.left <= 0) continue;
      o.left -= ms;
      o.beat += ms;
      if (!effects) continue;
      // It comes with every beat, and there is less of it each time.
      const beat = Math.max(0, Math.sin((o.beat / 380) * Math.PI * 2));
      const much = beat * Math.min(1, o.left / 3600);
      if (much < 0.12) continue;
      const { x, y } = actor.body.spot(o.bone);
      const at = actor.body.spot(o.bone);
      const on =
        o.bone === "head"
          ? actor.body.spot(o.bone, [0, -0.02, 0.2])
          : o.bone === "pelvis"
            ? actor.body.spot(o.bone, [0, 0, -0.2])
            : actor.body.spot(o.bone, [0, 0.2, 0]);
      effects.spurt(at, { x: (on.x - x) * 5, y: (on.y - y) * 5, z: (on.z - at.z) * 5 }, much, ms);
    }
  }
  private idle:
    | (Idle & {
        state: Skirmish;
        lean: boolean;
        density: number;
        people: Record<string, StagePerson>;
        metre: number;
      })
    | null = null;
  readonly forgetPicture = () => {
    this.idle = null;
  };
  /** Draw everybody, and say where each of them is. */
  picture(
    now: number,
    camera: {
      zoom: number;
      seen: number;
      lean: boolean;
      idle?: Idle | undefined;
      sheetBudget?: SheetBudget | undefined;
      perMetre: number;
      inside: (p: Point) => boolean;
    },
    ratio: number,
    effects: Effects | null,
    insert?: Insert,
  ): { people: Record<string, StagePerson>; sheet: HTMLCanvasElement | null; metre: number } {
    const people: Record<string, StagePerson> = {};
    const { studio, board } = this;
    // As many pixels as will really be looked at, and no more.
    const grown =
      composedUnitMetrics(this.room, camera.zoom).top / (SCENE_PERSON_HEIGHT * camera.perMetre);
    const metre = Math.min(420, camera.seen * ratio * grown);
    this.ghosts = this.ghosts.filter((g) => now - g.born < LINGER);
    // The board already has the texture. Keep its matching cutouts and scale
    // for about 1/30 s at most, and always redraw after leaving this state.
    const previous = this.idle;
    this.idle = null;
    const idle =
      camera.idle &&
      !insert &&
      !this.target &&
      !this.ghosts.length &&
      !this.trail.length &&
      !this.props.has("drone") &&
      !studio?.canvas.parentElement &&
      !Array.from(this.actors.values()).some(
        (actor) => actor.busy || actor.thing || actor.pieces.length,
      )
        ? camera.idle
        : null;
    if (
      idle &&
      previous &&
      idle.at - previous.at < 31 &&
      previous.state === this.told() &&
      previous.plan === idle.plan &&
      previous.x === idle.x &&
      previous.y === idle.y &&
      previous.lean === camera.lean &&
      previous.density === metre
    ) {
      this.idle = previous;
      return { people: previous.people, sheet: null, metre: previous.metre };
    }
    const sitters: Sitter[] = [];
    const shades = new Map<string, number>();
    const light = (at: Point): StageLight =>
      board?.light(at) ?? { low: [1, 1, 1], high: [1, 1, 1] };
    for (const g of this.trail.length ? this.ghosts.concat(this.trail) : this.ghosts) {
      const t = Math.min(1, (now - g.born) / (g.sprint ? 270 : LINGER));
      const i = Math.min(FADE.length - 1.001, t * (FADE.length - 1) * (g.sprint ? 1.7 : 1));
      const [a, b] = [FADE[Math.floor(i)]!, FADE[Math.floor(i) + 1]!];
      const k = i % 1;
      const mixed = [0, 1, 2].map((c) => a[c]! + (b[c]! - a[c]!) * k);
      const color = [...(g.color ?? mixed)] as [number, number, number];
      sitters.push({ ...g.sitter, low: [1, 1, 1], high: [1, 1, 1], flat: { color, by: 0.86 } });
      people[g.sitter.id] = {
        at: g.at,
        patch: null,
        echo: true,
        lying: true,
        alpha: (g.sprint ? 1 : 0.62) * (1 - t) ** 1.1,
      };
    }
    for (const actor of this.actors.values()) {
      const { body } = actor;
      const lit = light(body.at);
      const flash = effects?.lightOn(body.at) ?? null;
      people[actor.id] = {
        at: body.at,
        patch: null,
        alpha: actor.alpha,
        lying: actor.down && body.mode !== "yield",
        ...(!actor.down &&
          !actor.thing &&
          !(body instanceof Flying) && {
            soles: (["footL", "footR"] as const)
              .filter((b) => !body.gone.has(b))
              .map((b) => contactAt(body.spot(b, heel), body.spot(b, ball))),
          }),
        up: body.rag ? Math.max(0, body.rag.lowest) : 0,
      };
      const parts = this.dressed(actor);
      const cast = board?.shadow(body.at) ?? null;
      const falls = cast ?? { x: -KEY[0] * 0.42, y: -KEY[1] * 0.42 };
      const dark = {
        low: [0, 0, 0],
        high: [0, 0, 0],
        flat: { color: [0.004, 0.01, 0.03], by: 1 },
        falls,
      } as const;
      const room = body instanceof Flying ? ROOM.hunter : actor.thing ? ROOM.turret : undefined;
      const only =
        body instanceof Flying ? body.visor(!!this.told().fighters[actor.id]?.turned) : undefined;
      const lost = body.gone.size ? body.gone : undefined;
      // The board supplies a contact shadow if we omit this second mesh.
      // Keep the cast silhouette under machines, particularly in flight.
      if (!camera.lean || actor.thing)
        sitters.push({
          id: `${actor.id} shade`,
          parts,
          bones: body.bones,
          rest: body.rest,
          heading: body.heading,
          size: body.size,
          room,
          only,
          gone: lost,
          fine: 0.34,
          drape: body.drape,
          hairTips: body.hairTips,
          sight: body.sight,
          release: body.release,
          stow: body.stow,
          fingers: body.fingers,
          clenched: body.clenched,
          ...dark,
        });
      const off = body instanceof Flying && !actor.down ? 0.7 : 1;
      shades.set(actor.id, (0.34 + (cast?.alpha ?? 0.1) * 0.8) * off);
      sitters.push({
        id: actor.id,
        parts,
        bones: body.bones,
        rest: body.rest,
        heading: body.heading,
        size: body.size,
        room,
        only,
        gone: lost,
        ...lit,
        flash,
        drape: body.drape,
        hairTips: body.hairTips,
        expression: body.expression,
        sight: body.sight,
        release: body.release,
        stow: body.stow,
        fingers: body.fingers,
        clenched: body.clenched,
        wounds: actor.wounds.map((w) => [...w.at, w.r] as const),
      });
      actor.pieces.forEach(({ piece, parts: worn }, i) => {
        const { at, bones } = piece.now();
        const id = `${actor.id} piece${i}`;
        people[id] = { at: { x: at[0], y: at[1] }, patch: null, lying: true, up: at[2] };
        const self = {
          parts: worn,
          bones,
          rest: body.rest,
          only: CUTS[piece.limb].bones,
          heading: SQUARE,
          size: body.size,
        };
        sitters.push({ ...self, id, ...lit, flash });
        sitters.push({ ...self, id: `${id} shade`, fine: 0.34, ...dark });
        shades.set(id, shades.get(actor.id)! * 0.9);
      });
      const loose = body.dropped;
      const held =
        loose &&
        !builtIn(actor.part.look, loose.kind) &&
        figureOf(actor.part.look, loose.kind).held;
      if (!loose || !held) continue;
      const id = `${actor.id} gun`;
      people[id] = { at: body.at, patch: null, of: actor.id };
      sitters.push({
        id,
        parts: [{ part: held, colors: actor.part.look.colors, look: actor.part.look }],
        bones: { ...body.bones, grip: loose.frame },
        rest: body.rest,
        only: ["grip"],
        heading: SQUARE,
        size: body.size,
        ...lit,
      });
    }
    for (const [id, prop] of this.props) {
      const { at, heading, colors, spin, high, tip, steer } = prop;
      const lit = light(at);
      const falls = board?.shadow(at) ?? { x: -KEY[0] * 0.42, y: -KEY[1] * 0.42 };
      const self = {
        parts: [{ part: `thing-${prop.kind}` as const, colors }],
        bones: prop.kind === "car" ? carBones(spin, steer, tip) : droneBones(spin, high, tip),
        rest: STILL[prop.kind],
        room: ROOM[prop.kind],
        heading,
        size: 1,
      };
      people[id] = { at, patch: null, alpha: prop.alpha, lying: true };
      sitters.push({ ...self, id, ...lit, flash: effects?.lightOn(at) ?? null });
      sitters.push({
        ...self,
        id: `${id} shade`,
        fine: 0.3,
        falls: { x: falls.x, y: falls.y },
        low: [0, 0, 0],
        high: [0, 0, 0],
        flat: { color: [0.004, 0.01, 0.03], by: 1 },
      });
      shades.set(id, prop.kind === "car" ? 0.6 : 0.34);
    }
    if (!studio) return { people, sheet: null, metre };
    if (insert) {
      const { size, side, t, duel } = insert;
      const actor = this.get(duel?.id ?? "you");
      const { body } = actor;
      const defender = duel && this.get(duel.target);
      const here = (p: Point & { z: number }): V => [p.x - body.at.x, p.y - body.at.y, p.z];
      const density = camera.lean ? 0.75 : ratio;
      const head = here(body.spot("head", [0, 0, 0.05]));
      const grip = here(body.spot("grip", [0, 0, duel ? 0 : 0.05]));
      const muzzle = here(this.muzzle(actor));
      const charge = charging(insert, grip, muzzle);
      const subject = sitters.find((s) => s.id === actor.id)!;
      if (charge) subject.flash = charge;
      const firing = body.bearing?.presence ? portraitAngle : firingAngle;
      const angle = defender
        ? duelAngle(size, density, head, here(defender.body.spot("head")), side, t)
        : firing(size, density, head, muzzle, body.heading, side, t);
      studio.closeUp(
        subject,
        angle,
        defender && {
          sitter: sitters.find((s) => s.id === defender.id)!,
          at: here({ ...defender.body.at, z: 0 }),
        },
      );
      if (!studio.canvas.parentElement) {
        studio.canvas.className = "sk-close-up";
        this.glass ??= document.createElement("canvas");
        this.glass.className = "sk-optics";
        insert.layer.prepend(this.glass, studio.canvas);
      }
      const glass = this.glass!;
      glass.toggleAttribute("data-flash", insert.flash > 0);
      lightCloseUp(glass, insert, angle, muzzle, grip, !!duel && body.kind === "sword", charge);
      return { people, sheet: null, metre };
    }
    if (studio.canvas.parentElement) {
      studio.canvas.remove();
      this.glass?.remove();
    }
    this.showTarget(studio, sitters);
    const whose = (id: string) => people[id.replace(/ shade$/, "")]!;
    const patches = studio.draw(
      sitters.filter((s) => camera.inside(whose(s.id).at)),
      metre,
      camera.sheetBudget,
    );
    for (const [id, patch] of patches)
      if (people[id]) people[id].patch = patch;
      else whose(id).shade = { patch, alpha: shades.get(id.slice(0, -6))! };
    // The first board is already drawn. Upgrade subsequent target pictures
    // between shots without invalidating a card the player is reading.
    if (studio.streamDetails()) this.photos = new WeakMap();
    const scale = metre * studio.scale;
    if (idle)
      this.idle = {
        ...idle,
        state: this.told(),
        lean: camera.lean,
        density: metre,
        people,
        metre: scale,
      };
    return { people, sheet: studio.canvas, metre: scale };
  }
}
