/** The three sheets decode separately. The usual yard painters stand in for any that fail. */
import { seededRng, type Arena, type Point } from "@/engine";
import { rainWetness } from "./afterRain";
import { fixtureLamp } from "./cityFixtures";
import { painter, type Project } from "./composedPainter";
export type DockArt = Partial<Record<"freight" | "asphalt" | "water", HTMLImageElement>>;
type Pen = CanvasRenderingContext2D;

/** Metres along and UP. Adjacent pieces cut the same image into exact thirds. */
export function freightFace(
  ctx: Pen,
  image: HTMLImageElement,
  orange: boolean,
  x: number,
  z: number,
  w: number,
  h: number,
  third?: number,
) {
  const width = image.naturalWidth / (third === undefined ? 1 : 3);
  const height = image.naturalHeight / 2;
  ctx.save();
  ctx.translate(x, z + h);
  ctx.scale(1, -1);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(image, (third ?? 0) * width, orange ? 0 : height, width, height, 0, 0, w, h);
  ctx.restore();
}

/** The foreground quay runs outside the last legal row on both sides. Paint
 * water in screen space so reflected lights run down the picture. */
export function dockEdge(ctx: Pen, arena: Arena, project: Project, water: HTMLImageElement) {
  const { width, height } = arena.extent;
  const { poly } = painter(ctx, project);
  const edge = width + 0.75;
  const foot = -0.75;
  const at = (x: number, y: number) => project({ x, y });
  const a = at(-20, foot),
    b = at(edge, foot),
    c = at(edge, height + 24);
  const ppm = Math.hypot(at(1, 0).x - at(0, 0).x, at(1, 0).y - at(0, 0).y);
  ctx.save();
  poly([a, b, c, at(54, 48), at(54, -22), at(-20, -22)], null);
  ctx.clip();
  // The base ground is tinted by the night pass.
  ctx.fillStyle = "#12304a";
  ctx.fill();
  ctx.globalCompositeOperation = "screen";
  const side = ppm * 21;
  for (let x = -2; x < 3; x++)
    for (let y = -2; y < 2; y++) {
      ctx.save();
      ctx.translate(b.x + (x - 0.4) * side, b.y + (y - 0.65) * side);
      ctx.scale(x % 2 ? -1 : 1, y % 2 ? -1 : 1);
      ctx.drawImage(water, x % 2 ? -side : 0, y % 2 ? -side : 0, side + 1, side + 1);
      ctx.restore();
    }
  ctx.restore();
  for (const [p, q] of [
    [a, b],
    [b, c],
  ] as const) {
    const below = (p: Point) => ({ x: p.x, y: p.y + ppm * 0.55 });
    poly([p, q, below(q), below(p)], "#111c26");
    ctx.save();
    const span = Math.hypot(q.x - p.x, q.y - p.y);
    ctx.transform((q.x - p.x) / span, (q.y - p.y) / span, 0, 1, p.x, p.y);
    ctx.fillStyle = "#050f1a";
    ctx.fillRect(0, -ppm * 0.21, span, ppm * 0.42);
    for (let x = 0; x < span - ppm * 0.55; x += ppm * 0.92) {
      ctx.fillStyle = "#eca734";
      ctx.beginPath();
      ctx.moveTo(x, -ppm * 0.2);
      ctx.lineTo(x + ppm * 0.43, -ppm * 0.2);
      ctx.lineTo(x + ppm * 0.55, ppm * 0.18);
      ctx.lineTo(x + ppm * 0.12, ppm * 0.18);
      ctx.fill();
    }
    ctx.restore();
  }
}

/** Drop broken returns directly below the four actual lamps. Tiny transverse
 * ripples sample the yard's wetness field once when the floor is baked. */
export function dockPuddles(ctx: Pen, arena: Arena, project: Project, ppm: number) {
  const random = seededRng(318);
  const { width, height } = arena.extent,
    env = arena.environment!;
  const { poly, corners } = painter(ctx, project);
  ctx.save();
  poly(corners({ x: 0, y: 0, width, height }), null);
  ctx.clip();
  ctx.globalCompositeOperation = "lighter";
  for (const d of env.dressing) {
    if (d.kind !== "lamp") continue;
    const lamp = fixtureLamp(env, d.position);
    const gold = "#ffa13c";
    for (let i = 0; i < 650; i++) {
      const v = random() * 6 - 0.4;
      const u = (random() + random() - 1) * 1.25;
      const p = { x: lamp.at.x + v + u, y: lamp.at.y - v + u };
      const wet = rainWetness(p.x, p.y);
      if (wet < 0.12) continue;
      const s = project(p);
      const power = wet * (1 - Math.abs(u) / 1.25) ** 2 * Math.min(1, (6 - v) / 3);
      const w = ppm * (0.06 + random() * 0.47);
      ctx.globalAlpha = power * (0.2 + random() * 0.62);
      ctx.fillStyle = i % 7 ? gold : "#fff1b0";
      ctx.fillRect(s.x - w / 2, s.y, w, ppm * (0.012 + random() * 0.055));
    }
  }
  ctx.restore();
}
