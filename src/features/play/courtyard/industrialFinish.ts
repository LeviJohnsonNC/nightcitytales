/** Industrial finish follows saved room bounds; it never creates cover or routes. */
import type { Point, Rect, SceneEnvironment } from "@/engine";
import { fillMaterial, groundBasis, type MaterialSet } from "./surfaceMaterials";
import type { PoolLight } from "./nightLighting";
import { lightOf, type PlaceLook } from "./placeLook";
import { LAMP_HEIGHT } from "./roomLamps";

type Project = (p: Point) => Point;
const corners = (r: Rect) => [
  { x: r.x, y: r.y },
  { x: r.x + r.width, y: r.y },
  { x: r.x + r.width, y: r.y + r.height },
  { x: r.x, y: r.y + r.height },
];
export function paintIndustrialFloor(
  ctx: CanvasRenderingContext2D,
  project: Project,
  r: Rect,
  kind: string,
  materials: MaterialSet,
  garage = false,
) {
  const color =
    kind === "reception"
      ? "#777466"
      : garage
        ? kind === "service"
          ? "#596761"
          : "#555f60"
        : kind === "service"
          ? "#626b68"
          : "#62676a";
  const polygon = corners(r).map(project);
  if (
    !fillMaterial(ctx, materials, polygon, {
      key: "facade-concrete",
      basis: groundBasis(project),
      target: color,
      strength: 0.89,
    })
  ) {
    ctx.beginPath();
    polygon.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  }
  const { origin, u, v } = groundBasis(project);
  ctx.save();
  ctx.transform(u.x, u.y, v.x, v.y, origin.x, origin.y);
  ctx.beginPath();
  ctx.rect(r.x, r.y, r.width, r.height);
  ctx.clip();
  // Large poured slabs, scuffed by handling; no outdoor paving or rain indoors.
  // Catch light along one lip of the expansion joints. The chips cut
  // into this edge at fixed world positions, including on a partial slab.
  ctx.fillStyle = "#e0e4d535";
  for (let x = Math.ceil(r.x / 4) * 4; x < r.x + r.width; x += 4)
    ctx.fillRect(x + 0.033, r.y, 0.04, r.height);
  for (let y = Math.ceil(r.y / 4) * 4; y < r.y + r.height; y += 4)
    ctx.fillRect(r.x, y - 0.073, r.width, 0.04);
  ctx.fillStyle = "#09151d4f";
  for (let x = Math.ceil(r.x / 4) * 4; x < r.x + r.width; x += 4) {
    for (let y = r.y; y < r.y + r.height; y += 2) {
      const chip = Math.sin(x * 0.95 + y * 2.71);
      ctx.fillRect(x - 0.034, y + 1 + chip, 0.086 + 0.032 * chip, 0.082 + 0.06 * chip);
    }
  }
  ctx.lineWidth = 0.045;
  ctx.strokeStyle = "rgba(20,29,32,.3)";
  for (let x = Math.ceil(r.x / 4) * 4; x < r.x + r.width; x += 4) {
    ctx.beginPath();
    ctx.moveTo(x, r.y);
    ctx.lineTo(x, r.y + r.height);
    ctx.stroke();
  }
  for (let y = Math.ceil(r.y / 4) * 4; y < r.y + r.height; y += 4) {
    ctx.beginPath();
    ctx.moveTo(r.x, y);
    ctx.lineTo(r.x + r.width, y);
    ctx.stroke();
  }
  for (let i = 0; i < 90; i++) {
    const x = r.x + ((i * 0.618033 + r.y * 0.13) % 1) * r.width;
    const y = r.y + ((i * 0.414214 + r.x * 0.17) % 1) * r.height;
    ctx.strokeStyle = i % 3 ? "rgba(19,28,30,.09)" : "rgba(207,202,183,.09)";
    ctx.lineWidth = 0.015 + (i % 3) * 0.009;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 0.15 + (i % 6) * 0.09, y + 0.04);
    ctx.stroke();
  }
  ctx.restore();
}

export interface IndustrialLight extends PoolLight {
  id: string;
  bounds: Rect;
}
/** Suspended industrial strips remain in the ceiling cutaway. Pools and actors
 * share these bounds, so a task light cannot shine through a closed partition. */
export function industrialLights(env: SceneEnvironment, look?: PlaceLook): IndustrialLight[] {
  if (!["warehouse", "garage"].includes(env.recipe) || !env.interior) return [];
  return env.zones
    .filter(
      (z) =>
        ["storage", "service", "reception", "staging", "workbay"].includes(z.kind) && !z.floorUse,
    )
    .flatMap((z, room) => {
      const r = z.rect;
      const alongY = r.height > r.width;
      const length = alongY ? r.height : r.width;
      const count = Math.max(1, Math.ceil(length / 8));
      const warm = z.kind === "service" || z.kind === "reception";
      const radius = Math.max(5, Math.min(9, length * 0.55));
      // Loading aprons open along the long edge. Let the amber strips
      // fall off at the threshold instead of cutting a bright pool in half.
      const loading = z.kind === "staging";
      return Array.from({ length: count }, (_, i) => ({
        id: `${env.recipe}-strip-${room}-${i}`,
        kind: "pool" as const,
        centre: alongY
          ? { x: r.x + r.width * 0.48, y: r.y + (length * (i + 0.5)) / count }
          : { x: r.x + (length * (i + 0.5)) / count, y: r.y + r.height * (loading ? 0.5 : 0.52) },
        radius,
        ...(loading ? { spreadY: Math.min(1, r.height / (2 * radius)) } : {}),
        sourceZ: look && !["strip", "tube"].includes(look.lamp) ? LAMP_HEIGHT[look.lamp] : 3.8,
        finish: "resin" as const,
        bounds: r,
        color: look
          ? lightOf(warm || loading ? look.light : (look.workLight ?? look.light))
          : warm
            ? ([1, 0.54, 0.22] as const)
            : z.kind === "workbay"
              ? ([0.28, 0.72, 1] as const)
              : z.kind === "staging"
                ? ([1, 0.52, 0.18] as const)
                : ([0.38, 0.75, 1] as const),
        intensity: warm ? 0.54 : loading ? 0.59 : z.kind === "workbay" ? 0.53 : 0.47,
      }));
    });
}
/** Suspended strip body, drawn high and narrow so sightlines remain usable. */
export function paintIndustrialFixture(
  ctx: CanvasRenderingContext2D,
  project: Project,
  ppm: number,
  light: IndustrialLight,
  glow = false,
) {
  const p = project(light.centre);
  const a = project({ x: light.centre.x - 0.65, y: light.centre.y });
  const b = project({ x: light.centre.x + 0.65, y: light.centre.y });
  const lift = light.sourceZ! * ppm;
  const line = (from: Point, to: Point, color: string, width: number) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(from.x, from.y - lift);
    ctx.lineTo(to.x, to.y - lift);
    ctx.stroke();
  };
  if (!glow) {
    line(a, { x: a.x, y: a.y - ppm * 0.48 }, "#4c585b", 0.7);
    line(b, { x: b.x, y: b.y - ppm * 0.48 }, "#4c585b", 0.7);
    line(a, b, "#0b141e", ppm * 0.28);
    line({ x: a.x, y: a.y - 1 }, { x: b.x, y: b.y - 1 }, "#899695", ppm * 0.08);
    line({ x: a.x, y: a.y + 1 }, { x: b.x, y: b.y + 1 }, "#b8bdab", ppm * 0.055);
  } else {
    const color = light.color.map((c) => Math.round(c * 255)).join(",");
    // The aluminium reflector sits above two short tubes. A narrow
    // diffusing halo follows their axis, never the edge of a texture.
    ctx.save();
    ctx.translate(p.x, p.y - lift);
    ctx.rotate(Math.atan2(b.y - a.y, b.x - a.x));
    ctx.scale(ppm * 1.52, ppm * 0.87);
    const halo = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    halo.addColorStop(0, `rgba(${color},.68)`);
    halo.addColorStop(0.48, `rgba(${color},.23)`);
    halo.addColorStop(1, `rgba(${color},0)`);
    ctx.fillStyle = halo;
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
    const at = (t: number) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
    for (const start of [0.025, 0.525]) {
      const from = at(start),
        to = at(start + 0.45);
      line(from, to, `rgba(${color},.38)`, ppm * 0.32);
      line(from, to, `rgba(${color},.92)`, ppm * 0.155);
      line(from, to, "#ffcdb1", ppm * 0.048);
    }
  }
}
