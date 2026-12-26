/** Optional venue source sheets. Only the room and prop textures made with them reach the GPU. */
import type { Arena, Point, Rect } from "@/engine";
import { painter } from "./composedPainter";
import type { Signature } from "./roomSignatures";

type Project = (at: Point) => Point;
type Pen = CanvasRenderingContext2D;
const cells = { tile: [0, 0], vinyl: [1, 0], steel: [0, 1], bass: [1, 1], rack: [1, 1] } as const;

/** Foot left, foot right, head right, head left, in the painter's existing projection. */
export function venueFace(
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
export function venueFloor(
  ctx: Pen,
  project: Project,
  r: Rect,
  sheet: HTMLImageElement,
  finish: "tile" | "carpet" | "terrazzo" = "tile",
) {
  const o = project({ x: 0, y: 0 }),
    u = project({ x: 1, y: 0 }),
    v = project({ x: 0, y: 1 });
  ctx.save();
  ctx.transform(u.x - o.x, u.y - o.y, v.x - o.x, v.y - o.y, o.x, o.y);
  ctx.beginPath();
  ctx.rect(r.x, r.y, r.width, r.height);
  ctx.clip();
  const pitch = finish === "tile" ? 5.4 : 4,
    side = sheet.naturalWidth / 2;
  ctx.globalAlpha *= finish === "tile" ? 0.79 : finish === "carpet" ? 0.77 : 0.88;
  ctx.imageSmoothingQuality = "high";
  for (let i = Math.floor(r.x / pitch); i * pitch < r.x + r.width; i++)
    for (let j = Math.floor(r.y / pitch); j * pitch < r.y + r.height; j++) {
      ctx.save();
      ctx.translate((i + 0.5) * pitch, (j + 0.5) * pitch);
      ctx.rotate((((i * 7 + j * 13 + i * j) % 4) * Math.PI) / 2);
      ctx.drawImage(
        sheet,
        finish === "carpet" ? side + 1 : 1,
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

/** Keep the matte work carpet separate from the polished public walkways.
 * The cutaway hides the ceiling. Its strips still read in the stone. */
export function towerFloorFinish(
  ctx: Pen,
  project: Project,
  r: Rect,
  kind: string,
  sheet: HTMLImageElement,
) {
  const polished = ["reception", "corridor", "seating", "doorway"].includes(kind);
  venueFloor(ctx, project, r, sheet, polished ? "terrazzo" : "carpet");
  if (!polished) return;
  const { rect, corners, poly } = painter(ctx, project);
  ctx.save();
  poly(corners(r), null);
  ctx.clip();
  for (let x = r.x; x < r.x + r.width; x += 2)
    for (let y = r.y; y < r.y + r.height; y += 2)
      rect({ x, y, width: 2, height: 2 }, null, "#26333242");
  if (kind !== "doorway") {
    for (let x = r.x + 0.25; x + 1.3 < r.x + r.width; x += 4)
      for (let y = r.y + 1.2; y < r.y + r.height; y += 4) {
        rect({ x, y: y - 0.12, width: 1.55, height: 0.35 }, "#edfff934");
        rect({ x, y: y - 0.03, width: 1.55, height: 0.18 }, "#faffffde");
        rect({ x, y: y + 0.15, width: 1.55, height: 0.04 }, "#49696850");
      }
  }
  ctx.restore();
}

/** Join only contiguous pieces of the far perimeter. Never bridge a doorway or
 * put a tall billboard between the camera and a playable square. */
export function venueWall(
  arena: Arena,
  project: Project,
  ppm: number,
  wall: HTMLImageElement,
  windows?: HTMLImageElement,
  venue: "totentanz" | "continental" = "totentanz",
): Signature[] {
  const tower = venue === "continental";
  const { height } = arena.extent;
  const { runs, innerEdge } = farWalls(arena);
  const long = runs.filter((r) => r.end - r.start >= 8);
  const primary = long.find((r) => r.west) ?? long[0];
  return long
    .filter((r) => r === primary || (!r.west && windows))
    .map((run, i) => {
      const { west, start, end } = run;
      const full = run === primary;
      const span = Math.min(full ? (tower ? 10 : 12) : 30, end - start - 0.2);
      const from = full ? start + 0.1 : end - span - 0.1;
      const bottom = 0.1;
      const high = full ? span / (tower ? 2.45 : 3.25) : Math.min(tower ? 5.4 : 6, span / 3.6);
      const rect = west
        ? { x: innerEdge + 0.03, y: from, width: 0.04, height: span }
        : { x: from, y: height - innerEdge - 0.07, width: span, height: 0.04 };
      const a = project(rect),
        b = project({ x: rect.x + (west ? 0 : span), y: rect.y + (west ? span : 0) });
      const depth = high * ppm;
      const spill = tower && full ? 1.65 * ppm : 0;
      return {
        id: venue + "-wall-" + i,
        owners: [],
        rect,
        thin: true,
        elevation: { bottom, top: bottom + high },
        bounds: {
          x: a.x - 2,
          y: Math.min(a.y, b.y) - bottom * ppm - depth - 2,
          width: b.x - a.x + 4,
          height: Math.abs(b.y - a.y) + depth + 4 + spill,
        },
        paint(ctx, pass) {
          ctx.save();
          ctx.transform(b.x - a.x, b.y - a.y, 0, depth, a.x, a.y - bottom * ppm - depth);
          if (pass === "light") {
            ctx.fillStyle = tower
              ? full
                ? "#ffecdb38"
                : "#effff653"
              : full
                ? "#ffe7ef75"
                : "#ffeeffae";
            ctx.fillRect(0, 0, 1, 1);
          } else if (pass === "albedo") {
            if (full && tower) {
              ctx.fillStyle = "#203337";
              ctx.fillRect(0, 0, 1, 1);
              ctx.fillStyle = "#fff";
              ctx.fillRect(0.009, 0.02, 0.982, 0.96);
              ctx.drawImage(wall, 0.045, 0.06, 0.91, 0.88);
            } else if (full) ctx.drawImage(wall, 0, 0, 1, 1);
            else if (windows) ctx.drawImage(windows, 0, 0, 1, 1);
          } else if (tower && full) {
            // A wash on the dark carpet at the foot of the orange lightbox.
            const wash = ctx.createLinearGradient(0, 1, 0, 1 + spill / depth);
            wash.addColorStop(0, "#ebfaff40");
            wash.addColorStop(1, "#ebfaff00");
            ctx.fillStyle = wash;
            ctx.fillRect(0.01, 1, 0.98, spill / depth);
            const amber = ctx.createRadialGradient(0.78, 1, 0, 0.78, 1, 0.23);
            amber.addColorStop(0, "#ffa01b90");
            amber.addColorStop(1, "#ff880000");
            ctx.fillStyle = amber;
            ctx.fillRect(0.54, 1, 0.46, spill / depth);
            ctx.globalAlpha = 0.08;
            ctx.drawImage(wall, 0.045, 0.06, 0.91, 0.88);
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

/** Continuous runs along the two walls facing the camera, stopping at openings. */
export function farWalls(arena: Arena) {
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
  return { runs, innerEdge };
}
