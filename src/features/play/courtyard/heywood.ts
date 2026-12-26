/** The three sheets decode separately. The usual yard painters stand in for any that fail. */
import { seededRng, type Arena, type Point } from "@/engine";
import { rainWetness } from "./afterRain";
import { fixtureLamp } from "./cityFixtures";
import { painter, type Project } from "./composedPainter";
export type DockArt = Partial<Record<"freight" | "asphalt" | "water", HTMLImageElement>>;
type Pen = CanvasRenderingContext2D;

/** The marker lamps are mounted outside the last playable row. The
 * short broken lines in the water are centred below those same fittings. */
export function quayLights({ width, height }: Arena["extent"]) {
  const rows = [];
  for (let i = 1; i < width; i += 5.5) rows.push({ x: width - i, y: -0.75, red: i > width * 0.65 });
  for (let j = 2.25; j < height; j += 5.5)
    rows.push({ x: width + 0.75, y: j, red: j < height * 0.55 });
  return rows;
}
export function scuppers({ width, height }: Arena["extent"]) {
  return [
    { x: width * 0.24, y: -0.79 },
    { x: width + 0.8, y: height * 0.66 },
    { x: width * 0.79, y: -0.79 },
  ];
}
/** Mooring hardware sits beyond the last walkable metre. The rubber
 * bumpers hang below the edge in pairs. Never draw cover on the water. */
function moorings(c: Pen, arena: Arena, project: Project, ppm: number) {
  const rubber = "#101727";
  for (const m of quayLights(arena.extent)) {
    const near = m.y < 0;
    const p = project(near ? { ...m, x: m.x - 1.76 } : { ...m, y: m.y + 1.76 });
    const direction = near ? 1 : -1;
    c.save();
    c.translate(p.x, p.y);
    c.scale(ppm, ppm);
    c.fillStyle = "#040b1969";
    c.beginPath();
    c.ellipse(0.12, 1.39, 0.756, 0.254, 0, 0, Math.PI * 2);
    c.fill();
    for (let i = 0; i < 6; i++) {
      c.fillStyle = i % 2 ? "#9ad1e595" : "#08162788";
      c.fillRect(
        Math.sin(i * 3.71) * 0.218 - 0.27,
        1.51 + 0.129 * i,
        0.253 + 0.12 * (i % 4),
        0.047,
      );
    }
    // Upright rubber, skimming the surface.
    c.save();
    c.transform(0.867, 0.5 * direction, 0, 1, 0, 0);
    for (const x of [-0.246, 0.246]) {
      c.strokeStyle = "#c4c8c3";
      c.lineWidth = 0.033;
      c.beginPath();
      c.moveTo(x * 1.3, 0);
      c.lineTo(x, 0.57);
      c.stroke();
    }
    c.strokeStyle = rubber;
    c.lineWidth = 0.275;
    c.beginPath();
    c.arc(0, 0.786, 0.473, 0, Math.PI * 2);
    c.stroke();
    c.strokeStyle = "#a9b6c4d1";
    c.lineWidth = 0.051;
    c.beginPath();
    c.arc(0, 0.745, 0.566, 2.716, 5.528);
    c.stroke();
    c.strokeStyle = "#6b8793";
    c.lineWidth = 0.102;
    for (let j = 0; j < 12; j++) {
      c.beginPath();
      c.arc(0, 0.784, 0.515, j * 0.524, j * 0.524 + 0.043);
      c.stroke();
    }
    c.restore();
    for (const [x, y] of [
      [-0.235, -direction * 0.135],
      [0.235, direction * 0.135],
    ] as const) {
      c.fillStyle = "#16202b";
      c.fillRect(x - 0.143, y - 0.245, 0.286, 0.29);
      for (const d of [0, -0.218]) {
        c.fillStyle = d ? "#ecad41" : "#654931";
        c.beginPath();
        c.ellipse(x, y + d, 0.174, 0.094, 0, 0, Math.PI * 2);
        c.fill();
      }
      c.fillStyle = rubber;
      c.fillRect(x - 0.134, y - 0.119, 0.268, 0.11);
      c.fillStyle = "#fff0b79e";
      c.fillRect(x - 0.113, y - 0.258, 0.12, 0.036);
    }
    c.restore();
  }
  for (const m of scuppers(arena.extent)) {
    const p = project(m);
    c.save();
    c.translate(p.x, p.y);
    c.transform(0.866 * ppm, (m.y < 0 ? 0.5 : -0.5) * ppm, 0, ppm, 0, 0);
    c.fillStyle = "#555764";
    c.fillRect(-0.433, -0.235, 0.866, 0.517);
    c.fillStyle = rubber;
    c.fillRect(-0.394, -0.198, 0.788, 0.403);
    c.fillStyle = "#9b9493";
    for (let i = 0; i < 6; i++) c.fillRect(-0.36 + i * 0.132, -0.214, 0.052, 0.448);
    c.restore();
  }
}

function dockMarkers(ctx: Pen, arena: Arena, project: Project, ppm: number) {
  const random = seededRng(105);
  ctx.save();
  for (const marker of quayLights(arena.extent)) {
    const p = project(marker);
    const hue = marker.red ? "#ff4129" : "#27ecff";
    const y = p.y + ppm * 0.36;
    ctx.fillStyle = "#080b17";
    ctx.fillRect(p.x - ppm * 0.27, y - ppm * 0.08, ppm * 0.54, ppm * 0.19);
    ctx.globalCompositeOperation = "lighter";
    const glow = ctx.createRadialGradient(p.x, y, 0, p.x, y, ppm);
    glow.addColorStop(0, hue + "e5");
    glow.addColorStop(0.41, hue + "57");
    glow.addColorStop(1, hue + "00");
    ctx.fillStyle = glow;
    ctx.fillRect(p.x - ppm, y - ppm, ppm * 2, ppm * 2);
    ctx.fillStyle = "#edfaff";
    ctx.fillRect(p.x - ppm * 0.21, y - ppm * 0.035, ppm * 0.42, ppm * 0.08);
    for (let j = 0; j < 140; j++) {
      const t = random(),
        dx = (random() + random() - 1) * (0.12 + t * 0.62),
        spread = (0.045 + random() * 0.28) * (1 + t);
      const value = (1 - t) * (1 - t) * (0.32 + random() * 0.68);
      ctx.fillStyle = j % 8 ? hue : "#f2fcff";
      ctx.globalAlpha = value;
      ctx.fillRect(
        p.x + (dx - spread * 0.5) * ppm,
        y + (0.3 + t * 4.3) * ppm,
        spread * ppm,
        (0.012 + random() * 0.045) * ppm,
      );
    }
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

/** Rubber over the old paint, on the service lane. The twin tracks stay
 * faint under the tactical markings and break up at the water's edge. */
function forklift(ctx: Pen, arena: Arena, project: Project) {
  const { width, height } = arena.extent;
  const { poly, corners } = painter(ctx, project);
  ctx.save();
  poly(corners({ x: 0, y: 0, width, height }), null);
  ctx.clip();
  const o = project({ x: 0, y: 0 }),
    a = project({ x: 1, y: 0 }),
    b = project({ x: 0, y: 1 });
  ctx.transform(a.x - o.x, a.y - o.y, b.x - o.x, b.y - o.y, o.x, o.y);
  for (const [x, y, r, from, to] of [
    [width * 0.28, height * 0.62, 5.8, 3.5, 6.05],
    [width * 0.8, height * 0.1, 6.45, 0.52, 2.06],
  ] as const) {
    for (const axle of [r, r + 1.54]) {
      for (let i = 0; i < 5; i++) {
        ctx.beginPath();
        ctx.arc(x, y, axle + i * 0.072, from + 0.074 * i, to - i * 0.048);
        ctx.lineWidth = 0.058;
        ctx.strokeStyle = i % 2 ? "#0e10151e" : "#08090f39";
        ctx.stroke();
      }
      for (let t = from + 0.35; t < to - 0.18; t += 0.032) {
        ctx.save();
        ctx.translate(x + Math.cos(t) * axle, y + Math.sin(t) * axle);
        ctx.rotate(t + 0.14);
        ctx.fillStyle = "#08090f27";
        ctx.fillRect(0, 0, 0.3, 0.072);
        ctx.restore();
      }
    }
  }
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
  const a = at(-7, foot),
    b = at(edge, foot),
    c = at(edge, height + 7);
  const ppm = Math.hypot(at(1, 0).x - at(0, 0).x, at(1, 0).y - at(0, 0).y);
  ctx.save();
  // Narrow phones can see past the back stacks and the old diamond of ground.
  // Leave only the pier dry, including a foundation behind the containers.
  poly([a, b, c, at(-7, height + 7)], null);
  const reach = ppm * 100;
  ctx.rect(b.x - reach, b.y - reach, 2 * reach, 2 * reach);
  ctx.clip("evenodd");
  // The base ground is tinted by the night pass.
  ctx.fillStyle = "#12304a";
  ctx.fill("evenodd");
  ctx.globalCompositeOperation = "screen";
  const side = ppm * 21;
  for (let x = -3; x < 4; x++)
    for (let y = -3; y < 3; y++) {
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
  moorings(ctx, arena, project, ppm);
  dockMarkers(ctx, arena, project, ppm);
}

/** Drop broken returns directly below the four actual lamps. Tiny transverse
 * ripples sample the yard's wetness field once when the floor is baked. */
export function dockPuddles(ctx: Pen, arena: Arena, project: Project, ppm: number) {
  forklift(ctx, arena, project);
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
