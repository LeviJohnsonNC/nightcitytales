import { HOME_TALL, planOf } from "@/engine/homeRoom";
import type { RoomPicture } from "../homePicture";
import { drawMug } from "./models/cup";
import { drawPersonal } from "./models/personal";
import { Painter } from "./painter";
import { loadMaterials, materialImage } from "./surfaces";
import { flatten, viewFrom } from "./view";

/** One furnished, unoccupied frame. No live stage, figure downloads,
 * animation loop or writes to the campaign. The ordinary illustration can
 * stay in place if the device can't render this view. */
export async function photographRoom(
  { room, arms, outside, hour, decor }: RoomPicture,
  signal: AbortSignal,
) {
  if (signal.aborted) return null;
  const [materials, view] = await Promise.all([
    loadMaterials(),
    materialImage(`/images/after-dark/${outside}.webp`),
  ]);
  if (signal.aborted) return null;
  const canvas = document.createElement("canvas");
  let painter: Painter | undefined;
  try {
    painter = new Painter(canvas, room, materials, outside);
    if (view) painter.setView(view);
    if (room.album?.length) await painter.onWall();
    if (signal.aborted) return null;
    painter.setHour(hour);
    painter.setArms(arms);
    const { width, depth } = planOf(room.plan);
    const span = (width + depth) * Math.SQRT1_2;
    painter.resize(1080, 980, 1);
    const zoom = Math.min(1080 / (span + 0.9), 980 / (span / Math.sqrt(3) + HOME_TALL * 0.82 + 1));
    const center = flatten(viewFrom(0), [width / 2, depth / 2, 0.82]);
    painter.frame(
      performance.now(),
      { ...center, zoom },
      (live) => {
        if (decor) {
          drawPersonal(live, decor.things);
          for (const mug of decor.mugs) drawMug(live, mug);
        }
      },
      {
        still: true,
        quick: true,
        capture: true,
        hold: true,
      },
    );
    if (!painter.settled || painter.gl.isContextLost()) return null;
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", 0.88));
    if (!blob || signal.aborted) return null;
    return await new Promise<string | null>((done) => {
      const reader = new FileReader();
      reader.onloadend = () => done(typeof reader.result === "string" ? reader.result : null);
      reader.readAsDataURL(blob);
    });
  } finally {
    painter?.dispose();
  }
}
