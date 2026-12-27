import type { rooftopTiles } from "./rooftops";
import type { View, Point } from "./camera";
import { cityMesh } from "./cityMesh";
import { displayNames } from "./landmarks";
import { districtMaterials, type Relief } from "./relief";
import reliefVertex from "./relief.vert.glsl?raw";
import reliefFragment from "./relief.frag.glsl?raw";
import finish from "./finish.frag.glsl?raw";

const screenTriangle = `#version 300 es
precision highp float;
out vec2 uv;
void main(){
    uv=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));
    gl_Position=vec4(uv*2.-1.,0.,1.);
}`;

function rooftopSigns() {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 128 * displayNames.length;
  const c = canvas.getContext("2d");
  if (!c) throw new Error("Sign texture unavailable");
  displayNames.forEach((name, i) => {
    const top = i * 128;
    const accent = ["#ff6162", "#10ddff", "#ff4fd2", "#ff7158", "#2efff4", "#ffca35"][i]!;
    c.fillStyle = "#070b18";
    c.fillRect(0, top, 512, 128);
    c.fillStyle = accent;
    c.fillRect(6, top + 5, 500, 7);
    c.fillRect(6, top + 116, 500, 7);
    c.font = 'italic 900 79px "Arial Black", sans-serif';
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.shadowColor = accent;
    c.shadowBlur = 16;
    c.fillText(name, 256, top + 67, 470);
    c.shadowBlur = 0;
  });
  return canvas;
}

// The map follows the campaign's clock even if local wall time differs.
export function mapLight(minute: number) {
  const shoulder = Math.min(minute - 5 * 60, 20 * 60 - minute);
  const daylight = Math.max(0, Math.min(1, shoulder / 150));
  return { daylight, sunset: Math.sin(Math.PI * daylight) };
}

export type RenderSettings = {
  width: number;
  height: number;
  time: number;
  minute: number;
  district?: string | undefined;
  address?: Point | undefined;
  mirrors: boolean;
  details: boolean;
};

/** The map owns this context and every allocation in it. Opening the Agent
 * multiple times must not strand render targets or animation loops. */
export function createRenderer(
  canvas: HTMLCanvasElement,
  relief: Relief,
  hologram = false,
  refresh: () => void,
) {
  const gl = canvas.getContext("webgl2", {
    antialias: false,
    alpha: hologram,
    powerPreference: "low-power",
  });
  if (!gl) throw new Error("WebGL 2 unavailable");
  const dispose: (() => void)[] = [];
  function resource<T>(obj: T | null, release: (obj: T) => void) {
    if (!obj) throw new Error("Map allocation failed");
    dispose.push(() => release(obj));
    return obj;
  }
  let destroyed = false;
  function destroy() {
    destroyed = true;
    while (dispose.length) dispose.pop()!();
    if (gl && !gl.isContextLost()) gl.getExtension("WEBGL_lose_context")?.loseContext();
  }
  try {
    const program = (vs: string, fs: string) => {
      const result = resource(gl.createProgram(), (p) => gl.deleteProgram(p));
      for (const [kind, source] of [
        [gl.VERTEX_SHADER, vs],
        [gl.FRAGMENT_SHADER, fs],
      ] as const) {
        const stage = gl.createShader(kind);
        if (!stage) throw new Error("No shader");
        gl.shaderSource(stage, source);
        gl.compileShader(stage);
        gl.attachShader(result, stage);
        gl.deleteShader(stage);
      }
      gl.linkProgram(result);
      if (!gl.getProgramParameter(result, gl.LINK_STATUS))
        throw new Error(gl.getProgramInfoLog(result) ?? "Map link error");
      return result;
    };
    const main = program(reliefVertex, reliefFragment),
      fx = program(screenTriangle, finish);
    const upload = (data: Float32Array, indices?: Uint32Array) => {
      const vao = resource(gl.createVertexArray(), (v) => gl.deleteVertexArray(v));
      gl.bindVertexArray(vao);
      const buffer = (type: number, data: Float32Array | Uint32Array) => {
        const b = resource(gl.createBuffer(), (b) => gl.deleteBuffer(b));
        gl.bindBuffer(type, b);
        gl.bufferData(type, data, gl.STATIC_DRAW);
        return b;
      };
      const positions = buffer(gl.ARRAY_BUFFER, data);
      const count = indices ? 1 : 2;
      for (let i = 0; i < count; i++) {
        gl.enableVertexAttribArray(i);
        gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 16 * count, i * 16);
      }
      if (indices) buffer(gl.ELEMENT_ARRAY_BUFFER, indices);
      return { vao, positions };
    };
    const { positions, elements, lights, models, roadEdges } = cityMesh(relief);
    const buildings = upload(positions, elements),
      objects = upload(models),
      points = upload(lights);
    // No close-up module, GPU storage or mesh building on the overview,
    // in the projector, on Saver or until the player actually zooms in.
    let requested = false;
    let roofs: ReturnType<typeof rooftopTiles> | undefined;
    let local: ReturnType<typeof upload> | undefined;
    let localCount = 0;
    const detail = (center: View["center"]) => {
      if (!requested) {
        requested = true;
        void import("./rooftops")
          .then(({ rooftopTiles }) => {
            if (destroyed) return;
            roofs = rooftopTiles(relief);
            refresh();
          })
          .catch(() => {
            /* The standard relief remains fully interactive offline. */
          });
      }
      const data = roofs?.(center);
      if (data) {
        if (!local) local = upload(data);
        else {
          gl.bindBuffer(gl.ARRAY_BUFFER, local.positions);
          gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
        }
        localCount = data.length / 8;
      }
    };
    // Only the street vertices at the end of the mesh have nonzero offsets.
    gl.bindVertexArray(buildings.vao);
    const edges = resource(gl.createBuffer(), (b) => gl.deleteBuffer(b));
    gl.bindBuffer(gl.ARRAY_BUFFER, edges);
    gl.bufferData(gl.ARRAY_BUFFER, positions.length * 2, gl.STATIC_DRAW);
    gl.bufferSubData(gl.ARRAY_BUFFER, relief.vertices.length * 2, roadEdges);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 8, 0);
    const triangles = elements.length,
      props = models.length / 8,
      sprites = lights.length / 8;
    const texture = () => {
      const result = resource(gl.createTexture(), (t) => gl.deleteTexture(t));
      gl.bindTexture(gl.TEXTURE_2D, result);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      for (const axis of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
        gl.texParameteri(gl.TEXTURE_2D, axis, gl.CLAMP_TO_EDGE);
      return result;
    };
    gl.activeTexture(gl.TEXTURE1);
    texture();
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, rooftopSigns());
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.activeTexture(gl.TEXTURE0);
    const target = texture();
    const frame = resource(gl.createFramebuffer(), (f) => gl.deleteFramebuffer(f));
    const depth = resource(gl.createRenderbuffer(), (b) => gl.deleteRenderbuffer(b));
    const at = (name: string) => gl.getUniformLocation(main, name);
    const axes = ["right", "up", "back", "center"] as const;
    const basis = axes.map((k) => [k, at(k)] as const);
    const shift = at("shift"),
      lens = at("lens"),
      zone = at("zone"),
      pin = at("pin"),
      mirror = at("mirror");
    const direction = gl.getUniformLocation(fx, "direction");
    const light = (p: WebGLProgram) =>
      ["time", "daylight", "sunset"].map((k) => gl.getUniformLocation(p, k));
    const uniforms = [light(main), light(fx)];
    gl.useProgram(fx);
    gl.uniform1i(gl.getUniformLocation(fx, "hologram"), Number(hologram));
    gl.useProgram(main);
    gl.uniform1i(at("signs"), 1);
    gl.uniform1i(at("hologram"), Number(hologram));
    let w = 0,
      h = 0;
    const draw = (
      view: View,
      { width, height, minute, district, address, time, mirrors, details }: RenderSettings,
    ) => {
      const { daylight, sunset } = mapLight(minute);
      const activate = (program: WebGLProgram, index: number) => {
        gl.useProgram(program);
        const [t, d, s] = uniforms[index]!;
        gl.uniform1f(t!, time);
        gl.uniform1f(d!, daylight);
        gl.uniform1f(s!, sunset);
      };
      gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
      if (w !== width || h !== height) {
        w = canvas.width = width;
        h = canvas.height = height;
        gl.viewport(0, 0, w, h);
        gl.bindTexture(gl.TEXTURE_2D, target);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        gl.bindRenderbuffer(gl.RENDERBUFFER, depth);
        gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, target, 0);
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
        if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE)
          throw new Error("Map render target unavailable");
      }
      gl.bindTexture(gl.TEXTURE_2D, null);
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(true);
      gl.depthFunc(gl.LEQUAL);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      activate(main, 0);
      for (const [name, loc] of basis) gl.uniform3fv(loc, view[name]);
      gl.uniform1f(shift, 2 * view.shift);
      gl.uniform4f(lens, view.f / view.aspect, view.f, view.dist, h * 1.58);
      gl.uniform3f(pin, address?.x ?? 0, address?.z ?? 0, address ? 1 : 0);
      gl.uniform1f(zone, district ? (districtMaterials[district] ?? -1) : -1);
      const solid = (reflect: number) => {
        gl.uniform1f(mirror, reflect);
        gl.bindVertexArray(buildings.vao);
        gl.drawElements(gl.TRIANGLES, triangles, gl.UNSIGNED_INT, 0);
        gl.bindVertexArray(objects.vao);
        gl.drawArrays(gl.TRIANGLES, 0, props);
      };
      if (mirrors && view.dist < 11) solid(1);
      solid(0);
      if (details && !hologram && view.dist < 5.7) {
        detail(view.center);
        if (local && localCount) {
          gl.bindVertexArray(local.vao);
          gl.drawArrays(gl.TRIANGLES, 0, localCount);
        }
      }
      gl.bindVertexArray(points.vao);
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE);
      gl.depthMask(false);
      gl.drawArrays(gl.POINTS, 0, sprites);
      gl.bindVertexArray(null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.disable(gl.BLEND);
      gl.disable(gl.DEPTH_TEST);
      activate(fx, 1);
      gl.uniform2f(direction, view.right[0], view.right[2]);
      gl.bindTexture(gl.TEXTURE_2D, target);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    return { draw, destroy };
  } catch (error) {
    destroy();
    throw error;
  }
}
