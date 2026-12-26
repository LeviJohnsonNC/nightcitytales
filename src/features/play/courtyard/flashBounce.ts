import type Phaser from "phaser";
import type { Rect } from "@/engine";
import { shadowHeight, reaches, type ShadeBox } from "../people/lightReach";
import type { Rgb } from "./nightLighting";

export type Burst = { x: number; y: number; z: number; color: Rgb; power: number };

/** Light the four corners of a wall section or prop, not the UI on
 * top of it. Nearest top edge in a muzzle flash, lower edge in a blast. */
export function reflectedFlash(burst: Burst, r: Rect, top: number, solids: readonly ShadeBox[]) {
  const dx = burst.x - r.x - r.width / 2,
    dy = burst.y - r.y - r.height / 2;
  const near =
    Math.max(0, Math.abs(dx) - r.width / 2) ** 2 + Math.max(0, Math.abs(dy) - r.height / 2) ** 2;
  if (near > 25 || r.width > 4 || r.height > 4) return null;
  const cut = shadowHeight(solids, burst, { x: r.x + r.width / 2, y: r.y + r.height / 2 });
  const energy = Math.min(1.3, (burst.power * 1.05) / (1 + near)) * (1 - near / 25);
  if (energy < 0.022) return null;
  const corner = (side: number, z: number) => {
    const across = (dx + dy) * side;
    const edge = 0.65 + (0.35 * across) / (1 + Math.abs(across));
    const power = (energy * edge * reaches(cut, z)) / (1 + 0.34 * (z - burst.z) ** 2);
    return burst.color.reduce<number>(
      (n, c) => n * 256 + Math.min(255, Math.round(c * power * 255)),
      0,
    );
  };
  return [corner(-1, top), corner(1, top), corner(-1, 0.1), corner(1, 0.1)] as const;
}

/** A small pool borrowing the already loaded art. Rebind after sorting
 * and after any change of cover, so even a flash during destruction uses
 * the correct surviving surface. No extra texture uploads. */
export function showFlash(
  pool: Phaser.GameObjects.Image[],
  burst: Burst | null | undefined,
  solids: readonly ShadeBox[],
  props: readonly Phaser.GameObjects.Image[],
  walls: readonly Phaser.GameObjects.Image[],
) {
  let used = 0;
  if (burst)
    for (const layer of [props, walls])
      for (const surface of layer) {
        if (!surface.visible || !surface.alpha || used >= 10) continue;
        const rect = surface.getData("sortRect") as Rect | undefined;
        if (!rect) continue;
        const tint = reflectedFlash(burst, rect, surface.getData("elevation")?.top ?? 2.45, solids);
        if (!tint) continue;
        const stamp =
          pool[used] ??
          (pool[used] = surface.scene.add.image(0, 0, surface.texture).setBlendMode("ADD"));
        stamp
          .setTexture(surface.texture.key, surface.frame.name)
          .setPosition(surface.x, surface.y)
          .setOrigin(surface.originX, surface.originY)
          .setScale(surface.scaleX, surface.scaleY)
          .setFlip(surface.flipX, surface.flipY)
          .setDepth(surface.depth + 0.25)
          .setTint(...tint)
          .setAlpha(surface.alpha)
          .setVisible(true);
        used++;
      }
  for (let i = used; i < pool.length; i++) pool[i]!.setVisible(false);
}
