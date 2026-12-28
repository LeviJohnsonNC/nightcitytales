import { type V, along, at, mul } from "@/features/play/people/frames";
import { holsterFrame, sheathFrame } from "@/features/likeness/mounts";
import { bind } from "@/features/likeness/models/hands";
import { Sculpt, TAU, spow, smooth, lerp } from "./mesh";
import { casework } from "./utility";

const steel = [911, 96, 1154, 160] as const;

const hide = [871, 420, 1381, 948] as const;

/** A hollow leather socket with a stitched lip. The sidearm uses the
 * exact same grip frame at runtime. Drawing it reveals the dark lining. */
function holster(m: Sculpt, uniform: boolean) {
  m.part = uniform ? "holster" : "hipRig";
  m.joint = uniform ? "thighL" : "pelvis";
  m.cast = true;
  const frame = uniform
    ? along([-0.208, 0.069, 0.927], [0.04, -0.22, -1], [0, -1, 0])
    : holsterFrame(bind.pelvis);
  const loc = (x: number, y: number, z: number) =>
    mul(at(frame, [x * 0.001, y * 0.001, z * 0.001]), 1000);
  const surface = (a: number, t: number, h = 0) => {
    const side = spow(Math.sin(a), 0.49),
      face = spow(Math.cos(a), 0.52);
    const lip = 12 + 23 * (1 - face) - 10 * smooth(0.42, 0.97, Math.abs(side));
    const depth = (uniform ? 204 : 175) - 15 * face;
    const radius = 1 - 0.136 * smooth(0.53, 1, t);
    return loc(side * (radius * 36 + h), lerp(lip, depth, t), 41 + face * (radius * 59 + h));
  };
  m.ring("panel", 36, 17, (a, t) => ({
    p: surface(a, t),
    uv: [1120 + 238 * spow(Math.cos(a), 0.54), 433 + 516 * t],
    occlusion: 0.97 - 0.21 * t,
  }));
  m.cast = false;
  m.ring("ink", 28, 5, (a, t) => ({ p: surface(a, t, -5), occlusion: 0.42 }), true);
  for (const h of [0, 1]) {
    m.tube("rubber", 7, 38, (t) => surface(t * TAU, h, -2), 4.7);
    m.detail = true;
    m.tube("brass", 5, 38, (t) => surface(t * TAU, 0.047 + h * 0.909, 1), 0.84);
    m.detail = false;
  }
  // Steel belt hook curves into the waistband, clear of the grip.
  for (const edge of [-1, 1]) {
    m.tube(
      "frame",
      8,
      11,
      (t) => loc(-28 - 31 * t, 29 + 18 * edge - 22 * Math.sin(t * Math.PI), 39 + 17 * edge),
      10,
    );
  }
  m.ring("prop", 32, 7, (a, t) => ({
    p: surface(a, 0.31 + t * 0.16, 2.5),
    uv: [1030 + 108 * Math.cos(a), 98 + t * 59],
  }));
  for (const t of [0.295, 0.484]) m.tube("frame", 7, 31, (u) => surface(u * TAU, t, 2.5), 2.4);
  const clasp = (u: number, t: number, r: number) => {
    const a = 1.55 + 0.422 * (u - 0.5);
    return surface(a, 0.175 + t * 0.436, r + 4.6 * Math.sin(t * Math.PI));
  };
  m.patch("prop", 11, 12, (u, t) => ({ p: clasp(u, t, 4), uv: [165 + 113 * u, 108 + 96 * t] }));
  for (const s of [0, 1]) m.tube("nickel", 6, 13, (t) => clasp(s, t, 4), 1.87);
  for (const t of [0.073, 0.92]) m.stud("brass", clasp(0.5, t, 6), [3.03, 4.6, 4.6], {}, 8);
  if (uniform) {
    // Uniforms have a buckled flap. Never invent a second armed prop.
    m.ring(
      "panel",
      26,
      9,
      (a, t) => ({
        p: surface(a, 0.28 - 0.345 * t, 3 - 35 * smooth(0.65, 1, t)),
        uv: [1106 + 231 * Math.cos(a), 605 - 195 * t],
      }),
      true,
    );
    m.tube("frame", 7, 27, (t) => surface(t * TAU, 0.252, 3), 4.1);
  }
}

// Clipped to the left strap with a rubber whip and a coiled lead.
// Recess the speaker grille and place the frequency lights under a lip.
function radio(m: Sculpt) {
  m.part = "comms";
  m.joint = "chest";
  m.cast = true;
  casework(m, [-119, 128, 1368], [66, 48, 119], hide, false, "panel", 0.13);
  casework(m, [-121, 147, 1375], [60, 34, 100], steel, false, "prop", 0.13);
  m.cast = false;
  const point = (x: number, y: number, z: number): V => [
    -121 + x - z * 0.13,
    165 + y,
    1375 + z + x * 0.13,
  ];
  m.tube(
    "frame",
    9,
    12,
    (t) => point(-19, -19, 48 + 102 * t),
    (t) => (t < 0.26 ? 6.7 : 3.6),
  );
  m.tube("brass", 7, 4, (t) => point(-19, -19, 56 + 8 * t), 7.78);
  m.tube("rubber", 9, 4, (t) => point(13, -21, 47 + 19 * t), 9.17);
  m.tube("nickel", 9, 4, (t) => point(13, -21, 59 + 5 * t), 9.46);
  m.tube("frame", 8, 5, (t) => point(-19 + 38 * t, 0, 24), 7.41);
  m.tube("glow", 6, 5, (t) => point(-17 + 24 * t, 7.3, 24), 3.1);
  for (const i of [0, 1, 2, 3]) m.tube("ink", 6, 6, (t) => point(-19 + t * 38, 0, -4 - 8 * i), 2.3);
  m.detail = true;
  for (const i of [0, 1, 2, 3])
    m.stud(i === 1 ? "glow" : "nickel", point(-13 + i * 9, 1.2, 8), [3.2, 2.4, 3.3], {}, 7);
  const lead = (t: number) =>
    point(
      6 + 21 * Math.sin(t * Math.PI) + 3 * Math.sin(t * 91),
      -11 - 79 * t * t + 3 * Math.cos(t * 91),
      47 + 72 * t,
    );
  m.tube("rubber", 7, 94, lead, 3.77);
  m.detail = false;
}

// The trauma reader has a folded grip, orange six-ray Medic mark and
// optical pickup. The Tech's pouch still carries the individual tools.
function reader(m: Sculpt) {
  m.part = "scanner";
  m.joint = "pelvis";
  m.cast = true;
  casework(m, [-125, 109, 978], [116, 84, 155], hide, false, "panel", -0.187);
  m.cast = false;
  casework(m, [-122, 151, 982], [93, 30, 119], [779, 146, 1106, 474], false, "utility", -0.187);
  for (const side of [-1, 1]) {
    m.tube("frame", 8, 8, (t) => [-120 + side * 41 + 18 * t, 151, 1005 + 57 * t], 8.3);
    m.tube("nickel", 8, 4, (t) => [-103 + side * 41 + 7 * t, 151, 1058 + 23 * t], 6.35);
  }
  m.tube(
    "frame",
    10,
    15,
    (t) => [-101 + 40 * Math.cos(Math.PI * t), 151, 1080 + 16 * Math.sin(t * Math.PI)],
    7,
  );
  m.tube("glow", 7, 8, (t) => [-149 + t * 49, 168, 953 - 9 * t], 2.48);
  m.stud("lens", [-115, 151, 1040], [18, 12, 19], {}, 14);
  m.stud("glow", [-115, 163, 1040], [7, 3, 7], {}, 8);
}

function deck(m: Sculpt) {
  m.part = "deck";
  m.joint = "pelvis";
  m.cast = true;
  // A tilted, removable slab in a stitched leather cradle, opposite the
  // scanner and clear of the sheath. Exposed edge carries the I/O jacks.
  casework(m, [101, 123, 962], [137, 76, 174], hide, false, "panel", 0.202);
  casework(m, [101, 152, 978], [114, 46, 186], steel, false, "prop", 0.202);
  m.cast = false;
  const edge = (x: number, y: number, z: number): V => [
    101 + 0.98 * x - 0.2 * z,
    175 + y,
    978 + 0.98 * z + 0.2 * x,
  ];
  for (const s of [-1, 1]) {
    m.tube("frame", 8, 11, (t) => edge(53 * s, -8, 79 - 151 * t), 6.7);
    m.tube("nickel", 7, 10, (t) => edge(53 * s, -1, 69 - 101 * t), 2.18);
    for (const end of [-1, 1]) m.stud("nickel", edge(42 * s, 1, 76 * end), [3.6, 2.4, 3.6], {}, 7);
  }
  m.patch("prop", 11, 8, (u, t) => ({
    p: edge(47 - 94 * u, 0.7, 76 - 37 * t),
    uv: [105 + 224 * u, 105 + 104 * t],
  }));
  for (let i = 0; i < 5; i++) {
    const s = 13 - i * 11;
    m.tube("ink", 6, 5, (t) => edge(-36 + 53 * t, 0, s + 10 * t), 4.5);
    m.tube(i === 0 ? "glow" : "frame", 5, 4, (t) => edge(-36 + 42 * t, 3.9, s + 10 * t), 1.9);
  }
  m.tube("frame", 9, 6, (t) => edge(-36 + t * 67, 1, -51), 8.24);
  for (const x of [-27, -9, 9, 22])
    m.tube(x === 22 ? "brass" : "glow", 6, 4, (t) => edge(x + t * 9, 9, -51), 2.7);
  const jack = (t: number) =>
    edge(29 + 29 * Math.cos(4.56 * t), -5 - 69 * t * t, 85 + 31 * Math.sin(t * 4.56));
  m.tube("rubber", 8, 21, jack, 5);
  for (const x of [-29, -7, 16, 35]) {
    m.tube("frame", 9, 7, (t) => edge(x, -9, 89 + 13 * t), 8.57);
    m.tube("brass", 8, 5, (t) => edge(x, -9, 97 + 6 * t), 8.94);
  }
}

function bladeLoop(m: Sculpt, wide: boolean) {
  m.joint = "pelvis";
  m.part = wide ? "wideLoop" : "bladeLoop";
  const frame = sheathFrame(bind.pelvis, wide);
  const loc = (x: number, y: number, z: number) =>
    mul(at(frame, [x * 0.001, y * 0.001, z * 0.001]), 1000);
  const loop = (a: number, t: number, r = 0) =>
    loc(spow(Math.sin(a), 0.82) * (29 + r), 151 + t * 40, spow(Math.cos(a), 0.8) * (41 + r));
  m.ring("panel", 26, 7, (a, t) => ({
    p: loop(a, t),
    uv: [411 + 267 * Math.cos(a), 675 + 179 * t],
  }));
  m.ring("ink", 21, 4, (a, t) => ({ p: loop(a, t, -5) }), true);
  for (const t of [0, 1]) m.tube("frame", 7, 28, (a) => loop(a * TAU, t, -2), 4.1);
  // The leather drops from the waist, then turns onto the iron ring.
  const belt = (u: number, t: number) =>
    loc(-25 - (1 - t) * (wide ? 91 : 54), 80 + t * 97, (u - 0.5) * 47 - 17 * (1 - t));
  m.patch(
    "panel",
    8,
    11,
    (u, t) => ({ p: belt(u, t), uv: [188 + 219 * u, 432 + t * 266] }),
    false,
    true,
  );
  for (const u of [0, 1]) m.tube("frame", 6, 7, (t) => belt(u, t), 3.8);
  for (const i of [0, 1]) m.stud("nickel", loc(30, 160 + 22 * i, 0), [4.8, 5.6, 5.6], {}, 8);
}
// A quick-release magnetic saddle. Only its base is buried in the coat,
// pack or shield. The clamp remains visible after the long gun is drawn.
function clip(m: Sculpt) {
  m.part = "railClip";
  m.joint = "chest";
  casework(m, [-21, -151, 1271], [137, 52, 67], steel, true, "prop", -0.358);
  for (const end of [1, -1]) {
    m.tube(
      "frame",
      8,
      6,
      (t) => [-21 + end * 57 + (t - 0.5) * 22, -171, 1271 - end * 22 + (t - 0.5) * 58],
      11,
    );
    m.tube(
      "brass",
      8,
      5,
      (t) => [-21 + end * 57 + (t - 0.5) * 17, -180, 1271 - end * 22 + (t - 0.5) * 39],
      4,
    );
    m.stud("nickel", [-21 + end * 41, -177, 1271 - end * 15], [5, 3, 5], {}, 8);
  }
  m.tube("glow", 5, 5, (t) => [-41 + t * 40, -178, 1278 - 14 * t], 2.68);
}

export function loadout(m: Sculpt) {
  m.detail = false;
  holster(m, true);
  holster(m, false);
  radio(m);
  reader(m);
  deck(m);
  bladeLoop(m, false);
  bladeLoop(m, true);
  clip(m);
}
