/** A close view of the player and the thing they are actually doing.
 * Work in the same projected metres as a manual pan and leave room for
 * a second person, a pet or the screen they are watching. */
import { flatten, type Camera, type Screen, type V3, type View } from "./view";

type Subject = { at: { x: number; y: number }; head: number; feet: number; reclining?: boolean };
export function closeShot(
  view: View,
  room: Screen,
  { at, head, feet, reclining }: Subject,
  face: number,
  other?: V3,
  words = 0,
  company: readonly Subject[] = [],
): Camera {
  const low = flatten(view, [at.x, at.y, feet]);
  const high = flatten(view, [at.x, at.y, head]);
  // Leave some air in the direction of the gaze. Project the direction,
  // not the angle, so the composition works from all four sides.
  const gaze = Math.cos(face) * view.right[0] + Math.sin(face) * view.right[1];
  // 'room' already excludes the HUD. Reserve space above the hair and
  // under a walking foot, even with the shortest available phone crop.
  // Use the standing height, independent of the current gait or gesture.
  let x = low.x + (reclining ? 0 : 0.28 * gaze);
  let y = (high.y + low.y) / 2 + 0.03;
  let wide = 3.12;
  let actors = high.y - low.y;
  let tall = Math.max(2.58, high.y - low.y + 1.15);
  if (other) {
    const b = flatten(view, other);
    const floor = flatten(view, [other[0], other[1], 0]);
    const top = Math.max(high.y, b.y),
      bottom = Math.min(low.y, floor.y);
    x = (low.x + b.x) / 2;
    y = (top + bottom) / 2 + 0.08;
    actors = top - bottom;
    wide = Math.max(3.64, Math.abs(low.x - b.x) + 2.12);
    tall = Math.max(3.64, top - bottom + 1.77);
  }
  if (company.length > 1) {
    const heads = company.map(({ at, head }) => flatten(view, [at.x, at.y, head]));
    const toes = company.map(({ at, feet }) => flatten(view, [at.x, at.y, feet]));
    const left = Math.min(low.x, ...heads.map((p) => p.x)),
      right = Math.max(low.x, ...heads.map((p) => p.x));
    const top = Math.max(high.y, ...heads.map((p) => p.y)),
      bottom = Math.min(low.y, ...toes.map((p) => p.y));
    x = (left + right) / 2;
    y = (top + bottom) / 2 + 0.08;
    actors = top - bottom;
    wide = Math.max(3.84, right - left + 1.7);
    tall = Math.max(3.64, actors + 1.77);
  }
  // Keep the subject legible on portrait screens. More than the room's
  // maximum baking density would only magnify the same pixels.
  let zoom = Math.min(260, Math.max(1, room.width) / wide, Math.max(1, room.height) / tall);
  if (other && words > 0) {
    // Give the speaker's words a strip above both heads. Use existing
    // headroom first. Only back away when that would crop a boot.
    const text = Math.min(words + 15, room.height * 0.52);
    const above = 0.28,
      below = 0.39;
    zoom = Math.min(zoom, Math.max(1, room.height - text) / (actors + above + below));
    const space = (room.height / zoom - actors) * 0.5;
    y += Math.max(0, text / zoom + above - space - 0.08);
  }
  return { x, y, zoom };
}
