/** The front of a cell or a kennel: upright bars you can see, and shoot, between. The
 * saved fence blocks a person and no bullet, so nothing here is ever solid. */
import type { SceneStructure } from "@/engine";
import { painter, type Project } from "./composedPainter";
import { mix, shade } from "./placeLook";

const SPACING = 0.16;

export function paintCellBars(
  ctx: CanvasRenderingContext2D,
  { rect: r, height }: SceneStructure,
  project: Project,
  ppm: number,
  metal = "#7b878b",
) {
  const { line } = painter(ctx, project);
  const upright = r.width < r.height;
  const length = upright ? r.height : r.width;
  const at = (t: number, z: number) => {
    const p = project(
      upright ? { x: r.x + r.width / 2, y: r.y + t } : { x: r.x + t, y: r.y + r.height / 2 },
    );
    return { x: p.x, y: p.y - z * ppm };
  };
  const steel = mix(metal, "#8d979a", 0.3);
  const bar = (a: { x: number; y: number }, b: { x: number; y: number }, width: number) => {
    line(a, b, shade(steel, 0.42), width);
    line({ x: a.x - width * 0.2, y: a.y }, { x: b.x - width * 0.2, y: b.y }, steel, width * 0.5);
  };
  bar(at(0, 0.04), at(length, 0.04), 4);
  const count = Math.max(1, Math.round(length / SPACING));
  for (let i = 0; i <= count; i++) {
    const t = (length * i) / count;
    // A post at each end of a two-metre panel, and thin bars between.
    const post = Math.abs(t / 2 - Math.round(t / 2)) < SPACING / 4;
    bar(at(t, 0.04), at(t, height), post ? 4.4 : 2.1);
  }
  for (const z of [height * 0.52, height]) bar(at(0, z), at(length, z), z === height ? 4 : 2.6);
}
