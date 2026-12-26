/** Life at the edges of the action. The only moving parts are a few
 * pooled images. No timers, particle managers, extra draw surfaces or
 * changes to what the player can shoot, see, click or walk through. */
import type Phaser from "phaser";
import { seededRng, type Arena, type Point, type Rect } from "@/engine";
import { AIR_SHEET, airSheet, type Mark } from "./airSheet";
import { standingWater } from "./afterRain";
import type { Project } from "./composedPainter";
import { quayLights, scuppers } from "./heywood";
import type { GroundLight } from "./nightLighting";
import { PLACE_LOOKS, type PlaceLook } from "./placeLook";
import { GRID_DEPTH } from "./propPresentation";

const middle = (r: Rect) => ({ x: r.x + r.width * 0.5, y: r.y + r.height * 0.5 });
const contains = (p: Point, r: Rect) =>
  p.x >= r.x && p.y >= r.y && p.x <= r.x + r.width && p.y <= r.y + r.height;
export const raining = (arena: Arena) =>
  arena.key === "skirmish:yard" || arena.environment?.outdoors?.weather === "rain";

/** Keep a splash out of the shelter of structures and the footprints
 * of props. A wet street after rain is quiet. */
export function dropsFor(arena: Arena) {
  const env = arena.environment;
  if (!env || !raining(arena)) return [];
  const water = standingWater(arena);
  if (!water) return [];
  const rand = seededRng(419 + env.seed);
  const spots: Point[] = [];
  for (let i = 0; i < 480 && spots.length < 48; i++) {
    const p = { x: rand() * arena.extent.width, y: rand() * arena.extent.height };
    if (
      water(p.x, p.y) < 0.28 ||
      env.structures.some((s) => contains(p, s.rect)) ||
      arena.cover?.some((q) => contains(p, q.rect))
    )
      continue;
    spots.push(p);
  }
  return spots;
}
export function vapourFor(arena: Arena) {
  const env = arena.environment;
  if (!env || env.interior) return [];
  if (arena.key === "skirmish:yard") return scuppers(arena.extent);
  return env.dressing
    .filter((d) => d.kind === "drain")
    .slice(0, 3)
    .map((d) => d.position);
}

/** A fixed fight and an atlas encounter have different map keys. The club
 * gets the same stencil at either entrance, including on a saved return. */
export function projectionAt(arena: Arena, look?: PlaceLook) {
  if (arena.key === "skirmish:club" || (look && look === PLACE_LOOKS["d4"]))
    return { skull: true, print: 0xff335c, beam: 0xdd387c };
  if (!look?.stage) return null;
  const [print, beam] = look.stage;
  return { skull: false, print: parseInt(print.slice(1), 16), beam: parseInt(beam.slice(1), 16) };
}

export function airFor(
  scene: Phaser.Scene,
  arena: Arena,
  look: PlaceLook | undefined,
  lights: GroundLight[],
  project: Project,
  ppm: number,
) {
  const env = arena.environment!;
  const dock = arena.key === "skirmish:yard";
  const film = projectionAt(arena, look);
  const dance = env.zones.find((z) => z.kind === "dance")?.rect;
  const road = env.zones.find((z) => z.kind === "road" || z.kind === "workbay")?.rect;
  const rand = seededRng(501 + env.seed);
  const down = GRID_DEPTH - 4;
  airSheet(scene, !!film?.skull);
  const mark = (name: Mark, tint: number, layer = down) =>
    scene.add
      .image(0, 0, AIR_SHEET, name)
      .setDepth(layer)
      .setBlendMode("ADD")
      .setTint(tint)
      .setVisible(false);
  const marks = (pos: Point[], name: Mark, ink: number, layer = down) =>
    pos.map((p, i) => ({
      p: project(p),
      ink,
      stamp: mark(name, ink, layer),
      seed: rand(),
      i,
    }));
  // Use several impact sites per stamp and move the stamp only at the
  // beginning of a new ripple. A wet patch itself never slides about.
  const sites = dropsFor(arena).map(project);
  const impacts = sites
    .slice(0, 16)
    .map((_, i) => ({ stamp: mark("ripple", i % 3 ? 0x8ccbf1 : 0xffdfae), seed: rand(), i }));
  const plumes = marks(
    vapourFor(arena).flatMap((p) => [p, p, p]),
    "mist",
    0xadcee4,
    1070,
  );
  const signs = marks(
    env.dressing
      .filter((d) => d.kind === "sign")
      .slice(0, 4)
      .map((d) => d.position),
    "spark",
    0x4bede3,
  );
  const dust = lights
    .flatMap((l) => (l.kind === "pool" && l.intensity > 0.15 ? [l] : []))
    .slice(0, 8)
    .map((l, i) => {
      const color = l.color.reduce<number>(
        (v, a) => 256 * v + Math.round(255 * Math.min(1, 0.24 + 0.82 * a)),
        0,
      );
      return { p: project(l.centre), phase: rand() * 6.28, i, stamp: mark("dust", color, 1040) };
    });
  const running = dock
    ? quayLights(arena.extent).map((l, i) => ({
        p: project(l),
        i,
        stamp: mark("spark", l.red ? 0xff4b30 : 0x58ddff),
      }))
    : [];
  const projector =
    dance && film
      ? {
          p: project(middle(dance)),
          span: Math.min(dance.width, dance.height, 6),
          die: mark("print", film.print),
          beam: mark("sweep", film.beam, 1080).setOrigin(0.07, 0.5),
        }
      : null;
  const lane =
    road && (env.recipe === "garage" || !env.interior)
      ? {
          p: project(middle(road)),
          x: road.width >= road.height,
          length: Math.max(road.width, road.height),
          beams: [
            mark("sweep", 0xd0e6ff).setOrigin(0.06, 0.5),
            mark("sweep", 0xffedd6).setOrigin(0.06, 0.5),
          ],
        }
      : null;
  function draw(
    ms: number,
    reduced: boolean,
    lean: boolean,
    power: boolean,
    rig: boolean,
    level: number,
  ) {
    const now = reduced ? 0 : ms * 0.001;
    if (projector) {
      const { die, beam, p, span } = projector;
      const show = power && rig;
      // Narrow enough to stay inside the dance floor. It is a light
      // on the staged scene, never drawn on top of the plan or people.
      const wave = Math.sin(now * 0.57),
        swing = Math.sin(now * 0.83);
      const x = p.x + ppm * 0.67 * wave,
        y = p.y + ppm * 0.21 * swing;
      die
        .setVisible(show)
        .setPosition(x, y)
        .setDisplaySize(ppm * span * 1.03, ppm * span * 0.56)
        .setAlpha((0.59 + 0.08 * swing) * level)
        .setRotation(-0.13 + 0.12 * swing);
      beam
        .setVisible(show && !lean)
        .setPosition(p.x - ppm * 2.6, p.y - ppm * 5.7)
        .setRotation(Math.atan2(5.7 + 0.21 * swing, 2.6 + 0.67 * wave))
        .setDisplaySize(ppm * 7.3, ppm * 3.3)
        .setAlpha(0.31 * level);
    }
    for (const { stamp, p, seed } of signs) {
      stamp
        .setVisible(power && env.outdoors?.state !== "ruined")
        .setPosition(p.x, p.y)
        .setDisplaySize(4.4 * ppm, 1.45 * ppm)
        .setAlpha(0.19 + 0.055 * Math.cos(now * 2.2 + seed * 3));
    }
    for (const { stamp, p, i } of running) {
      const wave = 0.5 + 0.5 * Math.sin(i * 4.1 + now * 2.8);
      stamp
        .setVisible(power)
        .setPosition(p.x, p.y + ppm * (0.93 + wave * 0.3))
        .setDisplaySize(ppm * (0.77 + wave * 0.22), ppm * 2.55)
        .setAlpha(0.11 + 0.13 * wave);
    }
    for (const { stamp, p, seed, i } of plumes) {
      const show = !reduced && (!lean || i % 3 === 0);
      stamp.setVisible(show);
      if (!show) continue;
      const t = (now * (0.23 + 0.044 * seed) + (i % 3) / 3 + seed * 0.12) % 1;
      const size = ppm * (0.68 + 2.85 * t);
      stamp
        .setDisplaySize(size, size * 1.15)
        .setPosition(
          p.x - ppm * (t * 0.78 + 0.21 * Math.sin(t * 7 + seed * 5)),
          p.y + ppm * (0.25 - 2.45 * t),
        )
        .setAlpha(level * (lean ? 0.28 : 0.19) * Math.sin(t * Math.PI))
        .setRotation((0.5 - t) * (0.4 + seed));
    }
    for (const { stamp, p, phase, i } of dust) {
      const show = !reduced && power && rig && i < (lean ? 2 : 8);
      stamp.setVisible(show);
      if (!show) continue;
      const t = now * 0.34 + phase;
      stamp
        .setDisplaySize(ppm * 2.8, ppm * 3.6)
        .setPosition(p.x + ppm * 0.3 * Math.sin(t), p.y - ppm * (1.1 + 0.48 * Math.cos(t)))
        .setAlpha(level * (0.5 + 0.14 * Math.sin(t * 1.41)))
        .setRotation(0.27 * Math.sin(t));
    }
    if (lane) {
      const f = ((now + ((env.seed >>> 0) % 23)) % 23) / 5.8,
        angle = lane.x ? Math.PI / 6 : -Math.PI / 6;
      const show = f <= 1 && !reduced && power;
      for (const [i, beam] of lane.beams.entries()) {
        beam.setVisible(show);
        if (!show) continue;
        const progress = (f - 0.58) * lane.length * 1.3;
        const a = progress * ppm,
          b = (i - 0.5) * ppm * 1.15;
        beam
          .setPosition(
            lane.p.x + a * Math.cos(angle) - b * Math.sin(angle),
            lane.p.y + a * Math.sin(angle) + b * Math.cos(angle),
          )
          .setRotation(angle)
          .setDisplaySize(7.3 * ppm, 1.94 * ppm)
          .setAlpha(level * 0.34 * Math.sin(f * Math.PI));
      }
    }
    for (const { stamp, seed, i } of impacts) {
      const t = now * (1.3 + 0.54 * seed) + seed * 12;
      const phase = t % 1;
      const show = !reduced && phase < 0.79 && i < (lean ? 7 : 16);
      stamp.setVisible(show);
      if (!show) continue;
      const p = sites[(i + Math.floor(t) * 17) % sites.length]!;
      const size = ppm * (0.07 + phase * (0.6 + 0.37 * seed));
      stamp
        .setPosition(p.x, p.y)
        .setDisplaySize(size, size * 0.52)
        .setAlpha(level * 0.7 * (1 - phase / 0.79));
    }
  }
  return draw;
}
