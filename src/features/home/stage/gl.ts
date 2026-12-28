/** The few things every pass needs from the card. */
import { STRIDE, type Mesh } from "./build";

export type Uniform = number | readonly number[] | Float32Array;
/** A program that looks up its own settings. */
export class Program {
  readonly made: WebGLProgram;
  private readonly at = new Map<string, WebGLUniformLocation | null>();
  private readonly kinds = new Map<string, number>();
  constructor(
    private readonly gl: WebGL2RenderingContext,
    vertex: string,
    fragment: string,
  ) {
    const shader = (type: number, source: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, source);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost())
        throw new Error(gl.getShaderInfoLog(s) ?? "shader");
      return s;
    };
    this.made = gl.createProgram();
    gl.attachShader(this.made, shader(gl.VERTEX_SHADER, vertex));
    gl.attachShader(this.made, shader(gl.FRAGMENT_SHADER, fragment));
    gl.linkProgram(this.made);
    if (!gl.getProgramParameter(this.made, gl.LINK_STATUS)) {
      if (!gl.isContextLost()) throw new Error(gl.getProgramInfoLog(this.made) ?? "program");
      return;
    }
    const n = gl.getProgramParameter(this.made, gl.ACTIVE_UNIFORMS) as number;
    for (let i = 0; i < n; i++) {
      const u = gl.getActiveUniform(this.made, i)!;
      const name = u.name.replace("[0]", "");
      this.at.set(name, gl.getUniformLocation(this.made, u.name));
      this.kinds.set(name, u.type);
    }
  }
  use(set: Record<string, Uniform> = {}): this {
    this.gl.useProgram(this.made);
    return this.set(set);
  }
  set(all: Record<string, Uniform>): this {
    const { gl } = this;
    for (const [name, value] of Object.entries(all)) {
      const at = this.at.get(name);
      if (!at) continue;
      const list = typeof value === "number" ? [value] : value;
      switch (this.kinds.get(name)) {
        case gl.FLOAT:
          gl.uniform1fv(at, list);
          break;
        case gl.FLOAT_VEC2:
          gl.uniform2fv(at, list);
          break;
        case gl.FLOAT_VEC3:
          gl.uniform3fv(at, list);
          break;
        case gl.FLOAT_VEC4:
          gl.uniform4fv(at, list);
          break;
        case gl.FLOAT_MAT4:
          gl.uniformMatrix4fv(at, false, list);
          break;
        default:
          gl.uniform1i(at, list[0]!);
      }
    }
    return this;
  }
}

export type Drawn = { vao: WebGLVertexArrayObject; count: number; buffers: WebGLBuffer[] };
/** `rest` is what it was before it moved, for something whose mesh is written over each frame. */
export function upload(gl: WebGL2RenderingContext, mesh: Mesh, rest?: ArrayBuffer): Drawn {
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  const points = gl.createBuffer(),
    index = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, points);
  gl.bufferData(gl.ARRAY_BUFFER, mesh.data, rest ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW);
  const put = (at: number, size: number, type: number, whole: boolean, from: number) => {
    gl.enableVertexAttribArray(at);
    gl.vertexAttribPointer(at, size, type, whole, STRIDE, from);
  };
  put(0, 3, gl.FLOAT, false, 0);
  put(1, 2, gl.FLOAT, false, 12);
  put(2, 4, gl.BYTE, true, 20);
  put(3, 4, gl.UNSIGNED_BYTE, true, 24);
  put(4, 4, gl.UNSIGNED_BYTE, true, 28);
  // Nothing has moved it, so where it is on itself is where it is.
  const was = rest && gl.createBuffer();
  if (was) {
    gl.bindBuffer(gl.ARRAY_BUFFER, was);
    gl.bufferData(gl.ARRAY_BUFFER, rest, gl.STATIC_DRAW);
  }
  put(5, 3, gl.FLOAT, false, 0);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, index);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.index, gl.STATIC_DRAW);
  gl.bindVertexArray(null);
  return { vao, count: mesh.index.length, buffers: [points, index, ...(was ? [was] : [])] };
}
/** Where its corners are now. */
export function rewrite(gl: WebGL2RenderingContext, { buffers }: Drawn, mesh: Mesh) {
  gl.bindBuffer(gl.ARRAY_BUFFER, buffers[0]!);
  gl.bufferSubData(gl.ARRAY_BUFFER, 0, mesh.data);
}
export function drop(gl: WebGL2RenderingContext, drawn: Drawn) {
  gl.deleteVertexArray(drawn.vao);
  for (const b of drawn.buffers) gl.deleteBuffer(b);
}
export function draw(gl: WebGL2RenderingContext, drawn: Drawn) {
  gl.bindVertexArray(drawn.vao);
  gl.drawElements(gl.TRIANGLES, drawn.count, gl.UNSIGNED_INT, 0);
}

export type Kind = "color" | "light" | "depth" | "id" | "shade" | "silhouette";
export type Texture = { tex: WebGLTexture; width: number; height: number };
export function texture(
  gl: WebGL2RenderingContext,
  kind: Kind,
  width: number,
  height: number,
): Texture {
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  const [inside, soft] = {
    color: [gl.RGBA8, true],
    light: [gl.RGBA16F, true],
    id: [gl.RGBA8, false],
    depth: [gl.DEPTH_COMPONENT24, false],
    shade: [gl.DEPTH_COMPONENT24, true],
    silhouette: [gl.RG8, true],
  }[kind] as [number, boolean];
  const levels = kind === "silhouette" ? 1 + Math.floor(Math.log2(Math.max(width, height))) : 1;
  gl.texStorage2D(gl.TEXTURE_2D, levels, inside, width, height);
  const filter = soft ? gl.LINEAR : gl.NEAREST;
  gl.texParameteri(
    gl.TEXTURE_2D,
    gl.TEXTURE_MIN_FILTER,
    levels > 1 ? gl.LINEAR_MIPMAP_LINEAR : filter,
  );
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  if (kind === "shade") compare(gl, gl.TEXTURE_2D);
  return { tex, width, height };
}
const compare = (gl: WebGL2RenderingContext, target: number) => {
  gl.texParameteri(target, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
  gl.texParameteri(target, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
};
export function cube(gl: WebGL2RenderingContext, size: number): WebGLTexture {
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_CUBE_MAP, tex);
  gl.texStorage2D(gl.TEXTURE_CUBE_MAP, 1, gl.DEPTH_COMPONENT24, size, size);
  for (const key of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER])
    gl.texParameteri(gl.TEXTURE_CUBE_MAP, key, gl.LINEAR);
  for (const key of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R])
    gl.texParameteri(gl.TEXTURE_CUBE_MAP, key, gl.CLAMP_TO_EDGE);
  compare(gl, gl.TEXTURE_CUBE_MAP);
  return tex;
}
export function frame(
  gl: WebGL2RenderingContext,
  colors: readonly Texture[],
  depth?: Texture,
): WebGLFramebuffer {
  const fb = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
  colors.forEach((c, i) =>
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, c.tex, 0),
  );
  if (depth)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth.tex, 0);
  gl.drawBuffers(colors.length ? colors.map((_, i) => gl.COLOR_ATTACHMENT0 + i) : [gl.NONE]);
  return fb;
}
/** A picture painted on a canvas, for the card, smaller and smaller copies and all. */
export function painted(
  gl: WebGL2RenderingContext,
  source: HTMLCanvasElement | HTMLImageElement,
  was?: WebGLTexture,
) {
  const tex = was ?? gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, source);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return tex;
}
export function bind(
  gl: WebGL2RenderingContext,
  unit: number,
  tex: WebGLTexture,
  target: number = gl.TEXTURE_2D,
) {
  gl.activeTexture(gl.TEXTURE0 + unit);
  gl.bindTexture(target, tex);
}
