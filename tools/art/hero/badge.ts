import { camera } from "./camera";
import type { Sculpt } from "./mesh";

/** A small portrait of the actor in the same costume as the live scene. */
export function badge(selector: string, images: HTMLImageElement[], mesh: Sculpt) {
  const icon = document.querySelector<HTMLImageElement>(selector);
  const before = icon?.src;
  if (icon) {
    const canvas = document.createElement("canvas");
    canvas.width = 160;
    canvas.height = 184;
    const lens = camera(canvas, images, mesh);
    lens.draw({ angle: 26, pitch: 4, height: 0.405, centre: 1.621, glasses: true });
    icon.src = canvas.toDataURL();
    lens.close();
  }

  return () => {
    if (icon && before) icon.src = before;
  };
}
