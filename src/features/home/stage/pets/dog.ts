/** The robot dog: a hood, two door hinges and an aerial, on a cat's bones with a longer reach.
 * Nothing on it bends, so each piece is hung on one bone. */
import type { Builder, Skin } from "../build";
import { chrome, enamel, matt, mixed, rubber, shaded, steel } from "../models/kit";
import type { V3 } from "../view";
import { STRIDE, type Mesh } from "../build";
import { hung, moved, together, type Coat } from "./body";
import { SIT } from "./poses";
import type { BoneName, Joints, PetPose } from "./rig";
import { Rig } from "./rig";

const J: Joints = {
  pelvis: [0, 0.13, 0.238],
  belly: [0, 0.055, 0.236],
  back: [0, -0.015, 0.234],
  chest: [0, -0.08, 0.236],
  neck: [0, -0.142, 0.256],
  head: [0, -0.178, 0.302],
  jaw: [0, -0.205, 0.292],
  eyes: [0, -0.23, 0.318],
  earL: [-0.034, -0.188, 0.35],
  earR: [0.034, -0.188, 0.35],
  tail0: [0, 0.172, 0.262],
  tail1: [0, 0.19, 0.262],
  tail2: [0, 0.21, 0.262],
  tail3: [0, 0.23, 0.262],
  tail4: [0, 0.25, 0.262],
  tail5: [0, 0.27, 0.262],
  armL: [-0.05, -0.12, 0.208],
  foreL: [-0.052, -0.092, 0.128],
  pawL: [-0.052, -0.114, 0.038],
  toeL: [-0.052, -0.138, 0.012],
  armR: [0.05, -0.12, 0.208],
  foreR: [0.052, -0.092, 0.128],
  pawR: [0.052, -0.114, 0.038],
  toeR: [0.052, -0.138, 0.012],
  thighL: [-0.05, 0.135, 0.212],
  shinL: [-0.054, 0.088, 0.14],
  footL: [-0.053, 0.166, 0.07],
  tipL: [-0.053, 0.136, 0.012],
  thighR: [0.05, 0.135, 0.212],
  shinR: [0.054, 0.088, 0.14],
  footR: [0.053, 0.166, 0.07],
  tipR: [0.053, 0.136, 0.012],
};
export const DOG = new Rig(J);
export const DOG_SIZE = 1.62;

/** A bar from one joint to the next, as thick as this, and the ball it turns on. */
const bar = (b: Builder, from: V3, to: V3, w: number, skin: Skin) =>
  b.tube([from, to], w, skin, { sides: 8 });
const pin = (b: Builder, [x, y, z]: V3, r: number, w: number, skin: Skin) =>
  b.at(x, y, z, () => b.drum(0, 0, -w / 2, r, w, skin, { sides: 14, soft: 0.003 }), { roll: 90 });

/** `coat` is one of the four paints its dock comes in, and `light` what its lights are. */
export function dogMade(coat: number, light = "#35e0ff"): Coat {
  const paint = ["#b3262e", "#2f8f86", "#e0a32e", "#26282e"][coat]!;
  const hood: Skin = { ...enamel(paint), gloss: 0.86 };
  const stripe: Skin = enamel(coat === 3 ? "#c8452f" : "#ece6d8");
  const frame = steel("#7f8890", 0.5);
  const dark = steel("#3b4046", 0.45);
  const glow: Skin = { color: mixed(light, "#ffffff", 0.15), gloss: 0.4, glow: 5 };
  const parts: Coat[] = [];
  const on = (bone: BoneName, make: (b: Builder) => void) => parts.push(hung(bone, make));
  const plate = (b: Builder, y: number, z: number, w: number, d: number, h: number) => {
    b.box(0, y, z, w, d, h, hood, 0.018);
    b.box(0, y, z + h - 0.0015, 0.022, d * 0.94, 0.003, stripe, 0.001);
  };
  on("pelvis", (b) => {
    plate(b, 0.126, 0.198, 0.104, 0.092, 0.078);
    b.box(0, 0.126, 0.182, 0.066, 0.08, 0.03, dark);
    // Its tail lights.
    for (const s of [-1, 1])
      b.box(s * 0.032, 0.171, 0.236, 0.022, 0.006, 0.012, { color: "#ff3b30", glow: 3 }, 0.003);
    pin(b, [0, 0.172, 0.262], 0.01, 0.03, chrome);
  });
  // Its back is ribs and cable, so that something can bend.
  on("belly", (b) => {
    b.box(0, 0.05, 0.19, 0.074, 0.03, 0.074, dark, 0.012);
    b.box(0, 0.05, 0.258, 0.05, 0.026, 0.012, frame, 0.005);
  });
  on("back", (b) => {
    b.box(0, 0.008, 0.19, 0.078, 0.03, 0.076, dark, 0.012);
    b.box(0, 0.008, 0.26, 0.05, 0.026, 0.012, frame, 0.005);
    b.box(0, 0.008, 0.268, 0.01, 0.02, 0.006, glow, 0.002);
  });
  on("chest", (b) => {
    plate(b, -0.088, 0.186, 0.114, 0.128, 0.096);
    b.box(0, -0.088, 0.17, 0.07, 0.11, 0.03, dark);
    // A grille, off something that had one.
    b.box(0, -0.152, 0.204, 0.07, 0.008, 0.044, chrome, 0.004);
    for (let i = 0; i < 4; i++)
      b.box(0, -0.157, 0.209 + i * 0.01, 0.058, 0.003, 0.0045, matt("#15171b"), 0.001);
    for (const s of [-1, 1]) b.box(s * 0.058, -0.095, 0.216, 0.004, 0.06, 0.007, glow, 0.0015);
  });
  on("neck", (b) => {
    bar(b, [0, -0.14, 0.254], [0, -0.178, 0.302], 0.021, dark);
    bar(b, [0.022, -0.136, 0.25], [0.02, -0.172, 0.296], 0.0045, chrome);
    bar(b, [-0.022, -0.136, 0.25], [-0.02, -0.172, 0.296], 0.0045, chrome);
  });
  on("head", (b) => {
    b.box(0, -0.196, 0.291, 0.088, 0.072, 0.062, hood, 0.018);
    b.box(0, -0.196, 0.3515, 0.02, 0.064, 0.003, stripe, 0.001);
    // A muzzle, with a nose on it like a rubber button.
    b.box(0, -0.252, 0.296, 0.054, 0.056, 0.03, frame, 0.01);
    b.ball(0, -0.281, 0.32, 0.0095, matt("#0e0f11"));
    b.box(0, -0.2325, 0.306, 0.078, 0.004, 0.028, matt("#0b0c0f"), 0.002);
    for (const s of [-1, 1]) pin(b, [s * 0.044, -0.19, 0.332], 0.012, 0.01, chrome);
  });
  on("jaw", (b) => b.box(0, -0.243, 0.281, 0.048, 0.06, 0.012, dark, 0.005));
  // Two lamps, and whatever it feels is in how open they are.
  on("eyes", (b) => {
    for (const s of [-1, 1]) b.box(s * 0.021, -0.2355, 0.3085, 0.021, 0.004, 0.019, glow, 0.0018);
  });
  for (const [L, s] of [
    ["L", -1],
    ["R", 1],
  ] as const) {
    const j = (name: string) => J[`${name}${L}` as keyof Joints];
    on(`ear${L}`, (b) => {
      // Half a hinge, hanging over.
      b.at(s * 0.044, -0.188, 0.35, () => {
        b.box(0, 0, -0.002, 0.007, 0.034, 0.034, { ...hood, color: shaded(paint, 0.8) }, 0.003);
        b.box(s * 0.012, 0, 0.028, 0.03, 0.032, 0.006, hood, 0.003);
      });
    });
    const limb = (a: BoneName, c: BoneName, e: BoneName, tip: V3, front: boolean) => {
      const [p, q, r] = [J[a], J[c], J[e]];
      on(a, (b) => {
        pin(b, p, 0.024, 0.026, hood);
        pin(b, [p[0] + s * 0.013, p[1], p[2]], 0.011, 0.006, chrome);
        bar(b, p, q, front ? 0.013 : 0.016, frame);
      });
      on(c, (b) => {
        pin(b, q, 0.014, 0.026, dark);
        bar(b, q, r, 0.0095, dark);
        // The bright part of a shock absorber.
        const at = (k: number): V3 => [
          q[0] + (r[0] - q[0]) * k,
          q[1] + (r[1] - q[1]) * k,
          q[2] + (r[2] - q[2]) * k,
        ];
        bar(b, at(0.2), at(0.62), 0.0135, hood);
        bar(b, at(0.62), at(0.95), 0.0065, chrome);
      });
      on(e, (b) => {
        pin(b, r, 0.011, 0.022, frame);
        bar(b, r, tip, 0.0085, frame);
        b.box(tip[0], tip[1] + 0.002, 0, 0.034, 0.044, 0.022, rubber, 0.009);
      });
    };
    limb(`arm${L}`, `fore${L}`, `paw${L}`, j("toe"), true);
    limb(`thigh${L}`, `shin${L}`, `foot${L}`, j("tip"), false);
  }
  for (let i = 0; i < 6; i++) {
    const bone = `tail${i}` as BoneName;
    on(bone, (b) => {
      const [, y, z] = J[bone];
      bar(b, [0, y, z], [0, y + 0.02, z], 0.0035 - i * 0.0003, chrome);
      if (i === 5) b.ball(0, y + 0.024, z, 0.009, glow);
    });
  }
  return together(parts);
}
/** The same way of sitting, for something that cannot curl up and has an aerial for a tail. */
export const forDog = (p: PetPose): PetPose => {
  const wide = (f: PetPose["fl"]): PetPose["fl"] => [f[0] * 1.24, f[1], f[2], f[3]];
  return {
    ...p,
    arch: p.arch * 0.6,
    bend: p.bend * 0.5,
    tail: Math.max(28, p.tail),
    tailCurl: 20,
    tailBend: p.tailBend * 0.2,
    tailYaw: p.tailYaw * 0.4,
    ears: p.ears * 0.6,
    fl: wide(p.fl),
    fr: wide(p.fr),
    hl: wide(p.hl),
    hr: wide(p.hr),
  };
};

/** Sitting on its dock, as one thing with it. */
export function dogOn(dock: Mesh, coat: number, light: string): Mesh {
  const dog = dogMade(coat, light);
  moved(dog, DOG.pose(forDog({ ...SIT, headYaw: 14 })));
  const f = new Float32Array(dog.mesh.data);
  for (let i = 0; i < dog.mesh.corners; i++) {
    for (let a = 0; a < 3; a++) f[(i * STRIDE) / 4 + a]! *= DOG_SIZE;
    f[(i * STRIDE) / 4 + 2]! += 0.065;
  }
  const data = new Uint8Array((dock.corners + dog.mesh.corners) * STRIDE);
  data.set(new Uint8Array(dock.data));
  data.set(new Uint8Array(dog.mesh.data), dock.corners * STRIDE);
  const index = new Uint32Array(dock.index.length + dog.mesh.index.length);
  index.set(dock.index);
  dog.mesh.index.forEach((n, i) => (index[dock.index.length + i] = n + dock.corners));
  return { data: data.buffer, index, corners: dock.corners + dog.mesh.corners };
}
