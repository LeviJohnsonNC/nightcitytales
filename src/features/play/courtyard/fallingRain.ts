import type Phaser from "phaser";

/** Rain coming down over whatever the camera is looking at: three depths of it, the near
 * ones longer and faster, so it falls past the lens and not only on the ground. */
export function rainOver(
  g: Phaser.GameObjects.Graphics,
  camera: Phaser.Cameras.Scene2D.Camera,
  time: number,
  scattered = false,
  lean = false,
  level = 1,
) {
  const view = camera.worldView;
  const px = 1 / camera.zoom;
  const small = camera.width < 600 || lean ? 0.5 : 1;
  for (const [count, long, speed, width, alpha] of [
    [150, 11, 0.62, 0.8, 0.16],
    [90, 20, 0.95, 1, 0.2],
    [26, 40, 1.5, 1.3, 0.16],
  ] as const) {
    g.lineStyle(width * px, 0xc9e2f2, alpha * level);
    const [w, h] = [view.width + 80 * px, view.height + 80 * px];
    for (let i = 0; i < count * small; i++) {
      // Keep drops from lining up in columns at the wide sniper framing.
      const phase = scattered ? (i * i * 47.73 + long * 73.51) * px : 0;
      const y = (i * 97.31 * px + phase + time * speed * px) % h;
      const x = (((i * 173.7 * px + phase * 0.47 - time * speed * 0.17 * px) % w) + w) % w;
      g.lineBetween(
        view.x + x,
        view.y - 40 * px + y,
        view.x + x - long * 0.17 * px,
        view.y - 40 * px + y + long * px,
      );
    }
  }
}
