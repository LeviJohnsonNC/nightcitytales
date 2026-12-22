/** Club finishes use saved room bounds; no new obstacles or moving light effects. */
import type { Point, Rect, SceneEnvironment } from "@/engine";
import { fillMaterial, groundBasis, type MaterialSet } from "./surfaceMaterials";
import type { IndustrialLight } from "./industrialFinish";
import { lampStrength, lightOf, type PlaceLook } from "./placeLook";
import { LAMP_HEIGHT } from "./roomLamps";

type Project = (p: Point) => Point;
export function paintNightclubFloor(
  ctx: CanvasRenderingContext2D,
  project: Project,
  r: Rect,
  kind: string,
  materials: MaterialSet,
) {
  const carpet = kind === "seating",
    timber = kind === "performance";
  const color = carpet
    ? "#493341"
    : timber
      ? "#514147"
      : kind === "reception"
        ? "#62564e"
        : kind === "dance"
          ? "#343743"
          : "#495050";
  const points = [
    { x: r.x, y: r.y },
    { x: r.x + r.width, y: r.y },
    { x: r.x + r.width, y: r.y + r.height },
    { x: r.x, y: r.y + r.height },
  ].map(project);
  if (
    !fillMaterial(ctx, materials, points, {
      key: carpet || timber ? "painted-render" : "facade-concrete",
      basis: groundBasis(project),
      target: color,
      strength: carpet ? 0.3 : 0.42,
    })
  ) {
    ctx.beginPath();
    points.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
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
  // Fine joints replace luminous square outlines. The lounge's carpet has no grout.
  if (!carpet) {
    const pitch = timber ? 0.35 : 1.5;
    ctx.strokeStyle = "rgba(8,12,18,.23)";
    ctx.lineWidth = 0.015;
    for (let y = r.y; y < r.y + r.height; y += pitch) {
      ctx.beginPath();
      ctx.moveTo(r.x, y);
      ctx.lineTo(r.x + r.width, y);
      ctx.stroke();
    }
    if (!timber)
      for (let x = r.x; x < r.x + r.width; x += pitch) {
        ctx.beginPath();
        ctx.moveTo(x, r.y);
        ctx.lineTo(x, r.y + r.height);
        ctx.stroke();
      }
  }
  if (kind === "dance" || timber) {
    // Inlaid light channels stay on the saved floor. No square borders that
    // could read as a move preview, and no animated/strobing light.
    ctx.save();
    ctx.translate(r.x, r.y);
    const tall = r.height > r.width;
    const length = tall ? r.height : r.width;
    const width = tall ? r.width : r.height;
    if (tall) {
      ctx.translate(r.width, 0);
      ctx.rotate(Math.PI / 2);
    }
    if (!timber) {
      // Offset panels of smoked glass catch alternating banks of colour.
      ctx.save();
      ctx.translate(length / 2, width / 2);
      ctx.rotate(Math.PI / 4);
      for (let i = -length; i <= length; i++)
        for (let j = -length; j <= length; j++) {
          const variation = Math.cos(3 * i + 24 * j);
          ctx.fillStyle =
            variation > 0.55 ? "#8b79ee38" : variation < -0.42 ? "#17112f52" : "#b2498f21";
          ctx.fillRect(i * 0.84, j * 0.84, 0.79, 0.79);
        }
      ctx.restore();
    }
    for (const side of [0, 1]) {
      ctx.save();
      if (side) {
        ctx.translate(0, width);
        ctx.scale(1, -1);
      }
      const tint = timber || side ? "#eb508f" : "#5eddef";
      const glow = ctx.createLinearGradient(0, 0.25, 0, 1.8);
      glow.addColorStop(0, tint + "62");
      glow.addColorStop(1, tint + "00");
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0.25, length, 1.55);
      ctx.fillStyle = "#0b0b18";
      ctx.fillRect(0, 0.14, length, 0.17);
      for (let i = 0; i < length; i += 2) {
        ctx.fillStyle = tint;
        ctx.fillRect(i + 0.08, 0.18, 1.84, 0.085);
        ctx.fillStyle = "#edeef5";
        ctx.fillRect(i + 0.08, 0.18, 1.84, 0.025);
        ctx.fillStyle = tint + "84";
        for (let k = 0; k < 9; k++)
          ctx.fillRect(
            i + 0.19 + k * 0.2,
            0.37,
            0.055,
            0.1 + 0.17 * (1 + Math.cos(i * 3 + k * 0.81)),
          );
      }
      ctx.restore();
    }
    ctx.restore();
  }
  // Restrained dry wear stays registered to the floor, not a rain/reflection overlay.
  for (let i = 0; i < 75; i++) {
    const x = r.x + ((i * 0.618034) % 1) * r.width,
      y = r.y + ((i * 0.414214) % 1) * r.height;
    ctx.strokeStyle = i % 3 ? "rgba(8,10,18,.07)" : "rgba(192,177,181,.075)";
    ctx.lineWidth = 0.012;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 0.12 + (i % 5) * 0.09, y + 0.025);
    ctx.stroke();
  }
  ctx.restore();
}
export function nightclubLights(env: SceneEnvironment, look?: PlaceLook): IndustrialLight[] {
  if (env.recipe !== "nightclub" || !env.interior) return [];
  return env.zones
    .filter(
      (z) =>
        !z.floorUse &&
        ["reception", "seating", "performance", "dance", "service", "corridor"].includes(z.kind),
    )
    .flatMap((z, room) => {
      const r = z.rect,
        alongY = r.height > r.width,
        length = alongY ? r.height : r.width;
      const club = z.kind === "dance" || z.kind === "performance";
      const warm = z.kind === "seating" || z.kind === "reception" || z.id === "bar";
      const count = Math.max(club ? 2 : 1, Math.ceil(length / 7));
      return Array.from({ length: count }, (_, i) => ({
        id: `club-strip-${room}-${i}`,
        kind: "pool" as const,
        bounds: r,
        centre: alongY
          ? { x: r.x + r.width / 2, y: r.y + (length * (i + 0.5)) / count }
          : { x: r.x + (length * (i + 0.5)) / count, y: r.y + r.height / 2 },
        sourceZ: look ? LAMP_HEIGHT[look.lamp] : 2.8,
        ...(z.kind === "dance"
          ? { finish: "glass" as const }
          : z.kind === "performance"
            ? { finish: "timber" as const }
            : {}),
        radius: Math.max(3.5, Math.min(7, Math.max(r.width, r.height) * 0.65)),
        color: look
          ? lightOf(club && look.stage ? look.stage[i % 2]! : look.light)
          : club
            ? i % 2
              ? ([0.16, 0.69, 1] as const)
              : ([1, 0.095, 0.55] as const)
            : warm
              ? ([1, 0.68, 0.4] as const)
              : ([0.66, 0.81, 0.86] as const),
        intensity:
          (club ? 0.77 : z.kind === "corridor" ? 0.18 : warm ? 0.43 : 0.32) *
          (look ? lampStrength(look) : 1),
      }));
    });
}
