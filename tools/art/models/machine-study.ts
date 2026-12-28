/** Local turntable only. Uses Studio, the skirmish rigs and the real
 * captured-drone visor masks. No copy of the game loop. */
import { unit } from "@/features/play/people/frames";
import { CAST } from "@/features/skirmish/skirmishCast";
import { lights, type Light } from "@/features/likeness/preview";
import { droneBones, FANS, ROOM, STILL, turretBones } from "@/features/skirmish/figures/thing";
import { Flying } from "@/features/skirmish/figures/flying";
import type { Studio } from "@/features/skirmish/figures/studio";

export const machines = {
  magpie: "hunter",
  captured: "hunter",
  turret: "turret",
  recon: "drone",
} as const;
type Key = keyof typeof machines;
export async function mountMachine(studio: Studio, gl: WebGL2RenderingContext, id: Key) {
  const kind = machines[id];
  const part = `thing-${kind}` as const;
  const hunter = kind === "hunter";
  const tower = kind === "turret";
  const turned = id === "captured";
  const paint = CAST[hunter ? "magpie" : tower ? "tech" : "media"].look.colors;
  const colors = turned ? { ...paint, trim: "#0ceaf5", glow: "#3affff" } : paint;
  const parts = [{ part, colors }];
  const only = hunter ? new Flying({ x: 0, y: 0 }, 0).visor(turned) : undefined;
  const span = tower ? 1.32 : hunter ? 1.97 : 1.31;
  await studio.load([part], [], "portrait");
  return (angle: number, light: Light = "day", time = 0, elevation = 0.29, zoom = 1) => {
    const width = gl.drawingBufferWidth,
      height = gl.drawingBufferHeight;
    // Use the short edge as the limiting dimension in portrait.
    const sy = (2 * zoom * Math.min(height, width)) / (height * span);
    const sx = (sy * height) / width;
    const s = Math.sin(elevation),
      c = Math.cos(elevation);
    const at = tower ? (zoom > 1.18 ? 0.689 : 0.46) : -0.015;
    const heading = Math.PI / 2 + (angle * Math.PI) / 180;
    const { rims, low, high, key } = lights[light];
    const swing = Math.sin(time * 1.7) * 0.5;
    const bob = Math.sin(time * 2.1) * 0.06;
    const kick = 0.052 * Math.max(0, Math.sin(time * 6)) ** 13;
    const bones = tower
      ? turretBones(swing, [kick, 0])
      : droneBones(time * 13, bob, [bob, 0], hunter ? FANS : undefined, kick, hunter ? swing : 0);
    const matrix = [
      -sx,
      0,
      0,
      0,
      0,
      -s * sy,
      -0.4 * c,
      0,
      0,
      c * sy,
      -0.4 * s,
      0,
      0,
      -c * sy * at,
      0,
      1,
    ];
    gl.viewport(0, 0, width, height);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    studio.rims = rims;
    studio.into(
      { id, parts, heading, bones, rest: STILL[kind], room: ROOM[kind], only, low, high, size: 1 },
      matrix,
      [0, 0, 0],
      { right: [-1, 0, 0], up: [0, -s, c], to: [0, c, s], key: unit(key) },
    );
  };
}
