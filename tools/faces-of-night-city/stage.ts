/**
 * Offline, orthographic artwork coordinates in a perspective camera.
 * One unit is 1/512 of the frame width. Skin and clothing have independent
 * joints. Geometry comes from the sitting, never from a player or campaign.
 * Only the encoded take ships to a browser.
 */
import sharp from "sharp";

export const clamp = (n: number) => Math.max(0, Math.min(1, n));
export const ease = (a: number, b: number, t: number) => {
  const u = clamp((t - a) / (b - a));
  return u * u * (3 - 2 * u);
};
export const arc = (u: number) => Math.sqrt(Math.max(0, 1 - u * u));
export const sq = (x: number) => x * x;
export const bell = (x: number, width: number) => Math.exp(-sq(x / width));
export const spot = (x: number, y: number, cx: number, cy: number, w: number, h: number) =>
  Math.exp(-sq((x - cx) / w) - sq((y - cy) / h));
export type Vec = [number, number, number];
export type Light = [number, number, number];
export type Joint = (p: Vec, weight?: number) => Vec;
export const add = (a: Vec, b: Vec, k = 1): Vec => [
  a[0] + b[0] * k,
  a[1] + b[1] * k,
  a[2] + b[2] * k,
];
export const mix = (a: Vec, b: Vec, k: number): Vec => [
  a[0] + (b[0] - a[0]) * k,
  a[1] + (b[1] - a[1]) * k,
  a[2] + (b[2] - a[2]) * k,
];
const focal = 930;
const world = ([x, y, z]: Vec): Vec => [
  (x - 256) * (1 - z / focal),
  (y - 171) * (1 - z / focal),
  z,
];
const project = ([x, y, z]: Vec): Vec => [256 + x / (1 - z / focal), 171 + y / (1 - z / focal), z];

/** Rotate in camera space around a joint specified in the original pose. */
export function joint(centre: Vec, [pitch, yaw, roll]: Vec, shift: Vec = [0, 0, 0]): Joint {
  const [ox, oy, oz] = world(centre);
  const radians = Math.PI / 180;
  const [a, b, c] = [pitch * radians, yaw * radians, roll * radians];
  const [sa, sb, sc, ca, cb, cc] = [
    Math.sin(a),
    Math.sin(b),
    Math.sin(c),
    Math.cos(a),
    Math.cos(b),
    Math.cos(c),
  ];
  return (p, k = 1) => {
    if (k <= 0) return p;
    const [x, y, z] = world(p);
    const qx = x - ox,
      qy = (y - oy) * ca - (z - oz) * sa,
      qz = (y - oy) * sa + (z - oz) * ca;
    const rx = qx * cb + qz * sb,
      rz = qz * cb - qx * sb;
    const posed = project([
      ox + rx * cc - qy * sc + shift[0],
      oy + rx * sc + qy * cc + shift[1],
      oz + rz + shift[2],
    ]);
    return k >= 1 ? posed : mix(p, posed, k);
  };
}

export type Pose = {
  move?: (p: Vec) => Vec;
  /** Diffuse/specular contributions in the painter's palette, in texture space. */
  light?: (p: Vec, now: Vec) => Light;
  detail?: (texture: Buffer, width: number) => void;
};
export type Surface = {
  name: string;
  /** Occlusion contour, in reference coordinates. */
  path?: string;
  depth: (x: number, y: number) => number;
  step?: number;
  rig: (seconds: number) => Pose;
  /** How far past the opposing outline to sample for an underpainting,
   * in source pixels. Useful when paint glints extend past a hard contour. */
  clearance?: number;
  /** Restore continuing fabric or set details under a moving contour.
   * Run once per sitting, after the general edge fill. */
  underpaint?: (pixels: Buffer, original: Buffer, width: number) => void;
  /** A separately painted clean plate, if available. */
  plate?: string;
  /** Blend a matching clean plate only where the limb can uncover it. */
  reveal?: (x: number, y: number) => number;
  /** Defocus beyond the focal plane, e.g. behind a street foreground. */
  focus?: (x: number, y: number) => number;
  /** Edge coverage of flyaways in the hair silhouette. */
  fringe?: (x: number, y: number) => number;
  /** Small hard-surface props with their own geometry, parameterised by
   * length and angle. The parameterisation can also wind a strip of peel. */
  prop?: {
    columns: number;
    rows: number;
    frame: (time: number) => (u: number, v: number) => [Vec, Light, opacity?: number];
  };
};
export type Take = {
  source: string;
  seconds: number;
  surfaces: Surface[];
};

type Vertex = {
  /** Negative on painted vertices, whose coverage comes from the texture. */
  opacity: number;
  p: Vec;
  x: number;
  y: number;
  z: number;
  light: Light;
  u: number;
  v: number;
};
type Texture = { pixels: Buffer; mask: Buffer; width: number; height: number };
type Layer = { surface: Surface; texture: Texture; vertices: Vertex[]; triangles: number[] };
const dark: Light = [0, 0, 0];

async function contour(path: string | undefined, width: number, height: number) {
  if (!path) return Buffer.alloc(width * height, 255);
  const svg = `<svg width="${width}" height="${height}" viewBox="0 0 512 ${(height * 512) / width}" xmlns="http://www.w3.org/2000/svg"><path fill="white" d="${path}"/></svg>`;
  return sharp(Buffer.from(svg)).extractChannel(3).raw().toBuffer();
}

/** Grow edge texels into the invisible seam allowance under each overlapping
 * part. A moving wrist uncovers cloth, not another wrist. For larger reveals
 * the surface carries its own clean plate. */
function seam(texture: Buffer, front: Buffer, mask: Buffer, width: number, height: number) {
  const n = front.length,
    used = new Uint8Array(n);
  let edge: number[] = [];
  for (let i = width + 1; i < n - width - 1; i++) {
    if (front[i] > 12 && mask[i]) {
      used[i] = 1;
      if (
        front[i - 1] <= 12 ||
        front[i + 1] <= 12 ||
        front[i - width] <= 12 ||
        front[i + width] <= 12
      )
        edge.push(i);
    }
  }
  const near = [-width, -1, 1, width];
  for (let d = 0; d < 52 && edge.length; d++) {
    for (const i of edge) {
      let count = 0,
        r = 0,
        g = 0,
        b = 0;
      for (const offset of near) {
        const j = i + offset;
        if (used[j] || !mask[j]) continue;
        count++;
        r += texture[j * 3];
        g += texture[j * 3 + 1];
        b += texture[j * 3 + 2];
      }
      if (!count) continue;
      texture[i * 3] = r / count;
      texture[i * 3 + 1] = g / count;
      texture[i * 3 + 2] = b / count;
    }
    const next: number[] = [];
    for (const i of edge) {
      used[i] = 0;
      for (const offset of near) {
        const j = i + offset;
        if (used[j] === 1) {
          used[j] = 2;
          next.push(j);
        }
      }
    }
    edge = next;
  }
}

function mesh(surface: Surface, texture: Texture): Layer {
  const { width, height, mask } = texture;
  const stride = Math.round((surface.step ?? 2.5) * 2);
  const vertices: Vertex[] = [],
    triangles: number[] = [];
  if (surface.prop) {
    const { columns, rows } = surface.prop;
    for (let i = 0; i <= rows; i++)
      for (let j = 0; j <= columns; j++) {
        const k = vertices.length;
        vertices.push({
          p: [j / columns, i / rows, 0],
          x: 0,
          y: 0,
          z: 0,
          u: 1,
          v: 1,
          light: dark,
          opacity: -1,
        });
        if (i && j) {
          const a = k - columns - 2;
          // Two-sided surfaces, with the same winding test as the other geometry.
          triangles.push(a, a + 1, k - 1, k - 1, a + 1, k, a, k - 1, a + 1, k - 1, k, a + 1);
        }
      }
    return { surface, texture, vertices, triangles };
  }
  const columns = Math.ceil(width / stride) + 1;
  const index = new Map<number, number>();
  function vertex(x: number, y: number) {
    const key = y * columns + x;
    const present = index.get(key);
    if (present !== undefined) return present;
    const u = x * stride,
      v = y * stride;
    const p: Vec = [u / 2, v / 2, surface.depth(u / 2, v / 2)];
    index.set(key, vertices.length);
    return vertices.push({ p, x: u, y: v, z: p[2], u, v, light: dark, opacity: -1 }) - 1;
  }
  for (let y = 0; y * stride < height; y++)
    for (let x = 0; x * stride < width; x++) {
      let covered = false;
      for (let i = y * stride - 1; i <= (y + 1) * stride + 1 && !covered; i++)
        for (let j = x * stride - 1; j <= (x + 1) * stride + 1; j++) {
          if (mask[i * width + j]) {
            covered = true;
            break;
          }
        }
      if (!covered) continue;
      const a = vertex(x, y),
        b = vertex(x + 1, y),
        c = vertex(x, y + 1),
        d = vertex(x + 1, y + 1);
      triangles.push(a, b, c, b, d, c);
    }
  return { surface, texture, vertices, triangles };
}

/** Forward rasterization with a depth test. Pixel centres and texture
 * centres coincide in the neutral pose, including the tiny eye highlights. */
function draw(frame: Buffer, depth: Float32Array, layer: Layer, t: number, sub: number) {
  const { vertices, triangles, texture, surface } = layer;
  const { width: w, height: h, mask } = texture;
  const W = w * sub,
    H = h * sub;
  const { move, light, detail } = surface.rig(t);
  const pixels = detail ? Buffer.from(texture.pixels) : texture.pixels;
  detail?.(pixels, w);
  const prop = surface.prop?.frame(t);
  for (const v of vertices) {
    const model = prop?.(v.p[0], v.p[1]);
    const q = model ? model[0] : move ? move(v.p) : v.p;
    v.x = q[0] * 2 * sub - 0.5;
    v.y = q[1] * 2 * sub - 0.5;
    v.z = q[2];
    if (model) v.opacity = model[2] ?? -1;
    v.light = model ? model[1] : light ? light(v.p, q) : dark;
  }
  for (let i = 0; i < triangles.length; i += 3) {
    const a = vertices[triangles[i]],
      b = vertices[triangles[i + 1]],
      c = vertices[triangles[i + 2]];
    const x1 = b.x - a.x,
      x2 = c.x - a.x,
      y1 = b.y - a.y,
      y2 = c.y - a.y;
    const det = x1 * y2 - x2 * y1;
    if (det <= 1e-6) continue;
    const left = Math.max(0, Math.ceil(Math.min(a.x, b.x, c.x))),
      right = Math.min(W - 1, Math.floor(Math.max(a.x, b.x, c.x)));
    const top = Math.max(0, Math.ceil(Math.min(a.y, b.y, c.y))),
      bottom = Math.min(H - 1, Math.floor(Math.max(a.y, b.y, c.y)));
    for (let y = top; y <= bottom; y++)
      for (let x = left; x <= right; x++) {
        const kb = ((x - a.x) * y2 - (y - a.y) * x2) / det;
        const kc = ((y - a.y) * x1 - (x - a.x) * y1) / det;
        const ka = 1 - kb - kc;
        if (ka < -1e-7 || kb < -1e-7 || kc < -1e-7) continue;
        const at = y * W + x,
          z = a.z * ka + b.z * kb + c.z * kc;
        if (depth[at] >= z - 1e-4) continue;
        const u = Math.max(0, Math.min(w - 1.001, a.u * ka + b.u * kb + c.u * kc - 0.5));
        const v = Math.max(0, Math.min(h - 1.001, a.v * ka + b.v * kb + c.v * kc - 0.5));
        const j = (v | 0) * w + (u | 0);
        const du = u - (u | 0),
          dv = v - (v | 0);
        const s = (1 - du) * (1 - dv),
          r = du * (1 - dv),
          p = (1 - du) * dv,
          q = du * dv;
        const alpha =
          a.opacity < 0
            ? (s * mask[j] + r * mask[j + 1] + p * mask[j + w] + q * mask[j + w + 1]) / 255
            : ka * a.opacity + kb * b.opacity + kc * c.opacity;
        if (alpha < 0.005) continue;
        depth[at] = z;
        for (let ch = 0; ch < 3; ch++) {
          const k = j * 3 + ch;
          const albedo =
            pixels[k] * s + pixels[k + 3] * r + pixels[k + w * 3] * p + pixels[k + w * 3 + 3] * q;
          const energy = ka * a.light[ch] + kb * b.light[ch] + kc * c.light[ch];
          const rgb = prop
            ? energy
            : albedo + energy * (energy > 0 ? 0.22 + albedo / 165 : albedo / 120);
          const out = at * 3 + ch;
          frame[out] = Math.min(255, Math.max(0, frame[out] * (1 - alpha) + rgb * alpha + 0.5));
        }
      }
  }
}
export async function stage({ source, surfaces }: Take, sub = 1) {
  const width = 1024;
  const original = await sharp(source).metadata();
  const height = Math.round((width * original.height!) / original.width! / 2) * 2;
  const load = (f: string) =>
    sharp(f).removeAlpha().resize(width, height, { fit: "fill" }).raw().toBuffer();
  const base = await load(source);
  const masks = await Promise.all(surfaces.map((s) => contour(s.path, width, height)));
  for (const [i, surface] of surfaces.entries()) {
    if (!surface.fringe) continue;
    const mask = masks[i];
    const feather = await sharp(mask, { raw: { width, height, channels: 1 } })
      .blur(6)
      .greyscale()
      .raw()
      .toBuffer();
    for (let n = 0; n < mask.length; n++) {
      const k = surface.fringe((n % width) / 2, ((n / width) | 0) / 2);
      if (!k) continue;
      const edge = feather[n] / 255;
      const rim = ease(
        54,
        171,
        base[3 * n] * 0.42 + base[3 * n + 1] * 0.52 + base[3 * n + 2] * 0.06,
      );
      const coverage = Math.max(ease(0.09, 0.85, edge), ease(0.008, 0.42, edge) * rim);
      mask[n] = mask[n] * (1 - k) + 255 * k * coverage;
    }
  }
  const layers: Layer[] = [];
  for (const [i, surface] of surfaces.entries()) {
    const pixels = surface.prop
      ? base
      : surface.plate
        ? await load(surface.plate)
        : Buffer.from(base);
    if (surface.focus) {
      const bokeh = await sharp(pixels, { raw: { width, height, channels: 3 } })
        .blur(1.84)
        .raw()
        .toBuffer();
      for (let n = 0; n < width * height; n++) {
        const k = clamp(surface.focus((n % width) / 2, ((n / width) | 0) / 2));
        for (let ch = 0; ch < 3; ch++) {
          const m = n * 3 + ch;
          pixels[m] = pixels[m] * (1 - k) + bokeh[m] * k;
        }
      }
    }
    if (surface.reveal) {
      for (let n = 0; n < width * height; n++) {
        const k = surface.reveal((n % width) / 2, ((n / width) | 0) / 2);
        for (let ch = 0; ch < 3; ch++) {
          const m = n * 3 + ch;
          pixels[m] = base[m] * (1 - k) + pixels[m] * k;
        }
      }
    }
    if (!surface.plate && !surface.prop && i + 1 < surfaces.length) {
      const front = Buffer.alloc(width * height);
      for (const [n, m] of masks.entries())
        if (n > i && !surfaces[n].prop)
          for (let k = 0; k < front.length; k++) front[k] = Math.max(front[k], m[k]);
      if (surface.clearance) {
        // The very next texel can still be skin or a highlight on chrome.
        // Sample the material past that edge, then diffuse the fill inside
        // the cut. The visible paint around the joint must remain untouched.
        const raw = { width, height, channels: 1 as const };
        // Sharp treats black as foreground. Erode black to grow our white cut.
        const outer = await sharp(front, { raw })
          .erode(surface.clearance)
          .greyscale()
          .raw()
          .toBuffer();
        const fill = Buffer.from(pixels);
        seam(fill, outer, masks[i], width, height);
        const diffuse = await sharp(fill, { raw: { width, height, channels: 3 } })
          .blur(2.1)
          .raw()
          .toBuffer();
        for (let j = 0; j < front.length; j++) {
          if (!front[j]) continue;
          const weight = front[j] / 255;
          for (let c = 3 * j; c < 3 * j + 3; c++)
            pixels[c] = pixels[c] * (1 - weight) + diffuse[c] * weight;
        }
      } else seam(pixels, front, masks[i], width, height);
    }
    surface.underpaint?.(pixels, base, width);
    layers.push(mesh(surface, { width, height, pixels, mask: masks[i] }));
  }
  const frame = Buffer.alloc(width * height * 3 * sub * sub);
  const depth = new Float32Array(width * height * sub * sub);
  return {
    width: width * sub,
    height: height * sub,
    frame(t: number) {
      frame.fill(0);
      depth.fill(-Infinity);
      for (const layer of layers) draw(frame, depth, layer, t, sub);
      return frame;
    },
  };
}
