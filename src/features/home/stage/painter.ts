/** Draws the room.
 *
 * What stays still is a picture that gets better: at once with one hard shadow to each lamp,
 * and then again and again with every lamp a little to one side of where it was, until the
 * shadows are as soft as they should be. What moves is drawn over it each frame. The picture
 * is bigger than the page, so looking round it costs nothing. */
import {
  goodOf,
  planOf,
  wallSpan,
  type CityView,
  type HomeRoom,
  type Item,
  type Side,
} from "@/engine/homeRoom";
import type { Receiver } from "@/features/broadcast/receiver";
import type { MaterialSet } from "@/features/play/courtyard/surfaceMaterials";
import type { Mesh } from "./build";
import type { ShadowPlane } from "./shadows";
import * as G from "./gl";
import { Program, type Drawn, type Texture } from "./gl";
import { daylightAt, roomShades, windowCenters } from "./windowLight";
import { shadowHeight, reaches } from "../../play/people/lightReach";
import { crossingAt, traffic } from "./passing";
import { glowOf, lampsIn, skyOf, type Lamp } from "./lamps";
import { boxesOf, litterOf, parcels } from "./litter";
import { lookKey, modelOf, type Look, type Model } from "./models";
import { ON_THE_RACK } from "./models/guns";
import { Pictures } from "./pictures";
import { frameLocations } from "../frameLocations";
import { printMesh } from "./frames";
import * as S from "./shaders";
import { innerShadesOf, panesOf, shadesOf, shellOf } from "./shell";
import { drawTogether, dropTogether, together, type Placed, type Together } from "./still";
import { Surfaces } from "./surfaces";
import { cast, television, Television } from "./television";
import {
  cross,
  flatten,
  inverseFor,
  matrixFor,
  placed,
  unit,
  viewFrom,
  wallsSeen,
  type Camera,
  type V3,
  type View,
} from "./view";

/** What the picture says is there where the unpacked boxes are. */
export const BOXES = -1;
/** How many times over the still room is lit before it is left alone. */
const ROUNDS = 28;
/** Everything there is to see is this near the middle of the room, in metres. */
const DEEP = 14;
const CUBE = 256,
  SKY = 1024;
const SKIES = 5;
const FAR = 12;
/** Windows on the back wall that the light comes in by. */
const PANES = 4;

type Shot = {
  view: View;
  mid: { x: number; y: number };
  w: number;
  h: number;
  /** Pixels across and up. */
  px: number;
  py: number;
  color: Texture;
  way: Texture;
  shine: Texture;
  id: Texture;
  depth: Texture;
  sum: Texture;
  done: Texture;
  layers: WebGLFramebuffer;
  sums: WebGLFramebuffer;
  finish: WebGLFramebuffer;
  ids: WebGLFramebuffer;
  /** Whose each number on the picture is. */
  whose: number[];
  rounds: number;
};
type Job = {
  shot: Shot;
  lamps: Lamp[];
  round: number;
  step: number;
  jitter: [number, number];
  retint: boolean;
};
export type Hour = "night" | "day";
/** Somewhere to put things over the picture, for as long as a frame. */
export type Live = {
  hour: Hour;
  /** Spend fewer samples on a moving shadow under sustained frame pressure. */
  lean: boolean;
  gl: WebGL2RenderingContext;
  view: View;
  /** World metres to the page. */
  matrix: Float32Array;
  thing: (
    look: Look,
    at: { x: number; y: number; z: number; turn: number; size?: number },
    how?: How,
  ) => void;
  /** One of the things in the room, somewhere other than where it was put. */
  model: (look: Look, matrix: Float32Array, how?: How) => void;
  mesh: (key: string, make: () => Mesh, matrix: Float32Array, how?: How) => void;
  /** Something that has moved since it was last drawn, and stays where it is till it is asked
   * for again: a pet, whose corners are written over each frame. */
  moving: (
    key: string,
    made: { mesh: Mesh; rest: ArrayBuffer },
  ) => {
    draw: (matrix: Float32Array, how?: How) => void;
    /** All of it in one color, for a shadow. */
    shade: (matrix: Float32Array, dark: number) => void;
  };
  shadow: (plane: ShadowPlane, cast: (falls: { x: number; y: number }) => void) => void;
  flat: (
    corners: readonly [V3, V3, V3, V3],
    kind: Flat,
    ink: readonly [number, number, number, number],
  ) => void;
  finish: (
    corners: readonly [V3, V3, V3, V3],
    what: "floor" | "wall",
    text: string,
    uv: { u: number; v: number; w: number; h: number },
  ) => void;
  /** A soft spot facing the page. */
  spot: (
    at: V3,
    size: number,
    ink: readonly [number, number, number, number],
    light?: boolean,
  ) => void;
  lampsNear: (at: V3) => { lamps: Lamp[]; low: V3; high: V3; sun: number; crossing: number };
};
export type How = {
  tint?: readonly [number, number, number, number];
  clear?: number;
  at?: V3;
  edge?: number;
};
const showsArms = (id: string) => goodOf(id)!.shows === "guns" || id === "r_tech";
export type Flat = "ink" | "screen" | "shade" | "sole";

const halton = (i: number, base: number) => {
  let [f, r] = [1, 0];
  for (let n = i; n > 0; n = Math.floor(n / base)) {
    f /= base;
    r += f * (n % base);
  }
  return r;
};
/** The five ways the sky is looked at first, and then any number more between them. */
const skyWay = (i: number): V3 => {
  const [u, v] = [halton(i + 1, 2), halton(i + 1, 3)];
  const z = 0.18 + 0.8 * Math.sqrt(u);
  const flat = Math.sqrt(1 - z * z);
  return [Math.cos(v * Math.PI * 2) * flat, Math.sin(v * Math.PI * 2) * flat, z];
};
const FACES: readonly { way: V3; up: V3 }[] = [
  { way: [1, 0, 0], up: [0, -1, 0] },
  { way: [-1, 0, 0], up: [0, -1, 0] },
  { way: [0, 1, 0], up: [0, 0, 1] },
  { way: [0, -1, 0], up: [0, 0, -1] },
  { way: [0, 0, 1], up: [0, -1, 0] },
  { way: [0, 0, -1], up: [0, -1, 0] },
];
function cubeFace(at: V3, face: number): Float32Array {
  const { way, up } = FACES[face]!;
  const right = cross(way, up);
  const n = 0.04;
  const [a, b] = [(FAR + n) / (FAR - n), (-2 * FAR * n) / (FAR - n)];
  const d = (v: V3) => -(v[0] * at[0] + v[1] * at[1] + v[2] * at[2]);
  // prettier-ignore
  return new Float32Array([
    right[0], up[0], way[0] * a, way[0],
    right[1], up[1], way[1] * a, way[1],
    right[2], up[2], way[2] * a, way[2],
    d(right), d(up), d(way) * a + b, d(way),
  ]);
}

export class Painter {
  readonly gl: WebGL2RenderingContext;
  private readonly still: Program;
  private readonly shade: Program;
  private readonly lamp: Program;
  private readonly sky: Program;
  private readonly base: Program;
  private readonly bright: Program;
  private readonly blur: Program;
  private readonly end: Program;
  private readonly page: Program;
  private readonly live: Program;
  private readonly flats: Program;
  private readonly empty: WebGLVertexArrayObject;
  private readonly card: { vao: WebGLVertexArrayObject; buffer: WebGLBuffer };
  private readonly pictures = new Pictures();
  private pictured = 0;
  private readonly prints = new Map<string, Promise<void>>();
  private readonly mounted = new Map<string, ReturnType<Pictures["of"]>>();
  /** A damaged print can never prevent the room from loading. The
   * thumbnail waits for these before asking for its one rendered frame. */
  async onWall() {
    await Promise.all(this.prints.values());
  }
  private develop() {
    for (const photo of this.home.album ?? []) {
      if (!photo.wall || this.prints.has(photo.id)) continue;
      const image = new Image();
      image.src = photo.jpeg;
      const job = image
        .decode()
        .then(() => {
          if (this.closed || this.gl.isContextLost() || !image.naturalWidth) return;
          const ink = this.pictures.of("home-print-" + photo.id, "#ffffff", 210, 140, "", 0, image);
          this.mounted.set(photo.id, ink);
          this.furnish();
        })
        .catch(() => {
          /* Leave the damaged photograph in the album. */
        });
      this.prints.set(photo.id, job);
    }
  }
  private readonly sheet: WebGLTexture;
  private skyline?: WebGLTexture;
  setView(image: HTMLImageElement) {
    if (this.closed || this.gl.isContextLost() || image.naturalWidth !== image.naturalHeight)
      return;
    this.skyline = G.painted(this.gl, image, this.skyline);
    this.dirty = true;
  }
  private readonly surfaces: Surfaces;
  private readonly paint = new Map<"floor" | Side, WebGLTexture>();
  private readonly samples = new Map<string, WebGLTexture>();
  private readonly models = new Map<string, Model>();
  private stack: { key: string; mesh: Mesh } | null = null;
  private readonly drawn = new Map<string, Drawn>();
  private readonly shells = new Map<string, { paint: "floor" | Side | null; drawn: Drawn }[]>();
  private readonly walls: Drawn;
  private readonly inside: Drawn | null;
  private readonly cubes = new Map<number, WebGLTexture>();
  private readonly cubed = new Map<number, string>();
  private readonly spare: WebGLTexture;
  private readonly cubeFrame: WebGLFramebuffer;
  private readonly skies: {
    map: Texture;
    fb: WebGLFramebuffer;
    matrix: Float32Array;
    way: V3;
    fresh: boolean;
  }[];
  private readonly bloom: { a: Texture; b: Texture; fa: WebGLFramebuffer; fb: WebGLFramebuffer }[] =
    [];
  private things: Together | null = null;
  private whose: number[] = [];
  private lamps: Lamp[] = [];
  private sets: Item[] = [];
  private readonly tv: Television;
  /** Two light silhouettes share a single small filtered mask, reused
   * across residents, guests and frames. */
  private readonly silhouette: { mask: Texture; frame: WebGLFramebuffer };
  private tint: V3 | null = null;
  private projector: Lamp | null = null;
  private lights() {
    return this.projector ? [...this.lamps, this.projector] : this.lamps;
  }
  private solids: ReturnType<typeof roomShades> = [];
  private lampCasters = "";
  private home: HomeRoom;
  private hidden: ReadonlySet<number> = new Set();
  private occupied: number | undefined;
  private hour: Hour = "night";
  private sweep = -100;
  private front: Shot | null = null;
  private then: Shot | null = null;
  private mixing = 1;
  private job: Job | null = null;
  private dirty = true;
  private yaw = 0;
  private turning = false;
  private quick = false;
  private density = 0;
  private pace = 4;
  private last = 0;
  width = 1;
  height = 1;
  dpr = 1;
  closed = false;

  constructor(
    readonly canvas: HTMLCanvasElement,
    home: HomeRoom,
    materials: MaterialSet,
    private readonly outside: CityView = "neon",
  ) {
    const gl = canvas.getContext("webgl2", {
      alpha: false,
      antialias: true,
      depth: true,
      stencil: true,
      powerPreference: "high-performance",
      preserveDrawingBuffer: true,
    });
    if (!gl) throw new Error("This browser cannot draw the room");
    if (
      !gl.getExtension("EXT_color_buffer_float") &&
      !gl.getExtension("EXT_color_buffer_half_float")
    )
      throw new Error("This browser cannot draw the room");
    gl.getExtension("OES_texture_float_linear");
    this.gl = gl;
    this.tv = new Television(gl);
    const mask = G.texture(gl, "silhouette", 256, 256);
    this.silhouette = { mask, frame: G.frame(gl, [mask]) };
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    this.home = home;
    this.still = new Program(gl, S.SCENE_VERTEX, S.STILL_FRAGMENT);
    this.shade = new Program(gl, S.SHADE_VERTEX, S.SHADE_FRAGMENT);
    this.lamp = new Program(gl, S.SCREEN_VERTEX, S.LAMP_FRAGMENT);
    this.sky = new Program(gl, S.SCREEN_VERTEX, S.SKY_FRAGMENT);
    this.base = new Program(gl, S.SCREEN_VERTEX, S.BASE_FRAGMENT);
    this.bright = new Program(gl, S.SCREEN_VERTEX, S.BRIGHT_FRAGMENT);
    this.blur = new Program(gl, S.SCREEN_VERTEX, S.BLUR_FRAGMENT);
    this.end = new Program(gl, S.SCREEN_VERTEX, S.FINISH_FRAGMENT);
    this.page = new Program(gl, S.SCREEN_VERTEX, S.PAGE_FRAGMENT);
    this.live = new Program(gl, S.SCENE_VERTEX, S.LIVE_FRAGMENT);
    this.flats = new Program(gl, S.SCENE_VERTEX, S.FLAT_FRAGMENT);
    this.empty = gl.createVertexArray();
    const vao = gl.createVertexArray(),
      buffer = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, 20 * 4, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 20, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 20, 12);
    gl.bindVertexArray(null);
    this.card = { vao, buffer };
    // A sampler needs a complete texture, even in a room with no prints.
    // Wait for the first actual picture before uploading the 2048px sheet.
    this.sheet = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.sheet);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    this.surfaces = new Surfaces(home, materials);
    this.walls = G.upload(gl, shadesOf(home));
    const inside = innerShadesOf(home);
    this.inside = inside && G.upload(gl, inside);
    this.spare = G.cube(gl, CUBE);
    this.cubeFrame = gl.createFramebuffer();
    this.skies = Array.from({ length: SKIES + 2 }, () => {
      const map = G.texture(gl, "shade", SKY, SKY);
      return {
        map,
        fb: G.frame(gl, [], map),
        matrix: new Float32Array(16),
        way: [0, 0, 1] as V3,
        fresh: false,
      };
    });
    this.furnish();
  }

  /** The same picture sheet for every model that wants something printed on it. */
  private readonly picture = (
    name: string,
    color: Parameters<Pictures["of"]>[1],
    w: number,
    h: number,
    words?: string,
    kind?: number,
  ) => this.pictures.of(name, color, w, h, words, kind);
  private model(what: Look): Model & { key: string } {
    // A weapon on display stays there, even if the camera cuts away
    // that wall. Only a spare compact piece can go in the vise.
    let look = what;
    if (showsArms(what.good)) {
      const hung = what.good === "r_tech" && this.home.items.some((it) => it.good === "gun_rack");
      look = { arms: hung ? this.arms.slice(ON_THE_RACK) : this.arms, ...what };
    }
    const key = lookKey(look);
    let made = this.models.get(key);
    if (!made) this.models.set(key, (made = modelOf(look, this.picture)));
    return { ...made, key };
  }
  /** What they own, for whatever shows it. */
  private arms: readonly string[] = [];
  setArms(arms: readonly string[]) {
    if (arms.join() === this.arms.join()) return;
    this.arms = arms;
    if (this.home.items.some((it) => showsArms(it.good))) this.furnish();
  }
  private keep(key: string, make: () => Mesh): Drawn {
    let made = this.drawn.get(key);
    if (!made) this.drawn.set(key, (made = G.upload(this.gl, make())));
    return made;
  }

  setHome(home: HomeRoom, hidden: ReadonlySet<number> = new Set(), occupied?: number) {
    const same =
      home === this.home &&
      occupied === this.occupied &&
      hidden.size === this.hidden.size &&
      [...hidden].every((i) => this.hidden.has(i));
    if (same) return;
    this.home = home;
    this.hidden = hidden;
    this.occupied = occupied;
    this.furnish();
  }
  setHour(hour: Hour) {
    if (hour === this.hour) return;
    this.hour = hour;
    for (const s of this.skies) s.fresh = false;
    this.dirty = true;
  }
  setYaw(yaw: number, turning: boolean) {
    if (yaw === this.yaw && turning === this.turning) return;
    this.yaw = yaw;
    this.turning = turning;
    this.dirty = true;
    const sides = wallsSeen(viewFrom(yaw));
    if (sides.size === this.sides.size && [...sides].every((s) => this.sides.has(s))) return;
    this.sides = sides;
    if (this.home.album?.length || this.home.items.some((it) => goodOf(it.good)!.on === "wall"))
      this.furnish();
  }
  private sides: ReadonlySet<Side> = wallsSeen(viewFrom(0));
  /** On a wall that is cut down to look over: it still shines, but there is nothing to see. */
  private gone(it: Item) {
    const good = goodOf(it.good)!;
    return good.on === "wall" && !this.sides.has(wallSpan(it, good).side);
  }
  /** Put everything that stays still together again, and note which lamps have changed. */
  private furnish() {
    const { gl, home } = this;
    for (const what of this.surfaces.update(home))
      this.paint.set(what, G.painted(gl, this.surfaces.sheets[what], this.paint.get(what)));
    this.develop();
    const things: Placed[] = [];
    for (const { photo, x, y, z, quarter, side } of frameLocations(home)) {
      const ink = this.mounted.get(photo.id);
      if (!ink || !this.sides.has(side)) continue;
      things.push({ mesh: printMesh(photo.frame, ink), x, y, z, quarter, tag: 0, lamp: 0 });
    }
    this.whose = [0];
    for (const it of home.items) {
      if (this.hidden.has(it.id) || this.gone(it)) continue;
      const { mesh } = this.model(it.id === this.occupied ? { ...it, occupied: true } : it);
      this.whose.push(it.id);
      things.push({
        mesh,
        x: it.x,
        y: it.y,
        z: it.z,
        quarter: it.turn,
        tag: Math.min(254, this.whose.length - 1),
        lamp: it.id,
      });
    }
    for (const m of home.mess) {
      if (this.hidden.has(m.id)) continue;
      this.whose.push(m.id);
      const key = `litter/${m.kind}/${m.id}`;
      let made = this.models.get(key);
      if (!made) this.models.set(key, (made = { mesh: litterOf(m.kind, m.id), screens: [] }));
      things.push({
        mesh: made.mesh,
        x: m.x,
        y: m.y,
        z: 0,
        quarter: 0,
        tag: Math.min(254, this.whose.length - 1),
        lamp: 0,
      });
    }
    if (home.boxes.length) {
      const { door } = planOf(home.plan);
      const contents = parcels(home.boxes);
      // Keep only the stack on the step. Different histories can produce
      // many arrangements with the same number of boxes.
      const key = contents.join("/");
      if (this.stack?.key !== key) this.stack = { key, mesh: boxesOf(contents) };
      this.whose.push(BOXES);
      things.push({
        mesh: this.stack.mesh,
        x: door.at + door.wide / 2,
        y: -0.72,
        z: 0.004,
        quarter: 0,
        tag: Math.min(254, this.whose.length - 1),
        lamp: 0,
      });
    }
    if (this.things) dropTogether(gl, this.things);
    this.things = together(gl, things);
    this.sets = home.items.filter(
      (it) => it.on && television(it.good) && !this.hidden.has(it.id) && !this.gone(it),
    );
    this.lamps = cast(lampsIn(home, this.hidden), this.sets, this.tint);
    this.solids = roomShades(home, this.hidden);
    const casters =
      home.items
        .filter((it) => !this.hidden.has(it.id))
        .map((it) => `${it.id}:${it.x},${it.y},${it.z},${it.turn}`)
        .join(";") +
      home.mess.length +
      `/${home.boxes.length}`;
    if (casters !== this.lampCasters) {
      this.lampCasters = casters;
      this.cubed.clear();
      for (const s of this.skies) s.fresh = false;
    }
    for (const id of [...this.cubes.keys()])
      if (!this.lamps.some((l) => l.item === id)) {
        gl.deleteTexture(this.cubes.get(id)!);
        this.cubes.delete(id);
        this.cubed.delete(id);
      }
    this.updateSheet();
    this.dirty = true;
  }

  resize(width: number, height: number, dpr: number) {
    if (width === this.width && height === this.height && dpr === this.dpr) return;
    [this.width, this.height, this.dpr] = [width, height, dpr];
    this.canvas.width = Math.max(1, Math.round(width * dpr));
    this.canvas.height = Math.max(1, Math.round(height * dpr));
  }

  /** How big the picture is, and what of the room is on it. */
  private spanOf(view: View) {
    const { width: W, depth: D } = planOf(this.home.plan);
    let [l, r, b, t] = [1e9, -1e9, 1e9, -1e9];
    for (const x of [-1.1, W + 1.1])
      for (const y of [-1.4, D + 1.1])
        for (const z of [-1.9, 3]) {
          const p = flatten(view, [x, y, z]);
          l = Math.min(l, p.x);
          r = Math.max(r, p.x);
          b = Math.min(b, p.y);
          t = Math.max(t, p.y);
        }
    // The same size whichever way round it is, so nothing has to be made again to turn it.
    const w = Math.ceil(((W + D + 5) * Math.SQRT1_2 + 0.4) * 4) / 4;
    const h = Math.ceil(((W + D + 5) * 0.41 + 4.9 * 0.82 + 0.4) * 4) / 4;
    return { mid: { x: (l + r) / 2, y: (b + t) / 2 }, w, h };
  }
  private shotFor(view: View): Shot {
    const { gl } = this;
    const { mid, w, h } = this.spanOf(view);
    const most = Math.min(4096, gl.getParameter(gl.MAX_TEXTURE_SIZE) as number);
    const small = Math.min(this.width, this.height) < 520;
    // Shrink the intermediate room layers together. The final canvas,
    // characters, input coordinates and framing are independent of this.
    const area = this.quick ? 1.2e6 : small ? 2.4e6 : 4.2e6;
    const scale = Math.min(this.density, most / w, most / h, Math.sqrt(area / (w * h)));
    const [px, py] = [Math.round(w * scale), Math.round(h * scale)];
    const kept = { view, mid, w, h, rounds: 0, whose: this.whose };
    // A turning frame always completes its first exposure before presentation.
    // Repaint it in place, keeping the previous full-sized buffers for rest.
    // If a new request interrupts a partial exposure, recycle that job too.
    const pending = this.job?.shot;
    if (
      this.turning &&
      this.quick &&
      pending === this.front &&
      this.front?.px === px &&
      this.front.py === py
    )
      return Object.assign(this.front, kept);
    const spare = pending && pending !== this.front ? pending : this.then;
    this.then = null;
    if (spare && spare.px === px && spare.py === py) return Object.assign(spare, kept);
    if (spare) this.bin(spare);
    const make = (kind: G.Kind) => G.texture(gl, kind, px, py);
    const [color, way, shine, id, depth, sum, done] = [
      make("color"),
      make("color"),
      make("color"),
      make("id"),
      make("depth"),
      make("light"),
      make("color"),
    ];
    return {
      ...kept,
      px,
      py,
      color,
      way,
      shine,
      id,
      depth,
      sum,
      done,
      layers: G.frame(gl, [color, way, shine, id], depth),
      sums: G.frame(gl, [sum]),
      finish: G.frame(gl, [done]),
      ids: G.frame(gl, [id]),
    };
  }
  private bin(shot: Shot) {
    const { gl } = this;
    for (const t of [shot.color, shot.way, shot.shine, shot.id, shot.depth, shot.sum, shot.done])
      gl.deleteTexture(t.tex);
    for (const f of [shot.layers, shot.sums, shot.finish, shot.ids]) gl.deleteFramebuffer(f);
  }
  private updateSheet() {
    if (this.pictured === this.pictures.version) return;
    G.painted(this.gl, this.pictures.canvas, this.sheet);
    this.pictured = this.pictures.version;
  }
  private shell(view: View) {
    const seen = wallsSeen(view);
    const day = this.hour === "day";
    const key = `${[...seen].sort().join()}/${day}`;
    let made = this.shells.get(key);
    if (!made) {
      made = shellOf(this.home, seen, day).map((p) => ({
        paint: p.paint,
        drawn: G.upload(this.gl, p.mesh),
      }));
      this.shells.set(key, made);
    }
    return made;
  }

  /** What each spot of the picture is. */
  private layers(job: Job) {
    const { gl } = this;
    const { shot, jitter } = job;
    gl.bindFramebuffer(gl.FRAMEBUFFER, shot.layers);
    gl.viewport(0, 0, shot.px, shot.py);
    gl.disable(gl.BLEND);
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const mid = {
      x: shot.mid.x + (jitter[0] * shot.w) / shot.px,
      y: shot.mid.y + (jitter[1] * shot.h) / shot.py,
    };
    const near = this.near(shot.view);
    const { still } = this;
    const same = placed(0, 0, 0);
    // The glass carries coordinates in the view itself. Only paint the
    // old skyline if the district is missing, and keep the same geometry
    // if it arrives after the first frame.
    const city = this.skyline
      ? null
      : this.picture(`${this.outside}-${this.hour}`, "#000000", 640, 340);
    if (city) this.updateSheet();
    still.use({
      uDistrict: 2,
      uGlazing: city ? [city.u, city.v, city.w, city.h] : [0, 0, 1, 1],
      uPanel: this.skyline ? (this.hour === "day" ? 1 : 0) : -1,
      uView: matrixFor(shot.view, mid, shot.w, shot.h, near, DEEP),
      uModel: same,
      uTo: shot.view.to,
      uPictures: 0,
      uPaint: 1,
      uRound: job.round,
    });
    const shell = this.shell(shot.view);
    G.bind(gl, 2, this.skyline ?? this.sheet);
    G.bind(gl, 0, this.sheet);
    G.bind(gl, 1, this.paint.get("floor")!);
    if (this.things) drawTogether(gl, this.things);
    for (const part of shell) {
      if (part.paint) G.bind(gl, 1, this.paint.get(part.paint)!);
      G.draw(gl, part.drawn);
    }
    gl.bindVertexArray(null);
  }
  private near(view: View) {
    const { width, depth } = planOf(this.home.plan);
    return view.to[0] * (width / 2) + view.to[1] * (depth / 2) + view.to[2] * 0.3;
  }
  private spots(job: Job) {
    const { shot } = job;
    const { gl } = this;
    G.bind(gl, 0, shot.color.tex);
    G.bind(gl, 1, shot.way.tex);
    G.bind(gl, 2, shot.depth.tex);
    return {
      uColor: 0,
      uWay: 1,
      uDepth: 2,
      uTo: shot.view.to,
      uBack: inverseFor(shot.view, shot.mid, shot.w, shot.h, this.near(shot.view), DEEP),
    };
  }
  private onto(shot: Shot) {
    const { gl } = this;
    gl.bindFramebuffer(gl.FRAMEBUFFER, shot.sums);
    gl.viewport(0, 0, shot.px, shot.py);
    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
  }
  private wholePage() {
    const { gl } = this;
    gl.bindVertexArray(this.empty);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  private under(job: Job) {
    const { gl } = this;
    const { shot } = job;
    this.onto(shot);
    if (job.round === 0) {
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
    }
    const sky = skyOf(this.hour === "day");
    const glow = glowOf(job.lamps, this.home);
    const set = this.spots(job);
    G.bind(gl, 3, shot.shine.tex);
    // What the floor gives back is the picture as it was one round ago.
    const known =
      job.round > 0 &&
      !this.turning &&
      this.mirror?.width === shot.px &&
      this.mirror.height === shot.py;
    G.bind(gl, 4, known ? this.mirror!.tex : this.sheet);
    this.base.use({
      ...set,
      uShine: 3,
      uDay: this.hour === "day" ? 1 : 0,
      uWindows: windowCenters(this.home),
      uWas: 4,
      uHas: known ? 1 : 0,
      uLow: [0, 1, 2].map((i) => sky.low[i as 0] + glow[i as 0] * 0.8),
      uHigh: [0, 1, 2].map((i) => sky.high[i as 0] + glow[i as 0]),
      uRight: shot.view.right,
      uUp: shot.view.up,
      uSpan: [shot.w, shot.h, 0, 0],
      uRound: job.round,
    });
    this.wholePage();
  }
  private mirror: Texture | null = null;
  private mirrorFrame: WebGLFramebuffer | null = null;

  private lampStep(job: Job, l: Lamp, nth: number) {
    const { gl } = this;
    const first = job.round === 0;
    let at = l.at;
    let map = this.spare;
    if (first) {
      map = this.cubes.get(l.item) ?? G.cube(gl, CUBE);
      this.cubes.set(l.item, map);
    } else {
      const n = job.round * 7 + nth * 13;
      const j = (base: number) => (halton(n + 1, base) - 0.5) * 2;
      at = [l.at[0] + j(2) * l.wide[0], l.at[1] + j(3) * l.wide[1], l.at[2] + j(5) * l.wide[2]];
    }
    const key = at.map((v) => v.toFixed(3)).join();
    if (!first || this.cubed.get(l.item) !== key) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.cubeFrame);
      gl.drawBuffers([gl.NONE]);
      gl.viewport(0, 0, CUBE, CUBE);
      gl.disable(gl.BLEND);
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(true);
      this.shade.use();
      for (let f = 0; f < 6; f++) {
        if (l.down && f === 4) continue;
        gl.framebufferTexture2D(
          gl.FRAMEBUFFER,
          gl.DEPTH_ATTACHMENT,
          gl.TEXTURE_CUBE_MAP_POSITIVE_X + f,
          map,
          0,
        );
        gl.clear(gl.DEPTH_BUFFER_BIT);
        this.shade.set({ uView: cubeFace(at, f) });
        if (this.things) drawTogether(gl, this.things, l.item);
        if (this.inside) G.draw(gl, this.inside);
      }
      if (first) this.cubed.set(l.item, key);
    }
    this.onto(job.shot);
    const set = this.spots(job);
    G.bind(gl, 3, map, gl.TEXTURE_CUBE_MAP);
    this.lamp.use({
      ...set,
      uCube: 3,
      uAt: at,
      uLight: l.color,
      uReach: l.reach * 1.25,
      uSize: Math.max(...l.wide) * 0.5,
      uDown: l.down ? 1 : 0,
      uFar: FAR,
    });
    this.wholePage();
    G.bind(gl, 3, this.sheet);
  }
  /** One piece of the sky, or the window. */
  private openings(isWindow: boolean) {
    const { windows, depth } = planOf(this.home.plan);
    const holes = windows.filter((w) => w.side === "back").slice(0, PANES);
    return {
      uPanes: isWindow ? holes.length : 0,
      uPaneAt: depth,
      uPane: Array.from({ length: PANES }, (_, i) => holes[i]).flatMap((h) =>
        h ? [h.at, h.at + h.wide, h.from ?? 1, h.to ?? 2] : [0, 0, 0, 0],
      ),
      uBars: Array.from({ length: PANES }, (_, i) => panesOf(holes[i]?.wide ?? 1)),
    };
  }
  private skyStep(job: Job, nth: number, many: number) {
    const { gl } = this;
    const first = job.round === 0;
    const { sky, window } = skyOf(this.hour === "day");
    const isWindow = nth === many;
    const slot = this.skies[first ? (isWindow ? SKIES : nth) : SKIES + 1]!;
    if (!first || !slot.fresh) {
      let way = isWindow ? window.way : skyWay(first ? nth : SKIES + job.round * many + nth);
      if (isWindow && !first) {
        const j = (b: number) => (halton(job.round, b) - 0.5) * 0.09;
        way = unit([way[0] + j(2), way[1] + j(3), way[2] + j(5)]);
      }
      const right = unit(cross(Math.abs(way[2]) > 0.95 ? [0, 1, 0] : [0, 0, 1], way));
      const view: View = { yaw: 0, to: way, right, up: cross(way, right) };
      const { width, depth } = planOf(this.home.plan);
      const c: V3 = [width / 2, depth / 2, 1];
      const mid = flatten(view, c);
      const span = Math.hypot(width, depth, 2.6) + 0.4;
      slot.matrix = matrixFor(
        view,
        mid,
        span,
        span,
        c[0] * way[0] + c[1] * way[1] + c[2] * way[2],
        DEEP,
      );
      slot.way = way;
      slot.fresh = first;
      gl.bindFramebuffer(gl.FRAMEBUFFER, slot.fb);
      gl.viewport(0, 0, SKY, SKY);
      gl.disable(gl.BLEND);
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(true);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      this.shade.use({ uView: slot.matrix });
      if (this.things) drawTogether(gl, this.things);
      if (this.inside) G.draw(gl, this.inside);
      if (!isWindow) G.draw(gl, this.walls);
    }
    this.onto(job.shot);
    const set = this.spots(job);
    G.bind(gl, 3, slot.map.tex);
    const share = 1 / many;
    this.sky.use({
      ...set,
      uMap: 3,
      uFrom: slot.matrix,
      uWay0: slot.way,
      uLight: isWindow ? window.color : sky.map((v) => v * share * 1.6),
      uWide: isWindow ? 0 : (first ? 9 : 2) / SKY,
      uDay: this.hour === "day" ? 1 : 0,
      ...this.openings(isWindow),
    });
    this.wholePage();
    G.bind(gl, 3, this.sheet);
  }
  private finish(job: Job) {
    const { gl } = this;
    const { shot } = job;
    const share = 1 / (job.round + 1);
    gl.disable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);
    if (
      !this.bloom.length ||
      this.bloom[0]!.a.width !== Math.ceil(shot.px / 4) ||
      this.bloom[0]!.a.height !== Math.ceil(shot.py / 4)
    ) {
      for (const b of this.bloom) {
        gl.deleteTexture(b.a.tex);
        gl.deleteTexture(b.b.tex);
        gl.deleteFramebuffer(b.fa);
        gl.deleteFramebuffer(b.fb);
      }
      this.bloom.length = 0;
      for (const k of [4, 10, 28]) {
        const [a, b] = [0, 1].map(() =>
          G.texture(gl, "light", Math.ceil(shot.px / k), Math.ceil(shot.py / k)),
        ) as [Texture, Texture];
        this.bloom.push({ a, b, fa: G.frame(gl, [a]), fb: G.frame(gl, [b]) });
      }
    }
    let from: { tex: Texture; share: number } = { tex: shot.sum, share };
    this.bloom.forEach((b, i) => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, b.fa);
      gl.viewport(0, 0, b.a.width, b.a.height);
      G.bind(gl, 0, from.tex.tex);
      if (i === 0)
        this.bright.use({ uSum: 0, uShare: from.share, uPx: [1 / shot.px, 1 / shot.py] });
      else this.blur.use({ uSum: 0, uPx: [0.7 / b.a.width, 0] });
      this.wholePage();
      for (let k = 0; k < 2; k++) {
        const [src, to, px] = k
          ? [b.b, b.fa, [0, 1 / b.a.height]]
          : [b.a, b.fb, [1 / b.a.width, 0]];
        gl.bindFramebuffer(gl.FRAMEBUFFER, to as WebGLFramebuffer);
        G.bind(gl, 0, (src as Texture).tex);
        this.blur.use({ uSum: 0, uPx: px as number[] });
        this.wholePage();
      }
      from = { tex: b.a, share: 1 };
    });
    gl.bindFramebuffer(gl.FRAMEBUFFER, shot.finish);
    gl.viewport(0, 0, shot.px, shot.py);
    G.bind(gl, 0, shot.sum.tex);
    this.bloom.forEach((b, i) => G.bind(gl, i + 1, b.a.tex));
    this.end.use({ uSum: 0, uBloom0: 1, uBloom1: 2, uBloom2: 3, uShare: share });
    this.wholePage();
    // Turning always starts a new exposure. Its reflection would be
    // discarded before being sampled. Keep the last still buffer instead.
    if (!this.turning && (job.round < 3 || job.round % 6 === 0)) {
      // Kept small: nothing on a floor is ever that sharp.
      if (!this.mirror || this.mirror.width !== shot.px || this.mirror.height !== shot.py) {
        if (this.mirror) {
          gl.deleteTexture(this.mirror.tex);
          gl.deleteFramebuffer(this.mirrorFrame);
        }
        this.mirror = G.texture(gl, "light", shot.px, shot.py);
        this.mirrorFrame = G.frame(gl, [this.mirror]);
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.mirrorFrame);
      G.bind(gl, 0, shot.sum.tex);
      this.blur.use({ uSum: 0, uPx: [0.0001, 0] });
      // Shared out by the blend, not the shader.
      gl.enable(gl.BLEND);
      gl.blendColor(share, share, share, 1);
      gl.blendFunc(gl.CONSTANT_COLOR, gl.ZERO);
      this.wholePage();
      gl.disable(gl.BLEND);
    }
    shot.rounds = job.round + 1;
  }
  /** One thing towards the picture. True when a round of it is done. */
  private step(job: Job): boolean {
    // Reuse the cached sky and lamp maps across both levels. The separate
    // window slot stays fixed, with the sky contribution shared across taps.
    const many = job.round === 0 ? (this.quick ? 3 : SKIES) : 2;
    const { step, lamps } = job;
    job.step++;
    if (step === 0) {
      this.layers(job);
      return false;
    }
    if (step === 1) {
      this.under(job);
      return false;
    }
    if (step - 2 < lamps.length) {
      this.lampStep(job, lamps[step - 2]!, step - 2);
      return false;
    }
    const sky = step - 2 - lamps.length;
    if (sky <= many) {
      this.skyStep(job, sky, many);
      return false;
    }
    this.finish(job);
    job.round++;
    job.step = 0;
    // Each edge falls somewhere else on its pixel every time.
    job.jitter = [halton(job.round, 2) - 0.5, halton(job.round, 3) - 0.5];
    return true;
  }
  private begin(zoom: number, retint: boolean) {
    const view = viewFrom(this.yaw);
    const want = Math.min(260, Math.max(36, zoom * this.dpr));
    if (
      !this.density ||
      (!this.turning && (want > this.density * 1.12 || want < this.density * 0.7))
    )
      this.density = want;
    // The one on the page stays there until this is fit to be seen.
    this.mixing = 1;
    this.job = {
      shot: this.shotFor(view),
      lamps: this.lights(),
      round: 0,
      step: 0,
      jitter: [0, 0],
      retint,
    };
    this.dirty = false;
  }
  private swap(job: Job) {
    if (this.front === job.shot) return;
    const same =
      this.front && this.front.view.yaw === job.shot.view.yaw && this.front.px === job.shot.px;
    this.then = this.front;
    this.front = job.shot;
    this.mixing = same ? 0 : 1;
  }
  /** Whether the picture has caught up with the last thing that was done to the room. */
  get settled() {
    return !this.dirty && !!this.front && this.job?.shot === this.front;
  }
  get finished() {
    return this.settled && this.job!.round >= this.rounds;
  }
  private get rounds() {
    return this.quick ? 8 : ROUNDS;
  }
  private rework(zoom: number, now: number, cut: boolean, retint: boolean) {
    const want = Math.min(260, Math.max(36, zoom * this.dpr));
    const sharp = want > this.density * 1.12 || want < this.density * 0.7;
    if (this.dirty || (sharp && !this.turning)) this.begin(zoom, retint && !sharp && !cut);
    const job = this.job;
    if (!job || job.round >= this.rounds) return;
    // As much as can be done without anybody noticing.
    const took = now - this.last;
    this.last = now;
    if (took > 0 && took < 400)
      this.pace = Math.max(2, Math.min(24, this.pace * (took > 27 ? 0.8 : took < 19 ? 1.1 : 1)));
    if (job.round === 0) {
      const all = cut || this.turning || !this.front;
      const most = all ? 999 : Math.max(5, this.pace * 1.5);
      for (let i = 0; i < most; i++)
        if (this.step(job)) {
          this.swap(job);
          return;
        }
      return;
    }
    // The first exposure follows a TV cut immediately. Spread the remaining
    // soft-shadow samples across frames, especially at close zoom. Furniture,
    // camera and projector changes still use the normal budget.
    const steps = job.retint ? Math.min(6, this.pace) : this.pace;
    for (let i = 0; i < steps; i++) if (this.step(job) && job.round >= this.rounds) return;
  }

  releaseBroadcast() {
    this.tv.release();
  }

  /** A frame: a little more of the picture, then the page, then whatever is moving on it. */
  frame(
    now: number,
    camera: Camera,
    live: (l: Live) => void,
    {
      pick = 0,
      over = 0,
      still = false,
      lean = false,
      quick = false,
      capture = false,
      cutRoom = false,
      ring = [1, 0.75, 0.35] as V3,
      projector = null as Lamp | null,
      broadcast = null as Receiver | null,
      hold = false,
      freeze = false,
    } = {},
  ) {
    const { gl } = this;
    if (this.closed || gl.isContextLost()) return;
    const view = this.front?.view;
    this.tv.update(
      broadcast,
      this.sets,
      now,
      view?.yaw === this.yaw ? view : viewFrom(this.yaw),
      camera,
      this,
      hold,
      freeze,
    );
    // Only a change of programme relights the room. Camera movement and
    // individual video frames do not invalidate any cached shadows.
    const retint = this.tv.tint !== this.tint && this.finished;
    if (this.tv.tint !== this.tint) {
      this.tint = this.tv.tint;
      this.lamps = cast(lampsIn(this.home, this.hidden), this.sets, this.tint);
      this.dirty = true;
    }
    // A cut to or from the projector needs a matching first exposure
    // before the room can be held as a static backdrop.
    const cut = projector !== this.projector;
    if (cut) {
      this.projector = projector;
      this.dirty = true;
    }
    if (quick !== this.quick) {
      this.quick = quick;
      this.dirty = true;
    }
    const immediate = cut || capture || cutRoom;
    this.rework(camera.zoom, now, immediate, retint);
    if (immediate) this.mixing = 1;
    const shot = this.front;
    if (!shot) return;
    const [pw, ph] = [this.canvas.width, this.canvas.height];
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, pw, ph);
    gl.disable(gl.BLEND);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.ALWAYS);
    gl.depthMask(true);
    gl.clear(gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
    const [w, h] = [this.width / camera.zoom, this.height / camera.zoom];
    const part = [
      (camera.x - w / 2 - shot.mid.x) / shot.w + 0.5,
      (camera.y - h / 2 - shot.mid.y) / shot.h + 0.5,
      w / shot.w,
      h / shot.h,
    ];
    if (this.mixing < 1) this.mixing = Math.min(1, this.mixing + 0.09);
    G.bind(gl, 0, shot.done.tex);
    G.bind(gl, 1, (this.then ?? shot).done.tex);
    G.bind(gl, 2, shot.depth.tex);
    G.bind(gl, 3, shot.id.tex);
    G.bind(gl, 4, this.skyline ?? this.sheet);
    const time = (now / 1000) % 3600;
    const day = this.hour === "day";
    const window = this.skies[SKIES]!;
    G.bind(gl, 5, window.map.tex);
    const { width } = planOf(this.home.plan);
    const trip = traffic(time, width, still);
    this.sweep = trip.x >= -2 && trip.x <= width + 2 ? trip.x : -100;
    const tagOf = (id: number) => (id ? Math.max(0, shot.whose.indexOf(id)) : 0);
    this.page.use({
      uNow: 0,
      uThen: 1,
      uDepth: 2,
      uIds: 3,
      uMix: this.then ? this.mixing : 1,
      uTime: still ? 0 : time,
      uDistrict: 4,
      uMap: 5,
      uBack: inverseFor(shot.view, shot.mid, shot.w, shot.h, this.near(shot.view), DEEP),
      uFrom: window.matrix,
      uWay0: window.way,
      uFlight: trip.flight,
      uSweep: this.sweep,
      ...this.openings(window.fresh),
      uExterior: this.skyline ? 1 : 0,
      uGlide: [
        Math.tanh((camera.x - shot.mid.x) / w) * 0.036 + Math.sin(this.yaw) * 0.023,
        Math.tanh((camera.y - shot.mid.y) / h) * 0.036,
      ],
      uDay: day ? 1 : 0,
      uPart: part,
      uPage: [pw, ph],
      uPick: tagOf(pick),
      uOver: tagOf(over),
      uRing: ring,
      uPan: [camera.x * camera.zoom + this.yaw * 400, camera.y * camera.zoom],
      uSkyLow: day ? [0.62, 0.66, 0.7] : [0.085, 0.05, 0.11],
      uSkyHigh: day ? [0.42, 0.55, 0.68] : [0.018, 0.022, 0.05],
    });
    this.wholePage();
    gl.depthFunc(gl.LEQUAL);
    const matrix = matrixFor(shot.view, camera, w, h, this.near(shot.view), DEEP);
    live(this.over(matrix, shot, part, still ? 0 : time, lean));
    gl.bindVertexArray(null);
  }
  private light(at: V3) {
    const sky = skyOf(this.hour === "day");
    const lamps = this.lights();
    const glow = glowOf(lamps, this.home);
    const day = this.hour === "day" ? 1 : 0;
    const near = lamps
      .map((l) => ({
        l,
        k:
          Math.max(...l.color) /
          (0.4 + (l.at[0] - at[0]) ** 2 + (l.at[1] - at[1]) ** 2 + (l.at[2] - at[2]) ** 2),
      }))
      .sort((a, b) => b.k - a.k)
      .slice(0, S.LAMPS_LIVE)
      .map(({ l }) => {
        const [x, y, z] = l.at;
        const by = reaches(shadowHeight(this.solids, { x, y, z }, { x: at[0], y: at[1] }), at[2]);
        return by === 1 ? l : { ...l, color: l.color.map((v) => v * by) as unknown as V3 };
      });
    const sum = (a: V3, k: number): V3 =>
      [0, 1, 2].map(
        (i) => a[i as 0] + glow[i as 0] + sky.sky[i as 0] * k * (0.6 + day * 0.2),
      ) as unknown as V3;
    return {
      sun: daylightAt(this.home, this.solids, at, !!day),
      crossing: crossingAt(this.home, at, this.sweep, !!day),
      lamps: near,
      low: sum(sky.low, 0.22),
      high: sum(sky.high, 0.95),
    };
  }
  private over(
    matrix: Float32Array,
    shot: Shot,
    part: number[],
    time: number,
    lean: boolean,
  ): Live {
    const { gl } = this;
    const lampSet = (at: V3) => {
      const { lamps, low, high } = this.light(at);
      const [a, b] = [new Float32Array(S.LAMPS_LIVE * 4), new Float32Array(S.LAMPS_LIVE * 4)];
      lamps.forEach((l, i) => {
        a.set([...l.at, l.down ? 1 : 0], i * 4);
        b.set([...l.color, l.reach * 1.25], i * 4);
      });
      return { uAt: a, uLights: b, uLow: low, uHigh: high };
    };
    const show = (
      drawn: Drawn,
      model: Float32Array,
      { tint = [0, 0, 0, 0], clear = 1, at, edge = 0 }: How = {},
    ) => {
      G.bind(gl, 0, this.sheet);
      G.bind(gl, 1, this.paint.get("floor")!);
      this.live.use({
        uView: matrix,
        uModel: model,
        uTo: shot.view.to,
        uPictures: 0,
        uPaint: 1,
        uTime: time,
        uTint: tint,
        uClear: clear,
        uEdge: edge,
        ...lampSet(at ?? [model[12]!, model[13]!, model[14]! + 0.5]),
      });
      if (clear < 1) {
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      } else gl.disable(gl.BLEND);
      G.draw(gl, drawn);
    };
    const flat = (
      corners: readonly [V3, V3, V3, V3],
      kind: number,
      ink: readonly number[],
      extra: Record<string, G.Uniform> = {},
      uv = { u: 0, v: 0, w: 1, h: 1 },
    ) => {
      const at = [
        [uv.u, uv.v],
        [uv.u + uv.w, uv.v],
        [uv.u + uv.w, uv.v + uv.h],
        [uv.u, uv.v + uv.h],
      ];
      gl.bindVertexArray(this.card.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.card.buffer);
      gl.bufferSubData(
        gl.ARRAY_BUFFER,
        0,
        new Float32Array(corners.flatMap((c, i) => [...c, ...at[i]!])),
      );
      G.bind(gl, 2, shot.done.tex);
      G.bind(gl, 3, shot.color.tex);
      this.flats.use({
        uView: matrix,
        uModel: placed(0, 0, 0),
        uKind: kind,
        uInk: ink,
        uTime: time,
        uNow: 2,
        // The page has already bound its district to unit four.
        uDistrict: 4,
        uChannel: -1,
        uColor: 3,
        uPaint: 1,
        uPart: part,
        uPage: [this.canvas.width, this.canvas.height],
        ...extra,
      });
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      gl.drawArrays(gl.TRIANGLE_FAN, 0, 4);
      gl.depthMask(true);
    };
    // Every screen that is on.
    for (const it of this.home.items) {
      if (!it.on || this.hidden.has(it.id) || this.gone(it)) continue;
      this.screens(it, it, flat);
    }
    const model: Live["model"] = (look, put, how) => {
      const { mesh, key } = this.model(look);
      this.updateSheet();
      show(
        this.keep(key, () => mesh),
        put,
        how,
      );
    };
    return {
      gl,
      lean,
      view: shot.view,
      matrix,
      model,
      shadow: ({ lights, corners, ink, span }, cast) => {
        // Live layers draw directly to the page, with depth from the room.
        // Leave its depth, stencil and district/sky samplers untouched.
        const { mask, frame } = this.silhouette;
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, null);
        gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
        gl.viewport(0, 0, mask.width, mask.height);
        gl.disable(gl.DEPTH_TEST);
        gl.disable(gl.BLEND);
        gl.disable(gl.STENCIL_TEST);
        gl.clearBufferfv(gl.COLOR, 0, [0, 0, 0, 0]);
        try {
          for (let i = 0; i < lights.length; i++) {
            gl.colorMask(i === 0, i === 1, false, false);
            cast(lights[i]!);
          }
        } finally {
          gl.colorMask(true, true, true, true);
          gl.bindFramebuffer(gl.FRAMEBUFFER, null);
          gl.viewport(0, 0, this.canvas.width, this.canvas.height);
          gl.enable(gl.DEPTH_TEST);
        }
        G.bind(gl, 1, mask.tex);
        gl.generateMipmap(gl.TEXTURE_2D);
        flat(corners, 6, ink, { uSpan: span, uLean: lean ? 1 : 0 });
        gl.disable(gl.BLEND);
        G.bind(gl, 1, this.paint.get("floor")!);
      },
      thing: (look, at, how) => model(look, placed(at.x, at.y, at.z, at.turn, at.size), how),
      mesh: (key, make, model, how) => show(this.keep(key, make), model, how),
      moving: (key, { mesh, rest }) => {
        let drawn = this.drawn.get(key);
        if (drawn) G.rewrite(gl, drawn, mesh);
        else this.drawn.set(key, (drawn = G.upload(gl, mesh, rest)));
        return {
          draw: (put, how) => show(drawn, put, how),
          shade: (put, dark) => {
            this.flats.use({ uView: matrix, uModel: put, uKind: 0, uInk: [0, 0, 0, dark] });
            G.draw(gl, drawn);
          },
        };
      },
      flat: (corners, kind, ink) =>
        flat(corners, { ink: 0, screen: 2, shade: 3, sole: 7 }[kind], ink),
      finish: (corners, what, text, uv) => {
        const key = `${what}/${text}`;
        let tex = this.samples.get(key);
        if (!tex) this.samples.set(key, (tex = G.painted(gl, this.surfaces.sample(what, text))));
        G.bind(gl, 1, tex);
        flat(corners, 1, [1, 1, 1, 1], {}, uv);
      },
      spot: (at, size, ink, light) => {
        const { right, up } = shot.view;
        const p = (a: number, b: number): V3 =>
          [0, 1, 2].map(
            (i) => at[i as 0] + (right[i as 0] * a + up[i as 0] * b) * size,
          ) as unknown as V3;
        flat([p(-1, -1), p(1, -1), p(1, 1), p(-1, 1)], light ? 5 : 4, ink);
      },
      hour: this.hour,
      lampsNear: (at) => this.light(at),
    };
  }
  private screens(
    look: Look & Pick<Item, "id">,
    at: { x: number; y: number; z: number; turn: number },
    flat: (
      c: readonly [V3, V3, V3, V3],
      kind: number,
      ink: readonly number[],
      extra: Record<string, G.Uniform>,
    ) => void,
  ) {
    const { screens } = this.model(look);
    if (!screens.length) return;
    const tv = television(look.good);
    const picture = tv && this.tv.texture;
    if (picture) G.bind(this.gl, 1, picture);
    const m = placed(at.x, at.y, at.z, (at.turn * Math.PI) / 2);
    const to = (p: V3): V3 => [
      m[0]! * p[0] + m[4]! * p[1] + m[12]!,
      m[1]! * p[0] + m[5]! * p[1] + m[13]!,
      p[2] + m[14]!,
    ];
    // Bring the phosphor just clear of the glass, still depth tested
    // against the furniture and people between it and the viewer.
    const corner = (p: V3) => to(tv ? [p[0], p[1] - 0.012, p[2]] : p);
    for (const s of screens)
      flat(s.corners.map(corner) as unknown as readonly [V3, V3, V3, V3], 2, [1, 1, 1, s.bright], {
        uSeed: (look.id * 0.37) % 1,
        uChannel: picture
          ? look.good === "tv"
            ? 3
            : 2
          : tv
            ? this.skyline
              ? Number(this.hour === "day")
              : -3
            : look.good === "arcade"
              ? -1
              : -2,
      });
  }

  /** Whose thing is at this spot on the page, in its own pixels. */
  /** What is there, or the nearest thing to there within so many of the page's pixels. */
  pickAt(camera: Camera, x: number, y: number, near = 0): number {
    const shot = this.front;
    if (!shot) return 0;
    const u = (camera.x + (x - this.width / 2) / camera.zoom - shot.mid.x) / shot.w + 0.5,
      v = (camera.y - (y - this.height / 2) / camera.zoom - shot.mid.y) / shot.h + 0.5;
    const { gl } = this;
    const by = Math.min(24, Math.ceil((near / camera.zoom / shot.w) * shot.px));
    const wide = by * 2 + 1;
    const [px, py] = [Math.floor(u * shot.px), Math.floor(v * shot.py)];
    if (px < by || py < by || px + by >= shot.px || py + by >= shot.py) return 0;
    const got = new Uint8Array(4 * wide * wide);
    gl.bindFramebuffer(gl.FRAMEBUFFER, shot.ids);
    gl.readPixels(px - by, py - by, wide, wide, gl.RGBA, gl.UNSIGNED_BYTE, got);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    let [best, far] = [0, Infinity];
    for (let j = 0; j < wide; j++)
      for (let i = 0; i < wide; i++) {
        const id = got[4 * (j * wide + i)]!;
        const d = (i - by) ** 2 + (j - by) ** 2;
        if (id && d < far) [best, far] = [id, d];
      }
    return shot.whose[best] ?? 0;
  }

  /** One of everything in the shop, on its own, for its card. */
  portrait(look: Look, size: number): HTMLCanvasElement {
    const { gl } = this;
    const { mesh, key } = this.model({ ...look, dog: true });
    this.updateSheet();
    const good = goodOf(look.good)!;
    const view = viewFrom(good.on === "wall" ? -0.5 : 0.1);
    let [l, r, b, t] = [1e9, -1e9, 1e9, -1e9];
    const f = new Float32Array(mesh.data);
    const hang = good.on === "ceiling" ? 1.5 : -9;
    for (let i = 0; i < mesh.corners; i++) {
      const p: V3 = [f[i * 8]!, f[i * 8 + 1]!, f[i * 8 + 2]!];
      if (p[2] < hang) continue;
      const q = flatten(view, p);
      l = Math.min(l, q.x);
      r = Math.max(r, q.x);
      b = Math.min(b, q.y);
      t = Math.max(t, q.y);
    }
    const side = Math.max(r - l, t - b) * 1.12;
    const mid = { x: (l + r) / 2, y: (b + t) / 2 };
    const out = document.createElement("canvas");
    out.width = out.height = size;
    const n = size > 256 ? 2048 : 256;
    if (this.portraits?.n !== n) {
      const color = G.texture(gl, "color", n, n),
        depth = G.texture(gl, "depth", n, n);
      this.portraits = { n, fb: G.frame(gl, [color], depth) };
    }
    const { fb } = this.portraits;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.viewport(0, 0, n, n);
    gl.disable(gl.BLEND);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.depthMask(true);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    G.bind(gl, 0, this.sheet);
    G.bind(gl, 1, this.paint.get("floor")!);
    const far = Math.max(1.2, side);
    const [a, c] = [new Float32Array(S.LAMPS_LIVE * 4), new Float32Array(S.LAMPS_LIVE * 4)];
    const spot = (i: number, x: number, y: number, z: number, color: V3) => {
      const p = [0, 1, 2].map(
        (k) =>
          view.right[k as 0] * (mid.x + x * far) +
          view.up[k as 0] * (mid.y + y * far) +
          view.to[k as 0] * z * far,
      );
      a.set([...p, 0], i * 4);
      c.set([...color.map((v) => v * far * far), far * 9], i * 4);
    };
    spot(0, -0.7, 1.1, 1.3, [3.4, 3.1, 2.7]);
    spot(1, 1.5, 0.1, 0.3, [0.35, 1.2, 1.7]);
    spot(2, -1.4, -0.4, 0.2, [1.3, 0.35, 0.8]);
    this.live.use({
      uView: matrixFor(view, mid, side, side, 0, DEEP),
      uModel: placed(0, 0, 0),
      uTo: view.to,
      uPictures: 0,
      uPaint: 1,
      uTint: [0, 0, 0, 0],
      uClear: 1,
      uEdge: 0,
      uAt: a,
      uLights: c,
      uLow: [0.12, 0.12, 0.15],
      uHigh: [0.3, 0.31, 0.36],
    });
    const drawn = this.keep(key, () => mesh);
    G.draw(gl, drawn);
    const pixels = new Uint8ClampedArray(n * n * 4);
    gl.readPixels(0, 0, n, n, gl.RGBA, gl.UNSIGNED_BYTE, pixels as unknown as Uint8Array);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    const big = document.createElement("canvas");
    big.width = big.height = n;
    const flipped = new ImageData(n, n);
    for (let y = 0; y < n; y++)
      flipped.data.set(pixels.subarray((n - 1 - y) * n * 4, (n - y) * n * 4), y * n * 4);
    big.getContext("2d")!.putImageData(flipped, 0, 0);
    const ctx = out.getContext("2d")!;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(big, 0, 0, size, size);
    return out;
  }
  private portraits: { n: number; fb: WebGLFramebuffer } | null = null;
  /** A patch of a floor or a wall, for its card. */
  swatch(what: "floor" | "wall", text: string): HTMLCanvasElement {
    return this.surfaces.sample(what, text, what === "floor" ? 1 : 1);
  }

  dispose() {
    this.closed = true;
    this.releaseBroadcast();
    this.gl.getExtension("WEBGL_lose_context")?.loseContext();
  }
}
