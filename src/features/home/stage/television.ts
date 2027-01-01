import { FACES, goodOf, type Item } from "@/engine/homeRoom";
import { channels } from "@/features/broadcast/catalog";
import { Picture, type Receiver } from "@/features/broadcast/receiver";
import { painted } from "./gl";
import type { Lamp } from "./lamps";
import { onScreen, type Camera, type Screen, type V3, type View } from "./view";

export const television = (good: string) => good === "tv" || good === "wallscreen";

/** A single small mipmapped picture serves every powered set. No second
 * render loop. The wall screen and the little tube cut on the same frame. */
export class Television {
  private receiver: Receiver | null = null;
  private picture: Picture | undefined;
  private canvas: HTMLCanvasElement | undefined;
  private failed = false;
  texture: WebGLTexture | undefined;

  constructor(private readonly gl: WebGL2RenderingContext) {}

  update(
    receiver: Receiver | null,
    sets: readonly Item[],
    now: number,
    view: View,
    camera: Camera,
    screen: Screen,
    held: boolean,
    freeze = false,
  ) {
    if (!receiver || !sets.length) {
      if (this.receiver) this.release();
      return;
    }
    if (this.receiver !== receiver) {
      this.release();
      this.receiver = receiver;
    }
    let pixels = 0;
    for (const it of sets) {
      const face = FACES[it.turn]!;
      const front = face.x * view.to[0] + face.y * view.to[1];
      if (front < 0.04) continue;
      const size = goodOf(it.good)!.size[0] * camera.zoom;
      const { x, y } = onScreen(view, camera, screen, [it.x, it.y, it.z]);
      if (x < -size || y < -size || x > screen.width + size || y > screen.height + size) continue;
      pixels = Math.max(pixels, size * front);
    }
    if (pixels < 8 || held || document.hidden || this.failed) {
      receiver.suspend();
      return;
    }
    // A fresh visit can open on a paused show. Paint its still frame
    // and allow the artwork to finish loading without advancing time.
    if (freeze) receiver.freeze();
    else receiver.advance(now);
    const gl = this.gl;
    try {
      if (!this.picture) {
        const canvas = document.createElement("canvas");
        canvas.width = 384;
        canvas.height = 216;
        const ctx = canvas.getContext("2d", { alpha: false });
        if (!ctx) {
          this.failed = true;
          return;
        }
        this.canvas = canvas;
        this.picture = new Picture(ctx, true);
      }
      if (!this.picture.draw(receiver, pixels > 96 ? 12 : pixels > 42 ? 8 : 4)) return;
      gl.activeTexture(gl.TEXTURE1);
      if (!this.texture) {
        // Own the handle before the first upload so a rejected canvas
        // cannot strand a bound texture until the whole room closes.
        this.texture = gl.createTexture();
        if (!this.texture) throw new Error("TV texture unavailable");
        painted(gl, this.canvas!, this.texture);
      } else {
        gl.bindTexture(gl.TEXTURE_2D, this.texture);
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, this.canvas!);
        gl.generateMipmap(gl.TEXTURE_2D);
      }
    } catch {
      // A failed optional picture leaves the room, controls and district
      // camera working. Don't repeatedly retry a broken upload each frame.
      this.release();
      this.receiver = receiver;
      this.failed = true;
    }
  }

  get tint() {
    return this.texture && this.receiver ? channels[this.receiver.current.show].glow : null;
  }

  release() {
    this.receiver?.suspend();
    this.receiver = null;
    if (this.texture) this.gl.deleteTexture(this.texture);
    this.texture = undefined;
    this.picture?.release();
    this.picture = undefined;
    this.canvas = undefined;
    this.failed = false;
  }
}

/** Retain the actual lamp's position, shadow, reach and power ceiling. */
export function cast(lamps: Lamp[], sets: readonly Item[], tint: V3 | null) {
  if (!tint) return lamps;
  return lamps.map((lamp) => {
    if (!sets.some((set) => set.id === lamp.item)) return lamp;
    const power = Math.max(...lamp.color);
    const mix = (i: 0 | 1 | 2) => lamp.color[i] * 0.24 + power * tint[i] * 0.76;
    return { ...lamp, color: [mix(0), mix(1), mix(2)] as V3 };
  });
}
