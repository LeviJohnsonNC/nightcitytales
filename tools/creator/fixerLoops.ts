/**
 * The one-shot performances in Life can hold their last pose. In the chair the
 * fixer has time to finish the gesture, look back and draw another breath.
 * Work from the original sitting so every frame has a single set of contours.
 */
import { dinhTakes } from "../faces-of-night-city/dinh";
import { ilsa } from "../faces-of-night-city/ilsa";
import { kit } from "../faces-of-night-city/kit";
import { rosalindTakes } from "../faces-of-night-city/rosalind";
import { tallyTakes } from "../faces-of-night-city/tally";
import { yuriTakes } from "../faces-of-night-city/yuri";
import { beat } from "../faces-of-night-city/movement";
import { sitting, type Sitting } from "../faces-of-night-city/sitting";
import { add, ease, joint, mix, type Surface, type Vec } from "../faces-of-night-city/stage";

const zero: Vec = [0, 0, 0];

type Cue = {
  seconds: number;
  // Left and top of the existing 560px face crop on an 864px-wide frame.
  crop: [number, number];
  // Start of the gesture, last blink, and direction of the return glance.
  lead: number;
  blink: number;
  glance: number;
  breaths?: number;
};

function repeat({ sitting: spec }: { sitting: Sitting }, cue: Cue) {
  const { seconds, lead, blink, glance, breaths = 2 } = cue;
  const end = seconds - lead;
  const phase = (t: number) => (2 * Math.PI * t) / seconds;
  // Bring each joint to rest in its parent's frame. Eyes lead the return,
  // the head follows and the shoulders settle last. Leave room on both sides
  // of the cut for the same uninterrupted breathing cycle.
  const release = (t: number, lag = 0) =>
    ease(-lead + 0.12, 0, t) * ease(end - 1.12 + lag, spec.seconds - 0.93 + lag, t);
  const take = sitting({
    ...spec,
    seconds,
    face: { ...spec.face, blinks: [...spec.face.blinks, blink] },
    body(t) {
      const pose = spec.body(t);
      const active = release(t, 0.38);
      const a = phase(t);
      const air = Math.sin(breaths * a + 0.16 * Math.sin(a)) + 0.13 * Math.sin(2 * breaths * a);
      const breathe = joint(
        [spec.throat[0], spec.throat[1] + 145, 25],
        [-0.24 * air, 0, 0.12 * Math.sin(a)],
        [0, -1.85 * air, 1.5 * air],
      );
      // Each original gesture already includes its own intake of breath.
      return (p, weight = 1) => breathe(pose(p, weight * active), weight * (1 - active));
    },
    perform(t) {
      const action = spec.perform(t);
      const head = release(t);
      const eyes = release(t, -0.58);
      const a = phase(t);
      const look = beat(t, blink - 0.57, blink - 0.32, blink + 0.16);
      const listen = beat(t, blink - 0.39, blink + 0.09, end - 0.28);
      return {
        ...action,
        turn: add(
          [
            0.39 * Math.sin(breaths * a - 0.41) - 0.82 * listen,
            0.48 * Math.sin(a) + 0.54 * glance * listen,
            -0.34 * Math.sin(a + 0.28),
          ],
          action.turn,
          head,
        ),
        shift: mix(zero, action.shift ?? zero, head),
        gaze: (action.gaze ?? 0) * eyes,
        glance: (action.glance ?? 0) * eyes + glance * look,
        mouth: (action.mouth ?? 0) * eyes,
      };
    },
  });

  // Use one clock for the cuffs, hair, hands, optical implants and reflected
  // light. Only the independent props need settling here. The head and
  // shoulders have already inherited the continuous movement above.
  const surfaces = take.surfaces.map((surface): Surface => ({
    ...surface,
    rig(elapsed) {
      const t = elapsed - lead;
      const pose = surface.rig(t);
      const strength = release(t, 0.28);
      const { move, light } = pose;
      return {
        ...pose,
        move: move && spec.foreground?.includes(surface) ? (p) => mix(p, move(p), strength) : move,
        light: light ? (p, q) => mix(zero, light(p, q), strength) : undefined,
      };
    },
  }));
  return { ...take, surfaces, crop: cue.crop };
}

export const loops = {
  dinh: repeat(dinhTakes.dinh, {
    seconds: 9,
    crop: [150, 0],
    lead: 0.52,
    blink: 6.38,
    glance: -2.3,
  }),
  ilsa: repeat(ilsa, { seconds: 7.75, crop: [150, 0], lead: 0.46, blink: 5.16, glance: 1.7 }),
  kit: repeat(kit, { seconds: 7.25, crop: [180, 0], lead: 0.38, blink: 5.46, glance: -3.2 }),
  rosalind: repeat(rosalindTakes.rosalind, {
    seconds: 9.5,
    crop: [170, 40],
    lead: 0.63,
    blink: 6.06,
    glance: 2.2,
  }),
  tally: repeat(tallyTakes.tally, {
    seconds: 8,
    crop: [170, 0],
    lead: 0.48,
    blink: 5.92,
    glance: -2.6,
  }),
  yuri: repeat(yuriTakes.yuri, {
    seconds: 8.75,
    crop: [130, 0],
    lead: 0.42,
    blink: 5.47,
    glance: -3.6,
    breaths: 3,
  }),
};
