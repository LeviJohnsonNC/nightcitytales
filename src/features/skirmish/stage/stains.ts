/** What a fight leaves on the floor, and the fire, smoke and flashes on the way there: small
 * pictures painted once, so that no edge in any of them is a circle. */
import type Phaser from "phaser";
import { seededRng } from "@/engine";

export const STAINS = "skirmish-stains";
export const CLOUDS = "skirmish-clouds";
export const GLOW = "skirmish-glow";
/** How many of each there are to choose from. */
export const STAIN = {
  splat: 8,
  streak: 6,
  drop: 4,
  pool: 3,
  soot: 2,
  tread: 1,
  slide: 1,
} as const;
export const CLOUD = { smoke: 4, fire: 4 } as const;
/** Something burning, moving: how many different ones, how many pictures round to the first one
 * again, and how many pixels to a side each of them is. */
export const FLAMES = "skirmish-flames";
export const FIRE = { kinds: 2, frames: 16, size: 128 } as const;
/** Pixels to a side of one of them. */
export const CELL = 160;
const COLUMNS = 6;

type Pen = CanvasRenderingContext2D;
type Dice = () => number;
/** A closed outline through these, with no corners in it. */
function round(pen: Pen, points: readonly (readonly [number, number])[]) {
  const mid = (a: readonly [number, number], b: readonly [number, number]) =>
    [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] as const;
  pen.beginPath();
  const start = mid(points.at(-1)!, points[0]!);
  pen.moveTo(...start);
  points.forEach((p, i) => {
    const to = mid(p, points[(i + 1) % points.length]!);
    pen.quadraticCurveTo(p[0], p[1], to[0], to[1]);
  });
  pen.closePath();
}
/** Wet: darkest where it is thinnest and has begun to dry, and a light in it somewhere. */
function wet(pen: Pen, shape: (grow: number) => void, r: number) {
  pen.fillStyle = "#3d050b";
  shape(1);
  pen.fill();
  pen.fillStyle = "#6f0a13";
  shape(0.9);
  pen.fill();
  pen.fillStyle = "#8c0f19";
  shape(0.68);
  pen.fill();
  pen.save();
  shape(0.86);
  pen.clip();
  pen.strokeStyle = "rgba(255,150,140,0.34)";
  pen.lineWidth = Math.max(1, r * 0.07);
  pen.beginPath();
  pen.arc(0, 0, r * 0.52, 3.5, 4.6);
  pen.stroke();
  pen.restore();
}
function blob(roll: Dice, r: number, rough: number, wide = 1) {
  const n = 18;
  const waves = [2, 3, 5].map((k) => ({ k, a: (roll() * rough) / k, p: roll() * 7 }));
  return Array.from({ length: n }, (_, i) => {
    const t = (i / n) * Math.PI * 2;
    const far = r * (1 + waves.reduce((s, w) => s + w.a * 2 * Math.sin(t * w.k + w.p), 0));
    return [Math.cos(t) * far * wide, Math.sin(t) * far] as [number, number];
  });
}
const sized = (points: readonly (readonly [number, number])[], by: number) =>
  points.map(([x, y]) => [x * by, y * by] as const);
function drop(pen: Pen, x: number, y: number, r: number, way: number, long: number) {
  pen.save();
  pen.translate(x, y);
  pen.rotate(way);
  wet(
    pen,
    (grow) => {
      pen.beginPath();
      pen.ellipse(0, 0, r * long * grow, r * grow, 0, 0, 7);
    },
    r,
  );
  pen.restore();
}
/** Straight down, or nearly: a middle, fingers out of it, and what the fingers threw. */
function splat(pen: Pen, roll: Dice) {
  const r = 21 + roll() * 9;
  const fingers = Array.from({ length: 7 + Math.floor(roll() * 6) }, () => ({
    way: roll() * 7,
    far: r * (1.25 + roll() * 1.35),
    wide: 2.4 + roll() * 4,
  }));
  const middle = blob(roll, r, 0.42);
  const shape = (grow: number) => {
    round(pen, sized(middle, grow));
    for (const f of fingers) {
      const [c, s] = [Math.cos(f.way), Math.sin(f.way)];
      const w = f.wide * (grow - 0.35);
      const [tip, base] = [f.far * (0.6 + 0.4 * grow), r * 0.5];
      pen.moveTo(c * base - s * w * 1.9, s * base + c * w * 1.9);
      pen.quadraticCurveTo(c * r * 1.1 - s * w * 0.5, s * r * 1.1 + c * w * 0.5, c * tip, s * tip);
      pen.quadraticCurveTo(
        c * r * 1.1 + s * w * 0.5,
        s * r * 1.1 - c * w * 0.5,
        c * base + s * w * 1.9,
        s * base - c * w * 1.9,
      );
    }
  };
  wet(pen, shape, r);
  for (const f of fingers) {
    drop(pen, Math.cos(f.way) * f.far, Math.sin(f.way) * f.far, f.wide * 0.9, f.way, 1.3);
    if (roll() < 0.7) {
      const far = Math.min(74, f.far * (1.2 + roll() * 0.5));
      drop(pen, Math.cos(f.way) * far, Math.sin(f.way) * far, 1.2 + roll() * 2.4, f.way, 1.5);
    }
  }
}
/** Thrown a long way at a low angle, off to the right: thin where it began, heavy at the end. */
function streak(pen: Pen, roll: Dice) {
  for (let i = 0; i < 4 + roll() * 4; i++) {
    const off = (roll() - 0.5) * 42 * (0.3 + i * 0.12);
    const from = -66 + roll() * 40,
      to = 4 + roll() * 52,
      w = 2 + roll() * (i ? 4 : 8);
    const bend = off * 0.6;
    const shape = (grow: number) => {
      pen.beginPath();
      pen.moveTo(from, bend * 0.3);
      pen.quadraticCurveTo((from + to) / 2, bend - w * 0.4 * grow, to, off - w * grow);
      pen.quadraticCurveTo(to + w * 1.6 * grow, off, to, off + w * grow);
      pen.quadraticCurveTo((from + to) / 2, bend + w * 0.4 * grow, from, bend * 0.3);
    };
    wet(pen, shape, w);
    if (roll() < 0.8) drop(pen, to + 8 + roll() * 14, off, 1.2 + roll() * 2.4, 0, 1.9);
  }
}
function pool(pen: Pen, roll: Dice) {
  const edge = blob(roll, 60, 0.3);
  const shape = (grow: number) => round(pen, sized(edge, grow));
  pen.fillStyle = "#34040a";
  shape(1);
  pen.fill();
  pen.fillStyle = "#5c0810";
  shape(0.96);
  pen.fill();
  const deep = pen.createRadialGradient(6, 6, 6, 0, 0, 66);
  deep.addColorStop(0, "#4a050c");
  deep.addColorStop(0.7, "#6d0b14");
  deep.addColorStop(1, "#7d0f19");
  pen.fillStyle = deep;
  shape(0.92);
  pen.fill();
  // The lamps, lying in it.
  pen.save();
  shape(0.88);
  pen.clip();
  pen.lineCap = "round";
  for (const [at, wide, much] of [
    [0.7, 4, 0.3],
    [0.5, 8, 0.12],
  ] as const) {
    pen.strokeStyle = `rgba(255,176,170,${much})`;
    pen.lineWidth = wide;
    round(pen, sized(edge, at));
    pen.setLineDash([70, 330]);
    pen.lineDashOffset = -215;
    pen.stroke();
  }
  pen.restore();
}
/** Burned onto the floor: black in the middle, and rays out of it. */
function soot(pen: Pen, roll: Dice) {
  const middle = pen.createRadialGradient(0, 0, 0, 0, 0, 62);
  middle.addColorStop(0, "rgba(6,4,5,0.92)");
  middle.addColorStop(0.35, "rgba(10,7,7,0.72)");
  middle.addColorStop(0.7, "rgba(14,10,10,0.3)");
  middle.addColorStop(1, "rgba(14,10,10,0)");
  pen.fillStyle = middle;
  pen.fillRect(-80, -80, 160, 160);
  for (let i = 0; i < 64; i++) {
    const way = roll() * 7,
      from = 12 + roll() * 22,
      to = 40 + roll() ** 2 * 38,
      w = 0.7 + roll() * 3.4;
    pen.save();
    pen.rotate(way);
    const ray = pen.createLinearGradient(from, 0, to, 0);
    ray.addColorStop(0, `rgba(5,3,4,${0.25 + roll() * 0.4})`);
    ray.addColorStop(1, "rgba(5,3,4,0)");
    pen.fillStyle = ray;
    pen.beginPath();
    pen.moveTo(from, -w * 0.3);
    pen.lineTo(to, -w);
    pen.lineTo(to, w);
    pen.lineTo(from, w * 0.3);
    pen.fill();
    pen.restore();
  }
}

/** Two spare cells on the existing floor sheet. +x points along
 * the path. The heel, split sole and light on the rim stay distinct. */
function tread(pen: Pen) {
  for (let j = 0; j < 10; j++) {
    if (j === 3) continue;
    const x = j * 13 - 61;
    const wide = [20, 25, 25, 0, 20, 26, 28, 28, 24, 17][j]!;
    for (const s of [-1, 1]) {
      pen.beginPath();
      pen.moveTo(x - 1, 2 * s);
      pen.lineTo(x + 7, 2 * s);
      pen.lineTo(x + 12, wide * s);
      pen.lineTo(x + 1, wide * s);
      pen.closePath();
      pen.fillStyle = "#0b1625de";
      pen.fill();
      pen.fillStyle = "#b8d7e5cb";
      pen.fillRect(x + 1, wide * s, 9, 2 * s);
    }
  }
}
function slide(pen: Pen) {
  for (let i = 0; i < 18; i++) {
    const x = 7 * Math.sin(i * 13);
    const y = (i % 2 ? 1 : -1) * (6 + 2 * i);
    const ink = pen.createLinearGradient(-66 + x, 0, 65, 0);
    ink.addColorStop(0, "#12132500");
    ink.addColorStop(0.375, "#11111ac9");
    ink.addColorStop(0.876, i % 4 === 0 ? "#dbcdc3b0" : "#14131db9");
    ink.addColorStop(1, "#19182300");
    pen.fillStyle = ink;
    pen.fillRect(-70 + x, y, 136, 2.5 + (i % 3));
  }
}
/** Lumps inside lumps: how thick smoke is at a spot. */
function noise(roll: Dice) {
  const grid = Float32Array.from({ length: 1024 }, roll);
  const at = (x: number, y: number) => {
    const [i, j] = [Math.floor(x), Math.floor(y)];
    const [u, v] = [x - i, y - j].map((t) => t * t * (3 - 2 * t)) as [number, number];
    const g = (a: number, b: number) => grid[(((b & 31) << 5) + (a & 31)) & 1023]!;
    return (
      (g(i, j) * (1 - u) + g(i + 1, j) * u) * (1 - v) +
      (g(i, j + 1) * (1 - u) + g(i + 1, j + 1) * u) * v
    );
  };
  return (x: number, y: number) =>
    at(x, y) * 0.5 +
    at(x * 2.1, y * 2.1) * 0.27 +
    at(x * 4.3, y * 4.3) * 0.15 +
    at(x * 9, y * 9) * 0.08;
}
/** Smoke as a shape to be tinted. Fire is the same with more holes in it. */
function cloud(roll: Dice, holes: boolean) {
  const thick = noise(roll);
  const [ox, oy] = [roll() * 20, roll() * 20];
  const made = new ImageData(CELL, CELL);
  for (let y = 0; y < CELL; y++)
    for (let x = 0; x < CELL; x++) {
      const [dx, dy] = [(x / CELL - 0.5) * 2, (y / CELL - 0.5) * 2];
      const n = thick(ox + x / 26, oy + y / 26);
      const edge = 1 - Math.hypot(dx, dy) * (holes ? 1.12 : 1.04);
      const a = holes ? edge * 1.5 + (n - 0.56) * 3 : edge * 1.7 + (n - 0.5) * 1.9;
      const lit = 0.72 + (n - 0.5) * 1.1 - dy * 0.16;
      const i = (y * CELL + x) * 4;
      const c = Math.max(0, Math.min(255, lit * 255));
      made.data[i] = made.data[i + 1] = made.data[i + 2] = c;
      made.data[i + 3] = Math.max(0, Math.min(1, a)) * Math.min(1, edge * 5) * 255;
    }
  return made;
}

/** What fire is made of, from the outside in: how hot, and what color that is. */
const HEAT = [
  [0, 0x3a0d08],
  [0.1, 0x8e1e0a],
  [0.26, 0xe64a10],
  [0.46, 0xff8d20],
  [0.7, 0xffcf58],
  [0.95, 0xfff6d6],
] as const;
/** Fire all the way round to where it began: it climbs by as much as it takes to be back where
 * it was, and its tips come and go in the same time. */
function fire(grid: readonly number[], n: number) {
  const { frames, size } = FIRE;
  const made = new ImageData(size, size);
  /** Lumps that are the same again every `round` rows. */
  const lump = (x: number, y: number, round: number) => {
    const [i, j] = [Math.floor(x), Math.floor(y)];
    const [a, b] = [x - i, y - j];
    const [u, v] = [a * a * (3 - 2 * a), b * b * (3 - 2 * b)];
    const g = (c: number, r: number) =>
      grid[((((r % round) + round) % round) * 16 + (c & 15) + round * 16) & 511]!;
    const low = g(i, j) * (1 - u) + g(i + 1, j) * u;
    const high = g(i, j + 1) * (1 - u) + g(i + 1, j + 1) * u;
    return low * (1 - v) + high * v;
  };
  const gone = n / frames;
  for (let y = 0; y < size; y++) {
    const up = 1 - (y + 0.5) / size;
    const climbed = up * 2.4 - gone * 4;
    const bend = (lump(3.5, climbed, 4) - 0.5) * 1.1 * up;
    for (let x = 0; x < size; x++) {
      const across = ((x + 0.5) / size - 0.5) * 2;
      const at = across + bend + (lump(across * 1.7 + 11, climbed, 4) - 0.5) * 0.5 * up;
      // How high it reaches just there: low at the sides, with a tip or two in the middle.
      const top = (1 - 1.5 * at * at) * (0.12 + 1.15 * lump(at * 2.3 + 6, gone * 4, 4));
      if (top < up - 0.35) continue;
      const rough = lump(across * 4 + 9, climbed * 2, 8);
      const hot = (top - up) * 1.5 + (rough - 0.5) * (0.35 + up * 0.7) - Math.abs(at) * 0.16;
      if (hot <= 0) continue;
      const last = hot >= HEAT.at(-1)![0];
      const k = last ? HEAT.length - 1 : HEAT.findIndex(([from]) => from > hot) - 1;
      const [low, high] = [HEAT[k]!, HEAT[k + 1] ?? HEAT[k]!];
      const t = last ? 0 : (hot - low[0]) / (high[0] - low[0]);
      const i = (y * size + x) * 4;
      for (const [c, s] of [16, 8, 0].entries())
        made.data[i + c] = ((low[1] >> s) & 255) * (1 - t) + ((high[1] >> s) & 255) * t;
      // Round underneath, and gone before the edge of the picture.
      made.data[i + 3] =
        250 * Math.min(1, hot * 6) * Math.max(0, Math.min(1, (up - 0.16 * at * at) * 11));
    }
  }
  return made;
}

/** Smooth however small it is drawn: these are seen from right across a room. */
function finish(scene: Phaser.Scene, made: Phaser.Textures.CanvasTexture) {
  made.refresh();
  const { gl } = scene.game.renderer as Phaser.Renderer.WebGL.WebGLRenderer;
  const t = made.source[0]!.glTexture;
  if (!t || !gl) return;
  const smooth = gl.LINEAR_MIPMAP_LINEAR;
  t.update(
    made.canvas,
    made.width,
    made.height,
    t.flipY,
    t.wrapS,
    t.wrapT,
    smooth,
    t.magFilter,
    t.format,
  );
}

/** Paint all of it, the first time anybody needs it. */
export function paintStains(scene: Phaser.Scene) {
  const { textures } = scene;
  const roll = seededRng(77);
  if (!textures.exists(GLOW)) {
    const made = textures.createCanvas(GLOW, 256, 256)!;
    const light = made.context.createRadialGradient(128, 128, 0, 128, 128, 128);
    light.addColorStop(0, "rgba(255,255,255,1)");
    light.addColorStop(0.22, "rgba(255,255,255,0.52)");
    light.addColorStop(0.55, "rgba(255,255,255,0.13)");
    light.addColorStop(1, "rgba(255,255,255,0)");
    made.context.fillStyle = light;
    made.context.fillRect(0, 0, 256, 256);
    finish(scene, made);
  }
  if (!textures.exists(STAINS)) {
    const all = Object.entries(STAIN).flatMap(([name, n]) =>
      Array.from({ length: n }, (_, i) => [name, i] as const),
    );
    const made = textures.createCanvas(STAINS, 1024, 1024)!;
    all.forEach(([name, i], n) => {
      const [x, y] = [(n % COLUMNS) * CELL, Math.floor(n / COLUMNS) * CELL];
      const pen = made.context;
      pen.save();
      pen.beginPath();
      pen.rect(x, y, CELL, CELL);
      pen.clip();
      pen.translate(x + CELL / 2, y + CELL / 2);
      if (name === "splat") splat(pen, roll);
      else if (name === "streak") streak(pen, roll);
      else if (name === "pool") pool(pen, roll);
      else if (name === "soot") soot(pen, roll);
      else if (name === "tread") tread(pen);
      else if (name === "slide") slide(pen);
      else drop(pen, 0, 0, 40 + roll() * 16, 0, 1.15 + roll() * 0.3);
      pen.restore();
      made.add(`${name}${i}`, 0, x, y, CELL, CELL);
    });
    finish(scene, made);
  }
  if (!textures.exists(FLAMES)) {
    const made = textures.createCanvas(FLAMES, 1024, 512)!;
    const { size } = FIRE;
    for (let kind = 0; kind < FIRE.kinds; kind++) {
      const dice = seededRng(400 + kind);
      const grid = Array.from({ length: 512 }, dice);
      for (let n = 0; n < FIRE.frames; n++) {
        const [x, y] = [(n % 8) * size, (kind * 2 + (n >> 3)) * size];
        made.context.putImageData(fire(grid, n), x, y);
        made.add(`${kind}/${n}`, 0, x, y, size, size);
      }
    }
    finish(scene, made);
  }
  if (!textures.exists(CLOUDS)) {
    const made = textures.createCanvas(CLOUDS, 1024, 512)!;
    for (const [row, name] of (["smoke", "fire"] as const).entries())
      for (let i = 0; i < CLOUD[name]; i++) {
        made.context.putImageData(cloud(roll, name === "fire"), i * CELL, row * CELL);
        made.add(`${name}${i}`, 0, i * CELL, row * CELL, CELL, CELL);
      }
    finish(scene, made);
  }
}
