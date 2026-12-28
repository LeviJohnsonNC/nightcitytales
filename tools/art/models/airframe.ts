import { type V, add, mul, mix } from "@/features/play/people/frames";
import { FANS, ROTORS } from "@/features/skirmish/figures/thing";
import { TAU, lerp, spow, section, type Sculpt, type Finish } from "./mesh";
import { drum, hoop, panel, shroud, socket } from "./chassis";
import { spline } from "./weft";

/** The duct and its lights sit on the chassis. Only the bearings
 * and swept airfoils spin. Keep each blade's chord inside the rim. */
function fans(m: Sculpt, large: boolean) {
  for (const { at, bone } of large ? FANS : ROTORS) {
    m.joint = "pelvis";
    const k = large ? 1 : 0.655;
    const x = at[0] * 1000,
      y = at[1] * 1000,
      z = 30 * k;
    const centre: V = [x, y, z];
    const s = Math.sign(x);
    const p = (dx: number, dy: number, h: number): V => add(centre, mul([dx, dy, h], k));
    const offset = (t: number, h: number): V => [x * t, y * t, z * t + h * k];
    drum(m, "prop", offset(0.18, -22), offset(0.92, -41), 32 * k, 16 * k, 12);
    drum(m, "graphite", offset(0.2, -12), offset(0.56, -5), 43 * k, 32 * k, 16);
    drum(m, "decal", offset(0.498, -7), offset(0.526, -6), 36 * k);
    // Tension strut under the fan. The bearing sits on a fixed bridge.
    const rear = [x * 0.28, y * 0.28 - Math.sign(y) * 73 * k, -37 * k] as const;
    drum(m, "nickel", rear, p(0, 0, -39), 12 * k, 11 * k);
    drum(m, "frame", p(0, 0, -63), p(0, 0, -5), 31 * k, 36 * k);
    drum(m, "decal", p(0, 0, -48), p(0, 0, -41), 33 * k);
    for (let i = 0; i < 3; i++) {
      const a = (TAU * i) / 3 + 0.45;
      drum(
        m,
        "graphite",
        p(0, 0, -41),
        p(236 * Math.sin(a), 236 * Math.cos(a), -16),
        9 * k,
        11 * k,
        7,
      );
    }
    hoop(m, "graphite", centre, 235 * k, 23 * k, 35 * k);
    hoop(m, "frame", p(0, 0, -18), 249 * k, 6 * k);
    hoop(m, "nickel", p(0, 0, 23), 222 * k, 4 * k);
    hoop(m, "decal", p(0, 0, 26), 244 * k, 8 * k, 9 * k, (s * Math.PI) / 2 - 0.57, 1.14);
    hoop(m, "diode", p(0, 0, 18), 252 * k, 14 * k, 18 * k, (s * Math.PI) / 2 - 0.47, 0.94);
    for (const side of [-1, 1]) {
      const start = (s * Math.PI) / 2 + side * 0.95;
      hoop(m, "chassis", p(0, 0, 16), 242 * k, 18 * k, 20 * k, start - 0.21, 0.42);
      hoop(m, "graphite", p(0, 0, 26), 243 * k, 9 * k, 11 * k, start - 0.09, 0.07);
    }
    m.joint = bone;
    drum(m, "graphite", p(0, 0, -11), p(0, 0, 27), 42 * k, 37 * k, 20);
    drum(m, "prop", p(0, 0, 26), p(0, 0, 39), 32 * k, 25 * k, 16);
    drum(m, "chassis", p(0, 0, 37), p(0, 0, 47), 22 * k, 16 * k, 12);
    drum(m, "frame", p(0, 0, 45), p(0, 0, 51), 9 * k, 8 * k, 6);
    const count = large ? 7 : 5;
    for (let i = 0; i < count; i++) {
      const wing = (u: number, t: number): V => {
        const q = (TAU * i) / count + s * 0.32 * t * t;
        const w = lerp(18, 31, Math.sin(t * 2.62));
        const radius = lerp(29, 197, t) - u * u * 8 * t ** 6;
        const h = 5 + u * s * 10 - 3 * t + 5 * Math.sin(t * 3.12);
        return p(
          Math.sin(q) * radius + Math.cos(q) * u * w,
          Math.cos(q) * radius - Math.sin(q) * u * w,
          h,
        );
      };
      const skin = (finish: Finish, lo: number, hi: number, steps: number) => {
        m.ring(finish, 8, steps, (a, t) => {
          const [x, y, z] = wing(Math.sin(a), lerp(lo, hi, t));
          return { p: [x, y, z + k * 3.4 * Math.cos(a)] };
        });
      };
      skin("turbine", 0, 0.83, 7);
      skin(i % 3 === 0 ? "decal" : "nickel", 0.83, 0.91, 1);
      skin("frame", 0.91, 1, 1);
    }
  }
  m.joint = "pelvis";
}

function fuselage(m: Sculpt, hunter: boolean) {
  const k = hunter ? 1 : 0.603;
  const sections = [
    [-380, 58, 31, -7],
    [-351, 118, 72, 0],
    [-209, 162, 88, 1],
    [-59, 149, 99, 5],
    [131, 172, 87, 6],
    [258, 149, 73, 8],
    [313, 112, 50, 14],
    [337, 61, 23, 9],
  ];
  const hull = (finish: Finish, lo: number, hi: number, extra: number) => {
    m.ring(finish, 24, 13, (a, t) => {
      const y = lerp(lo, hi, t);
      const cap = t === 0 || t === 1 ? 0.12 : 1;
      const x = spow(Math.sin(a), 0.54) * cap * (section(sections, y, 1) + extra);
      const z =
        spow(Math.cos(a), 0.48) * cap * (section(sections, y, 2) + extra) + section(sections, y, 3);
      return { p: mul([x, y, z], k), occlusion: 0.87 + 0.13 * Math.cos(a) };
    });
  };
  m.joint = "pelvis";
  hull("graphite", -380, 337, 0);
  hull("chassis", -349, -194, 13);
  hull("chassis", -188, 73, 15);
  hull("chassis", 86, 281, 9);
  hull("decal", -64, -38, 16);
  const p = (x: number, y: number, z: number): V => mul([x, y, z], k);
  panel(m, "graphite", p(0, -172, 96), p(148, 317, 43), 12 * k, 32 * k);
  panel(m, "turbine", p(0, 113, 104), p(113, 201, 37), 9 * k, -21 * k);
  panel(m, "stencil", p(0, 121, 123), p(91, 56, 4), k, -6 * k);
  for (let i = 0; i < 6; i++)
    panel(m, "frame", p(0, -257 + 26 * i, 112 + 2.5 * i), p(114, 13, 13), 5 * k);
  for (const s of [-1, 1]) {
    panel(m, "graphite", p(s * 152, 12, 3), p(51, 271, 103), 16 * k, 14 * k);
    panel(m, "prop", p(s * 175, -4, 6), p(15, 215, 67), 4 * k);
    panel(m, "decal", p(s * 178, -33, -25), p(15, 149, 18), 5 * k);
    panel(m, "diode", p(s * 184, 7, 29), p(6, 113, 8), 1);
    panel(m, "chassis", p(s * 99, -270, 75), p(47, 124, 58), 8 * k, 36 * k);
    // Landing skid and connections either side of the low mount.
    const runner = spline(
      p(s * 97, -193, -59),
      p(s * 131, -184, -121),
      p(s * 149, -117, -154),
      p(s * 155, 153, -151),
      p(s * 131, 213, -103),
      p(s * 127, 210, -47),
    );
    m.tube("graphite", 10, 24, runner, 13 * k);
    for (const t of [0.15, 0.73]) m.tube("decal", 9, 3, (u) => runner(t + u * 0.061), 14 * k);
    const tail = p(s * 56, -329, 43);
    const aerial = p(s * 88, -455, hunter ? 287 : 296);
    drum(m, "frame", tail, aerial, 7 * k, 4 * k);
    drum(m, "nickel", tail, mix(tail, aerial, 0.26), 14 * k, 9 * k);
    m.stud("diode", aerial, p(5, 5, 6), {}, 7);
    if (hunter) {
      // Two swept stabilizers. The stripe follows the angle of the tail.
      const fin = (u: number, t: number, h: number): V => [
        s * (89 + t * 74 + h),
        -365 - 103 * t + u * (222 - 137 * t),
        51 + t * 146 - 39 * t * u,
      ];
      m.ring(
        "graphite",
        14,
        9,
        (a, t) => ({
          p: fin(0.5 + spow(Math.sin(a), 0.35) * 0.5, t, 11 * spow(Math.cos(a), 0.38)),
        }),
        s < 0,
      );
      for (const q of [-1, 1]) {
        m.patch(
          "decal",
          7,
          8,
          (u, t) => ({ p: fin(0.05 + 0.82 * u, 0.13 + 0.82 * t, 12 * q) }),
          false,
          s * q < 0,
        );
        m.patch(
          "frame",
          5,
          4,
          (u, t) => ({ p: fin(0.08 + 0.17 * u, 0.12 + 0.81 * t, 12.6 * q) }),
          false,
          s * q < 0,
        );
      }
    }
  }
  // Exhaust bank and rear status light.
  panel(m, "frame", p(0, -358, 0), p(193, 69, 108), 14 * k);
  for (let i = 0; i < 4; i++) panel(m, "prop", p(0, -394, -32 + i * 21), p(164, 13, 11), 4 * k);
  panel(m, "diode", p(0, -401, 36), p(85, 6, 8), 2 * k);
}

function gimbal(m: Sculpt) {
  m.joint = "head";
  panel(m, "graphite", [0, 386, -13], [315, 169, 149], 34);
  panel(m, "chassis", [0, 391, 51], [345, 162, 63], 22, -9);
  for (const side of [-1, 1]) {
    drum(m, "frame", [side * 142, 391, -8], [side * 183, 391, -8], 62, 57, 24);
    drum(m, "decal", [side * 181, 391, -8], [side * 188, 391, -8], 41);
    drum(m, "graphite", [side * 187, 391, -8], [side * 193, 391, -8], 26, 24, 7);
    panel(m, "frame", [side * 95, 465, 11], [104, 48, 57], 12);
    panel(m, "iris", [side * 98, 489, 13], [93, 13, 41], 7);
  }
  socket(m, 0, 485, -1, 78);
  // The engine's visor masks switch from one large eye to two bars,
  // with a blackout between them. Keep that signal readable at a distance.
  // From the board the player sees the roof before the face. Mirror
  // the optic layout there, controlled by the same visibility masks.
  panel(m, "graphite", [0, 386, 82], [202, 99, 17], 7, -5);
  m.joint = "foreR";
  drum(m, "diode", [0, 386, 89], [0, 386, 99], 43, 38, 22);
  drum(m, "iris", [0, 386, 99], [0, 386, 103], 19, 18, 19);
  m.stud("diode", [0, 503, 0], [52, 23, 51], {}, 24);
  drum(m, "iris", [0, 519, 0], [0, 528, 0], 26, 24, 24);
  m.stud("diode", [0, 529, 0], [14, 4, 14], {}, 13);
  m.joint = "foreL";
  for (const s of [-1, 1]) panel(m, "diode", [s * 54, 386, 95], [46, 76, 15], 7, -3);
  for (const s of [-1, 1]) {
    panel(m, "diode", [s * 96, 500, 16], [109, 31, 38], 12);
    panel(m, "diode", [s * 68, 500, -9], [51, 22, 10], 4);
  }
  m.joint = "grip";
  drum(m, "frame", [0, -20, -15], [0, -20, -127], 41);
  panel(m, "graphite", [0, -15, -155], [117, 318, 99], 19);
  panel(m, "prop", [80, -18, -161], [79, 170, 114], 14);
  panel(m, "decal", [104, 1, -161], [39, 47, 112], 7);
  shroud(m, 0, -155, 640);
}
export function aircraft(m: Sculpt, hunter: boolean) {
  fuselage(m, hunter);
  fans(m, hunter);
  if (hunter) gimbal(m);
  else {
    // Media camera and the underslung spotlight are on the small rig.
    drum(m, "prop", [0, 116, -27], [0, 116, -86], 29);
    panel(m, "graphite", [0, 123, -83], [146, 133, 118], 33);
    socket(m, 0, 193, -87, 55);
    m.stud("diode", [0, 206, -87], [34, 14, 34], {}, 18);
    m.stud("iris", [0, 219, -87], [18, 7, 18]);
    for (const s of [-1, 1]) {
      panel(m, "graphite", [s * 45, 172, 19], [55, 33, 43], 8);
      panel(m, "diode", [s * 45, 188, 19], [43, 18, 24], 7);
    }
  }
}
