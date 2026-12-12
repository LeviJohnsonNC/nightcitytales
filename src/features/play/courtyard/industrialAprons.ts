import type { Arena, Rect } from "@/engine";
import { groundBasis } from "./surfaceMaterials";
import type { Project } from "./composedPainter";

type Context = CanvasRenderingContext2D;
/** Flush paint and rubber wear, clipped to saved apron rectangles. Local x
 * follows the direction of travel so the tyre marks turn with the lane. */
function lane(ctx: Context, r: Rect, garage: boolean) {
  const vertical = r.height > r.width;
  const length = vertical ? r.height : r.width;
  const width = vertical ? r.width : r.height;
  ctx.save();
  ctx.translate(r.x, r.y);
  if (vertical) {
    ctx.translate(r.width, 0);
    ctx.rotate(Math.PI / 2);
  }
  ctx.beginPath();
  ctx.rect(0, 0, length, width);
  ctx.clip();
  const fill = (x: number, y: number, w: number, h: number, color: string) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };
  const paint = garage ? "#d76136" : "#e8b358";
  fill(0, 0, length, width, "#1124323b");
  for (const edge of [0.1, width - 0.21]) {
    fill(0, edge, length, 0.11, paint + "c2");
    fill(0, edge + 0.13, length, 0.028, "#f6e4ae95");
  }
  for (let x = 0.3; x < length; x += 2) {
    fill(x, width / 2 - 0.035, 0.72, 0.07, "#e3d8bb77");
  }
  // Fine tyre grooves and broader dragged marks occupy two separate tracks.
  for (const side of [-1, 1]) {
    const y = width / 2 + side * (garage ? 0.85 : 0.68);
    for (let i = -2; i < 3; i++) fill(0, y + 0.047 * i, length, 0.039, "#10151c48");
    for (let j = 0; j < length * 4; j++) {
      const x = ((j * 0.61803) % 1) * length;
      fill(x, y + Math.sin(j) * 0.12, 0.18 + (j % 8) * 0.085, 0.035, "#11172059");
    }
  }
  for (let x = 1; x < length; x += 5) {
    // Inset drain channel along the edge, broken every five metres.
    fill(x, 0.34, 1.8, 0.26, "#a0a09a");
    fill(x, 0.36, 1.8, 0.24, "#27323a");
    for (let slot = 0; slot < 15; slot++) fill(x + 0.04 + slot * 0.115, 0.4, 0.07, 0.15, "#060f18");
  }
  for (let i = 0; i < length * 18; i++) {
    const x = ((i * 0.37159) % 1) * length;
    fill(
      x,
      i % 2 ? 0.1 : width - 0.21,
      0.015 + (i % 7) * 0.013,
      0.02 + (i % 4) * 0.022,
      "#424d52ba",
    );
  }
  ctx.restore();
}

/** Two worn bay rails and a painted index at the nose of each saved car.
 * The pair of sections keeps its own damage and rotation. */
function bay(ctx: Context, r: Rect, rotation: 0 | 90, number: number) {
  ctx.save();
  ctx.translate(r.x + r.width / 2, r.y + r.height / 2);
  if (rotation === 90) ctx.rotate(Math.PI / 2);
  ctx.fillStyle = "#19212f58";
  ctx.fillRect(-1.4, -1.62, 4.8, 3.24);
  for (const side of [-1, 1]) {
    ctx.fillStyle = "#0e1b27bd";
    ctx.fillRect(-1.36, 1.34 * side - 0.135, 4.72, 0.27);
    ctx.fillStyle = "#df6933";
    ctx.fillRect(-1.36, 1.34 * side - 0.03, 4.72, 0.06);
    for (let i = 0; i < 9; i++) {
      ctx.fillStyle = i % 2 ? "#edd19e" : "#d05831";
      ctx.fillRect(-1.34 + i * 0.56, 1.34 * side - 0.1, 0.15, 0.2);
    }
  }
  ctx.fillStyle = "#af4328c9";
  ctx.fillRect(3.42, -1.54, 1.28, 3.08);
  // The stencil uses straight segments so it does not depend on installed fonts.
  ctx.save();
  ctx.translate(3.56, 1.25);
  ctx.scale(1, -1);
  ctx.fillStyle = "#f4ddad";
  for (const digit of [0, number % 10]) {
    const segments = [
      "abcdef",
      "bc",
      "abged",
      "abgcd",
      "fgbc",
      "afgcd",
      "afgecd",
      "abc",
      "abcdefg",
      "abfgcd",
    ][digit]!;
    for (const [id, x, y, w, h] of [
      ["a", 0, 0, 1, 0.18],
      ["b", 0.82, 0.04, 0.18, 0.5],
      ["c", 0.82, 0.65, 0.18, 0.51],
      ["d", 0, 1.04, 1, 0.18],
      ["e", 0, 0.65, 0.18, 0.51],
      ["f", 0, 0.04, 0.18, 0.5],
      ["g", 0, 0.52, 1, 0.18],
    ] as const)
      if (segments.includes(id)) ctx.fillRect(x, y, w, h);
    ctx.translate(0, 1.32);
  }
  ctx.restore();
  for (let i = 0; i < 32; i++) {
    ctx.fillStyle = "#62392f7a";
    ctx.fillRect(
      3.42 + ((i * 0.644) % 1) * 1.04,
      -1.54 + ((i * 0.395) % 1) * 3.08,
      0.12 + (i % 4) * 0.04,
      0.018 + (i % 3) * 0.014,
    );
  }
  ctx.restore();
}

export function paintIndustrialAprons(ctx: Context, arena: Arena, project: Project) {
  const env = arena.environment!;
  const garage = env.recipe === "garage";
  if (!garage && env.recipe !== "warehouse") return;
  const { origin, u, v } = groundBasis(project);
  ctx.save();
  ctx.transform(u.x, u.y, v.x, v.y, origin.x, origin.y);
  for (const z of env.zones) if (z.floorUse === "handling") lane(ctx, z.rect, garage);
  const sections = arena.cover ?? [];
  let number = 0;
  for (const p of env.props) {
    const rect = sections.find((c) => c.id === p.coverId)?.rect;
    if (!rect) continue;
    if (p.art === "sedan-engine") {
      const cluster = env.clusters.find((c) => c.id === p.clusterId);
      const room = env.zones.find((z) => z.id === cluster?.zoneId)?.rect;
      if (!room) continue;
      ctx.save();
      ctx.beginPath();
      ctx.rect(room.x, room.y, room.width, room.height);
      ctx.clip();
      bay(ctx, rect, p.rotation, ++number);
      ctx.restore();
    }
    if (p.art === "shelf") {
      // Rack feet rub stripes into the lacquer. The paint stays after a wreck.
      ctx.save();
      ctx.translate(rect.x + 1, rect.y + 1);
      if (p.rotation === 90) ctx.rotate(Math.PI / 2);
      for (const y of [-1.04, 0.9]) {
        ctx.fillStyle = "#2c241fad";
        ctx.fillRect(-1, y, 2, 0.14);
        ctx.fillStyle = "#f3a049";
        for (let i = 0; i < 6; i++) ctx.fillRect(-1 + i / 3, y, 0.18, 0.13);
      }
      ctx.restore();
    }
  }
  ctx.restore();
}
