import { FINISH, elementBlocks, type Model, type Piece, readModel, STRIDE } from "./format";
import { castsFringe, fringeOf } from "./fringe";
import { isBoardFile, isMachine, needsFittings } from "./packs";
import { vertex, fragment, type Lighting, needsEquipment } from "./material";
import { type Mode, compactSheet, ROOM_WIDTH, ROOM_HEIGHT } from "./room";

const root = "/images/people/models/";
export type GL = WebGL2RenderingContext;
export const sheets = {
  outfit: "outfit",
  crown: "crown",
  hide: "hide",
  sleeves: "hands",
  hardware: "hardware",
  fibres: "strand",
  whiskersMap: "whiskers",
} as const;

// The badge and the board can ask for the same 10 MB of unpacked body
// data a shader compilation apart. Share that read-only model just through
// startup. Each GL context still owns its buffers. Never cache a failure.
let sharedBody: Promise<Model> | undefined;
export function modelFile(name: string) {
  if (name !== "board") return readFile(name);
  if (sharedBody) return sharedBody;
  sharedBody = readFile(name);
  const release = () => {
    sharedBody = undefined;
  };
  void sharedBody.then(() => setTimeout(release, 1000), release);
  return sharedBody;
}

async function readFile(name: string) {
  // The shared body, each fitted lip line, hair and clothing all use
  // the new vertex channels. Keep the whole rig together on a cached visit.
  const rig = isMachine(name)
    ? ""
    : name === "board" || name === "detail" || name === "footwear"
      ? "?rig=3"
      : "?rig=2";
  const response = await fetch(root + name + ".bin" + rig);
  if (!response.ok) throw Error("Missing character surfaces");
  const body = await response.arrayBuffer();
  // Static hosts can set content-encoding, in which case fetch already decoded it.
  const raw = new Uint8Array(body, 0, 2);
  if (raw[0] !== 31 || raw[1] !== 139) return readModel(body);
  const stream = new Blob([body]).stream().pipeThrough(new DecompressionStream("gzip"));
  return readModel(await new Response(stream).arrayBuffer());
}

// Fit the shared ear to this person's temple and jaw once, while the
// rest mesh is still in memory. The casting passes through x=70 and
// x=68 mm there. Use the nearest point on the side of the actual skull
// rather than guessing its width from a front-facing photograph.
export function earOffsets(v: Uint8Array): [number, number] {
  const data = new DataView(v.buffer, v.byteOffset, v.byteLength);
  let upper = 70,
    lower = 68,
    top = Infinity,
    bottom = Infinity;
  for (let i = 0; i < v.length; i += STRIDE) {
    if (v[i + 22] !== FINISH.head) continue;
    const x = data.getInt16(i, true) / 16;
    if (x < 48) continue;
    const y = data.getInt16(i + 2, true) / 16 + 17;
    const z = data.getInt16(i + 4, true) / 16;
    const temple = y * y + (z - 1659) ** 2;
    const jaw = y * y + (z - 1631) ** 2;
    if (temple < top) {
      top = temple;
      upper = x;
    }
    if (jaw < bottom) {
      bottom = jaw;
      lower = x;
    }
  }
  return [upper - 70, lower - 68];
}

type Range = Piece & {
  file: string;
  ears?: [number, number];
  fringe?: Float32Array;
  vao: WebGLVertexArrayObject;
  indexType: number;
  indexSize: number;
};
class Shapes {
  pieces: Range[] = [];
  private readonly buffers = new Map<
    string,
    { vaos: WebGLVertexArrayObject[]; vbo: WebGLBuffer; ebo: WebGLBuffer; size: number }
  >();
  readonly byName = new Map<string, Range>();
  bytes = 0;
  add(gl: GL, id: string, model: Model) {
    const { vertices } = model;
    const { elements, blocks } = elementBlocks(model);
    const indexType = elements instanceof Uint16Array ? gl.UNSIGNED_SHORT : gl.UNSIGNED_INT;
    const indexSize = elements.BYTES_PER_ELEMENT;
    const vaos = blocks.map(() => gl.createVertexArray());
    const vbo = gl.createBuffer(),
      ebo = gl.createBuffer();
    if (!vbo || !ebo || vaos.some((v) => !v)) {
      for (const vao of vaos) gl.deleteVertexArray(vao);
      gl.deleteBuffer(vbo);
      gl.deleteBuffer(ebo);
      throw new Error("No character buffers");
    }
    const oldArray = gl.getParameter(gl.ARRAY_BUFFER_BINDING);
    const old = gl.getParameter(gl.VERTEX_ARRAY_BINDING);
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);
    for (const [i, { base, pieces }] of blocks.entries()) {
      const vao = vaos[i]!;
      gl.bindVertexArray(vao);
      const attribute = (slot: number, n: number, type: number, start: number) => {
        gl.enableVertexAttribArray(slot);
        gl.vertexAttribPointer(slot, n, type, false, STRIDE, base * STRIDE + start);
      };
      attribute(0, 3, gl.SHORT, 0);
      attribute(1, 4, gl.BYTE, 8);
      attribute(2, 4, gl.SHORT, 12);
      attribute(3, 4, gl.UNSIGNED_BYTE, 20);
      attribute(4, 2, gl.UNSIGNED_BYTE, 6);
      attribute(5, 3, gl.SHORT, 24);
      attribute(6, 2, gl.BYTE, 30);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ebo);
      if (i === 0) gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, elements, gl.STATIC_DRAW);
      for (const piece of pieces) {
        const range: Range = { ...piece, file: id, vao, indexType, indexSize };
        if (piece.name.startsWith("fitted-") && piece.name.endsWith("-base"))
          range.ears = earOffsets(vertices);
        if (castsFringe(piece.name)) range.fringe = fringeOf(model, piece);
        this.pieces.push(range);
        this.byName.set(range.name, range);
      }
    }
    // Break depth ties at flush seams in a fixed order regardless of which
    // file arrived first. A stable sort keeps the authored order within
    // each file, including multiple ranges for one leg or facial seam.
    this.pieces.sort((a, b) => (a.file < b.file ? -1 : a.file > b.file ? 1 : 0));
    gl.bindVertexArray(old);
    gl.bindBuffer(gl.ARRAY_BUFFER, oldArray);
    const size = vertices.byteLength + elements.byteLength;
    this.bytes += size;
    this.buffers.set(id, { vaos, vbo, ebo, size });
  }
  trim(gl: GL, keep: ReadonlySet<string>, calls: Map<string, Promise<void>>) {
    const retired = new Set<WebGLVertexArrayObject>();
    for (const [file, storage] of this.buffers) {
      if (keep.has(file)) continue;
      for (const vao of storage.vaos) {
        retired.add(vao);
        gl.deleteVertexArray(vao);
      }
      this.bytes -= storage.size;
      gl.deleteBuffer(storage.vbo);
      gl.deleteBuffer(storage.ebo);
      this.buffers.delete(file);
      calls.delete(file + ".bin");
    }
    if (retired.size) {
      this.pieces = this.pieces.filter((p) => !retired.has(p.vao));
      for (const [name, p] of this.byName) if (retired.has(p.vao)) this.byName.delete(name);
    }
  }
}

function lighting(gl: GL, kind: Lighting, finish: string, combat: boolean, corrective: string) {
  const program = gl.createProgram();
  for (const [stage, code] of [
    [gl.VERTEX_SHADER, vertex(kind, corrective)],
    [gl.FRAGMENT_SHADER, fragment(kind, finish, combat)],
  ] as const) {
    const shader = gl.createShader(stage)!;
    gl.shaderSource(shader, code);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
      throw Error(gl.getShaderInfoLog(shader) ?? "shader");
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS))
    throw Error(gl.getProgramInfoLog(program) ?? "link");
  const locations = new Map<string, WebGLUniformLocation>();
  const u = (name: string) => {
    if (!locations.has(name)) locations.set(name, gl.getUniformLocation(program, name)!);
    return locations.get(name)!;
  };

  return { program, u, kind, combat };
}

async function decode(path: string) {
  const img = new Image();
  img.src = root + path + ".webp";
  await img.decode();
  return img;
}

async function photo(name: string, gl: GL, mode: Mode) {
  // A missing compact file should cost one extra request, never a face.
  const img = compactSheet(name, mode, Math.min(window.innerWidth, window.innerHeight))
    ? await decode("room/" + name).catch(() => decode(name))
    : await decode(name);
  if (gl.isContextLost()) throw Error("Character context lost");
  let source: TexImageSource = img;
  // Room figures are at most a few hundred pixels high. Spend full
  // resolution on close-ups and portraits, including the approval view.
  if (mode === "room") {
    const ratio = Math.min(1, ROOM_WIDTH / img.width, ROOM_HEIGHT / img.height);
    if (ratio < 1) {
      const small = document.createElement("canvas");
      small.width = Math.round(img.width * ratio);
      small.height = Math.round(img.height * ratio);
      const pen = small.getContext("2d");
      if (pen) {
        pen.imageSmoothingQuality = "high";
        pen.drawImage(img, 0, 0, small.width, small.height);
        source = small;
      }
    }
  }
  const t = gl.createTexture();
  if (!t) throw Error("No character texture");
  const prev = gl.getParameter(gl.TEXTURE_BINDING_2D);
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.bindTexture(gl.TEXTURE_2D, prev);
  return { image: t, area: source.width * source.height, original: img.width * img.height };
}

/** One copy per WebGL context. Apartment guests, mirrors and the
 * actor who lives there may all be preparing their outfits concurrently. */
class Library {
  light;
  readonly textures = new Map<string, WebGLTexture>();
  readonly sizes = new Map<string, { area: number; original: number }>();
  private calls = new Map<string, Promise<void>>();
  readonly board = new Shapes();
  readonly detail = new Shapes();
  constructor(
    private gl: GL,
    kind: Lighting,
    private readonly finish: string,
    combat: boolean,
    private readonly corrective: string,
  ) {
    this.light = lighting(gl, kind, finish, combat, corrective);
  }
  /** Promote a shared context once per capability. A new outfit may
   * need the full range of surfaces. Taking the same context to the
   * board also enables cuts and wounds. Compile before retiring the
   * current program, so failure keeps the mounted person intact. */
  include(kind: Lighting, combat = false) {
    const old = this.light;
    const surfaces = old.kind === kind ? kind : "mixed";
    if (old.kind === surfaces && (!combat || old.combat)) return;
    this.light = lighting(this.gl, surfaces, this.finish, old.combat || combat, this.corrective);
    this.gl.deleteProgram(old.program);
  }
  private once(name: string, task: () => Promise<void>) {
    let pending = this.calls.get(name);
    if (!pending) {
      pending = task().catch((error) => {
        this.calls.delete(name);
        throw error;
      });
      this.calls.set(name, pending);
    }
    return pending;
  }
  /** Only the standalone portrait/appearance canvas has one active sitter.
   * Never evict another resident, opponent or reinforcement in a scene. */
  select(images: ReadonlySet<string>, packs: ReadonlySet<string>) {
    for (const [name, t] of this.textures)
      if (!images.has(name)) {
        this.gl.deleteTexture(t);
        this.textures.delete(name);
        this.sizes.delete(name);
        this.calls.delete(name + ".webp");
      }
    this.detail.trim(this.gl, packs, this.calls);
    this.board.trim(this.gl, packs, this.calls);
  }
  async load(images: ReadonlySet<string>, packs: ReadonlySet<string>, mode: Mode) {
    const jobs = [...images].map((name) =>
      this.once(name + ".webp", async () => {
        const { image, area, original } = await photo(name, this.gl, mode);
        this.textures.set(name, image);
        this.sizes.set(name, { area, original });
      }),
    );
    for (const id of packs) {
      jobs.push(
        this.once(id + ".bin", async () => {
          const shape = await modelFile(id);
          if (this.gl.isContextLost()) throw Error("Character context lost");
          if (this.light.kind === "portrait" && needsEquipment(shape.vertices))
            this.include("mixed");
          (isBoardFile(id) ? this.board : this.detail).add(this.gl, id, shape);
        }),
      );
    }
    // Keep every successful upload and release failed cache entries in
    // once(). Studio can then choose a fallback for just the affected looks.
    const results = await Promise.allSettled(jobs);
    return results.find((r) => r.status === "rejected");
  }
}
// The hunter stores red and cyan visor lights on separate joints.
// A standalone machine portrait needs the same visibility mask as
// the board, even though it never takes damage in that view.
export function needsCombatShader(mode: Mode, packs: ReadonlySet<string>) {
  if (mode === "board" || mode === "brief") return true;
  for (const pack of packs) if (isMachine(pack)) return true;
  return false;
}

const catalogs = new WeakMap<GL, Library>();
export function library(
  gl: GL,
  packs: ReadonlySet<string>,
  mode: Mode,
  finish = "",
  corrective = "",
) {
  // The signature file carries the Solo's original head. Any selection
  // that could mix it with a fitted face must keep both branches.
  const kind: Lighting = !needsFittings(packs)
    ? "standard"
    : mode === "portrait" && !packs.has("signature")
      ? "portrait"
      : "mixed";
  const combat = needsCombatShader(mode, packs);
  let store = catalogs.get(gl);
  if (!store) {
    store = new Library(gl, kind, finish, combat, corrective);
    catalogs.set(gl, store);
    gl.canvas.addEventListener("webglcontextlost", () => catalogs.delete(gl), { once: true });
  } else store.include(kind, combat);
  return store;
}
