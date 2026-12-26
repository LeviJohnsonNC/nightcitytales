/** A close view of the player and the thing they are actually doing.
 * Work in the same projected metres as a manual pan and leave room for
 * a second person, a pet or the screen they are watching. */
import { flatten, type Camera, type Screen, type V3, type View } from "./view";

type Subject = { at: { x: number; y: number }; head: number; feet: number };
export function closeShot(
  view: View,
  room: Screen,
  { at, head, feet }: Subject,
  face: number,
  other?: V3,
): Camera {
  const low = flatten(view, [at.x, at.y, feet]);
  const high = flatten(view, [at.x, at.y, head]);
  // Leave some air in the direction of the gaze. Project the direction,
  // not the angle, so the composition works from all four sides.
  const gaze = Math.cos(face) * view.right[0] + Math.sin(face) * view.right[1];
  let x = low.x + 0.415 * gaze;
  let y = (high.y + low.y) / 2 + 0.08;
  let wide = 3.64;
  let tall = 3.88;
  if (other) {
    const b = flatten(view, other);
    const floor = flatten(view, [other[0], other[1], 0]);
    const top = Math.max(high.y, b.y),
      bottom = Math.min(low.y, floor.y);
    x = (low.x + b.x) / 2;
    y = (top + bottom) / 2 + 0.08;
    wide = Math.max(wide, Math.abs(low.x - b.x) + 2.12);
    tall = Math.max(tall, top - bottom + 1.77);
  }
  // Keep the subject legible on portrait screens. More than the room's
  // maximum baking density would only magnify the same pixels.
  const zoom = Math.min(260, Math.max(1, room.width) / wide, Math.max(1, room.height) / tall);
  return { x, y, zoom };
}
