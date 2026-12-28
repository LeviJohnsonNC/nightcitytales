import { BONES, type Bones } from "@/features/play/people/bones";
import { type V, dot } from "@/features/play/people/frames";
import { turnBy } from "@/features/skirmish/figures/body";
import type { Studio, Sitter } from "@/features/skirmish/figures/studio";
import { Sculpt, WIDTH, smooth } from "./mesh";
import { vertex, fragment } from "./material";
import { gripArc } from "./arms";
import { cargo } from "./cargo";
import { head } from "./head";
import { outfit } from "./outfit";
import { rifle, supporting } from "./rifle";
import { shades } from "./glasses";

export function sculpt(room = false, armed = false) {
  const m = new Sculpt(room);
  head(m);
  shades(m);
  outfit(m);
  cargo(m);
  if (armed) rifle(m);
  return m;
}
function transforms(out: Float32Array, rest: Bones, pose: Bones, heading: number) {
  const turn = turnBy(heading);
  for (let i = 0; i < BONES.length; i++) {
    const bone = BONES[i]!;
    const r = rest[bone],
      f = pose[bone];
    const s = 1 / dot(r.x, r.x);
    const x = turn(f.x),
      y = turn(f.y),
      z = turn(f.z),
      o = turn(f.o);
    const b = i * 16;
    for (let j = 0; j < 3; j++) {
      const row = b + j;
      for (let k = 0; k < 3; k++)
        out[row + k * 4] = s * (x[j]! * r.x[k]! + y[j]! * r.y[k]! + z[j]! * r.z[k]!);
      out[row + 12] = o[j]! - out[row]! * r.o[0] - out[row + 4]! * r.o[1] - out[row + 8]! * r.o[2];
    }
    out[b + 15] = 1;
  }
}
export async function pictures(...sheets: string[]) {
  return Promise.all(
    sheets.map(async (url) => {
      const image = new Image();
      image.src = url;
      await image.decode();
      return image;
    }),
  );
}

/** The board and insert have different geometry budgets but share the
 * same six textures and shader. Keep only draw ranges after uploading. */
function upload(gl: WebGL2RenderingContext, model: Sculpt) {
  const vao = gl.createVertexArray(),
    vbo = gl.createBuffer(),
    ebo = gl.createBuffer();
  const oldArray = gl.getParameter(gl.ARRAY_BUFFER_BINDING);
  const old = gl.getParameter(gl.VERTEX_ARRAY_BINDING);
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
  const vertices = model.vertices,
    elements = model.elements,
    shadow = model.silhouette;
  const indices = new Uint32Array(elements.length + shadow.length);
  indices.set(elements);
  indices.set(shadow, elements.length);
  gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);
  let offset = 0;
  [3, 3, 4, 3, 3, 4].forEach((size, i) => {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, size, gl.FLOAT, false, 4 * WIDTH, 4 * offset);
    offset += size;
  });
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ebo);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
  gl.bindVertexArray(old);
  gl.bindBuffer(gl.ARRAY_BUFFER, oldArray);

  return {
    vao,
    pieces: model.pieces,
    count: vertices.length / WIDTH,
    triangles: elements.length / 3,
    shadow: shadow.length / 3,
    dispose() {
      gl.deleteVertexArray(vao);
      gl.deleteBuffer(vbo);
      gl.deleteBuffer(ebo);
    },
  };
}

/** A review-only renderer. The room supplies the same pose, projection, lamps,
 * stencil mask and contact shadows that it normally sends to Studio.into. */
export function renderer(
  gl: WebGL2RenderingContext,
  images: HTMLImageElement[],
  model = sculpt(),
  insert?: Sculpt,
) {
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
  const main = upload(gl, model);
  const fine = insert && upload(gl, insert);
  const active = gl.getParameter(gl.ACTIVE_TEXTURE);
  const samplers = ["portrait", "outfit", "crown", "hide", "sleeves", "hardware"];
  if (images.length !== samplers.length) throw Error("Missing art for the study");
  const units = [10, 11, 12, 13, 14, 15];
  const textures = images.map((image, i) => {
    const tex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + units[i]!);
    const prev = gl.getParameter(gl.TEXTURE_BINDING_2D);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.bindTexture(gl.TEXTURE_2D, prev);
    return tex;
  });
  gl.activeTexture(active);
  const skin = new Float32Array(BONES.length * 16),
    projection = new Float32Array(16);
  const closed = new Float32Array(8);
  const state = {
    glasses: true,
    carry: false,
    rims: [
      [1.17, 0.34, 0.19],
      [0.09, 0.85, 1.18],
    ] as readonly [V, V],
    count: main.count,
    triangles: main.triangles,
    shadow: main.shadow,
    closeTriangles: fine?.triangles ?? main.triangles,
    close: false,
    dispose: () => {
      main.dispose();
      fine?.dispose();
      gl.deleteProgram(program);
      textures.forEach((tex) => gl.deleteTexture(tex));
    },
    // In a sheet or close-up Studio already applied the size, position
    // and shadow transform. In the apartment we receive them separately.
    into: (
      who: Sitter,
      matrix: ArrayLike<number>,
      at: V | null,
      from: Parameters<Studio["into"]>[3],
      alpha = 1,
    ) => {
      const { size, falls, bones, rest, heading, expression, fingers, flash } = who;
      const { right, up, to, key } = from;
      if (!at) projection.set(matrix);
      else
        for (let r = 0; r < 4; r++) {
          const x = matrix[r]!,
            y = matrix[r + 4]!,
            z = matrix[r + 8]!,
            w = matrix[r + 12]!;
          projection[r] = x * size;
          projection[r + 4] = y * size;
          projection[r + 8] = (falls ? x * falls.x + y * falls.y : z) * size;
          projection[r + 12] = x * at[0] + y * at[1] + z * at[2] + w;
        }
      transforms(skin, rest, state.carry ? supporting(bones) : bones, heading);
      gl.useProgram(program);
      const shape = fine && state.close && !falls ? fine : main;
      gl.bindVertexArray(shape.vao);
      gl.uniformMatrix4fv(u("skin"), false, skin);
      gl.uniformMatrix4fv(u("view"), false, projection);
      gl.uniform4fv(u("expression"), expression ?? [0, 0, 0, 0]);
      gl.uniform4fv(u("hand"), fingers ?? closed);
      gl.uniform3fv(u("arc"), gripArc);
      const [x, y, z] = bones.handR.o;
      const hip = bones.pelvis.o;
      gl.uniform1f(
        u("pocket"),
        smooth(0.098, 0.034, Math.hypot(x - hip[0] - 0.16, y - hip[1] - 0.032, z - hip[2] - 0.043)),
      );
      gl.uniform1f(u("alpha"), alpha);
      gl.uniform1i(u("flatPass"), falls ? 1 : 0);
      if (falls) {
        gl.drawElements(gl.TRIANGLES, main.shadow * 3, gl.UNSIGNED_INT, main.triangles * 12);
        gl.bindVertexArray(null);
        return;
      }
      gl.uniform3fv(u("key"), key);
      gl.uniform3fv(u("to"), to);
      gl.uniform3fv(u("right"), right);
      gl.uniform3fv(u("up"), up);
      gl.uniform3fv(u("low"), who.low);
      gl.uniform3fv(u("high"), who.high);
      gl.uniform3fv(u("warm"), state.rims[0]);
      gl.uniform3fv(u("cool"), state.rims[1]);
      gl.uniform4fv(u("flash"), flash ? [...flash.color, flash.power] : [0, 0, 0, 0]);
      gl.uniform3fv(u("source"), flash?.at ?? [0, 0, 1]);
      gl.uniform1f(u("cut"), flash?.cut ?? -1);
      gl.uniform3fv(u("fixture"), who.source?.color ?? [0, 0, 0]);
      gl.uniform3fv(u("bounce"), who.source?.way ?? [0, 0, 1]);
      textures.forEach((tex, i) => {
        gl.activeTexture(gl.TEXTURE0 + units[i]!);
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.uniform1i(u(samplers[i]!), units[i]!);
      });
      for (const p of shape.pieces) {
        if ((p.glasses && !state.glasses) || (p.rifle && !state.carry)) continue;
        gl.drawElements(gl.TRIANGLES, p.count, gl.UNSIGNED_INT, p.first * 4);
      }
      gl.bindVertexArray(null);
      gl.activeTexture(gl.TEXTURE0);
    },
  };
  return state;
}
