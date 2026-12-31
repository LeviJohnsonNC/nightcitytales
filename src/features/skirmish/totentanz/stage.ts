import { fitHeadpiece } from "@/features/likeness/models/renderer";
import { at, mul, sub, type V } from "@/features/play/people/frames";
import { turnBy } from "../figures/body";
import { CAST } from "../skirmishCast";
import type { BarFight } from "./case";
import { socket, aperture } from "./optic";
import type { Moment } from "./score";
import { sole } from "./steps";
import { barTop, castModels, company, tableau, type CloseUp } from "./actors";
import { film, type Shot } from "./lens";
import { metalwork } from "./club";
import { boardLens, fragment, vertex } from "./lighting";
import { cover, grade, dustVertex, dustFragment } from "./finish";

type GL = WebGL2RenderingContext;
function program(gl: GL, vs: string, fs: string) {
  const p = gl.createProgram()!;
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vs],
    [gl.FRAGMENT_SHADER, fs],
  ] as const) {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, source);
    gl.compileShader(s);
    gl.attachShader(p, s);
    gl.deleteShader(s);
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    const errors = gl.getAttachedShaders(p)?.map((s) => gl.getShaderInfoLog(s));
    throw new Error([gl.getProgramInfoLog(p), ...(errors ?? [])].join(" "));
  }
  const map = new Map<string, WebGLUniformLocation | null>();
  function u(name: string) {
    if (!map.has(name)) map.set(name, gl.getUniformLocation(p, name));
    return map.get(name)!;
  }
  return {
    use: () => gl.useProgram(p),
    u,
    image: (name: string, tex: WebGLTexture, slot: number) => {
      gl.activeTexture(gl.TEXTURE0 + slot);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.uniform1i(u(name), slot);
    },
  };
}
function scenery(gl: GL, only?: "optic") {
  const set = metalwork(only);
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, set.vertices, gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, set.indices, gl.STATIC_DRAW);
  let offset = 0;
  for (const [i, size] of [3, 3, 2, 3, 1].entries()) {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, size, gl.FLOAT, false, 48, offset);
    offset += 4 * size;
  }
  gl.bindVertexArray(null);
  const count = set.indices.length,
    opaque = set.opaque;
  return () => {
    gl.bindVertexArray(vao);
    gl.drawElements(gl.TRIANGLES, opaque, gl.UNSIGNED_INT, 0);
    if (count > opaque) {
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.drawElements(gl.TRIANGLES, count - opaque, gl.UNSIGNED_INT, opaque * 4);
      gl.disable(gl.BLEND);
    }
    gl.bindVertexArray(null);
  };
}
/** Carry Krail's hardware across the cut. The combat renderer owns
 * a separate context and places actors in their own local frame. */
function mount(gl: GL) {
  return { lens: program(gl, vertex, boardLens), draw: scenery(gl, "optic") };
}
const mounts = new WeakMap<GL, ReturnType<typeof mount>>();
export function armedKrail() {
  return fitHeadpiece(CAST.deacon.look, (gl, who, view, from, alpha) => {
    let optic = mounts.get(gl);
    if (!optic) {
      mounts.set(gl, (optic = mount(gl)));
      gl.canvas.addEventListener("webglcontextlost", () => mounts.delete(gl), { once: true });
    }
    const { lens, draw } = optic,
      h = who.bones.head,
      turn = turnBy(who.heading);
    const axis = (v: V) => mul(turn(v), 0.001);
    lens.use();
    gl.uniformMatrix4fv(lens.u("view"), false, view);
    gl.uniformMatrix4fv(lens.u("head"), false, [
      ...axis(h.x),
      0,
      ...axis(h.y),
      0,
      ...axis(h.z),
      0,
      ...turn(h.o),
      1,
    ]);
    gl.uniform3fv(lens.u("to"), from.to);
    gl.uniform3fv(lens.u("key"), from.key);
    gl.uniform1f(lens.u("alpha"), alpha);
    draw();
  });
}
function upload(gl: GL, source: TexImageSource) {
  const tex = gl.createTexture()!;
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
  gl.generateMipmap(gl.TEXTURE_2D);
  return tex;
}
// One small repeatable RGBA surface. Grain, pitting, scored lines.
function patina(gl: GL) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 512;
  const ctx = canvas.getContext("2d")!;
  const data = ctx.createImageData(512, 512);
  let a = 71934751;
  const roll = () => (a = Math.imul(a, 48271) >>> 0) / 4294967296;
  for (let y = 0; y < 512; y++) {
    let streak = roll();
    for (let x = 0; x < 512; x++) {
      const i = 4 * (512 * y + x);
      streak = streak * 0.94 + roll() * 0.06;
      data.data[i] = roll() * 142 + streak * 107;
      data.data[i + 1] =
        112 + 44 * Math.sin(0.286 * x + 0.052 * y + Math.sin(y * 0.045) * 3) + 89 * roll();
      data.data[i + 3] = 255;
    }
  }
  ctx.putImageData(data, 0, 0);
  ctx.lineWidth = 0.68;
  for (let i = 0; i < 3244; i++) {
    const x = roll() * 512,
      y = roll() * 512;
    ctx.strokeStyle = "rgba(120,108,235," + roll() * 0.81 + ")";
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + roll() ** 4 * 102, y + (roll() - 0.5) * 31);
    ctx.stroke();
  }
  return upload(gl, canvas);
}
async function images(gl: GL) {
  const sources = {
    atlas: "combat/totentanz/surfaces",
    bottles: "life-wave-two-v1/d4-bar",
    sign: "combat/totentanz/wall",
    hall: "life-wave-five-v1/d4-hall",
    stage: "life-wave-five-v1/d4-performance",
    dancers: "life-wave-two-v1/d4-dance",
  };
  const art = await Promise.all(
    Object.entries(sources).map(async ([key, path]) => {
      const img = new Image();
      img.src = "/images/" + path + ".webp";
      await img.decode();
      return [key, upload(gl, img)] as const;
    }),
  );
  return [...art, ["nick", patina(gl)] as const];
}

function target(gl: GL, mips: boolean) {
  const fb = gl.createFramebuffer()!;
  const color = gl.createTexture()!,
    depth = gl.createTexture()!;
  let w = 0,
    h = 0;
  // The resolved depth still drives the lens. Resolve the lit fibres
  // before the focus pass, only on a device with matching sample counts.
  const samples = (format: number) =>
    Array.from<number>(gl.getInternalformatParameter(gl.RENDERBUFFER, format, gl.SAMPLES) ?? []);
  const depths = mips ? samples(gl.DEPTH_COMPONENT24) : [];
  const count = depths.length
    ? samples(gl.RGBA8)
        .filter((n) => n > 1 && n <= 4 && depths.includes(n))
        .sort((a, b) => a - b)[0]
    : 0;
  let multi = count ? gl.createFramebuffer() : null;
  let resolving = false;
  const buffers: WebGLRenderbuffer[] = [];
  const release = () => {
    for (const buffer of buffers) gl.deleteRenderbuffer(buffer);
    buffers.length = 0;
  };
  return {
    color,
    depth,
    begin(width: number, height: number, smooth = false) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      gl.viewport(0, 0, width, height);
      const changed = w !== width || h !== height;
      if (changed) {
        w = width;
        h = height;
        gl.activeTexture(gl.TEXTURE0);
        for (const [tex, z] of [
          [color, false],
          [depth, true],
        ] as const) {
          gl.bindTexture(gl.TEXTURE_2D, tex);
          gl.texImage2D(
            gl.TEXTURE_2D,
            0,
            z ? gl.DEPTH_COMPONENT24 : gl.RGBA,
            w,
            h,
            0,
            z ? gl.DEPTH_COMPONENT : gl.RGBA,
            z ? gl.UNSIGNED_INT : gl.UNSIGNED_BYTE,
            null,
          );
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, z ? gl.NEAREST : gl.LINEAR);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, z ? gl.NEAREST : gl.LINEAR);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
          gl.framebufferTexture2D(
            gl.FRAMEBUFFER,
            z ? gl.DEPTH_ATTACHMENT : gl.COLOR_ATTACHMENT0,
            gl.TEXTURE_2D,
            tex,
            0,
          );
        }
        if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE)
          throw new Error("Unavailable colour or depth target");
      }
      if (changed) release();
      resolving = false;
      if (smooth && multi && count) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, multi);
        if (!buffers.length) {
          for (const [format, attachment] of [
            [gl.RGBA8, gl.COLOR_ATTACHMENT0],
            [gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT],
          ] as const) {
            const b = gl.createRenderbuffer();
            if (!b) break;
            gl.bindRenderbuffer(gl.RENDERBUFFER, b);
            gl.renderbufferStorageMultisample(gl.RENDERBUFFER, count, format, width, height);
            gl.framebufferRenderbuffer(gl.FRAMEBUFFER, attachment, gl.RENDERBUFFER, b);
            buffers.push(b);
          }
          gl.bindRenderbuffer(gl.RENDERBUFFER, null);
          if (
            buffers.length !== 2 ||
            gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE
          ) {
            gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
            gl.deleteFramebuffer(multi);
            multi = null;
            release();
          }
        }
        resolving = buffers.length === 2;
      }
      gl.clearColor(0.056, 0.018, 0.079, 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    },
    end() {
      if (resolving) {
        gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, fb);
        gl.blitFramebuffer(
          0,
          0,
          w,
          h,
          0,
          0,
          w,
          h,
          gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT,
          gl.NEAREST,
        );
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      if (mips) {
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, color);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.generateMipmap(gl.TEXTURE_2D);
      }
    },
  };
}

// The mirror is sampled only by the top of the bar. Cull its second
// cast pass when the worktop is outside a close shot's frustum.
function seesRail({ eye, view }: Shot) {
  if (eye[2] <= barTop + 0.003) return false;
  for (const sign of [-1, 1])
    for (const axis of [0, 1]) {
      // Test the furthest corner of the 9 m rail against w ± x and w ± y.
      const row = (i: number) => view[4 * i + 3]! + sign * view[4 * i + axis]!;
      const x = row(0),
        y = row(1);
      if (
        row(3) + row(2) * barTop + 0.15 * x + 4.51 * Math.abs(x) + 0.652 * y + 0.414 * Math.abs(y) <
        0
      )
        return false;
    }
  return true;
}

// Reflect the actual cast across the polished rail. Replace the near plane
// with the worktop, so no leg or counter fascia appears in the silver.
function reflected(shot: Shot): Shot {
  const view = shot.view.slice();
  for (let i = 0; i < 4; i++) {
    view[12 + i]! += view[8 + i]! * 2 * barTop;
    view[8 + i]! *= -1;
  }
  for (let i = 0; i < 4; i++)
    view[i * 4 + 2] = [0, 0, 0.74, -0.74 * (barTop + 0.001)][i]! - view[i * 4 + 3]!;
  return { ...shot, close: false, view, eye: [shot.eye[0], shot.eye[1], 2 * barTop - shot.eye[2]] };
}

export async function openClub(gl: GL, game: BarFight, closeUp?: CloseUp) {
  const cast = company(game);
  const set = program(gl, vertex, fragment),
    post = program(gl, cover, grade),
    dust = program(gl, dustVertex, dustFragment);
  const reflection = target(gl, false),
    frame = target(gl, true),
    props = scenery(gl);
  const [art, paint] = await Promise.all([images(gl), castModels(gl, cast, closeUp)]);
  return (m: Moment, lean = false) => {
    const width = gl.drawingBufferWidth,
      height = gl.drawingBufferHeight;
    if (!width || !height || gl.isContextLost()) return;
    const scene = tableau(cast, m);
    const shot = film(scene, m, width / height);
    closeUp?.perform(scene.you.sitter, m, sub(scene.krail.eye, scene.you.eye));
    const feet = Object.values(scene).flatMap(({ sitter, world, id }) =>
      [sitter.bones.footL, sitter.bones.footR].flatMap((boot) =>
        sole.flatMap((p) => (id === "pin" && m.alone ? [50, 50, 0] : world(at(boot, p)))),
      ),
    );
    gl.enable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    const draw = (lens: Shot, flipped: boolean) => {
      set.use();
      gl.uniformMatrix4fv(set.u("view"), false, lens.view);
      gl.uniformMatrix4fv(set.u("head"), false, socket(scene));
      gl.uniform1f(set.u("dilation"), aperture(m));
      gl.uniform3fv(set.u("eye"), lens.eye);
      gl.uniform3fv(set.u("hand"), scene.you.wrist);
      gl.uniform3fv(set.u("feet[0]"), feet);
      gl.uniform2f(set.u("pixel"), 1 / width, 1 / height);
      gl.uniform1f(set.u("time"), m.clock);
      art.forEach(([key, tex], i) => set.image(key, tex, i));
      set.image("mirror", flipped ? art[0]![1] : reflection.color, 7);
      props();
      paint(scene, lens, m);
    };
    reflection.begin(Math.max(2, width >> 1), Math.max(2, height >> 1));
    if (seesRail(shot)) draw(reflected(shot), true);
    reflection.end();
    frame.begin(width, height, !lean && shot.close);
    draw(shot, false);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
    gl.depthMask(false);
    dust.use();
    gl.uniformMatrix4fv(dust.u("view"), false, shot.view);
    gl.uniform1f(dust.u("time"), m.clock);
    gl.uniform1f(dust.u("density"), height / 692);
    gl.drawArrays(gl.POINTS, 0, 316);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);
    frame.end();
    post.use();
    post.image("scene", frame.color, 0);
    post.image("z", frame.depth, 1);
    gl.uniform2f(post.u("pixel"), 1 / width, 1 / height);
    gl.uniform1f(post.u("time"), m.clock);
    gl.uniform1f(post.u("focus"), shot.distance);
    gl.uniformMatrix4fv(post.u("head"), false, socket(scene));
    gl.uniform1f(post.u("intensity"), aperture(m));
    gl.uniform1f(post.u("iris"), shot.aperture * 0.018);
    gl.uniformMatrix4fv(post.u("view"), false, shot.view);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
}
