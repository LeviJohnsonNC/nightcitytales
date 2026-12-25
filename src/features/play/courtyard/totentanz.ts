/** Optional Totentanz source sheets. Only the room and prop textures made with them reach the GPU. */
import type { Arena, Point, Rect } from "@/engine";
import type { Signature } from "./roomSignatures";

type Project = (at: Point) => Point;
type Pen = CanvasRenderingContext2D;
const cells = { tile: [0, 0], vinyl: [1, 0], steel: [0, 1], bass: [1, 1] } as const;

/** Foot left, foot right, head right, head left, in the painter's existing projection. */
export function clubFace(
  ctx: Pen,
  sheet: HTMLImageElement,
  cell: keyof typeof cells,
  quad: readonly Point[],
  alpha = 1,
) {
  const [a, b, , d] = quad;
  const [x, y] = cells[cell];
  const s = sheet.naturalWidth / 2;
  ctx.save();
  ctx.transform(b!.x - a!.x, b!.y - a!.y, a!.x - d!.x, a!.y - d!.y, d!.x, d!.y);
  ctx.globalAlpha *= alpha;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(sheet, x * s + 3, y * s + 3, s - 6, s - 6, 0, 0, 1, 1);
  ctx.restore();
}

/** One continuous field across the seams between rooms. Offset the worn patches
 * by turning the repeat, leaving the grout and the real movement grid independent. */
export function clubFloor(ctx: Pen, project: Project, r: Rect, sheet: HTMLImageElement) {
  const o = project({ x: 0, y: 0 }),
    u = project({ x: 1, y: 0 }),
    v = project({ x: 0, y: 1 });
  ctx.save();
  ctx.transform(u.x - o.x, u.y - o.y, v.x - o.x, v.y - o.y, o.x, o.y);
  ctx.beginPath();
  ctx.rect(r.x, r.y, r.width, r.height);
  ctx.clip();
  const pitch = 5.4,
    side = sheet.naturalWidth / 2;
  ctx.globalAlpha *= 0.79;
  ctx.imageSmoothingQuality = "high";
  for (let i = Math.floor(r.x / pitch); i * pitch < r.x + r.width; i++)
    for (let j = Math.floor(r.y / pitch); j * pitch < r.y + r.height; j++) {
      ctx.save();
      ctx.translate((i + 0.5) * pitch, (j + 0.5) * pitch);
      ctx.rotate((((i * 7 + j * 13 + i * j) % 4) * Math.PI) / 2);
      ctx.drawImage(
        sheet,
        1,
        1,
        side - 2,
        side - 2,
        -pitch / 2,
        -pitch / 2,
        pitch + 0.015,
        pitch + 0.015,
      );
      ctx.restore();
    }
  ctx.restore();
}

/** Join only contiguous pieces of the far perimeter. Never bridge a doorway or
 * put a tall billboard between the camera and a playable square. */
export function clubWall(
  arena: Arena,
  project: Project,
  ppm: number,
  wall: HTMLImageElement,
  windows?: HTMLImageElement,
): Signature[] {
  const { height } = arena.extent;
  // interiorRecipes.walls puts a half-metre wall through the first tile centre.
  const innerEdge = 1 + 0.25;
  const runs: { start: number; end: number; west: boolean }[] = [];
  for (const west of [true, false]) {
    const parts = (arena.environment?.structures ?? [])
      .filter((s) => s.style === "interior-wall")
      .map((s) => s.rect)
      .filter((r) => (west ? r.x + r.width === innerEdge : r.y === height - innerEdge))
      .map((r) => (west ? { start: r.y, end: r.y + r.height } : { start: r.x, end: r.x + r.width }))
      .sort((a, b) => a.start - b.start);
    for (const part of parts) {
      const last = runs.at(-1);
      if (last?.west === west && last.end >= part.start) last.end = Math.max(last.end, part.end);
      else runs.push({ ...part, west });
    }
  }
  const long = runs.filter((r) => r.end - r.start >= 8);
  const primary = long.find((r) => r.west) ?? long[0];
  return long
    .filter((r) => r === primary || (!r.west && windows))
    .map((run, i) => {
      const { west, start, end } = run;
      const full = run === primary;
      const span = Math.min(full ? 12 : 30, end - start - 0.2);
      const from = full ? start + 0.1 : end - span - 0.1;
      const bottom = 0.1;
      const high = full ? span / 3.25 : Math.min(6, span / 3.6);
      const rect = west
        ? { x: innerEdge + 0.03, y: from, width: 0.04, height: span }
        : { x: from, y: height - innerEdge - 0.07, width: span, height: 0.04 };
      const a = project(rect),
        b = project({ x: rect.x + (west ? 0 : span), y: rect.y + (west ? span : 0) });
      const depth = high * ppm;
      return {
        id: "totentanz-wall-" + i,
        owners: [],
        rect,
        thin: true,
        elevation: { bottom, top: bottom + high },
        bounds: {
          x: a.x - 2,
          y: Math.min(a.y, b.y) - bottom * ppm - depth - 2,
          width: b.x - a.x + 4,
          height: Math.abs(b.y - a.y) + depth + 4,
        },
        paint(ctx, pass) {
          ctx.save();
          ctx.transform(b.x - a.x, b.y - a.y, 0, depth, a.x, a.y - bottom * ppm - depth);
          if (pass === "light") {
            ctx.fillStyle = full ? "#ffe7ef75" : "#ffeeffae";
            ctx.fillRect(0, 0, 1, 1);
          } else if (pass === "albedo") {
            if (full) ctx.drawImage(wall, 0, 0, 1, 1);
            else if (windows) ctx.drawImage(windows, 0, 0, 1, 1);
          } else if (full) {
            const w = wall.naturalWidth,
              h = wall.naturalHeight;
            ctx.globalAlpha = 0.65;
            ctx.drawImage(wall, w * 0.24, h * 0.25, w * 0.55, h * 0.47, 0.24, 0.25, 0.55, 0.47);
          }
          ctx.restore();
        },
      };
    });
}
