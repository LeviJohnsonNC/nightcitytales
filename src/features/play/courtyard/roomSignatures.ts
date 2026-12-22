/** The one thing a place is remembered for, hung in its own bar: Air's clear breathing
 * masks and the bear at Bear's. Neither is cover or a thing to walk into. They hang
 * over furniture that is already there, and are gone with it. */
import type { Arena, Point, Rect } from "@/engine";
import type { PlaceLook } from "./placeLook";
import { mix, shade, tones, veil } from "./placeLook";

type Context = CanvasRenderingContext2D;
type Project = (p: Point) => Point;
export type SignatureArt = { bear?: HTMLImageElement };
export type Signature = {
  id: string;
  /** The cover it hangs over; when all of it is destroyed, this goes too. */
  owners: string[];
  /** Its place on the floor, for sorting, and the height it hangs between. */
  rect: Rect;
  elevation: { bottom: number; top: number };
  /** Scene pixels it is painted in. */
  bounds: Rect;
  /** `light` falls on it, and is multiplied by it; `glow` is what it gives. */
  paint: (ctx: Context, pass: "albedo" | "light" | "glow") => void;
};

export const BEAR_ART = "/images/combat/places/bears-head.webp";

const inside = (r: Rect, zone: Rect) =>
  r.x >= zone.x &&
  r.y >= zone.y &&
  r.x + r.width <= zone.x + zone.width &&
  r.y + r.height <= zone.y + zone.height;

/** The counters or shelves customers can see, not the ones in the store room. */
function frontOfHouse(arena: Arena, art: "bar" | "backbar") {
  const env = arena.environment!;
  const bar = env.zones.find((z) => z.id === "bar")?.rect;
  if (!bar) return [];
  return env.props.flatMap((p) => {
    const piece = p.art === art && arena.cover?.find((c) => c.id === p.coverId);
    return piece && inside(piece.rect, bar) ? [{ ...piece, rotation: p.rotation }] : [];
  });
}

export function signaturesFor(
  arena: Arena,
  look: PlaceLook | undefined,
  project: Project,
  ppm: number,
  art: SignatureArt = {},
): Signature[] {
  if (look?.signature === "masks") return masks(arena, look, project, ppm);
  if (look?.signature === "bear") return bear(arena, look, project, ppm, art.bear);
  return [];
}

function masks(arena: Arena, look: PlaceLook, project: Project, ppm: number): Signature[] {
  return frontOfHouse(arena, "bar").map((piece) => {
    const r = piece.rect;
    const along = piece.rotation === 90;
    const at = (t: number, z: number) => {
      const p = project(
        along ? { x: r.x + r.width * 0.55, y: r.y + t } : { x: r.x + t, y: r.y + r.height * 0.45 },
      );
      return { x: p.x, y: p.y - z * ppm };
    };
    const rail = 2.62;
    const ends = [at(0, rail), at(2, rail)];
    const foot = at(1, 1.3);
    return {
      id: `signature-masks-${piece.id}`,
      owners: [piece.id],
      rect: r,
      elevation: { bottom: 1.3, top: 2.75 },
      bounds: {
        x: Math.min(...ends.map((p) => p.x)) - ppm * 0.5,
        y: Math.min(...ends.map((p) => p.y)) - ppm * 0.6,
        width: Math.abs(ends[0]!.x - ends[1]!.x) + ppm,
        height: foot.y - Math.min(...ends.map((p) => p.y)) + ppm * 1.3,
      },
      paint(ctx, pass) {
        const glow = pass === "glow";
        const light = look.glow ?? look.light;
        if (pass === "light") {
          ctx.fillStyle = veil(light, 0.4);
          ctx.fillRect(this.bounds.x, this.bounds.y, this.bounds.width, this.bounds.height);
          return;
        }
        const line = (a: Point, b: Point, color: string, width: number) => {
          ctx.strokeStyle = color;
          ctx.lineWidth = width * ppm;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        };
        const [a, b] = ends as [Point, Point];
        if (glow) {
          line(a, b, veil(light, 0.3), 0.3);
          line(a, b, veil(light, 0.95), 0.09);
          line(a, b, "#f6fdff", 0.035);
        } else {
          line(a, b, shade(look.metal, 0.5), 0.17);
          line({ x: a.x, y: a.y - 1 }, { x: b.x, y: b.y - 1 }, tones(look.metal)[2], 0.07);
        }
        for (const [i, t] of [0.36, 1, 1.64].entries()) {
          const top = at(t, rail);
          const m = at(t, [1.72, 1.6, 1.78][i]!);
          // The hose: two slack curves down to the mask.
          for (const side of [-1, 1]) {
            ctx.beginPath();
            ctx.moveTo(top.x + side * 0.02 * ppm, top.y);
            ctx.bezierCurveTo(
              top.x + side * 0.2 * ppm,
              top.y + 0.3 * ppm,
              m.x + side * 0.02 * ppm,
              m.y - 0.45 * ppm,
              m.x + side * 0.09 * ppm,
              m.y - 0.16 * ppm,
            );
            ctx.strokeStyle = glow ? veil(light, 0.2) : "#dff0f7";
            ctx.lineWidth = 0.04 * ppm;
            ctx.stroke();
          }
          paintMask(ctx, m, ppm, light, look, glow);
        }
      },
    };
  });
}

function paintMask(
  ctx: Context,
  at: Point,
  ppm: number,
  light: string,
  look: PlaceLook,
  glow: boolean,
) {
  ctx.save();
  ctx.translate(at.x, at.y);
  ctx.scale(ppm * 1.4, ppm * 1.4);
  if (glow) {
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 0.42);
    g.addColorStop(0, veil(light, 0.24));
    g.addColorStop(1, veil(light, 0));
    ctx.fillStyle = g;
    ctx.fillRect(-0.42, -0.42, 0.84, 0.84);
  }
  // A face mask in clear polymer: narrow over the nose, wide at the jaw.
  const shell = () => {
    ctx.beginPath();
    ctx.moveTo(0, -0.21);
    ctx.bezierCurveTo(0.09, -0.21, 0.1, -0.08, 0.17, 0);
    ctx.bezierCurveTo(0.23, 0.1, 0.13, 0.19, 0, 0.19);
    ctx.bezierCurveTo(-0.13, 0.19, -0.23, 0.1, -0.17, 0);
    ctx.bezierCurveTo(-0.1, -0.08, -0.09, -0.21, 0, -0.21);
    ctx.closePath();
  };
  shell();
  ctx.fillStyle = glow ? veil(light, 0.1) : veil(mix(light, "#5d7c8c", 0.45), 0.8);
  ctx.fill();
  ctx.strokeStyle = glow ? veil(light, 0.35) : "#24343d";
  ctx.lineWidth = 0.062;
  ctx.stroke();
  ctx.strokeStyle = glow ? veil("#ffffff", 0.5) : "#f7fcff";
  ctx.lineWidth = 0.026;
  ctx.stroke();
  if (!glow) {
    ctx.strokeStyle = "#24343de0";
    ctx.lineWidth = 0.018;
    ctx.beginPath();
    ctx.moveTo(-0.12, 0.02);
    ctx.quadraticCurveTo(0, -0.09, 0.12, 0.02);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(0, 0.09, 0.065, 0.055, 0, 0, Math.PI * 2);
    ctx.fillStyle = "#33454f";
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(-0.01, 0.08, 0.035, 0.03, 0, 0, Math.PI * 2);
    ctx.fillStyle = "#f2fbff";
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(-0.09, 0.03, 0.022, 0.07, 0.5, 0, Math.PI * 2);
    ctx.fillStyle = "#ffffffd8";
    ctx.fill();
  }
  ctx.restore();
}

/** How wide the bear is across the shoulders, in metres. It is a large bear. */
const BEAR_WIDTH = 2.8;

function bear(
  arena: Arena,
  look: PlaceLook,
  project: Project,
  ppm: number,
  art?: HTMLImageElement,
): Signature[] {
  const shelves = frontOfHouse(arena, "backbar");
  if (!shelves.length) return [];
  const rects = shelves.map((s) => s.rect);
  const x = Math.min(...rects.map((r) => r.x)),
    y = Math.min(...rects.map((r) => r.y));
  const rect = {
    x,
    y,
    width: Math.max(...rects.map((r) => r.x + r.width)) - x,
    height: Math.max(...rects.map((r) => r.y + r.height)) - y,
  };
  const along = rect.height > rect.width;
  const back = (t: number, z: number) => {
    const p = project(
      along ? { x: rect.x + 0.3, y: rect.y + t } : { x: rect.x + t, y: rect.y + rect.height - 0.3 },
    );
    return { x: p.x, y: p.y - z * ppm };
  };
  const length = along ? rect.height : rect.width;
  const middle = back(length / 2, 2.35);
  const width = BEAR_WIDTH * ppm;
  const height = art ? (width * art.naturalHeight) / art.naturalWidth : width * 0.89;
  const bounds = {
    x: Math.min(back(0, 0).x, back(length, 0).x) - ppm,
    y: middle.y - height - ppm * 1.2,
    width: Math.abs(back(0, 0).x - back(length, 0).x) + ppm * 2,
    height: height * 2 + ppm * 2.6,
  };
  return [
    {
      id: "signature-bear",
      owners: shelves.map((s) => s.id),
      rect,
      elevation: { bottom: 1.68, top: 3.6 },
      bounds,
      paint(ctx, pass) {
        const wood = tones(look.wood);
        const quad = (t0: number, t1: number, z0: number, z1: number, color: string) => {
          ctx.beginPath();
          [back(t0, z0), back(t1, z0), back(t1, z1), back(t0, z1)].forEach((p, i) =>
            i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y),
          );
          ctx.closePath();
          ctx.fillStyle = color;
          ctx.fill();
        };
        const mid = length / 2;
        if (pass !== "albedo") {
          // The picture light somebody screwed over it, and never moved.
          const p = back(mid, 3.42);
          const lit = pass === "light";
          const reach = ppm * (lit ? 3 : 0.8);
          const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y + (lit ? ppm * 0.9 : 0), reach);
          g.addColorStop(0, veil(look.light, lit ? 0.7 : 0.4));
          g.addColorStop(lit ? 0.55 : 0.4, veil(look.light, lit ? 0.45 : 0.1));
          g.addColorStop(1, veil(look.light, 0));
          ctx.fillStyle = g;
          ctx.fillRect(p.x - ppm * 3, p.y - ppm, ppm * 6, ppm * 5);
          if (!lit) quad(mid - 0.42, mid + 0.42, 3.36, 3.42, mix(look.light, "#ffffff", 0.5));
          return;
        }
        // The board it is mounted on, standing on the back bar.
        quad(mid - 1.3, mid + 1.3, 1.62, 3.3, shade(look.wood, 0.45));
        for (let i = 0; i < 9; i++)
          quad(
            mid - 1.24 + i * 0.277,
            mid - 1.24 + i * 0.277 + 0.262,
            1.68,
            3.24,
            shade(look.wood, 0.62 + (i % 3) * 0.08),
          );
        quad(mid - 1.36, mid + 1.36, 3.24, 3.34, wood[2]);
        quad(mid - 1.36, mid + 1.36, 1.6, 1.7, wood[0]);
        quad(mid - 0.46, mid + 0.46, 3.38, 3.46, tones(look.metal)[2]);
        const x0 = middle.x - width * 0.56,
          y0 = middle.y - height * 0.44;
        if (art) {
          ctx.save();
          ctx.imageSmoothingQuality = "high";
          ctx.shadowColor = "#000000a8";
          ctx.shadowBlur = ppm * 0.3;
          ctx.shadowOffsetX = ppm * 0.1;
          ctx.shadowOffsetY = ppm * 0.14;
          ctx.drawImage(art, x0, y0, width, height);
          ctx.restore();
        } else paintPlainBear(ctx, { x: middle.x - width * 0.1, y: middle.y }, ppm);
      },
    },
  ];
}

/** The bear without its picture: enough of one that the bar is still Bear's. */
function paintPlainBear(ctx: Context, at: Point, ppm: number) {
  ctx.save();
  ctx.translate(at.x, at.y);
  ctx.scale(ppm, ppm);
  const oval = (x: number, y: number, rx: number, ry: number, color: string) => {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
  };
  oval(0.35, 0.05, 0.95, 0.85, "#5a4126");
  oval(-0.62, -0.5, 0.17, 0.2, "#6b4e2c");
  oval(0.12, -0.6, 0.18, 0.21, "#6b4e2c");
  oval(-0.25, -0.05, 0.62, 0.6, "#86643a");
  oval(-0.45, 0.22, 0.33, 0.27, "#a58556");
  oval(-0.55, 0.1, 0.12, 0.08, "#17120f");
  oval(-0.45, 0.42, 0.2, 0.15, "#3a1512");
  for (const x of [-0.56, -0.34]) oval(x, 0.33, 0.03, 0.07, "#ece2c6");
  for (const x of [-0.55, -0.05]) oval(x, -0.13, 0.05, 0.045, "#120d0a");
  ctx.restore();
}
