/** Draws the people in a fight, every frame, as they really are at that moment.
 *
 * Its own small picture, kept off the page: each person in a patch of it, just big enough.
 * The board takes the patches and stands them on the floor, so the sorting, the fading and
 * the room are still the board's. */
import { panelVertex, panelFragment, type Projection } from "./projection";
import { Models, type LightView } from "../../likeness/models/renderer";
import { singleModel, type Mode } from "../../likeness/models/room";
import { figureOf, type Look } from "../skirmishCast";
import { remainingBodySp } from "@/engine/skirmish/enlist";
import type { Likeness } from "@/engine/likeness";
import type { Chrome, Device } from "../../likeness/chrome";
import { hardwareMesh, deployedMesh } from "../../likeness/hardware";
import { tailoringMesh } from "../../likeness/tailoring";
import { printAtlas } from "../../likeness/prints";
import { armorMesh } from "../../likeness/armor";
import { design } from "../../likeness/models/design";
import { carriedPose, mountFrame, type Transfer } from "../../likeness/mounts";
import type { Equipment, Mount } from "../../likeness/equipment";
import { sculptHead } from "@/features/likeness/head";
import type { Drape, HairTips } from "./drape";
import { BONES, REST, bonesOf, type Bone, type Bones } from "@/features/play/people/bones";
import { skeleton } from "@/features/play/people/skeleton";
import { cross, dot, unit, type Frame, type V } from "@/features/play/people/frames";
import { figureUrl, type FigurePart } from "@/features/play/people/figureParts";
import { PLACE, readMesh, type MeshData } from "@/features/play/people/meshFile";
import { silhouette } from "./silhouette";
import { PLATED, colorsOf, shineTable } from "./look";
import { FRAGMENT, SHADES, VERTEX, WOUNDS } from "./shaders";
import type { Colors } from "@/features/play/people/peoplePaint";
import type { StagePatch } from "@/features/play/courtyard/boardStage";

export type Rgb = readonly [number, number, number];
const CLOSED = new Float32Array(8);
const CUTS: Record<Equipment["layer"], number> = {
  street: 1,
  moto: 2,
  duster: 3,
  formal: 4,
  ribbed: 5,
  field: 6,
  shell: 7,
  hoodie: 8,
  clubber: 9,
};
export type Dressed = {
  look?: Look;
  print?:
    | { tile: number; layer: Equipment["layer"]; woman: boolean; armored: boolean; dye: number[] }
    | undefined;
  part: FigurePart;
  colors: Colors;
  likeness?: Likeness | undefined;
  covered?: boolean;
  tailor?: Equipment;
  armor?: Equipment;
  chrome?: Chrome | undefined;
  hardware?: Chrome;
  device?: Device;
  extension?: number;
  struck?: number;
  mount?: Mount;
  carrier?: Equipment;
};
/** Somebody to draw: what they have on, where their bones are and what light is on them. */
export type Sitter = {
  /** A take can supply both already-solved palms and their finger contacts.
   * Don't run a second IK pass on the same hands. */
  placed?: { primary: number; support: number; thumbTravel: number };
  projection?: Projection | undefined;
  pocket?: number;
  sight?: number;
  release?: number;
  stow?: Transfer | undefined;
  fingers?: Float32Array | undefined;
  clenched?: boolean;
  drape?: Drape | undefined;
  hairTips?: HairTips | undefined;
  expression?: import("./bearing").Expression | undefined;
  id: string;
  parts: readonly Dressed[];
  bones: Bones;
  /** How they stood when they were made. */
  rest: Bones;
  /** Only this much of them: what was in their hand, or a part of them that has come off. */
  only?: readonly Bone[] | undefined;
  /** What they have not got any more. */
  gone?: ReadonlySet<Bone> | undefined;
  /** The way they face on the floor, as an angle from the floor's own x. */
  heading: number;
  size: number;
  low: Rgb;
  high: Rgb;
  /** Lit for an instant: color, how strongly, and from where round them, in metres. */
  source?: { way: Rgb; color: Rgb };
  flash?: { color: Rgb; power: number; at: V; cut?: number } | null | undefined;
  /** Where they have been hit, as they were cut (`restSpot`), and how far it has spread. */
  wounds?: readonly (readonly [number, number, number, number])[] | undefined;
  /** Drawn in one flat color, so far. */
  flat?: { color: Rgb; by: number } | undefined;
  /** Their shadow instead of them: how far across the floor it goes for each metre up. */
  falls?: { x: number; y: number } | undefined;
  /** Not a person: the corners of the box it needs, as it was made. */
  room?: readonly V[] | undefined;
  /** Drawn this much smaller than asked, where nobody would see. */
  fine?: number | undefined;
};
export type Patch = StagePatch;

/** A sleeve or boot can take a row a few pixels past 512 or 1024.
 * Keep a quarter of a sheet in reserve for this motion. The board
 * uploads the entire canvas on each frame and rebuilds its sprites
 * on resize, so keep the number of intermediate sizes bounded. */
export function nextSheetHeight(height: number, needed: number) {
  if (height < 512) return Math.max(1, height * 2);
  const tier = height < 1024 ? 512 : 1024;
  if (height === tier && needed <= tier + tier / 8) return tier + tier / 4;
  return tier * 2;
}

type Size = { width: number; height: number };
export type SheetBudget = "phone" | "compact";

/** Plan one upload before resizing either canvas. Small shadows interspersed
 * with tall people can force a second mostly empty sheet's worth of pixels.
 * Pack tall rows together on phones, without changing draw order or IDs. */
export function fitSheet(sizes: readonly Size[], previous: Size, budget?: SheetBudget) {
  const maxWidth = budget ? 1024 : 2048;
  const maxHeight = budget === "compact" ? 640 : budget === "phone" ? 768 : 2048;
  let width = Math.max(1, Math.min(previous.width, maxWidth));
  let height = Math.max(1, Math.min(previous.height, maxHeight));
  const order = sizes.map((_, i) => i);
  if (budget) order.sort((a, b) => sizes[b]!.height - sizes[a]!.height);
  const spots: (Size & { x: number; y: number })[] = [];
  const arrange = (scale: number) => {
    let [x, y, row, widest] = [1, 1, 0, 0];
    for (const i of order) {
      const patch = sizes[i]!;
      const w = Math.ceil(patch.width * scale) + 2;
      const h = Math.ceil(patch.height * scale) + 2;
      widest = Math.max(widest, w + 2);
      if (x + w > width) [x, y, row] = [1, y + row + 1, 0];
      spots[i] = { x, y, width: w, height: h };
      x += w + 1;
      row = Math.max(row, h);
    }
    return { tall: y + row, widest };
  };
  // Reserve space for ordinary motion before shrinking any figure.
  let { tall, widest } = arrange(1);
  while (tall > height || widest > width) {
    if (width < maxWidth && (widest > width || width <= height))
      width = Math.min(maxWidth, width * 2);
    else if (height < maxHeight) height = Math.min(maxHeight, nextSheetHeight(height, tall));
    else break;
    ({ tall, widest } = arrange(1));
  }
  if (tall <= height && widest <= width) return { width, height, spots, scale: 1 };
  // Only a crowded or very close board needs this. Find the densest fit
  // to within 1/64. The existing board scale keeps weapons and feet aligned.
  let low = 0,
    high = 64;
  while (high - low > 1) {
    const mid = (low + high) >> 1;
    const trial = arrange(mid / 64);
    if (trial.tall <= height && trial.widest <= width) low = mid;
    else high = mid;
  }
  const scale = low / 64;
  if (!scale) throw new Error("Could not fit figures on the board");
  arrange(scale);
  return { width, height, spots, scale };
}

/** The board's own way of looking: from its corner, a third of the way up. */
const c = Math.SQRT2 / Math.sqrt(3),
  s = 1 / Math.sqrt(3);
export const TO: V = [c / Math.SQRT2, -c / Math.SQRT2, s];
export const RIGHT: V = [Math.SQRT1_2, Math.SQRT1_2, 0];
export const UP: V = cross(TO, RIGHT);
/** Pixels across the picture for each pixel a metre of height takes. */
export const WIDE = Math.sqrt(1.5);

/** Where the light that models everybody comes from. */
export const KEY = unit([
  RIGHT[0] * -0.5 + UP[0] * 0.72 + TO[0] * 0.62,
  RIGHT[1] * -0.5 + UP[1] * 0.72 + TO[1] * 0.62,
  RIGHT[2] * -0.5 + UP[2] * 0.72 + TO[2] * 0.62,
]);
const side = (r: number, u: number, t: number): V =>
  unit([
    RIGHT[0] * r + UP[0] * u + TO[0] * t,
    RIGHT[1] * r + UP[1] * u + TO[1] * t,
    RIGHT[2] * r + UP[2] * u + TO[2] * t,
  ]);
/** A turn on the floor, out of the way a figure is built (y ahead) into the room. */
const turn = (heading: number) => {
  const [x, y] = [Math.cos(heading), Math.sin(heading)];
  // ahead goes to (x, y), and their right hand to (y, -x)
  return (v: V): V => [v[0] * y + v[1] * x, -v[0] * x + v[1] * y, v[2]];
};

/** How whatever is held was held when it was cut. */
const restBones = bonesOf(skeleton(REST, {}));
const undone = new WeakMap<Bones, number[][][]>();
/** Undo how somebody stood to be cut: turned back, over its own size squared. */
const undo = (rest: Bones) => {
  let made = undone.get(rest);
  if (!made) {
    made = BONES.map((name) => {
      const { o, x, y, z } = rest[name];
      const k = 1 / dot(x, x);
      return [x, y, z].map((a) => [a[0] * k, a[1] * k, a[2] * k, -dot(a, o) * k]);
    });
    undone.set(rest, made);
  }
  return made;
};

type Loaded = {
  buffers: WebGLBuffer[];
  vao: WebGLVertexArrayObject;
  count: number;
  data: MeshData;
  elements: WebGLBuffer;
  shadow?: { elements: WebGLBuffer; count: number };
};
const STICKS: readonly [keyof Bones, V, keyof Bones, V, number][] = [
  ["pelvis", [0, 0, 0], "chest", [0, 0, 0.1], 0.125],
  ["head", [0, 0, -0.03], "head", [0, 0, 0.07], 0.095],
  ["armR", [0, 0, 0], "foreR", [0, 0, 0], 0.052],
  ["foreR", [0, 0, 0], "handR", [0, 0.06, 0], 0.042],
  ["armL", [0, 0, 0], "foreL", [0, 0, 0], 0.052],
  ["foreL", [0, 0, 0], "handL", [0, 0.06, 0], 0.042],
  ["thighR", [0, 0, 0], "shinR", [0, 0, 0], 0.075],
  ["shinR", [0, 0, 0], "footR", [0, 0, 0], 0.052],
  ["thighL", [0, 0, 0], "shinL", [0, 0, 0], 0.075],
  ["shinL", [0, 0, 0], "footL", [0, 0, 0], 0.052],
  ["chest", [-0.13, 0, 0.09], "chest", [0.13, 0, 0.09], 0.085],
  ["grip", [0, -0.05, 0.03], "grip", [0, 0.35, 0.03], 0.02],
];
export const spotOn = (f: Frame, p: V): V => [
  f.o[0] + f.x[0] * p[0] + f.y[0] * p[1] + f.z[0] * p[2],
  f.o[1] + f.x[1] * p[0] + f.y[1] * p[1] + f.z[1] * p[2],
  f.o[2] + f.x[2] * p[0] + f.y[2] * p[1] + f.z[2] * p[2],
];

export class Studio {
  readonly canvas: HTMLCanvasElement;
  /** Drawing into somebody else's picture, who looks after it (`into`). */
  private readonly guest: boolean;
  private readonly gl: WebGL2RenderingContext;
  private program!: WebGLProgram;
  private project: ReturnType<Studio["panel"]> | undefined;
  private models!: Models;
  private closed = false;
  private atlas: WebGLTexture | null = null;
  private readonly at = new Map<string, WebGLUniformLocation | null>();
  private readonly parts = new Map<FigurePart, Loaded>();
  private readonly colors = new WeakMap<Colors, Float32Array>();
  private hardware?: { chrome: Chrome; mesh: Loaded; fittedModel: boolean } | undefined;
  private slides = new Map<
    Device,
    { mesh: Loaded; axis: V; offset: V; start: number; length: number }
  >();
  private custom?:
    { chrome: Chrome | undefined; face: Likeness; covered: boolean; mesh: Loaded } | undefined;
  private armor?: { kit: Equipment; mesh: Loaded } | undefined;
  private trim?: { kit: Equipment; mesh: Loaded } | undefined;
  private readonly bones = new Float32Array(BONES.length * 12);
  private readonly sticks = new Float32Array(SHADES * 8);
  private readonly off = new Float32Array(BONES.length);
  /** Light off the city, for everybody: two colors, from behind and either side. */
  rims: readonly [Rgb, Rgb] = [
    [1, 0.22, 0.62],
    [0.16, 0.78, 1],
  ];

  constructor(
    width = 1024,
    height = 1024,
    host?: WebGL2RenderingContext,
    multisample = true,
    private readonly corrective = "",
  ) {
    this.guest = !!host;
    if (host) {
      this.canvas = host.canvas as HTMLCanvasElement;
      this.gl = host;
      this.begin();
      return;
    }
    this.canvas = document.createElement("canvas");
    this.canvas.width = width;
    this.canvas.height = height;
    const gl = this.canvas.getContext("webgl2", {
      alpha: true,
      antialias: multisample,
      depth: true,
      premultipliedAlpha: true,
      preserveDrawingBuffer: true,
      powerPreference: "high-performance",
    });
    if (!gl) throw new Error("This browser cannot draw the figures");
    this.gl = gl;
    this.begin();
    // A phone takes the card back when the player looks at something else.
    this.canvas.addEventListener("webglcontextlost", (e) => this.closed || e.preventDefault());
    this.canvas.addEventListener("webglcontextrestored", () => {
      if (this.closed) return;
      this.begin();
      this.custom = undefined;
      this.trim = undefined;
      this.armor = undefined;
      this.hardware = undefined;
      this.slides.clear();
      for (const [part, { data }] of this.parts) this.parts.set(part, this.upload(data));
    });
  }
  private link(vertex: string, fragment: string) {
    const { gl } = this;
    const program = gl.createProgram();
    const attach = (type: number, source: string) => {
      const made = gl.createShader(type)!;
      gl.shaderSource(made, source);
      gl.compileShader(made);
      if (!gl.getShaderParameter(made, gl.COMPILE_STATUS) && !gl.isContextLost())
        throw new Error(gl.getShaderInfoLog(made) ?? "shader");
      gl.attachShader(program, made);
      gl.deleteShader(made);
    };
    attach(gl.VERTEX_SHADER, vertex);
    attach(gl.FRAGMENT_SHADER, fragment);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS) && !gl.isContextLost())
      throw new Error(gl.getProgramInfoLog(program) ?? "program");
    return program;
  }
  private panel() {
    const { gl } = this;
    const program = this.link(panelVertex, panelFragment);
    const at = (name: string) => gl.getUniformLocation(program, name);
    const view = at("view"),
      centre = at("centre"),
      across = at("across"),
      up = at("up"),
      state = at("state"),
      contact = at("contact"),
      finder = at("finder");
    return (panel: Projection, matrix: number[], heading: number, fade: number) => {
      const to = turn(heading);
      gl.useProgram(program);
      gl.uniformMatrix4fv(view, false, matrix);
      gl.uniform3fv(centre, to(panel.centre));
      gl.uniform3fv(across, to(panel.across));
      gl.uniform3fv(up, to(panel.up));
      gl.uniform4f(state, panel.cycle, panel.opacity * fade, ...panel.cursor);
      gl.uniform1i(finder, Number(panel.finder));
      gl.uniform1f(contact, panel.contact);
      gl.depthMask(false);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.disable(gl.BLEND);
      gl.depthMask(true);
      gl.useProgram(this.program);
    };
  }
  private begin() {
    const { gl } = this;
    if (this.models) void this.restoreModels();
    else this.models = new Models(gl, "", this.corrective);
    this.at.clear();
    this.program = this.link(VERTEX, FRAGMENT);
    this.project = undefined;
    gl.useProgram(this.program);
    if (!this.guest) {
      gl.enable(gl.DEPTH_TEST);
      gl.enable(gl.SCISSOR_TEST);
      gl.clearColor(0, 0, 0, 0);
    }
    this.atlas = null;
    gl.uniform1i(this.where("uInk"), 15);
    gl.uniform4fv(this.where("uShine"), shineTable());
    gl.uniform1f(this.where("uPlace"), 1 / PLACE);
    gl.uniform3fv(this.where("uKey"), KEY);
    gl.uniform3fv(this.where("uTo"), TO);
    gl.uniform3fv(this.where("uRimWay"), [...side(-1, 0.35, -0.35), ...side(1, 0.3, -0.35)]);
  }
  private where(name: string) {
    let at = this.at.get(name);
    if (at === undefined) {
      at = this.gl.getUniformLocation(this.program, name);
      this.at.set(name, at);
    }
    return at;
  }
  // A new dye/pose may be selected while the first garment is still
  // arriving. Upload that part once, and let a failed load be retried.
  private readonly loading = new Map<FigurePart, Promise<void>>();
  private fitting = 0;
  private readonly backups = new Set<FigurePart>();
  private loadPart(part: FigurePart) {
    if (this.parts.has(part) || this.closed) return;
    let work = this.loading.get(part);
    if (!work) {
      work = this.fetchPart(part).finally(() => this.loading.delete(part));
      this.loading.set(part, work);
    }
    return work;
  }
  private async restoreModels() {
    if ((await this.models.restore()) || this.closed) return;
    try {
      await Promise.all([...this.backups].map((part) => this.loadPart(part)));
    } catch (error) {
      if (!this.closed) console.warn("Could not restore compact figures", error);
    }
  }
  async load(
    parts: Iterable<FigurePart>,
    looks: Iterable<Look> = [],
    mode: Mode = "board",
  ): Promise<void> {
    if (this.closed) return;
    const request = ++this.fitting;
    const wanted = new Set(parts);
    const actors = Array.from(looks, (look) => ({ look, ...figureOf(look, null) }));
    // Keep prop meshes for their effect markers. A second head and body
    // are only needed if that person's new artwork could not be drawn.
    const reserve = new Set<FigurePart>();
    for (const { head, body } of actors) {
      if (wanted.has(body)) reserve.add(body);
      if (wanted.has(head)) reserve.add(head);
    }
    const [select] = await Promise.all([
      this.models.load(
        actors.map((a) => a.look),
        mode,
        [...wanted],
      ),
      ...[...wanted].map((part) => (reserve.has(part) ? undefined : this.loadPart(part))),
    ]);
    if (this.closed) return;
    const missing = new Set<FigurePart>();
    for (const { look, head, body } of actors)
      if (!this.models.covers(look)) {
        if (reserve.has(body)) missing.add(body);
        if (reserve.has(head)) missing.add(head);
      }
    if (missing.size) await Promise.all([...missing].map((part) => this.loadPart(part)));
    if (this.closed) return;
    if (singleModel(mode)) {
      if (request !== this.fitting) return;
      if (reserve.size) this.backups.clear();
    }
    for (const part of reserve) this.backups.add(part);
    if (request === this.fitting) select?.();
  }
  streamDetails() {
    return !this.closed && this.models.streamDetails();
  }
  private async fetchPart(part: FigurePart) {
    const answer = await fetch(figureUrl(part));
    if (!answer.ok || !answer.body) throw new Error(`No figure ${part}`);
    const raw = new Uint8Array(await answer.arrayBuffer());
    // Kept squeezed; a server that says so may already have let it out.
    const bytes =
      raw[0] === 0x1f && raw[1] === 0x8b
        ? new Uint8Array(
            await new Response(
              new Blob([raw]).stream().pipeThrough(new DecompressionStream("gzip")),
            ).arrayBuffer(),
          )
        : raw;
    if (!this.closed) this.parts.set(part, this.upload(readMesh(bytes)));
  }
  private upload(data: MeshData & { motion?: Float32Array }): Loaded {
    const { gl } = this;
    const buffers: WebGLBuffer[] = [];
    const allocate = () => {
      const buffer = gl.createBuffer();
      buffers.push(buffer);
      return buffer;
    };
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const put = (at: number, list: ArrayBufferView, size: number, type: number, whole: boolean) => {
      gl.bindBuffer(gl.ARRAY_BUFFER, allocate());
      gl.bufferData(gl.ARRAY_BUFFER, list, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(at);
      gl.vertexAttribPointer(at, size, type, whole, 0, 0);
    };
    // Four to a corner, which is what cards like.
    const wide = (list: Int16Array | Int8Array) => {
      const out = new (list.constructor as typeof Int16Array)(data.corners * 4);
      for (let i = 0; i < data.corners; i++)
        out.set(list.subarray(i * 3, i * 3 + 3) as Int16Array, i * 4);
      return out;
    };
    put(0, wide(data.place), 4, gl.SHORT, false);
    put(1, wide(data.normal), 4, gl.BYTE, true);
    put(2, data.made, 1, gl.UNSIGNED_BYTE, false);
    put(3, data.open, 1, gl.UNSIGNED_BYTE, true);
    put(4, data.bones, 4, gl.UNSIGNED_BYTE, false);
    put(5, data.pull, 4, gl.UNSIGNED_BYTE, true);
    if (data.motion) put(6, data.motion, 4, gl.FLOAT, false);
    const elements = allocate();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, elements);
    const small = data.corners < 65536;
    gl.bufferData(
      gl.ELEMENT_ARRAY_BUFFER,
      small ? new Uint16Array(data.tris) : data.tris,
      gl.STATIC_DRAW,
    );
    gl.bindVertexArray(null);
    return { buffers, vao, elements, count: small ? data.tris.length : -data.tris.length, data };
  }

  /** Called only with the mesh's VAO bound. Reuse its exact pose and
   * embedded material/face attributes on the smaller shadow index list. */
  private shadowOf(mesh: Loaded) {
    const { gl } = this;
    if (mesh.shadow) {
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.shadow.elements);
      return mesh.shadow.count;
    }
    const reduced = silhouette(mesh.data);
    const elements = gl.createBuffer();
    mesh.buffers.push(elements);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, elements);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, reduced, gl.STATIC_DRAW);
    mesh.shadow = { elements, count: reduced.length };
    return reduced.length;
  }

  /** One player per stage. Reuse the sculpt through every turn and shadow pass. */
  private tailored(kit: Equipment) {
    const was = this.trim?.kit;
    if (
      !this.trim ||
      !was ||
      was.layer !== kit.layer ||
      was.woman !== kit.woman ||
      !!was.body !== !!kit.body
    ) {
      if (this.trim) {
        this.gl.deleteVertexArray(this.trim.mesh.vao);
        for (const buffer of this.trim.mesh.buffers) this.gl.deleteBuffer(buffer);
      }
      this.trim = { kit, mesh: this.upload(tailoringMesh(kit)) };
    }
    return this.trim.mesh;
  }
  private fitted(kit: Equipment) {
    if (this.armor?.kit !== kit) {
      if (this.armor) {
        this.gl.deleteVertexArray(this.armor.mesh.vao);
        for (const buffer of this.armor.mesh.buffers) this.gl.deleteBuffer(buffer);
      }
      this.armor = { kit, mesh: this.upload(armorMesh(kit)) };
    }
    return this.armor.mesh;
  }
  private fittedChrome(chrome: Chrome, fittedModel: boolean) {
    if (this.hardware?.chrome !== chrome || this.hardware.fittedModel !== fittedModel) {
      if (this.hardware) {
        for (const { mesh } of [this.hardware, ...this.slides.values()]) {
          this.gl.deleteVertexArray(mesh.vao);
          for (const buffer of mesh.buffers) this.gl.deleteBuffer(buffer);
        }
        this.slides.clear();
      }
      this.hardware = { chrome, fittedModel, mesh: this.upload(hardwareMesh(chrome, fittedModel)) };
    }
    return this.hardware.mesh;
  }
  private extend(device: Device, by: number) {
    let slide = this.slides.get(device);
    if (!slide) {
      const { mesh, axis, origin, offset, length, base } = deployedMesh(
        device,
        this.hardware!.chrome,
      );
      slide = { mesh: this.upload(mesh), axis, offset, length, start: dot(origin, axis) + base };
      this.slides.set(device, slide);
    }
    const { axis: a, start, offset: o, length } = slide;
    const reach = (1 - by) * length;
    this.gl.uniform4f(this.where("uAxis"), a[0], a[1], a[2], start);
    this.gl.uniform3f(
      this.where("uSlide"),
      o[0] - a[0] * reach,
      o[1] - a[1] * reach,
      o[2] - a[2] * reach,
    );
    return slide.mesh;
  }
  private sculpt(face: Likeness, covered: boolean, chrome?: Chrome) {
    if (
      this.custom?.face !== face ||
      this.custom.covered !== covered ||
      this.custom.chrome !== chrome
    ) {
      if (this.custom) {
        this.gl.deleteVertexArray(this.custom.mesh.vao);
        for (const buffer of this.custom.mesh.buffers) this.gl.deleteBuffer(buffer);
      }
      this.custom = { face, covered, chrome, mesh: this.upload(sculptHead(face, covered, chrome)) };
    }
    return this.custom.mesh;
  }

  /** Draw the head and shoulders into the upper left of the shared canvas. */
  stamp(
    sitter: Sitter,
    width: number,
    height: number,
    scale: number,
    foot: { x: number; y: number },
  ) {
    const { gl, canvas } = this;
    if (this.closed || gl.isContextLost()) throw Error("Character context unavailable");
    if (canvas.width < width) canvas.width = width;
    if (canvas.height < height) canvas.height = height;
    gl.useProgram(this.program);
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(0, canvas.height - height, width, height);
    gl.viewport(0, canvas.height - height, width, height);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    this.sit(sitter, turn(sitter.heading), this.onPatch(sitter, scale, width, height, foot), 1);
  }
  /** Draw everybody, `metre` pixels to a metre of height, and say where each of them is. */
  draw(sitters: readonly Sitter[], metre: number, budget?: SheetBudget): Map<string, Patch> {
    const { gl } = this;
    const previous = this.sheet ?? this.canvas;
    if (this.sheet) {
      // The board still has the texture it used before the cut. A close-up
      // must not permanently raise the cost of every subsequent sheet upload.
      this.sheet = null;
      gl.useProgram(this.program);
      gl.uniform3fv(this.where("uKey"), KEY);
      gl.uniform3fv(this.where("uTo"), TO);
      gl.uniform3fv(this.where("uRimWay"), [...side(-1, 0.35, -0.35), ...side(1, 0.3, -0.35)]);
    }
    const fine = (i: number) => sitters[i]!.fine ?? 1;
    const px = metre * WIDE;
    // How much of the picture each needs: every joint, and room round it for clothes.
    const wants = sitters.map((sitter) => {
      const to = turn(sitter.heading);
      let [left, right, top, bottom] = [1e9, -1e9, 1e9, -1e9];
      const { falls } = sitter;
      const see = (p: V, room: number) => {
        let q = to(p);
        if (falls) q = [q[0] + falls.x * q[2], q[1] + falls.y * q[2], 0];
        const x = dot(q, RIGHT) * sitter.size,
          y = -dot(q, UP) * sitter.size;
        left = Math.min(left, x - room);
        right = Math.max(right, x + room);
        top = Math.min(top, y - room);
        bottom = Math.max(bottom, y + room);
      };
      const b = carrying(sitter);
      const { only } = sitter;
      if (sitter.room) {
        for (const p of sitter.room) see(spotOn(b.pelvis, p), 0.06);
        return { left, right, top, bottom, to };
      }
      if (!only || only.includes("grip")) {
        see(spotOn(b.grip, [0, this.longest(sitter.parts), 0]), 0.06);
        see(spotOn(b.grip, [0, -0.35, 0]), 0.06);
        if (sitter.stow?.kind === "bow")
          for (const z of [-0.42, 0.42]) see(spotOn(b.grip, [0, 0.43, z]), 0.17);
      }
      if (only) {
        for (const name of only) if (name !== "grip") see(b[name].o, 0.24);
        return { left, right, top, bottom, to };
      }
      for (const name of BONES)
        if (name !== "grip" || sitter.parts.length > 2) see(b[name].o, 0.17);
      see(spotOn(b.head, [0, 0, 0.12]), 0.2);
      const look = sitter.parts[0]?.look;
      const rack = look?.kit ? design(look).rack : undefined;
      if (rack && look?.kit?.shield) {
        for (const x of [-0.254, 0.254])
          for (const z of [-0.645, 0.31]) see(spotOn(b.chest, [x, -rack.rear * 0.001, z]), 0.061);
      }
      for (const { mount, carrier, part } of sitter.parts)
        if (mount && carrier) {
          const frame = mountFrame(b, mount, carrier, rack, part);
          if (rack && part === "held-bow")
            for (const z of [-0.42, 0.42]) see(spotOn(frame, [0, 0.43, z]), 0.17);
          see(spotOn(frame, [0, this.tip(part), 0]), 0.14);
          see(spotOn(frame, [0, -0.36, 0]), 0.16);
        }
      if (sitter.parts.some(({ part }) => part === "held-claws"))
        for (const hand of [b.handR, b.handL]) see(spotOn(hand, [0, 0.62, 0]), 0.05);
      for (const hem of ["hemFR", "hemFL", "hemBL", "hemBR"] as const)
        see(spotOn(b[hem], [0, 0, -0.5]), 0.24);
      for (const foot of ["footR", "footL"] as const) see(spotOn(b[foot], [0, 0.16, 0]), 0.1);
      return { left, right, top, bottom, to };
    });
    const fit = fitSheet(
      wants.map((w, i) => ({
        width: (w.right - w.left) * px * fine(i),
        height: (w.bottom - w.top) * px * fine(i),
      })),
      previous,
      budget,
    );
    if (this.canvas.width !== fit.width) this.canvas.width = fit.width;
    if (this.canvas.height !== fit.height) this.canvas.height = fit.height;
    this.scale = fit.scale;

    gl.useProgram(this.program);
    gl.disable(gl.SCISSOR_TEST);
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.SCISSOR_TEST);
    const patches = new Map<string, Patch>();
    sitters.forEach((sitter, i) => {
      const w = wants[i]!,
        spot = fit.spots[i]!;
      const near = px * fit.scale * fine(i);
      const { width, height } = spot;
      const foot = { x: -w.left * near + 1, y: -w.top * near + 1 };
      patches.set(sitter.id, {
        x: spot.x,
        y: spot.y,
        width,
        height,
        footX: foot.x,
        footY: foot.y,
        fine: fine(i),
      });
      gl.viewport(spot.x, this.canvas.height - spot.y - height, width, height);
      gl.scissor(spot.x, this.canvas.height - spot.y - height, width, height);
      this.sit(sitter, w.to, this.onPatch(sitter, near, width, height, foot), 1);
    });
    gl.flush();
    return patches;
  }
  private sheet: { width: number; height: number } | null = null;
  /** Give the entire drawing surface to one performer for an insert. Same skin,
   * light, weapon, springs and WebGL context as the figure on the board. */
  closeUp(
    sitter: Sitter,
    shot: {
      width: number;
      height: number;
      view: Float32Array;
      to: V;
      right: V;
      up: V;
      key: V;
      side: number;
      t: number;
    },
    other?: { sitter: Sitter; at: V },
  ) {
    const { canvas, gl } = this;
    this.sheet ??= { width: canvas.width, height: canvas.height };
    if (canvas.width !== shot.width) canvas.width = shot.width;
    if (canvas.height !== shot.height) canvas.height = shot.height;
    gl.disable(gl.SCISSOR_TEST);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(this.program);
    gl.uniform2f(this.where("uClose"), shot.side, shot.t);
    this.into(sitter, shot.view, [0, 0, 0], shot);
    if (other) this.into(other.sitter, shot.view, other.at, shot);
    gl.uniform2f(this.where("uClose"), 0, 0);
  }
  /** One of them straight into a room somebody else is drawing: `view` takes metres in the
   * room to the page, `at` is what they stand on, and `from` where they are looked at from.
   * `falls` lets their shadow down onto that same floor. */
  into(
    sitter: Sitter,
    view: ArrayLike<number>,
    at: V,
    from: { to: V; right: V; up: V; key: V },
    fade = 1,
  ) {
    const { gl } = this;
    const k = sitter.size;
    const { falls } = sitter;
    const m: number[] = [];
    for (let row = 0; row < 4; row++) {
      const [x, y, z, w] = [0, 1, 2, 3].map((c) => view[c * 4 + row]!) as [
        number,
        number,
        number,
        number,
      ];
      m[row] = x * k;
      m[4 + row] = y * k;
      m[8 + row] = falls ? (x * falls.x + y * falls.y) * k : z * k;
      m[12 + row] = x * at[0] + y * at[1] + z * at[2] + w;
    }
    gl.useProgram(this.program);
    const { to, right, up, key } = from;
    const rim = (r: number, u: number, t: number) =>
      unit([0, 1, 2].map((i) => right[i]! * r + up[i]! * u + to[i]! * t) as unknown as V);
    gl.uniform3fv(this.where("uKey"), key);
    gl.uniform3fv(this.where("uTo"), to);
    gl.uniform3fv(this.where("uRimWay"), [...rim(-1, 0.35, -0.35), ...rim(1, 0.3, -0.35)]);
    this.sit(sitter, turn(sitter.heading), m, fade, from);
    if (sitter.projection && !falls && !sitter.flat && !gl.isContextLost()) {
      (this.project ??= this.panel())(sitter.projection, m, sitter.heading, fade);
    }
  }
  /** How much smaller than asked they had to be drawn to fit. */
  scale = 1;
  private onPatch(
    sitter: Sitter,
    scale: number,
    width: number,
    height: number,
    foot: { x: number; y: number },
  ) {
    const k = sitter.size;
    // Onto the patch: across, up and how near, each into -1 to 1.
    const [sx, sy] = [(2 * scale * k) / width, (2 * scale * k) / height];
    // A shadow is them again, with everything above the floor let down onto it.
    const { falls } = sitter;
    const high = falls
      ? [
          (RIGHT[0] * falls.x + RIGHT[1] * falls.y) * sx,
          (UP[0] * falls.x + UP[1] * falls.y) * sy,
          0,
          0,
        ]
      : [RIGHT[2] * sx, UP[2] * sy, -TO[2] * 0.2, 0];
    // prettier-ignore
    return [
      RIGHT[0] * sx, UP[0] * sy, -TO[0] * 0.2, 0,
      RIGHT[1] * sx, UP[1] * sy, -TO[1] * 0.2, 0,
      ...high,
      (2 * foot.x) / width - 1, 1 - (2 * foot.y) / height, 0, 1,
    ];
  }
  private sit(
    sitter: Sitter,
    to: (v: V) => V,
    view: readonly number[],
    fade: number,
    from: LightView = { to: TO, right: RIGHT, up: UP, key: KEY },
  ) {
    const { gl } = this;
    const placed = (f: Frame): Frame => ({ o: to(f.o), x: to(f.x), y: to(f.y), z: to(f.z) });
    const pose = carrying(sitter);
    const where = Object.fromEntries(BONES.map((name) => [name, placed(pose[name])])) as Bones;
    const rest = undo(sitter.rest);
    const transform = (b: number, { o, x, y, z }: Frame) => {
      const back = rest[b]!;
      for (let r = 0; r < 3; r++)
        for (let col = 0; col < 4; col++)
          this.bones[b * 12 + r * 4 + col] =
            x[r as 0] * back[0]![col]! +
            y[r as 0] * back[1]![col]! +
            z[r as 0] * back[2]![col]! +
            (col === 3 ? o[r as 0] : 0);
    };
    BONES.forEach((name, b) => transform(b, where[name]));
    gl.uniform4fv(this.where("uBones"), this.bones);
    const lost = (name: Bone) =>
      !!sitter.room || sitter.gone?.has(name) || (sitter.only && !sitter.only.includes(name));
    STICKS.forEach(([a, p, b, q, wide], i) => {
      // What is not there throws no shade.
      const thick = lost(a) ? 0.0001 : wide;
      this.sticks.set([...spotOn(where[a], p), thick, ...spotOn(where[b], q), thick], i * 8);
    });
    gl.uniform4fv(this.where("uShade"), this.sticks);
    gl.uniformMatrix4fv(this.where("uView"), false, view);
    gl.uniform3fv(this.where("uLow"), sitter.low);
    gl.uniform3fv(this.where("uHigh"), sitter.high);
    gl.uniform3fv(this.where("uRim"), [...this.rims[0], ...this.rims[1]]);
    const { flash, flat, source } = sitter;
    gl.uniform3fv(this.where("uIncident"), source?.color ?? [0, 0, 0]);
    gl.uniform3fv(this.where("uIncidentWay"), source?.way ?? [0, 0, 1]);
    gl.uniform1f(this.where("uFlashCut"), flash?.cut ?? -1);
    gl.uniform4f(
      this.where("uFlash"),
      ...((flash ? [...flash.color, flash.power] : [0, 0, 0, 0]) as [
        number,
        number,
        number,
        number,
      ]),
    );
    gl.uniform3fv(this.where("uFlashAt"), flash ? flash.at : [0, 0, 1]);
    gl.uniform4f(
      this.where("uFlat"),
      ...((flat ? [...flat.color, flat.by] : [0, 0, 0, 0]) as [number, number, number, number]),
    );
    const { only, gone } = sitter;
    BONES.forEach((name, i) => {
      this.off[i] = (only && !only.includes(name)) || gone?.has(name) ? 1 : 0;
    });
    // A gun has nothing to come away from.
    const cut = (only && !only.includes("grip")) || !!gone?.size;
    gl.uniform1fv(this.where("uOff"), this.off);
    gl.uniform1f(this.where("uCut"), cut ? 1 : 0);
    const wounds = new Float32Array(WOUNDS * 4);
    sitter.wounds?.slice(-WOUNDS).forEach((w, i) => wounds.set(w, i * 4));
    gl.uniform4fv(this.where("uWound"), wounds);
    gl.uniform1f(this.where("uFade"), fade);
    gl.uniform4fv(this.where("uFingers[0]"), sitter.fingers ?? CLOSED);
    gl.uniform4fv(this.where("uDrape"), sitter.drape ?? [0, 0, 0, 0]);
    const [blink, glance, brow, smile] = sitter.expression ?? [0, 0, 0, 0];
    gl.uniform4f(this.where("uExpression"), blink, glance, brow, smile);
    const design = sitter.parts[0]?.print;
    if (design && design.tile >= 0 && !this.atlas && !sitter.falls) this.atlas = printAtlas(gl);
    const rendered = this.models.draw(sitter, view, from, fade, this.rims, this.off, wounds);
    if (rendered) gl.useProgram(this.program);
    else {
      // Do not briefly show empty armour while a lost context recovers.
      const first = sitter.parts[0];
      if (first?.look && first.part.startsWith("body-") && !this.parts.has(first.part)) return;
    }
    let moved = false;
    for (const piece of sitter.parts) {
      const {
        part,
        colors,
        likeness,
        covered,
        armor,
        chrome,
        hardware,
        device,
        extension = 0,
        struck = 0,
        mount,
        carrier,
        print,
        tailor,
      } = piece;
      if (
        rendered &&
        (part.startsWith("head-") ||
          (part.startsWith("body-") && !hardware && !device) ||
          rendered.includes(piece))
      )
        continue;
      if ((mount && carrier) || moved) {
        const grip = mount && carrier ? mountFrame(where, mount, carrier) : where.grip;
        transform(BONES.indexOf("grip"), grip);
        gl.uniform4fv(this.where("uBones"), this.bones);
        moved = !!mount;
      }
      const head = !!likeness && part.startsWith("head-");
      if (device && extension <= 0) continue;
      if (tailor && sitter.falls) continue;
      const mesh = tailor
        ? this.tailored(tailor)
        : device
          ? this.extend(device, extension)
          : hardware
            ? this.fittedChrome(hardware, !!rendered)
            : armor
              ? this.fitted(armor)
              : head
                ? this.sculpt(likeness, !!covered, chrome)
                : this.parts.get(part);
      if (!mesh) continue;
      let table = this.colors.get(colors);
      if (!table) this.colors.set(colors, (table = colorsOf(colors)));
      const fit = likeness
        ? { lean: -0.12, regular: 0, athletic: 0.12, broad: 0.19 }[likeness.build]
        : 0;
      gl.uniform4f(
        this.where("uFit"),
        tailor
          ? 6
          : device
            ? 5
            : hardware
              ? 4
              : armor
                ? 3
                : likeness || chrome || print
                  ? head
                    ? 2
                    : 1
                  : 0,
        fit,
        armor
          ? armor.body
            ? 1 - remainingBodySp(armor.body.sp, struck) / armor.body.max
            : 0
          : likeness?.ink === "sleeves"
            ? 1
            : 0,
        armor?.head ? 1 - armor.head.sp / armor.head.max : 0,
      );
      if (chrome && !head) {
        const arm = (side: "left" | "right") =>
          chrome.sites.some(
            (l) => l.site === "arm" && l.side === side && l.finish !== "realskinn_covering",
          )
            ? chrome.metalgear
              ? 0.55
              : 0.81
            : 0;
        const leg = (side: "left" | "right") =>
          chrome.sites.some(
            (l) => l.site === "leg" && l.side === side && l.finish !== "realskinn_covering",
          )
            ? chrome.metalgear
              ? 0.12
              : 0.444
            : 0;
        gl.uniform4f(this.where("uCuff"), arm("left"), arm("right"), leg("left"), leg("right"));
      } else gl.uniform4f(this.where("uCuff"), 0, 0, 0, 0);
      gl.uniform3f(
        this.where("uChrome"),
        chrome?.techhair ? 1 : 0,
        chrome?.chemskin ? 1 : 0,
        chrome?.tattoo ? 1 : 0,
      );
      if (print && !sitter.falls) {
        if (!this.atlas && print.tile >= 0) this.atlas = printAtlas(gl);
        gl.uniform4f(
          this.where("uCutting"),
          print.tile,
          CUTS[print.layer],
          print.woman ? 1 : 0,
          print.armored ? 1 : 0,
        );
        gl.uniform3fv(this.where("uDye"), print.dye);
      } else gl.uniform4f(this.where("uCutting"), -1, 0, 0, 0);
      gl.uniform1i(this.where("uPlated"), PLATED.has(part) ? 1 : 0);
      gl.uniform3fv(this.where("uColor"), table);
      gl.bindVertexArray(mesh.vao);
      const shadow = sitter.falls && sitter.parts[0]?.print && mesh.data.corners > 1500;
      const count = shadow ? this.shadowOf(mesh) : Math.abs(mesh.count);
      gl.drawElements(gl.TRIANGLES, count, mesh.count > 0 ? gl.UNSIGNED_SHORT : gl.UNSIGNED_INT, 0);
      if (shadow) gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.elements);
    }
    gl.bindVertexArray(null);
  }
  private longest(parts: readonly Dressed[]) {
    const held = parts.find(({ part, mount }) => !mount && part.startsWith("held-"));
    return held ? Math.max(0.78, this.tip(held.part) + 0.04) : 0.78;
  }
  /** How far along what is in their hand its end is. */
  tip(part: FigurePart): number {
    const mesh = this.parts.get(part);
    if (!mesh) return 0.4;
    const known = this.tips.get(part);
    if (known !== undefined) return known;
    const { o, y } = restBones.grip;
    let far = 0;
    const { place, corners } = mesh.data;
    for (let i = 0; i < corners; i++)
      far = Math.max(
        far,
        (place[i * 3]! / PLACE - o[0]) * y[0] +
          (place[i * 3 + 1]! / PLACE - o[1]) * y[1] +
          (place[i * 3 + 2]! / PLACE - o[2]) * y[2],
      );
    this.tips.set(part, far);
    return far;
  }
  private readonly tips = new Map<FigurePart, number>();
  dispose() {
    this.closed = true;
    this.gl.getExtension("WEBGL_lose_context")?.loseContext();
  }
}

function carrying(sitter: Sitter) {
  const look = sitter.parts[0]?.look;
  return sitter.stow
    ? carriedPose(sitter.bones, sitter.stow, look?.kit, look?.kit ? design(look).rack : undefined)
    : sitter.bones;
}
