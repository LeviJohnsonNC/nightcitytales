/** Cut edges and ambient occlusion in a roofless room. All dimensions follow
 * the saved slab and wall faces. Nothing here extends the playable surface. */
import type { Arena, Point, SceneEnvironment } from "@/engine";
import { groundBasis } from "./surfaceMaterials";
import type { Project } from "./composedPainter";
import { mix, rgbOf, shade, type PlaceLook } from "./placeLook";

type Context = CanvasRenderingContext2D;

export function interiorPalette(recipe: SceneEnvironment["recipe"], look?: PlaceLook) {
  if (look)
    return {
      paint: shade(look.walls.trim, 0.55),
      trim: look.walls.trim,
      steel: shade(look.walls.lower, 0.8),
    };
  switch (recipe) {
    case "nightclub":
      return { paint: "#8d386b", trim: "#fc82bf", steel: "#38273e" };
    case "office":
      return { paint: "#40787b", trim: "#eecb92", steel: "#23313c" };
    case "garage":
      return { paint: "#da4629", trim: "#ff7651", steel: "#202d39" };
    default:
      return { paint: "#e19730", trim: "#ffb456", steel: "#1d303c" };
  }
}

/** The night round a room takes the room's colour, and never enough of it to compete. */
function surround(steel: string) {
  const rgb = rgbOf(steel);
  const loud = Math.max(...rgb) - Math.min(...rgb);
  return loud > 50 ? mix(steel, "#1a222b", 1 - 50 / loud) : steel;
}

/** Baked below the floor. The near edges expose the steel, pipes and vent
 * grilles under the slab. The far edges stop at the wall. */
export function paintSection(ctx: Context, arena: Arena, project: Project, look?: PlaceLook) {
  const { width, height } = arena.extent;
  const { paint, steel, trim } = interiorPalette(arena.environment!.recipe, look);
  const { origin, u, v } = groundBasis(project);
  const metre = Math.hypot(u.x, u.y);
  const centre = project({ x: width / 2, y: height / 2 });
  ctx.save();
  ctx.translate(centre.x, centre.y + metre);
  ctx.scale(width * metre, height * metre * 0.63);
  const halo = ctx.createRadialGradient(0, 0, 0.28, 0, 0, 1.5);
  halo.addColorStop(0, "#101820");
  const night = surround(steel);
  halo.addColorStop(0.6, look ? night + "a3" : "#1a3844a3");
  halo.addColorStop(0.77, night + "70");
  halo.addColorStop(1, "#04101a00");
  ctx.fillStyle = halo;
  ctx.fillRect(-1.5, -1.5, 3, 3);
  ctx.restore();
  /** The pipes and ribs under a named place's floor take its own metal. */
  const own = look?.metal;
  const pipe = (color: string, by: number) => (own ? shade(own, by) : color);
  function cut(at: Point, axis: Point, length: number) {
    ctx.save();
    ctx.transform(axis.x, axis.y, 0, metre, at.x, at.y);
    const fill = (x: number, y: number, w: number, h: number, color: string) => {
      ctx.fillStyle = color;
      ctx.fillRect(x, y, w, h);
    };
    const side = ctx.createLinearGradient(0, 0, 0, 2.1);
    side.addColorStop(0, steel);
    side.addColorStop(0.22, own ? shade(steel, 0.5) : "#11212a");
    side.addColorStop(0.72, "#080e16");
    side.addColorStop(1, "#03071100");
    ctx.fillStyle = side;
    ctx.fillRect(0, -0.04, length, 2.15);
    fill(0, 0.13, length, 0.06, pipe("#63838c", 0.7));
    fill(0, 0.24, length, 0.13, "#030a11");
    fill(0, 0.47, length, 0.13, "#05090d");
    fill(0, 0.48, length, 0.04, pipe("#6b5848", 0.5));
    fill(0, 0.68, length, 0.12, pipe("#182c39", 0.2));
    fill(0, 0.68, length, 0.04, pipe("#38515a", 0.42));
    for (let n = 0; n < length; n += 2) {
      const k = n / 2;
      if (k % 4 === 1) {
        fill(n + 0.12, 0.32, 1.64, 0.64, "#19272d");
        for (let j = 0; j < 7; j++) fill(n + 0.22 + j * 0.21, 0.42, 0.12, 0.43, "#040a11");
      }
      if (k % 4 === 2) {
        fill(n + 0.07, 0.08, 1.58, 0.18, paint + "aa");
        fill(n + 0.07, 0.09, 1.58, 0.05, trim);
      }
      fill(n, 0.08, 0.16, 1.03, "#101920");
      fill(n, 0.12, 0.045, 0.93, pipe("#45535a", 0.45));
      fill(n, 0.23, 0.09, 0.09, pipe("#62747a", 0.6));
    }
    ctx.restore();
  }
  cut(origin, u, width);
  cut(project({ x: width, y: 0 }), v, height);
}

/** Short occlusion bands on both sides of every wall, in world metres.
 * They end with that wall, leaving the opening clear. */
export function paintWallContact(ctx: Context, arena: Arena, project: Project) {
  const { origin, u, v } = groundBasis(project);
  ctx.save();
  ctx.transform(u.x, u.y, v.x, v.y, origin.x, origin.y);
  ctx.beginPath();
  ctx.rect(0, 0, arena.extent.width, arena.extent.height);
  ctx.clip();
  const shade = ctx.createLinearGradient(0, 0, 0, 1.25);
  shade.addColorStop(0, "#020918c9");
  shade.addColorStop(0.24, "#030e186c");
  shade.addColorStop(1, "#0b142000");
  const fade = (p: Point, alongX: boolean, side: number, span: number) => {
    ctx.save();
    if (alongX) ctx.transform(1, 0, 0, side, p.x, p.y);
    else ctx.transform(0, 1, side, 0, p.x, p.y);
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, span, 1.25);
    ctx.restore();
  };
  for (const { rect: r, style } of arena.environment!.structures) {
    if (style !== "interior-wall") continue;
    fade(r, true, -1, r.width);
    fade({ x: r.x, y: r.y + r.height }, true, 1, r.width);
    fade(r, false, -1, r.height);
    fade({ x: r.x + r.width, y: r.y }, false, 1, r.height);
  }
  ctx.restore();
}

/** Each panel is drawn on the face plane, never mirrored across an opening. */
export function paintWallPanel(
  ctx: Context,
  face: readonly Point[],
  recipe: SceneEnvironment["recipe"],
  section: number,
) {
  const [a, b, , d] = face;
  const { paint, steel, trim } = interiorPalette(recipe);
  ctx.save();
  ctx.transform(b!.x - a!.x, b!.y - a!.y, d!.x - a!.x, d!.y - a!.y, a!.x, a!.y);
  const fill = (x: number, y: number, w: number, h: number, c: string) => {
    ctx.fillStyle = c;
    ctx.fillRect(x, y, w, h);
  };
  fill(0, 0.05, 1, 0.28, steel);
  fill(0, 0.32, 1, 0.11, paint);
  fill(0, 0.43, 1, 0.015, trim);
  fill(0, 0.87, 1, 0.13, "#121d28");
  fill(0.015, 0.93, 0.97, 0.028, "#88939a");
  // Recessed cap, rolled flange and fasteners on the same face.
  fill(0.075, 0.055, 0.925, 0.046, "#101722ab");
  fill(0.075, 0.11, 0.925, 0.017, "#e4f8f75c");
  for (const x of [0.11, 0.91]) {
    for (const y of [0.18, 0.77]) {
      fill(x, y, 0.042, 0.065, "#081a23a6");
      fill(x, y, 0.035, 0.027, "#c1d4c7cc");
    }
  }
  if (section % 4 === 1) {
    fill(0.17, 0.48, 0.64, 0.34, steel);
    for (let row = 0; row < 4; row++) fill(0.195, 0.5 + 0.078 * row, 0.59, 0.034, "#526570");
  } else if (section % 4 === 2) {
    fill(0.58, 0.51, 0.28, 0.3, "#242b2d");
    fill(0.63, 0.62, 0.18, 0.12, trim);
  }
  fill(0, 0, 0.055, 1, "#18252e");
  fill(0.054, 0.03, 0.024, 0.96, "#939e9c");
  ctx.restore();
}
