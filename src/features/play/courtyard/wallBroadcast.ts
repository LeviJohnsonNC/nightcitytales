import type Phaser from "phaser";
import { billboard, glassSize, reel } from "@/features/broadcast/billboard";
import { Artwork } from "@/features/broadcast/catalog";
import type { FacePoint } from "./backFittings";
import type { WallScreen } from "./openMasses";
import { paintSurface, uploadSurface } from "./staticTexture";

/** Project just the glass by the same affine map as paintBackFace.
 * A set remains part of its parent wall for visibility, sorting and
 * destruction. Never enter it in the board's list of objects or lights. */
export function wallBroadcast(
  wall: Phaser.GameObjects.Image,
  p: WallScreen,
  at: FacePoint,
  daylight: boolean,
) {
  const scene = wall.scene;
  const [a, b] = [p.s - p.w / 2, p.s + p.w / 2];
  const top = p.z + p.h;
  const o = at(a, 0, top),
    across = at(b, 0, top),
    down = at(a, 0, p.z);
  const left = Math.min(o.x, across.x),
    y = Math.min(o.y, across.y);
  const width = Math.abs(across.x - o.x);
  const height = Math.abs(across.y - o.y) + down.y - o.y;
  const scale = Math.min(3, 224 / Math.max(width, height));
  const tall = p.h > p.w;
  const [w, h] = glassSize(tall);
  const key = "broadcast-" + wall.texture.key + "-" + p.n + (across.y < o.y ? "-l" : "-r");
  const programme = reel(p.n, tall, daylight);
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const light = wall.getData("light") as Phaser.GameObjects.Image | undefined;
  let picture: Phaser.GameObjects.Image | undefined;
  let surface: ReturnType<typeof paintSurface> | undefined;
  let elapsed = 0,
    painted = "";
  const art = new Artwork(() => {
    painted = "";
  });
  const dispose = () => {
    scene.events.off("postupdate", frame);
    scene.events.off("shutdown", dispose);
    wall.off("destroy", dispose);
    art.release();
    picture?.destroy();
    if (scene.textures?.exists(key)) scene.textures.remove(key);
    surface = undefined;
    picture = undefined;
  };
  const frame = (_time: number, delta: number) => {
    const camera = scene.cameras.main;
    const visible = camera.worldView;
    // A faded, cut-away or unpowered building only has its cached facade.
    // Skip even the first allocation on a sign outside the camera.
    if (
      !wall.visible ||
      wall.alpha < 0.95 ||
      (wall.isTinted && !light?.visible) ||
      left > visible.right ||
      y > visible.bottom ||
      left + width < visible.left ||
      y + height < visible.top ||
      document.hidden
    ) {
      picture?.setVisible(false);
      return;
    }
    if (picture) {
      picture.setVisible(true);
      if (picture.depth !== wall.depth + 0.51) picture.setDepth(wall.depth + 0.51);
    }
    elapsed = motion.matches ? 0 : elapsed + Math.min(delta, 100);
    const { show, sweep } = programme(elapsed);
    const shine = Math.max(width, height) * camera.zoom < 64 ? -1 : sweep;
    const change = show + shine;
    if (change === painted) return;
    painted = change;
    try {
      surface ??= paintSurface(Math.ceil(width * scale), Math.ceil(height * scale));
      const { context: c, canvas } = surface;
      c.clearRect(0, 0, canvas.width, canvas.height);
      c.save();
      c.scale(scale, scale);
      c.transform(
        (across.x - o.x) / w,
        (across.y - o.y) / w,
        0,
        (down.y - o.y) / h,
        o.x - left,
        o.y - y,
      );
      c.beginPath();
      c.rect(0, 0, w, h);
      c.clip();
      billboard(c, art, show, shine, tall, daylight, p.color);
      c.restore();
      if (!picture) {
        uploadSurface(scene, key, canvas);
        picture = scene.add
          .image(left, y, key)
          .setOrigin(0)
          .setScale(1 / scale)
          .setDepth(wall.depth + 0.51);
      } else picture.texture.source[0]!.update();
    } catch {
      // Keep the station painted on the wall, never interrupt play.
      dispose();
    }
  };
  scene.events.on("postupdate", frame);
  scene.events.once("shutdown", dispose);
  wall.once("destroy", dispose);
}
