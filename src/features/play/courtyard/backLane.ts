/** Hanging an alley's painted walls on the board, and the ground between them. */
import type { Arena, Point, SceneEnvironment } from "@/engine";
import type { BackFace } from "./backWalls";
import type { CutawayWall } from "./cutawayGeometry";
import type { FacePoint } from "./backFittings";
import type { Project } from "./composedPainter";
import { hash } from "./frontage";
import { mix, shade, veil } from "./placeLook";

type Context = CanvasRenderingContext2D;

/** Lay the wall's flat picture on its face, or on one cut-down stretch of it. */
export function paintBackFace(
  ctx: Context,
  face: BackFace,
  flat: HTMLCanvasElement,
  at: FacePoint,
  clip?: { s0: number; s1: number; zMax: number },
) {
  const s0 = Math.max(face.from, clip?.s0 ?? face.from),
    s1 = Math.min(face.to, clip?.s1 ?? face.to);
  if (s1 <= s0) return;
  const top = Math.min(face.height, clip?.zMax ?? face.height);
  const outline = [at(s0, 0, 0), at(s1, 0, 0), at(s1, 0, top), at(s0, 0, top)];
  const trace = () => {
    ctx.beginPath();
    outline.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.closePath();
  };
  const o = at(face.from, 0, face.height),
    x = at(face.to, 0, face.height),
    y = at(face.from, 0, 0);
  ctx.save();
  trace();
  ctx.clip();
  ctx.save();
  ctx.transform(
    (x.x - o.x) / flat.width,
    (x.y - o.y) / flat.width,
    (y.x - o.x) / flat.height,
    (y.y - o.y) / flat.height,
    o.x,
    o.y,
  );
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(flat, 0, 0);
  ctx.restore();
  // The two sides of a building the board shows never catch the sky the same way.
  if (face.edge === "east") {
    ctx.fillStyle = "rgba(8,14,24,.3)";
    trace();
    ctx.fill();
  }
  ctx.restore();
}

/** Work in metres on the ground. */
function onGround(ctx: Context, project: Project, draw: () => void) {
  const o = project({ x: 0, y: 0 }),
    x = project({ x: 1, y: 0 }),
    y = project({ x: 0, y: 1 });
  ctx.save();
  ctx.transform(x.x - o.x, x.y - o.y, y.x - o.x, y.y - o.y, o.x, o.y);
  draw();
  ctx.restore();
}

/** What an alley is laid with, the channel down the middle of it, and years of use. */
export function paintBackGround(ctx: Context, arena: Arena, project: Project) {
  const env = arena.environment!;
  const look = env.outdoors!;
  const seed = env.seed % 9973;
  const setts = look.walls === "brick" || look.walls === "plaster";
  const lanes = env.zones.filter((z) => z.kind === "alley" || z.kind === "loading");
  onGround(ctx, project, () => {
    const rect = (x: number, y: number, w: number, h: number, color: string) => {
      ctx.fillStyle = color;
      ctx.fillRect(x, y, w, h);
    };
    for (const zone of lanes) {
      const r = zone.rect;
      const [x0, y0] = [Math.max(r.x, -14), Math.max(r.y, -14)];
      const [x1, y1] = [Math.min(r.x + r.width, 46), Math.min(r.y + r.height, 46)];
      ctx.save();
      ctx.beginPath();
      ctx.rect(x0, y0, x1 - x0, y1 - y0);
      ctx.clip();
      if (setts) {
        // Stone setts, laid across the way the lane runs.
        const across = zone.axis === "y";
        const [w, h] = [0.32, 0.2];
        rect(x0, y0, x1 - x0, y1 - y0, "rgba(16,18,20,.55)");
        const [a0, a1, b0, b1] = across ? [x0, x1, y0, y1] : [y0, y1, x0, x1];
        for (let b = Math.floor(b0 / h) * h, row = 0; b < b1; b += h, row++)
          for (let a = Math.floor(a0 / w) * w - (row % 2 ? w / 2 : 0); a < a1; a += w) {
            const v = hash(seed, a, b);
            const c = shade("#6d6a66", 0.72 + v * 0.5);
            const [px, py, pw, ph] = across ? [a, b, w, h] : [b, a, h, w];
            rect(px + 0.02, py + 0.02, pw - 0.04, ph - 0.04, veil(c, 0.72));
            if (v > 0.55) rect(px + 0.04, py + 0.03, pw - 0.1, 0.03, "rgba(230,226,214,.14)");
          }
      } else {
        // Cast slabs, some of them dug up since and filled with tar.
        rect(x0, y0, x1 - x0, y1 - y0, "rgba(122,124,120,.3)");
        for (let x = Math.floor(x0 / 3) * 3; x < x1; x += 3)
          for (let y = Math.floor(y0 / 3) * 3; y < y1; y += 3) {
            const v = hash(seed, x, y, 2);
            rect(
              x,
              y,
              3,
              3,
              v > 0.5 ? `rgba(255,255,250,${(v - 0.5) * 0.12})` : `rgba(6,8,10,${(0.5 - v) * 0.3})`,
            );
            rect(x, y, 3, 0.045, "rgba(8,10,12,.55)");
            rect(x, y, 0.045, 3, "rgba(8,10,12,.55)");
            rect(x, y + 0.045, 3, 0.03, "rgba(235,235,225,.13)");
          }
      }
      const patches = { kept: 1, worn: 4, filthy: 6, ruined: 9 }[look.state];
      for (let i = 0; i < patches; i++) {
        const w = 0.8 + hash(seed, i, 11) * 2.2,
          h = 0.6 + hash(seed, i, 12) * 1.2;
        const x = x0 + hash(seed, i, r.x, 13) * (x1 - x0 - w),
          y = y0 + hash(seed, i, r.y, 14) * (y1 - y0 - h);
        rect(x, y, w, h, "rgba(22,24,27,.72)");
        for (const [a, b, c, d] of [
          [x, y, w, 0.05],
          [x, y + h - 0.05, w, 0.05],
          [x, y, 0.05, h],
          [x + w - 0.05, y, 0.05, h],
        ] as const)
          rect(a, b, c, d, "rgba(5,6,8,.6)");
      }
      // The channel water runs away down.
      const down = zone.axis === "y";
      const mid = down ? r.x + r.width / 2 : r.y + r.height / 2;
      const strip = (at: number, wide: number, color: string) =>
        down ? rect(at, y0, wide, y1 - y0, color) : rect(x0, at, x1 - x0, wide, color);
      if (zone.id !== "yard") {
        strip(mid - 0.3, 0.6, "rgba(18,21,24,.5)");
        strip(mid - 0.3, 0.05, "rgba(205,205,192,.3)");
        strip(mid + 0.25, 0.05, "rgba(205,205,192,.22)");
        strip(mid - 0.08, 0.16, "rgba(4,6,8,.5)");
        const [from, to] = down ? [y0, y1] : [x0, x1];
        for (let t = from; t < to; t += 0.5)
          down
            ? rect(mid - 0.3, t, 0.6, 0.03, "rgba(5,7,9,.5)")
            : rect(t, mid - 0.3, 0.03, 0.6, "rgba(5,7,9,.5)");
      }
      ctx.restore();
    }
    for (const d of env.dressing.filter((d) => d.kind === "drain")) {
      const { x, y } = d.position;
      rect(x - 0.36, y - 0.36, 0.72, 0.72, "#15191b");
      rect(x - 0.31, y - 0.31, 0.62, 0.62, "#4d5554");
      for (let i = 0; i < 5; i++) rect(x - 0.27, y - 0.26 + i * 0.115, 0.54, 0.055, "#070a0b");
      rect(x - 0.31, y - 0.31, 0.62, 0.025, "#8c9592");
    }
    const lane = lanes.find((z) => z.id === "lane")?.rect;
    if (!lane) return;
    const x = lane.x + lane.width * 0.24,
      y = lane.y + Math.min(lane.height, 24) * 0.42;
    for (const [k, color] of [
      [0.44, "#14181a"],
      [0.4, "#565e5c"],
      [0.33, "#3a4241"],
    ] as const) {
      ctx.beginPath();
      ctx.arc(x, y, k, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
    }
    for (let i = -3; i <= 3; i++) {
      const w = Math.sqrt(Math.max(0, 0.32 ** 2 - (i * 0.09) ** 2));
      rect(x - w, y + i * 0.09 - 0.018, w * 2, 0.036, "#6d7573");
    }
  });
}

/** What people drop: enough to read from here as a cup, a can or a wet newspaper. */
export function paintLitter(ctx: Context, env: SceneEnvironment, project: Project) {
  const seed = env.seed % 9973;
  for (const [k, d] of env.dressing.filter((d) => d.kind === "litter").entries()) {
    const n = (i: number) => hash(seed, k, i, 19);
    onGround(ctx, project, () => {
      for (let i = 0; i < 4; i++) {
        ctx.save();
        ctx.translate(d.position.x + (n(i) - 0.5) * 1.5, d.position.y + (n(i + 9) - 0.5) * 1.5);
        ctx.rotate(n(i + 18) * 6.3);
        const kind = Math.floor(n(i + 27) * 4);
        if (kind === 0) {
          // A newspaper, or what is left of one.
          ctx.fillStyle = "#b8b3a2";
          ctx.fillRect(-0.21, -0.15, 0.42, 0.3);
          ctx.fillStyle = "#8f8b7e";
          ctx.fillRect(0, -0.15, 0.21, 0.3);
          ctx.fillStyle = "#4b4a46";
          for (let l = 0; l < 5; l++) ctx.fillRect(-0.18, -0.11 + l * 0.05, 0.14, 0.014);
          ctx.fillRect(0.03, -0.1, 0.14, 0.09);
        } else if (kind === 1) {
          // Flattened card.
          ctx.fillStyle = "#8d6d48";
          ctx.fillRect(-0.3, -0.2, 0.6, 0.4);
          ctx.fillStyle = "#6b5134";
          ctx.fillRect(-0.02, -0.2, 0.03, 0.4);
          ctx.fillRect(-0.3, 0.17, 0.6, 0.03);
        } else {
          for (let c = 0; c < 3; c++) {
            const at: Point = { x: (n(i + c + 40) - 0.5) * 0.6, y: (n(i + c + 50) - 0.5) * 0.6 };
            ctx.fillStyle = "rgba(4,6,8,.5)";
            ctx.fillRect(at.x - 0.02, at.y + 0.02, 0.15, 0.08);
            ctx.fillStyle = (["#b94a40", "#4d93a2", "#c9c4b0", "#5b7d4a"] as const)[
              Math.floor(n(i + c + 60) * 4)
            ]!;
            ctx.fillRect(at.x, at.y, 0.13, 0.07);
          }
        }
        ctx.restore();
      }
    });
  }
}

/** A stretch of wall where it has been cut down to see over: what it is made of, along the
 * cut, and bare plaster on the side that was indoors. */
export function paintBackCut(
  ctx: Context,
  face: BackFace,
  part: CutawayWall,
  project: Project,
  ppm: number,
) {
  const r = part.rect;
  const up = (p: Point, z: number) => ({ x: p.x, y: p.y - z * ppm });
  const [a, b, c, d] = [
    { x: r.x, y: r.y },
    { x: r.x + r.width, y: r.y },
    { x: r.x + r.width, y: r.y + r.height },
    { x: r.x, y: r.y + r.height },
  ].map(project) as [Point, Point, Point, Point];
  const poly = (points: Point[], color: string) => {
    ctx.beginPath();
    points.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    // Close the hairline between one piece and the next.
    ctx.strokeStyle = color;
    ctx.lineWidth = 0.6;
    ctx.stroke();
  };
  const h = part.height;
  const indoors = mix(shade(face.color, 0.62), "#4a4f52", 0.6);
  poly([a, b, up(b, h), up(a, h)], indoors);
  poly([b, c, up(c, h), up(b, h)], shade(indoors, 0.72));
  poly([up(a, h), up(b, h), up(c, h), up(d, h)], mix(shade(face.color, 1.12), "#a39c8e", 0.45));
}
