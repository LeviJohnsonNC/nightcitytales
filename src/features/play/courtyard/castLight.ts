import type { Arena, Point } from "@/engine";
import type { StageLight } from "./boardStage";
import { reaches, shadowHeight, type ShadeBox } from "../people/lightReach";
import { shadowCasters, LAMP_SHADOW } from "./lampShadow";
import { blocksLight, figureLight, lightAmount, type GroundLight, type Rgb } from "./nightLighting";

/** The same insets as the shadow on the floor. Rebuild only on a change to cover. */
export function obstacles(arena: Arena, gone: ReadonlySet<string>): ShadeBox[] {
  const solids = shadowCasters(arena).map(({ body, height, coverId, wreck }) => {
    const xs = body.map((p) => p.x),
      ys = body.map((p) => p.y);
    const x = Math.min(...xs),
      y = Math.min(...ys);
    return {
      x,
      y,
      w: Math.max(...xs) - x,
      d: Math.max(...ys) - y,
      height: gone.has(coverId) ? wreck : height,
    };
  });
  for (const { style, rect, height } of arena.environment?.structures ?? []) {
    if (style === "mesh-fence") continue;
    // The shortened cutaway on an indoor partition lets the player look
    // over it. Light still meets the whole wall. Outside use the roofline.
    solids.push({
      x: rect.x,
      y: rect.y,
      w: rect.width,
      d: rect.height,
      height: style === "interior-wall" ? Math.max(3, height) : height,
    });
  }
  return solids;
}

function source(l: GroundLight, p: Point) {
  if (l.kind === "pool") return { ...l.centre, z: l.sourceZ ?? LAMP_SHADOW.poolZ };
  const along = (p.x - l.origin.x) * l.along.x + (p.y - l.origin.y) * l.along.y;
  const s = Math.max(l.s0, Math.min(l.s1, along));
  return { x: l.origin.x + s * l.along.x, y: l.origin.y + s * l.along.y, z: LAMP_SHADOW.windowZ };
}

export function onFigure(
  arena: Arena,
  solids: readonly ShadeBox[],
  at: Point,
  ambient: Rgb,
  lights: readonly GroundLight[],
  gain: number,
  rig = true,
): StageLight {
  if (
    !lights.length ||
    arena.environment?.structures.some((s) => {
      const r = s.rect;
      return (
        blocksLight(s) && at.x > r.x && at.y > r.y && at.x < r.x + r.width && at.y < r.y + r.height
      );
    })
  )
    return figureLight(ambient);
  const foot: [number, number, number] = [0, 0, 0];
  const head: [number, number, number] = [0, 0, 0];
  let dx = 0,
    dy = 0,
    dz = 0;
  for (const l of lights) {
    // The lighting rack drives the coloured spots. Leave enough of
    // the base light to recognise a fighter if the rack goes down.
    const show = l.kind === "pool" && l.finish;
    const k = lightAmount(l, at) * gain * (show ? (rig ? 1.15 : 0.4) : 1);
    if (k <= 0) continue;
    const lamp = source(l, at);
    const cut = shadowHeight(solids, lamp, at);
    const low = reaches(cut, 0.22),
      high = reaches(cut, 1.5);
    for (let j = 0; j < 3; j++) {
      foot[j]! += k * low * l.color[j]!;
      head[j]! += k * high * l.color[j]!;
    }
    const x = lamp.x - at.x,
      y = lamp.y - at.y,
      z = lamp.z - 1;
    const weight = (high * k) / Math.max(0.5, Math.hypot(x, y, z));
    dx += weight * x;
    dy += weight * y;
    dz += weight * z;
  }
  const magnitude = Math.hypot(dx, dy, dz);
  // Reflections see the lamp itself. Preserve its RGB ratios independently
  // of the ambient fill and fade to zero when directions cancel.
  const energy = Math.min(1, 3 * magnitude) * (1.25 / Math.max(1.25, ...head));
  return {
    ...figureLight(ambient, head, foot),
    ...(magnitude > 0.001 && {
      source: {
        way: [dx / magnitude, dy / magnitude, dz / magnitude],
        color: [head[0] * energy, head[1] * energy, head[2] * energy],
      },
    }),
  };
}
