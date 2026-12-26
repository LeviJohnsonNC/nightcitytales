/** What the light in a named place comes out of. Every lamp hangs where the room's
 * light already is and is the colour of that light; only its shape is the place's. */
import type { Arena, Point, SceneZone } from "@/engine";
import type { Project } from "./composedPainter";
import type { IndustrialLight } from "./industrialFinish";
import { CASTER_HEIGHT } from "./lampShadow";
import { floorFor } from "./roomFloors";
import { mix, shade, tones, veil, type PlaceLook } from "./placeLook";

/** The same fixture reads differently across the threshold. Matte floors
 * keep the pool and its shadows but never take an image of the emitter. */
export function reflectedLamp(
  look: PlaceLook,
  room: Pick<SceneZone, "kind" | "id">,
): Pick<IndustrialLight, "finish" | "diffuser"> {
  const { finish } = floorFor(look, room);
  switch (finish) {
    case "carpet":
    case "flags":
    case "tatami":
      return {};
    case "boards":
      return { finish: "timber" };
    case "plate":
    case "concrete":
      return { finish: "resin", diffuser: look.lamp };
    default:
      return { finish: "glass", diffuser: look.lamp };
  }
}

type Context = CanvasRenderingContext2D;
/** The height of what shines, so the wall it lights is lit from the right place. */
export const LAMP_HEIGHT: Record<PlaceLook["lamp"], number> = {
  brasslamp: 2.4,
  bulb: 2.4,
  caged: 2.5,
  chandelier: 2.6,
  glasslamp: 2.35,
  lantern: 2.35,
  pendant: 2.4,
  ring: 2.7,
  strip: 2.8,
  tube: 2.7,
};

export function paintRoomLamp(
  ctx: Context,
  project: (p: Point) => Point,
  ppm: number,
  light: IndustrialLight,
  look: PlaceLook,
  glow = false,
) {
  const foot = project(light.centre);
  const at = { x: foot.x, y: foot.y - light.sourceZ! * ppm };
  const color = `#${light.color
    .map((c) =>
      Math.round(c * 255)
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;
  const hot = mix(color, "#fffaf0", 0.72);
  const metal = tones(look.metal);
  ctx.save();
  ctx.translate(at.x, at.y);
  ctx.scale(ppm, ppm);
  const oval = (x: number, y: number, rx: number, ry: number, c: string) => {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = c;
    ctx.fill();
  };
  const hoop = (y: number, rx: number, ry: number, c: string, w: number) => {
    ctx.beginPath();
    ctx.ellipse(0, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.strokeStyle = c;
    ctx.lineWidth = w;
    ctx.stroke();
  };
  const cord = (x: number, from: number, to: number) => {
    ctx.strokeStyle = "#11151b";
    ctx.lineWidth = 0.025;
    ctx.beginPath();
    ctx.moveTo(x, from);
    ctx.lineTo(x, to);
    ctx.stroke();
  };
  const halo = (x: number, y: number, r: number, power: number) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, veil(color, power));
    g.addColorStop(0.45, veil(color, power * 0.32));
    g.addColorStop(1, veil(color, 0));
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  };
  const shape = (points: number[][], c: string) => {
    ctx.beginPath();
    points.forEach(([x, y], i) => (i ? ctx.lineTo(x!, y!) : ctx.moveTo(x!, y!)));
    ctx.closePath();
    ctx.fillStyle = c;
    ctx.fill();
  };
  switch (look.lamp) {
    case "pendant":
    case "brasslamp":
    case "caged": {
      const r = look.lamp === "pendant" ? 0.34 : 0.24;
      if (glow) {
        halo(0, 0.1, 1.05, 0.62);
        oval(0, 0.03, r * 0.92, r * 0.42, veil(color, 0.85));
        oval(0, 0.03, r * 0.5, r * 0.23, hot);
        break;
      }
      cord(0, -1, -0.32);
      if (look.lamp === "caged") {
        shape(
          [
            [-0.13, -0.32],
            [0.13, -0.32],
            [0.2, 0],
            [-0.2, 0],
          ],
          shade(look.metal, 0.75),
        );
        oval(0, 0.03, 0.19, 0.12, mix(color, "#fff6e0", 0.5));
        for (const x of [-0.13, 0, 0.13]) cord(x, -0.05, 0.14);
        hoop(0.03, 0.21, 0.13, metal[2], 0.03);
        break;
      }
      const brass = look.lamp === "brasslamp";
      const c = brass ? metal : tones(mix(look.metal, look.walls.lower, 0.35));
      shape(
        [
          [-0.07, -0.33],
          [0.07, -0.33],
          [r, 0],
          [-r, 0],
        ],
        c[0],
      );
      shape(
        [
          [0.02, -0.33],
          [0.07, -0.33],
          [r, 0],
          [r * 0.45, 0],
        ],
        c[1],
      );
      shape(
        [
          [-0.05, -0.33],
          [-0.02, -0.33],
          [-r * 0.45, 0],
          [-r * 0.72, 0],
        ],
        veil(c[2], 0.75),
      );
      oval(0, 0.01, r, r * 0.46, c[1]);
      oval(0, 0.03, r * 0.9, r * 0.4, mix(color, "#fff2d8", 0.45));
      break;
    }
    case "bulb":
      for (const [x, y] of [
        [-0.42, 0.06],
        [0, 0.16],
        [0.42, 0.02],
      ] as const) {
        if (glow) {
          halo(x, y, 0.62, 0.6);
          oval(x, y, 0.075, 0.09, hot);
        } else {
          cord(x, -0.35, y - 0.12);
          oval(x, y - 0.11, 0.045, 0.06, "#1c1a18");
          oval(x, y, 0.08, 0.1, mix(color, "#fff6e0", 0.45));
        }
      }
      if (!glow) {
        ctx.strokeStyle = "#11151b";
        ctx.lineWidth = 0.03;
        ctx.beginPath();
        ctx.moveTo(-0.95, -0.42);
        ctx.quadraticCurveTo(0, -0.22, 0.95, -0.42);
        ctx.stroke();
      }
      break;
    case "lantern":
      if (glow) {
        halo(0, 0, 1.05, 0.62);
        oval(0, 0, 0.25, 0.31, veil(color, 0.75));
        oval(0, 0.05, 0.13, 0.18, veil(hot, 0.7));
        break;
      }
      cord(0, -1, -0.32);
      oval(0, 0, 0.27, 0.33, mix(color, look.door, 0.45));
      ctx.strokeStyle = "#5a1c1452";
      ctx.lineWidth = 0.018;
      for (let y = -0.24; y <= 0.24; y += 0.08) {
        const w = 0.27 * Math.sqrt(1 - (y / 0.33) ** 2);
        ctx.beginPath();
        ctx.ellipse(0, y, w, w * 0.26, 0, 0, Math.PI);
        ctx.stroke();
      }
      oval(0, -0.31, 0.12, 0.05, "#1b1412");
      oval(0, 0.31, 0.12, 0.05, "#1b1412");
      cord(0, 0.33, 0.5);
      break;
    case "glasslamp": {
      const tints = [color, "#5fc7c0", "#d84f58"];
      for (const [i, x] of [-0.34, 0.02, 0.38].entries()) {
        const y = [0.02, 0.2, -0.08][i]!;
        const c = tints[i]!;
        if (glow) {
          halo(x, y, 0.6, 0.4);
          oval(x, y, 0.13, 0.16, veil(c, 0.7));
          oval(x, y + 0.02, 0.06, 0.08, veil(hot, 0.8));
        } else {
          cord(x, -0.8, y - 0.17);
          oval(x, y, 0.15, 0.18, shade(c, 0.75));
          for (const a of [-0.07, 0, 0.07])
            oval(x + a, y, 0.018, 0.14, veil(mix(c, "#ffffff", 0.5), 0.8));
          oval(x, y - 0.16, 0.06, 0.04, metal[0]);
          oval(x, y + 0.17, 0.045, 0.035, metal[0]);
        }
      }
      break;
    }
    case "chandelier": {
      if (!glow) {
        cord(0, -1, -0.38);
        for (const x of [-0.5, 0.5]) {
          ctx.strokeStyle = metal[1];
          ctx.lineWidth = 0.022;
          ctx.beginPath();
          ctx.moveTo(0, -0.4);
          ctx.lineTo(x, 0);
          ctx.stroke();
        }
        hoop(0, 0.54, 0.25, metal[1], 0.075);
        hoop(-0.025, 0.54, 0.25, metal[2], 0.026);
      } else halo(0, -0.02, 1.25, 0.5);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + 0.3;
        const x = Math.cos(a) * 0.54,
          y = Math.sin(a) * 0.25;
        if (glow) {
          halo(x, y - 0.13, 0.22, 0.75);
          oval(x, y - 0.14, 0.03, 0.055, hot);
        } else {
          ctx.fillStyle = "#e6dcc4";
          ctx.fillRect(x - 0.02, y - 0.1, 0.04, 0.1);
        }
      }
      break;
    }
    case "ring":
      if (!glow) {
        for (const x of [-0.55, 0.55]) cord(x, -0.8, 0);
        hoop(0.03, 0.66, 0.33, shade(look.metal, 0.6), 0.1);
        hoop(0, 0.66, 0.33, mix(color, "#ffffff", 0.5), 0.07);
      } else {
        halo(0, 0.05, 1.35, 0.42);
        hoop(0.01, 0.66, 0.33, veil(color, 0.4), 0.2);
        hoop(0, 0.66, 0.33, color, 0.085);
        hoop(0, 0.66, 0.33, hot, 0.035);
      }
      break;
    case "strip":
    case "tube":
      break;
  }
  ctx.restore();
}

const inRect = (p: Point, r: { x: number; y: number; width: number; height: number }) =>
  p.x > r.x && p.x < r.x + r.width && p.y > r.y && p.y < r.y + r.height;

/** Hang each lamp where nobody has to look past it at a tall shelf. A lamp is drawn high
 * over the spot it lights, so one a little in front of a bookcase was drawn across it. */
export function clearOfTall<
  T extends { centre: Point; sourceZ?: number; bounds?: Parameters<typeof inRect>[1] },
>(arena: Arena, lamps: T[], project: Project): T[] {
  const tall = (arena.environment?.props ?? []).flatMap((p) => {
    const height = CASTER_HEIGHT[p.art]?.height ?? 0;
    const rect = arena.cover?.find((c) => c.id === p.coverId)?.rect;
    return rect && height >= 1.4 ? [{ rect, height }] : [];
  });
  if (!tall.length) return lamps;
  // How far toward whoever is looking a metre down the picture is, on the ground.
  const [o, x] = [project({ x: 0, y: 0 }), project({ x: 1, y: 0 })];
  const down = Math.hypot(x.x - o.x, x.y - o.y) / (2 * Math.abs(x.y - o.y));
  /** Whether a lamp hung over this spot is drawn over any of them. */
  const over = (c: Point, z: number) =>
    tall.some(({ rect, height }) =>
      [-0.6, 0, 0.6].some((side) =>
        [z - 0.15, z + 0.3].some((lamp) => {
          for (let up = 0; up <= height; up += 0.2) {
            const back = (lamp - up) * down;
            if (inRect({ x: c.x + side - back, y: c.y + back }, rect)) return true;
          }
          return false;
        }),
      ),
    );
  const steps = [-3, -2, -1, 0, 1, 2, 3]
    .flatMap((dx) => [-3, -2, -1, 0, 1, 2, 3].map((dy) => ({ dx, dy })))
    .sort((a, b) => Math.hypot(a.dx, a.dy) - Math.hypot(b.dx, b.dy));
  return lamps.map((lamp) => {
    const z = lamp.sourceZ ?? 2.2;
    const { bounds, centre } = lamp;
    const free = steps
      .map(({ dx, dy }) => ({ x: centre.x + dx, y: centre.y + dy }))
      .find(
        (c) =>
          !over(c, z) &&
          (!bounds ||
            inRect(c, {
              x: bounds.x + 0.8,
              y: bounds.y + 0.8,
              width: bounds.width - 1.6,
              height: bounds.height - 1.6,
            })),
      );
    return free ? { ...lamp, centre: free } : lamp;
  });
}
