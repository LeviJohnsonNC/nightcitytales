/** Cached rain film. Dark substrate and source-coloured reflections share one wetness field. */
import type { Arena, Point, Rect, SceneEnvironment } from "@/engine";
import { gleams, openAt } from "./openFloor";
const inside = (x: number, y: number, r: Rect) =>
  x >= r.x && y >= r.y && x <= r.x + r.width && y <= r.y + r.height;
const smooth = (v: number) => {
  const t = Math.max(0, Math.min(1, v));
  return t * t * (3 - 2 * t);
};
const random = (x: number, y: number) => {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
};
function noise(x: number, y: number) {
  const ix = Math.floor(x),
    iy = Math.floor(y),
    a = smooth(x - ix),
    b = smooth(y - iy);
  return (
    (random(ix, iy) * (1 - a) + random(ix + 1, iy) * a) * (1 - b) +
    (random(ix, iy + 1) * (1 - a) + random(ix + 1, iy + 1) * a) * b
  );
}
/** Continuous in world space; gutter pooling is independent of camera and light. */
export function rainWetness(x: number, y: number, gutter = 0) {
  return smooth(
    (noise(x * 0.42, y * 0.42) * 0.72 +
      noise(x * 2.3, y * 2.3) * 0.2 +
      noise(x * 6, y * 6) * 0.08 +
      0.22 * gutter -
      0.43) *
      10,
  );
}
/** Exposed edges of the carriageway union. Crosswalks and overlapping road zones
 * must not create fictitious gutters across the middle of the intersection. */
export function roadEdges(env: SceneEnvironment): { a: Point; b: Point }[] {
  const roads = env.zones
    .filter((z) => ["road", "intersection", "crosswalk", "alley"].includes(z.kind))
    .map((z) => z.rect);
  const edges: { a: Point; b: Point }[] = [];
  for (const r of roads) {
    for (const horizontal of [true, false]) {
      const start = horizontal ? r.x : r.y;
      const end = start + (horizontal ? r.width : r.height);
      for (const far of [false, true]) {
        const fixed = horizontal ? r.y + (far ? r.height : 0) : r.x + (far ? r.width : 0);
        const cuts = [
          ...new Set([
            start,
            end,
            ...roads
              .flatMap((q) => (horizontal ? [q.x, q.x + q.width] : [q.y, q.y + q.height]))
              .filter((v) => v > start && v < end),
          ]),
        ].sort((a, b) => a - b);
        const point = (t: number, offset = 0) =>
          horizontal ? { x: t, y: fixed + offset } : { x: fixed + offset, y: t };
        for (let i = 1; i < cuts.length; i++) {
          const probe = point((cuts[i - 1]! + cuts[i]!) / 2, far ? 0.01 : -0.01);
          if (roads.some((q) => inside(probe.x, probe.y, q))) continue;
          edges.push({ a: point(cuts[i - 1]!), b: point(cuts[i]!) });
        }
      }
    }
  }
  return edges;
}
/** The same world field drives dark substrate and source-image reflections. */
export function rainField(env: SceneEnvironment) {
  const edges = roadEdges(env).map(({ a, b }) => ({
    x0: Math.min(a.x, b.x),
    x1: Math.max(a.x, b.x),
    y0: Math.min(a.y, b.y),
    y1: Math.max(a.y, b.y),
  }));
  const drains = env.recipe === "alley" ? env.dressing.filter((d) => d.kind === "drain") : [];
  const aprons = env.recipe === "alley" ? env.zones.filter((z) => z.kind === "loading") : [];
  return (x: number, y: number) => {
    let nearest = 1.1 * 1.1;
    for (const { x0, x1, y0, y1 } of edges) {
      const dx = x - Math.max(x0, Math.min(x1, x));
      if (dx * dx >= nearest) continue;
      const dy = y - Math.max(y0, Math.min(y1, y));
      nearest = Math.min(nearest, dx * dx + dy * dy);
    }
    const distance = Math.sqrt(nearest);
    const drain = drains.reduce(
      (wet, d) => Math.max(wet, 1 - smooth(Math.hypot(x - d.position.x, y - d.position.y) / 1.8)),
      0,
    );
    const wet = rainWetness(x, y, Math.max(drain, 1 - smooth(distance / 1.1)));
    // Handling aprons dry more quickly than the worn lane; pools remain at drains.
    return wet * (aprons.some((z) => inside(x, y, z.rect)) ? 0.38 + drain * 0.62 : 1);
  };
}
/** Open ground and the quay have no road gutters. In particular, the
 * dock uses a loading zone as its playable footprint but has its own
 * rain film. Reflections, boot prints and rings need the same water. */
export function standingWater(arena: Arena) {
  const env = arena.environment;
  if (!env || env.interior || env.outdoors?.weather === "dry") return null;
  const terrain = openAt(env.outdoors);
  if (!gleams(env.outdoors)) {
    // A park has stone walks and a paved plaza over its matte turf.
    // Match the rectangles laid by openGroundArt, including a ruined park.
    if (terrain !== "park") return null;
    const stone = env.zones.filter((z) => z.kind === "sidewalk" || z.kind === "frontage");
    if (!stone.length) return null;
    return (x: number, y: number) =>
      stone.some(({ rect }) => inside(x, y, rect)) ? rainWetness(x, y) : 0;
  }
  return arena.key === "skirmish:yard" || terrain ? rainWetness : rainField(env);
}

/** One cached albedo film, with existing paint and cracks visible underneath. */
export function* createRainSurface(
  env: SceneEnvironment,
  project: (p: Point) => Point,
  bounds: Rect,
) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(bounds.width);
  canvas.height = Math.ceil(bounds.height);
  const ctx = canvas.getContext("2d")!,
    pixels = ctx.createImageData(canvas.width, canvas.height);
  const o = project({ x: 0, y: 0 }),
    u = project({ x: 1, y: 0 }),
    v = project({ x: 0, y: 1 });
  const a = u.x - o.x,
    b = u.y - o.y,
    c = v.x - o.x,
    d = v.y - o.y,
    det = a * d - b * c;
  const zones = env.zones.filter((z) =>
    ["road", "intersection", "crosswalk", "sidewalk", "alley", "parking", "loading"].includes(
      z.kind,
    ),
  );
  const walls = env.structures.filter(
    (s) => s.style !== "mesh-fence" && s.style !== "interior-wall",
  );
  const wet = rainField(env);
  for (let j = 0; j < canvas.height; j++) {
    if (j % 32 === 0) yield;
    for (let i = 0; i < canvas.width; i++) {
      const sx = bounds.x + i + 0.5 - o.x,
        sy = bounds.y + j + 0.5 - o.y,
        x = (sx * d - sy * c) / det,
        y = (sy * a - sx * b) / det;
      const zone = zones.find((z) => inside(x, y, z.rect));
      if (!zone || walls.some((s) => inside(x, y, s.rect))) continue;
      const road = zone.kind !== "sidewalk",
        w = wet(x, y),
        k = (j * canvas.width + i) * 4;
      pixels.data[k] = road ? 7 : 22;
      pixels.data[k + 1] = road ? 10 : 25;
      pixels.data[k + 2] = road ? 13 : 27;
      pixels.data[k + 3] = Math.round(w * (road ? 58 : 44));
    }
  }
  ctx.putImageData(pixels, 0, 0);
  return canvas;
}
