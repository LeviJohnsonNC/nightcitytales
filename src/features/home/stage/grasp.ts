/** Contact points for the objects in person.ts. Points on a person move in
 * body metres. Offsets on a prop stay in room metres at every height. */
import type { Bones } from "@/features/play/people/bones";
import {
  add,
  at,
  dot,
  len,
  mix,
  mul,
  sub,
  turned,
  WORLD,
  type Frame,
} from "@/features/play/people/frames";
import { ease } from "@/features/skirmish/figures/acting";
import type { PropId } from "./acts";

export function instrument(chest: Frame): Frame {
  const o = add(chest.o, [0.085, 0.163, -0.273]);
  return turned(turned(WORLD, o, 167, 0, 65), o, -3, 0);
}

export function strap(chest: Frame, guitar: Frame, size: number, back: boolean): Frame {
  const o = at(
    guitar,
    back
      ? [-0.026 / size, 0.004 / size, -0.169 / size]
      : [-0.125 / size, -0.018 / size, 0.216 / size],
  );
  const shoulder = at(chest, [-0.131, -0.008, 0.195]);
  // Pay out the back as the tail swings away from the jacket.
  const depth = dot(sub(o, chest.o), chest.y);
  const wrap = back ? 1.12 + 1.9 * (depth - 0.2) : 1;
  return { o, x: chest.x, y: mul(chest.y, size * wrap), z: mul(sub(shoulder, o), size / 0.32) };
}

export function grasp(prop: PropId, bones: Bones, size: number): Frame {
  const { handL, handR, chest, head } = bones;
  if (prop === "guitar") return instrument(chest);
  const r = at(handR, [0, 0.074, 0]);
  if (prop === "cup") {
    const palm = add(r, [-0.072 / size, -0.016 / size, 0.009 / size]);
    const lips = at(head, [0, 0.092, -0.061]);
    const tip = turned(WORLD, lips, 0, -26);
    const sip = at(tip, [0, 0.038 / size, -0.045 / size]);
    const distance = len(sub(sip, palm));
    const lift = ease((0.19 - distance) / 0.158);
    const contact = ease((0.056 - distance) / 0.033);
    return turned(WORLD, mix(palm, sip, contact), 0, -26 * lift);
  }
  if (prop === "book") {
    const l = at(handL, [0, 0.074, 0]);
    const cover = turned(WORLD, mix(l, r, 0.5), 0, -44);
    return { ...cover, o: at(cover, [0, 0.026 / size, -0.014 / size]) };
  }
  if (prop === "popcorn")
    return { ...WORLD, o: add(at(handL, [0, 0.074, 0]), mul([0.052, 0, 0.029], 1 / size)) };
  if (prop === "can") return turned(WORLD, add(r, [0, 0, -0.014 / size]), 0, 28);
  return { ...WORLD, o: add(r, [0, -0.032 / size, 0.004 / size]) };
}

/** A mug by its loop, or a rice bowl on the palm. Keep the rim level
 * while carrying it. Only the right hand tips a cup up for a sip. */
export function servingGrip(bones: Bones, size: number, left: boolean, cup: boolean): Frame {
  if (cup && !left) return grasp("cup", bones, size);
  const palm = at(left ? bones.handL : bones.handR, [0, 0.074, 0]);
  const o = add(
    palm,
    mul(cup ? [0.072, -0.016, 0.009] : [left ? 0.031 : -0.031, 0, 0.04], 1 / size),
  );
  return turned(WORLD, o, left ? 180 : 0, 0);
}

/** Bring the thumb around the back of the neck. The fingers come onto the
 * strings from underneath, keeping both the elbow and the wrist in place. */
export function fretting(bones: Bones, weight: number): Bones {
  const h = bones.handL;
  return { ...bones, handL: turned(h, h.o, 22 * weight, 55.5 * weight, -23 * weight) };
}
