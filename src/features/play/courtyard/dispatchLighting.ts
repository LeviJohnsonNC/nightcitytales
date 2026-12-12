import { tintFor, type GroundLight, type NightLighting, type Rgb } from "./nightLighting";

/** The emergency circuit runs the surviving red strips in the same housings.
 * Tint the cached additive passes, including shadow repairs, instead of baking
 * a second battlefield. Exit signs have their own supply. */
const strip: Rgb = [1, 0.095, 0.245];
export const emergencyTint = tintFor(strip);

export function dispatchLighting(config: NightLighting, lights: GroundLight[]) {
  return {
    config: { ...config, ambient: [0.23, 0.3, 0.49] as Rgb },
    lights: lights.map(({ color, ...fixture }) => ({
      ...fixture,
      color: [color[0] * strip[0], color[1] * strip[1], color[2] * strip[2]] as Rgb,
    })),
  };
}
