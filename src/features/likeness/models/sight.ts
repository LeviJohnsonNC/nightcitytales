import type { Bones } from "@/features/play/people/bones";
import { add, dot, mul, sub, unit } from "@/features/play/people/frames";
import { smooth } from "./hands";

// Space between the centre of the face and the receiver. The scope
// reaches well behind the trigger. The launcher has a wide rear tube.
const cheek: Record<string, readonly [number, number]> = {
  "held-rifle": [0.091, 0.154],
  "held-shotgun": [0.099, 0.138],
  "held-rail": [0.103, 0.165],
  "held-sniper": [0.123, 0.177],
  "held-launcher": [0.139, 0.177],
};

/** Seat the cheek beside the stock as it arrives. Fit just the visible
 * head, like the fingers on a grip. The shot, camera, recoil and hit
 * points all keep the original skeleton. */
export function sighted(bones: Bones, part: string, weight: number, visor: boolean): Bones {
  const fit = cheek[part];
  if (!fit || weight <= 0) return bones;
  const { head, grip } = bones;
  // Let the cheek come off the stock on a large recoil or a turn.
  const contact = Math.min(1, weight) * smooth(0.72, 0.94, dot(unit(head.y), grip.y));
  if (!contact) return bones;
  const delta = sub(head.o, grip.o);
  const across = -dot(delta, grip.x);
  const above = dot(delta, grip.z);
  const side = visor ? Math.max(fit[0], 0.139) : fit[0];
  const height = fit[1] + (visor ? 0.02 : 0);
  const shift = Math.min(0.051, Math.max(0, across - side)) * contact;
  const tuck = Math.min(0.045, Math.max(0, above - height)) * contact;
  const o = add(head.o, sub(mul(grip.x, shift), mul(grip.z, tuck)));
  // Tilt about the line of sight. Keep the head's authored scale.
  const roll = 3.64 * shift + 0.031 * contact;
  const c = Math.cos(roll),
    s = Math.sin(roll);
  const x = sub(mul(head.x, c), mul(head.z, s));
  const z = add(mul(head.z, c), mul(head.x, s));
  return { ...bones, head: { o, x, y: head.y, z } };
}
