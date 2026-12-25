/** Everything in the room that stays where it is, run together into one shape for the card,
 * so that lighting it a hundred times over costs a hundred calls and not ten thousand. */
import type { Mesh } from "./build";
import { STRIDE } from "./build";

export type Placed = {
  mesh: Mesh;
  x: number;
  y: number;
  z: number;
  quarter: number;
  tag: number;
  lamp: number;
};
/** Each corner, and after it where it was on the thing before that was put anywhere. */
const WIDE = 44;
export type Run = { from: number; count: number };
export type Together = {
  vao: WebGLVertexArrayObject;
  buffers: WebGLBuffer[];
  count: number;
  /** Which part of it is each lamp, so a lamp is never in its own light. */
  runs: Map<number, Run>;
};

export function together(gl: WebGL2RenderingContext, things: readonly Placed[]): Together {
  const corners = things.reduce((n, t) => n + t.mesh.corners, 0),
    size = things.reduce((n, t) => n + t.mesh.index.length, 0);
  const data = new ArrayBuffer(corners * WIDE);
  const [f, i8, u8] = [new Float32Array(data), new Int8Array(data), new Uint8Array(data)];
  const index = new Uint32Array(size);
  const runs = new Map<number, Run>();
  let [corner, at] = [0, 0];
  for (const t of things) {
    const { mesh } = t;
    const [sf, s8, su] = [
      new Float32Array(mesh.data),
      new Int8Array(mesh.data),
      new Uint8Array(mesh.data),
    ];
    const c = [1, 0, -1, 0][t.quarter]!,
      s = [0, 1, 0, -1][t.quarter]!;
    for (let i = 0; i < mesh.corners; i++) {
      const from = (i * STRIDE) / 4,
        to = ((corner + i) * WIDE) / 4;
      const [x, y, z] = [sf[from]!, sf[from + 1]!, sf[from + 2]!];
      f[to] = t.x + x * c - y * s;
      f[to + 1] = t.y + x * s + y * c;
      f[to + 2] = t.z + z;
      f[to + 3] = sf[from + 3]!;
      f[to + 4] = sf[from + 4]!;
      f[to + 8] = x;
      f[to + 9] = y;
      f[to + 10] = z;
      const [b, d] = [i * STRIDE + 20, (corner + i) * WIDE + 20];
      const [nx, ny] = [s8[b]!, s8[b + 1]!];
      i8[d] = nx * c - ny * s;
      i8[d + 1] = nx * s + ny * c;
      i8[d + 2] = s8[b + 2]!;
      i8[d + 3] = s8[b + 3]! + (t.quarter % 2 ? 64 : 0);
      for (let k = 4; k < 11; k++) u8[d + k] = su[b + k]!;
      u8[d + 11] = t.tag;
    }
    for (let i = 0; i < mesh.index.length; i++) index[at + i] = mesh.index[i]! + corner;
    if (t.lamp) runs.set(t.lamp, { from: at, count: mesh.index.length });
    corner += mesh.corners;
    at += mesh.index.length;
  }
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  const [points, order] = [gl.createBuffer(), gl.createBuffer()];
  gl.bindBuffer(gl.ARRAY_BUFFER, points);
  gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
  const put = (slot: number, n: number, type: number, whole: boolean, from: number) => {
    gl.enableVertexAttribArray(slot);
    gl.vertexAttribPointer(slot, n, type, whole, WIDE, from);
  };
  put(0, 3, gl.FLOAT, false, 0);
  put(1, 2, gl.FLOAT, false, 12);
  put(2, 4, gl.BYTE, true, 20);
  put(3, 4, gl.UNSIGNED_BYTE, true, 24);
  put(4, 4, gl.UNSIGNED_BYTE, true, 28);
  put(5, 3, gl.FLOAT, false, 32);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, order);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW);
  gl.bindVertexArray(null);
  return { vao, buffers: [points, order], count: size, runs };
}
export function drawTogether(gl: WebGL2RenderingContext, all: Together, but = 0) {
  if (!all.count) return;
  gl.bindVertexArray(all.vao);
  const skip = but ? all.runs.get(but) : undefined;
  const piece = (from: number, count: number) => {
    if (count > 0) gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_INT, from * 4);
  };
  if (!skip) return piece(0, all.count);
  piece(0, skip.from);
  piece(skip.from + skip.count, all.count - skip.from - skip.count);
}
export function dropTogether(gl: WebGL2RenderingContext, all: Together) {
  gl.deleteVertexArray(all.vao);
  for (const b of all.buffers) gl.deleteBuffer(b);
}
