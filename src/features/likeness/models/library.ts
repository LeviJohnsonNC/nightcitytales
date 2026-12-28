import { type Model, readModel, STRIDE } from "./format";
import { type Plate } from "./design";
import { vertex, fragment } from "./material";

const root = "/images/people/models/";
export type GL = WebGL2RenderingContext;
export type Mode = "board" | "room" | "portrait";
export const sheets = {
  outfit: "outfit",
  crown: "crown",
  hide: "hide",
  sleeves: "hands",
  hardware: "hardware",
  fibres: "strand",
  whiskersMap: "whiskers",
} as const;

async function file(name: "detail" | "board") {
  const response = await fetch(root + name + ".bin");
  if (!response.ok) throw Error("Missing character surfaces");
  const body = await response.arrayBuffer();
  // Static hosts can set content-encoding, in which case fetch already decoded it.
  const raw = new Uint8Array(body, 0, 2);
  if (raw[0] !== 31 || raw[1] !== 139) return readModel(body);
  const stream = new Blob([body]).stream().pipeThrough(new DecompressionStream("gzip"));
  return readModel(await new Response(stream).arrayBuffer());
}

function upload(gl: GL, { vertices, indices, pieces }: Model) {
  const vao = gl.createVertexArray();
  const vbo = gl.createBuffer(),
    ebo = gl.createBuffer();
  const oldArray = gl.getParameter(gl.ARRAY_BUFFER_BINDING);
  const old = gl.getParameter(gl.VERTEX_ARRAY_BINDING);
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
  gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);
  const attribute = (slot: number, n: number, type: number, start: number) => {
    gl.enableVertexAttribArray(slot);
    gl.vertexAttribPointer(slot, n, type, false, STRIDE, start);
  };
  attribute(0, 3, gl.SHORT, 0);
  attribute(1, 4, gl.BYTE, 8);
  attribute(2, 4, gl.SHORT, 12);
  attribute(3, 4, gl.UNSIGNED_BYTE, 20);
  attribute(4, 2, gl.UNSIGNED_BYTE, 6);
  attribute(5, 3, gl.SHORT, 24);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ebo);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
  gl.bindVertexArray(old);
  gl.bindBuffer(gl.ARRAY_BUFFER, oldArray);
  return { vao, pieces, byName: new Map(pieces.map((p) => [p.name, p])) };
}

function lighting(gl: GL) {
  const program = gl.createProgram();
  for (const [kind, code] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(kind)!;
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

  return { program, u };
}

async function photo(name: string, gl: GL) {
  const img = new Image();
  img.src = root + name + ".webp";
  await img.decode();
  if (gl.isContextLost()) throw Error("Character context lost");
  const t = gl.createTexture();
  const prev = gl.getParameter(gl.TEXTURE_BINDING_2D);
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.bindTexture(gl.TEXTURE_2D, prev);
  return t;
}

/** One copy per WebGL context. Apartment guests, mirrors and the
 * actor who lives there may all be preparing their outfits concurrently. */
class Library {
  readonly light;
  readonly textures = new Map<string, WebGLTexture>();
  private calls = new Map<string, Promise<void>>();
  board?: ReturnType<typeof upload>;
  detail?: ReturnType<typeof upload>;
  constructor(private gl: GL) {
    this.light = lighting(gl);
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
  async load(plates: ReadonlySet<Plate>, cloth: ReadonlySet<string>, mode: Mode) {
    const assets = new Set<string>([...Object.values(sheets), ...plates, ...cloth]);
    if (!plates.has("vex")) assets.delete("crown");
    const jobs = [...assets].map((name) =>
      this.once(name, async () => {
        this.textures.set(name, await photo(name, this.gl));
      }),
    );
    jobs.push(
      this.once("board", async () => {
        this.board = upload(this.gl, await file("board"));
      }),
    );
    if (mode !== "room")
      jobs.push(
        this.once("detail", async () => {
          this.detail = upload(this.gl, await file("detail"));
        }),
      );
    await Promise.all(jobs);
  }
}
const catalogs = new WeakMap<GL, Library>();
export function library(gl: GL) {
  let store = catalogs.get(gl);
  if (!store) {
    store = new Library(gl);
    catalogs.set(gl, store);
    gl.canvas.addEventListener("webglcontextlost", () => catalogs.delete(gl), { once: true });
  }
  return store;
}
