/**
 * Night in composed scenes: one ambient colour every surface is multiplied by, and a
 * few local lights that add to it.
 *
 * Presentation only. The ambient is a tint on the scene's own sprites (ground,
 * buildings, props, people), never a dark layer over the finished frame, so the
 * movement squares, shot lines and labels keep their colour. A local light is drawn
 * twice from the same numbers: into a companion sprite for each surface it falls on
 * (`composedEnvironment.ts`), and as a tint for whatever stands in it (`lightAt`),
 * so a person under the streetlight is lit by the same pool the pavement is.
 *
 * Every light is placed from saved geometry: the shop's bays and entrance, the saved
 * streetlight. Nothing here moves a wall, a door, a cover piece or a shot line.
 */
import type { Point, Rect, SceneEnvironment, SceneStructure } from "@/engine";
import { lightOf, type PlaceLook } from "./placeLook";
import { reaches, shadowHeight, type ShadeBox } from "../people/lightReach";
import { LAMP_SHADOW } from "./lampShadow";
import { outdoorNight } from "./outdoorLight";

export type Rgb = readonly [number, number, number];

/**
 * The numbers. `ambient` multiplies every lit surface (1 is the art as painted);
 * a light's `intensity` is what it adds at its brightest, in the same units, so a
 * surface under the lamp's centre shows `ambient + intensity` of its painted colour.
 */
export const INTERSECTION_NIGHT = {
  ambient: [0.53, 0.57, 0.64] as Rgb,
  /**
   * Per-material multipliers over the ground, on top of the ambient: asphalt goes a
   * little deeper and cooler, paving a little warmer, so the two stop reading alike.
   * Cool ambient recesses frame warm occupied frontages; overlays keep their own colours.
   */
  grade: {
    asphalt: [0.86, 0.9, 0.95] as Rgb,
    paving: [1, 0.96, 0.86] as Rgb,
  },
  /**
   * How far past the art's own colour a lit surface may go. A canvas stores light up
   * to 1, and painted asphalt is dark: at 1 a streetlight barely shows. The light
   * sprites are multiplied by this; the tint on people and props is capped at the art.
   */
  gain: 2.5,
  /** The saved streetlight beside the shop. Heights are presentation, not geometry. */
  lamp: {
    poleHeight: 5.6,
    /** Arm length, out from the facade over the pavement. */
    arm: 1.5,
    color: [1, 0.8, 0.56] as Rgb,
    // Keep the shop pool local; windows and the entrance supply the warmer accents.
    intensity: 0.92,
    radius: 5.8,
  },
  /** Spill from each lit shop window onto the pavement in front of it. */
  window: { color: [1, 0.66, 0.36] as Rgb, intensity: 1.08, reach: 5.8, spread: 0.85 },
  /** The downlight under the shutter housing. */
  entrance: { color: [1, 0.74, 0.46] as Rgb, intensity: 0.95, radius: 2.8, out: 0.9 },
  /**
   * The secondary source: a few occupied homes (`litHomeWindows`). Dimmer and warmer
   * than the shop, so the shop stays the focal point: the room as lit through its
   * curtains, the glass's own faint glow, and the light on the sill and wall round it.
   */
  home: { color: [1, 0.7, 0.42] as Rgb, room: 0.34, glass: 0.055, surround: 0.18 },
  /**
   * The shop's display round the corner (`streetfront.ts`): its window spill, as a
   * share of the shopfront's, and the light its neon name throws on the render.
   */
  returnDisplay: 0.85,
  neon: [1, 0.12, 0.48] as Rgb,
  blade: { color: [1, 0.08, 0.42] as Rgb, intensity: 0.58, radius: 5.1 },
  /** The scene's other saved lamps and signs, which keep their small drawings. */
  streetLamp: { color: [1, 0.74, 0.43] as Rgb, intensity: 0.72, radius: 5.35 },
  sign: { color: [0.32, 0.8, 0.78] as Rgb, intensity: 0.28, radius: 2.6 },
};
export type NightLighting = typeof INTERSECTION_NIGHT & {
  /** How strongly every lamp shows against the sky: 1 at night, far less by day. */
  strength?: number;
};

// Keep the painted street's contrast. Give service lanes a colder sky
// and hold the club's blacks down so the stage lights read from Overview.
const profiles: Partial<Record<SceneEnvironment["recipe"], NightLighting>> = {
  garage: { ...INTERSECTION_NIGHT, ambient: [0.31, 0.39, 0.5] },
  warehouse: { ...INTERSECTION_NIGHT, ambient: [0.37, 0.43, 0.53] },
  office: { ...INTERSECTION_NIGHT, ambient: [0.37, 0.44, 0.52] },
  nightclub: { ...INTERSECTION_NIGHT, ambient: [0.37, 0.32, 0.51] },
  intersection: INTERSECTION_NIGHT,
  alley: {
    ...INTERSECTION_NIGHT,
    ambient: [0.45, 0.55, 0.69],
    streetLamp: { color: [1, 0.61, 0.32], intensity: 0.92, radius: 6.7 },
  },
  residential: {
    ...INTERSECTION_NIGHT,
    ambient: [0.48, 0.54, 0.72],
    streetLamp: { color: [1, 0.72, 0.39], intensity: 0.82, radius: 6.1 },
  },
};
export function nightFor(
  env: Pick<SceneEnvironment, "recipe" | "interior" | "outdoors"> | undefined,
  look?: PlaceLook,
) {
  if (!env) return undefined;
  const outdoor = ["intersection", "alley", "residential"].includes(env.recipe);
  if (outdoor === !!env.interior) return undefined;
  const profile = profiles[env.recipe];
  if (env.outdoors && profile) return outdoorNight(profile, env.outdoors);
  return look && profile ? { ...profile, ambient: lightOf(look.ambient) } : profile;
}

/** A light overhead, round unless a strip has a directional diffuser. */
export interface PoolLight {
  /** Vertical extent in world y, as a fraction of radius (0, 1]. */
  spreadY?: number;
  /** Surface response of an overhead fixture. Diffuse materials omit it. */
  finish?: "resin" | "glass" | "wet" | "timber";
  /** Shape returned by a polished room floor. */
  diffuser?: PlaceLook["lamp"];
  /** Interior room clipping, shared by surface light and actor tint. */
  bounds?: Rect;
  /** Open connections on the ground only. The room still bounds the wall wash. */
  passages?: readonly Rect[];
  /** Height of the visible emitter, when different from a street lamp. */
  sourceZ?: number;
  kind: "pool";
  centre: Point;
  radius: number;
  color: Rgb;
  intensity: number;
}

/** A fan thrown out of an opening in a wall onto the ground in front of it. */
export interface SpillLight {
  kind: "spill";
  /** The wall's ground line: `origin` + s*`along`, and `out` points away from the wall. */
  origin: Point;
  along: Point;
  out: Point;
  s0: number;
  s1: number;
  reach: number;
  spread: number;
  color: Rgb;
  intensity: number;
}

export type GroundLight = PoolLight | SpillLight;

/** Pool falloff: full at the centre, smooth to nothing at the radius. */
export const poolFalloff = (t: number) => (t >= 1 ? 0 : (1 - t * t) ** 2);
/** Spill falloff with distance from the wall, as a fraction of its reach. */
export const spillFalloff = (t: number) => (t >= 1 || t < 0 ? 0 : (1 - t) ** 1.6);

/** How much of a light reaches a ground point, before colour. */
export function lightAmount(light: GroundLight, p: Point): number {
  if (light.kind === "pool") {
    if (light.bounds && !inside(p, light.bounds) && !light.passages?.some((r) => inside(p, r)))
      return 0;
    return (
      light.intensity *
      poolFalloff(
        Math.hypot(p.x - light.centre.x, (p.y - light.centre.y) / (light.spreadY ?? 1)) /
          light.radius,
      )
    );
  }
  const dx = p.x - light.origin.x;
  const dy = p.y - light.origin.y;
  const s = dx * light.along.x + dy * light.along.y;
  const out = dx * light.out.x + dy * light.out.y;
  if (out < 0 || out > light.reach) return 0;
  const widen = (light.spread * out) / light.reach;
  if (s < light.s0 - widen || s > light.s1 + widen) return 0;
  return light.intensity * spillFalloff(out / light.reach);
}

const inside = (p: Point, r: Rect) =>
  p.x > r.x && p.x < r.x + r.width && p.y > r.y && p.y < r.y + r.height;

/** True for the masses light cannot pass into: buildings, not fences or partitions. */
export const blocksLight = (s: SceneStructure) =>
  s.style !== "mesh-fence" && s.style !== "interior-wall";

/**
 * The light reaching a point on the ground, added over the ambient. Inside a
 * building's footprint it is nothing: the pavement's light does not pass through
 * walls, and the cutaway floor is lit by nothing but the night.
 */
export function lightAt(
  lights: readonly GroundLight[],
  structures: readonly SceneStructure[],
  p: Point,
): [number, number, number] {
  const sum: [number, number, number] = [0, 0, 0];
  if (structures.some((s) => blocksLight(s) && inside(p, s.rect))) return sum;
  for (const light of lights) {
    const k = lightAmount(light, p);
    if (k <= 0) continue;
    for (let c = 0; c < 3; c++) sum[c] = sum[c]! + light.color[c]! * k;
  }
  return sum;
}

/** A Phaser tint: the ambient plus any light, each channel capped at the art's own colour. */
export function tintFor(ambient: Rgb, light: readonly number[] = [0, 0, 0], under = 0xffffff) {
  const u = [(under >> 16) & 255, (under >> 8) & 255, under & 255];
  const channel = (c: number) =>
    Math.round(Math.min(1, ambient[c]! + (light[c] ?? 0)) * u[c]!) & 255;
  return (channel(0) << 16) | (channel(1) << 8) | channel(2);
}

const css = (color: Rgb, alpha: number) =>
  `rgba(${color.map((v) => Math.round(v * 255)).join(",")},${Math.max(0, Math.min(1, alpha)).toFixed(4)})`;

/**
 * Paint a light's ground footprint, for a canvas that is about to be multiplied by
 * the surface it falls on. It is the same falloff `lightAt` reads, sampled into
 * gradient stops, drawn through the scene's own projection so a circle on the
 * ground is the right ellipse on screen. Additive: set `lighter` before calling.
 */
export function paintGroundLight(
  ctx: CanvasRenderingContext2D,
  project: (p: Point) => Point,
  light: GroundLight,
  /** Screen pixels the plane is raised: a roof. */
  lift = 0,
) {
  const STOPS = 8;
  const o = project({ x: 0, y: 0 });
  const ex = project({ x: 1, y: 0 });
  const ey = project({ x: 0, y: 1 });
  ctx.save();
  // world metres -> screen, the same affine map everything else is drawn with
  ctx.transform(ex.x - o.x, ex.y - o.y, ey.x - o.x, ey.y - o.y, o.x, o.y - lift);
  if (light.kind === "pool") {
    if (light.bounds) {
      const r = light.bounds;
      ctx.beginPath();
      ctx.rect(r.x, r.y, r.width, r.height);
      for (const gap of light.passages ?? []) ctx.rect(gap.x, gap.y, gap.width, gap.height);
      ctx.clip();
    }
    const { x, y } = light.centre;
    if (light.spreadY) {
      ctx.translate(0, y * (1 - light.spreadY));
      ctx.scale(1, light.spreadY);
    }
    const g = ctx.createRadialGradient(x, y, 0, x, y, light.radius);
    for (let i = 0; i <= STOPS; i++) {
      const t = i / STOPS;
      g.addColorStop(t, css(light.color, light.intensity * poolFalloff(t)));
    }
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, light.radius, 0, Math.PI * 2);
    ctx.fill();
    if (light.finish && !lift) {
      ctx.clip();
      paintHighlights(ctx, light, light.finish);
    }
  } else {
    // a window's fan has no hard side: its edges are feathered by the blur
    ctx.filter = `blur(${Math.max(1, Math.hypot(ex.x - o.x, ex.y - o.y) * 0.4)}px)`;
    const at = (s: number, out: number) => ({
      x: light.origin.x + light.along.x * s + light.out.x * out,
      y: light.origin.y + light.along.y * s + light.out.y * out,
    });
    const mid = (light.s0 + light.s1) / 2;
    const a = at(mid, 0);
    const b = at(mid, light.reach);
    const g = ctx.createLinearGradient(a.x, a.y, b.x, b.y);
    for (let i = 0; i <= STOPS; i++) {
      const t = i / STOPS;
      g.addColorStop(t, css(light.color, light.intensity * spillFalloff(t)));
    }
    const fan = [
      at(light.s0, 0),
      at(light.s1, 0),
      at(light.s1 + light.spread, light.reach),
      at(light.s0 - light.spread, light.reach),
    ];
    ctx.beginPath();
    fan.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.closePath();
    ctx.fillStyle = g;
    ctx.fill();
  }
  ctx.restore();
}

/** A light colour as a CSS colour at a given strength, for painters that add a glow. */
export const lightColor = css;

/** Short cast behind a standing figure. Blend directions across overlapping
 * pools, so walking past a lamp never flips a full-length shadow. The offset
 * is capped inside a square. Wall spill is diffuse and casts no silhouette. */
export function figureShadow(
  lights: readonly GroundLight[],
  p: Point,
  solids?: readonly ShadeBox[],
) {
  let x = 0,
    y = 0,
    weight = 0;
  for (const light of lights) {
    if (light.kind !== "pool") continue;
    let amount = lightAmount(light, p);
    if (!amount) continue;
    const height = light.sourceZ ?? (solids ? LAMP_SHADOW.poolZ : 4);
    if (solids?.length)
      amount *= reaches(shadowHeight(solids, { ...light.centre, z: height }, p), 0.85);
    const k = amount / height;
    x += (p.x - light.centre.x) * k;
    y += (p.y - light.centre.y) * k;
    weight += amount;
  }
  const length = Math.hypot(x, y);
  if (length < 0.012) return null;
  const scale = Math.min(0.86 / length, 1.7 / weight);
  return {
    end: { x: p.x + x * scale, y: p.y + y * scale },
    alpha: Math.min(0.36, weight * 0.9, length * 2),
  };
}

/** What a thing is made to look by the light on two edges of it, at its top and at its foot. */
const exposed = (
  night: NightLighting,
  wreck: boolean,
  light: Rgb | readonly number[],
  v: number,
) => {
  const [top, foot] = wreck ? [0.74, 0.37] : [1.1, 0.46];
  const gain = top + (foot - top) * v,
    ambient = 1.08 - 0.25 * v;
  return tintFor(
    [night.ambient[0] * ambient, night.ambient[1] * ambient, night.ambient[2] * ambient],
    light.map((c) => c * night.gain * gain),
  );
};
/** The top of a shelf sees the overhead light. Its base gets the same
 * colour at lower exposure. Sample inside the two visible sides rather
 * than tinting a whole rack from its centre. Screen x follows world x+y. */
export function propTints(
  night: NightLighting,
  lights: readonly GroundLight[],
  structures: readonly SceneStructure[],
  r: Rect,
  wreck: boolean,
) {
  const sample = (t: number) =>
    lightAt(lights, structures, { x: r.x + r.width * t, y: r.y + r.height * t });
  const left = sample(0.13),
    right = sample(0.87);
  return [
    exposed(night, wreck, left, 0),
    exposed(night, wreck, right, 0),
    exposed(night, wreck, left, 1),
    exposed(night, wreck, right, 1),
  ] as const;
}
/** One length of something long, a shipping container, lit as a piece of the whole of it: where
 * it meets the next length the two agree, so that no seam shows. `along` is the way it runs, and
 * `down` how far below this one the next is drawn, as a share of its picture's height. */
export function lengthTints(
  night: NightLighting,
  lights: readonly GroundLight[],
  structures: readonly SceneStructure[],
  r: Rect,
  wreck: boolean,
  along: "x" | "y",
  down: number,
) {
  const sample = (m: number) =>
    lightAt(
      lights,
      structures,
      along === "x" ? { x: r.x + m, y: r.y + r.height / 2 } : { x: r.x + r.width / 2, y: r.y + m },
    );
  // The next length begins half way across this one's picture, so it is there that they agree.
  const left = sample(0),
    seam = sample(along === "x" ? r.width : r.height);
  const right = seam.map((c, i) => Math.max(0, 2 * c - left[i]!));
  return [
    exposed(night, wreck, left, down),
    exposed(night, wreck, right, -down),
    exposed(night, wreck, left, 1 + down),
    exposed(night, wreck, right, 1 - down),
  ] as const;
}

/** Broken highlights from a linear diffuser. Work in ground metres on the
 * same clipped, shadowed pass as its lamp. Longitudinal scratches break up
 * the return on resin, water gives short transverse ripples. No frame noise. */
function paintHighlights(
  ctx: CanvasRenderingContext2D,
  light: PoolLight,
  finish: NonNullable<PoolLight["finish"]>,
) {
  const wet = finish === "wet",
    glass = finish === "glass",
    timber = finish === "timber";
  const { centre, sourceZ = 3 } = light;
  const near = Math.min(sourceZ * 0.62, light.radius * 0.45);
  const strength = light.intensity * (glass ? 1.12 : wet ? 1.03 : timber ? 0.42 : 0.68);
  const [red, green, blue] = light.color;
  const color: Rgb = [red * 0.8 + 0.2, green * 0.8 + 0.2, blue * 0.8 + 0.2];
  ctx.save();
  ctx.translate(centre.x + near, centre.y - near);
  // Ground x + y is horizontal on the screen.
  ctx.rotate(Math.PI / 4);
  const length = Math.min(wet ? 2.3 : glass ? 1.6 : 1.85, light.radius * 0.44);
  const width = wet ? 0.36 : glass ? 0.72 : 0.85;
  ctx.save();
  ctx.scale(width, length);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  g.addColorStop(0, css(color, strength * 0.63));
  g.addColorStop(0.3, css(light.color, strength * 0.36));
  g.addColorStop(1, css(light.color, 0));
  ctx.fillStyle = g;
  ctx.fillRect(-1, -1, 2, 2);
  ctx.restore();
  // Stable grain in world space, including cropped shadow patch replays.
  const seed = Math.abs(centre.x * 0.621 + centre.y * 0.417);
  for (let i = 0; i < 63; i++) {
    const t = 2 * ((seed + i * 0.61803399) % 1) - 1;
    const side = Math.sin(i * 13.39 + seed) * width * 0.52;
    const span = width * (0.12 + (i % 7) * 0.083);
    ctx.fillStyle = css(color, strength * (1 - t * t) * (0.15 + 0.085 * (i % 5)));
    if (wet) ctx.fillRect(side - span / 2, t * length, span, 0.018 + (i % 5) * 0.012);
    else ctx.fillRect(side * 0.95, t * length, 0.014 + (i % 3) * 0.012, span * 0.68);
  }
  if (light.diffuser) {
    // Rings and individual bulbs appear in stone. Rough coatings spread
    // the light into a broken streak rather than a polished mirror image.
    const lamp = light.diffuser;
    const sharp = glass ? 0.83 : 0.42;
    ctx.rotate(-Math.PI / 4);
    for (const [w, glow] of [
      [0.4, 0.23],
      [0.18, 0.52],
      [0.068, 0.94],
    ] as const) {
      const ink = css(color, strength * sharp * glow);
      ctx.fillStyle = ctx.strokeStyle = ink;
      ctx.lineWidth = w;
      if (lamp === "ring" || lamp === "chandelier") {
        ctx.beginPath();
        ctx.arc(0, 0, 0.57, 0.15, Math.PI * 1.94);
        if (lamp === "chandelier") ctx.setLineDash([0.17, 0.29]);
        ctx.stroke();
      } else if (lamp === "strip" || lamp === "tube") {
        for (const x of [-0.84, 0.04]) ctx.fillRect(x, -w / 2, 0.8, w);
      } else {
        ctx.beginPath();
        ctx.ellipse(0, 0, 0.125 + w * 0.55, 0.125 + w * 0.55, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (glass || finish === "resin") {
    ctx.rotate(-Math.PI / 4);
    for (const [w, alpha] of [
      [0.35, 0.16],
      [0.14, 0.29],
      [0.052, 0.58],
    ] as const) {
      ctx.fillStyle = css(color, strength * alpha);
      ctx.fillRect(-0.66, -w / 2, 0.56, w);
      ctx.fillRect(0.02, -w / 2, 0.6, w);
    }
  }
  ctx.restore();
}

/** A soft key on the side facing the local lamp and darker boots. Use the
 * cast shadow's screen direction, keeping the fill symmetric in unlit areas.
 * As with propTints, the order is upper left, upper right, lower left, lower right. */
/** The same light as numbers, for somebody drawn in it instead of tinted afterwards. */
export function figureLight(ambient: Rgb, light: readonly number[] = [0, 0, 0]) {
  const fill = (v: number) =>
    [0.07, 0.04, 0].map((warm, c) =>
      Math.min(1.25, ambient[c]! + v + warm + (light[c] ?? 0)),
    ) as unknown as [number, number, number];
  return { low: fill(0.26), high: fill(0.52) };
}
export function figureTints(
  ambient: Rgb,
  light: readonly number[] | undefined,
  under: number,
  shadowX: number,
) {
  const side = Math.max(-1, Math.min(1, shadowX * 2)) * 0.18;
  const fill = (v: number) =>
    tintFor([ambient[0] + v + 0.07, ambient[1] + v + 0.04, ambient[2] + v], light, under);
  return [
    fill(0.52 + side),
    fill(0.52 - side),
    fill(0.26 + side * 0.5),
    fill(0.26 - side * 0.5),
  ] as const;
}
