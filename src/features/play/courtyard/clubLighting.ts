import type Phaser from "phaser";
import { seededRng, type Arena, type Point } from "@/engine";
import { GRID_DEPTH } from "./propPresentation";
import type { IndustrialLight } from "./industrialFinish";

/** The rig is above the cutaway. Bake two small white masks once and tint
 * instances at the actual lamps' feet. Only the haze moves. */
export const CLUB_GLINTS = "club-glints";
function masks(scene: Phaser.Scene) {
  const beam = scene.textures.createCanvas("club-haze", 192, 384)!;
  const c = beam.context;
  const random = seededRng(612);
  for (let i = 0; i < 160; i++) {
    const offset = (random() - 0.5) * 1.9;
    const breadth = 1 - Math.abs(offset);
    const shine = c.createLinearGradient(0, 0, 0, 384);
    const peak = 0.032 * breadth;
    shine.addColorStop(0, "#fff0");
    shine.addColorStop(0.24, `rgba(255,255,255,${peak})`);
    shine.addColorStop(0.88, `rgba(255,255,255,${peak * 0.46})`);
    shine.addColorStop(1, "#fff0");
    c.fillStyle = shine;
    c.beginPath();
    c.moveTo(96 + offset * 12 - 5, 0);
    c.lineTo(96 + offset * 12 + 5, 0);
    c.lineTo(96 + offset * 87 + 9, 384);
    c.lineTo(96 + offset * 87 - 9, 384);
    c.fill();
  }
  beam.refresh();
  const pool = scene.textures.createCanvas(CLUB_GLINTS, 128, 256)!;
  const g = pool.context;
  for (let j = 0; j < 620; j++) {
    const dy = random() * 2 - 1,
      dx = random() * 2 - 1;
    const wet = Math.max(0, 1 - dx * dx - dy * dy);
    g.fillStyle = `rgba(255,255,255,${wet * wet * random() * 0.78})`;
    g.fillRect(62 + dx * 53, 128 + dy * 128, random() * 11 + 1, 0.5 + random() * 1.7);
  }
  pool.refresh();
}

/** A failed rack kills the moving show, never the base light that keeps the
 * board readable. The owner is a real cover id, including on a resumed turn. */
export function stagePower(racks: readonly string[], gone: ReadonlySet<string>) {
  return !racks.length || racks.some((id) => !gone.has(id));
}

export function clubLighting(
  scene: Phaser.Scene,
  arena: Arena,
  lights: IndustrialLight[],
  project: (p: Point) => Point,
  ppm: number,
) {
  masks(scene);
  const racks = arena.environment!.props.filter((p) => p.art === "server").map((p) => p.coverId);
  const rig = lights.map((l, i) => {
    const at = project(l.centre);
    const tint = l.color.reduce((n, v) => n * 256 + Math.round(Math.min(1, v) * 255), 0);
    const gleam = scene.add
      .image(at.x, at.y, CLUB_GLINTS)
      .setBlendMode("ADD")
      .setTint(tint)
      .setDepth(GRID_DEPTH - 3)
      .setDisplaySize(ppm * 1.7, ppm * 3.6);
    const beam = l.finish
      ? scene.add
          .image(at.x, at.y, "club-haze")
          .setBlendMode("ADD")
          .setOrigin(0.5, 1)
          .setTint(tint)
          .setDepth(1200)
          .setDisplaySize(ppm * 3, ppm * 7)
      : null;
    return { beam, gleam, phase: i * 2.41 };
  });
  return (gone: ReadonlySet<string>, lit: boolean, time: number, lean = false) => {
    const on = lit && stagePower(racks, gone);
    for (const { beam, gleam, phase } of rig) {
      const wave = lean ? 0 : Math.sin(time * 0.00073 + phase);
      gleam.setVisible(beam ? on : lit && !lean).setAlpha(beam ? 0.52 + wave * 0.11 : 0.27);
      beam
        ?.setVisible(on)
        .setAlpha(lean ? 0.44 : 0.6 + 0.08 * wave)
        .setRotation((phase % 2 > 1 ? -0.36 : 0.36) + wave * 0.085);
    }
  };
}
