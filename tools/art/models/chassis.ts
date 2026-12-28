import { add, sub, cross, unit, mul, mix, type V } from "@/features/play/people/frames";
import { type Sculpt, type Finish, TAU, lerp } from "./mesh";

/** Closed chamfers. Width, depth and height are full spans in mm.
 * The face, bevel and side each own a strip of normals. Roll and rake
 * are measured at the ends of the panel, not in the actor's frame. */
export function panel(
  m: Sculpt,
  finish: Finish,
  [x, y, z]: V,
  [w, d, h]: V,
  edge = 5,
  rake = 0,
  roll = 0,
) {
  const bevel = Math.min(w * 0.48, d * 0.48, h * 0.48, edge);
  const lean = (v: V): V => [
    v[0] * Math.cos(roll) - v[2] * Math.sin(roll),
    v[1],
    v[2] * Math.cos(roll) + v[0] * Math.sin(roll),
  ];
  const size = Math.max(w, d, h);
  const steps = size > 108 ? 5 : 3;
  const row = [0, 0, 0.73, Math.PI / 2, Math.PI / 2, Math.PI - 0.73, Math.PI, Math.PI];
  m.ring(finish, steps * 4, 7, (a, t) => {
    const i = Math.round((a / TAU + 0.5) * 4 * steps);
    const q = Math.floor(i / steps);
    const s = q < 2 ? 1 : -1,
      c = q === 0 || q === 3 ? 1 : -1;
    const theta = ((q + (i % steps) / (steps - 1)) * Math.PI) / 2;
    const phi = row[Math.round(t * 7)]!;
    const lip = Math.sin(phi);
    const rim = t === 0 || t === 1 ? 0.012 : 1;
    const u = Math.sin(theta),
      v = Math.cos(theta);
    const dx = (s * (w / 2 - bevel) + bevel * lip * u) * rim;
    const dy = (c * (d / 2 - bevel) + bevel * lip * v) * rim;
    const dz = (t < 0.5 ? 1 : -1) * (h / 2 - bevel) + Math.cos(phi) * bevel;
    const p = add([x, y, z], lean([dx, dy, dz + (dy * rake) / d]));
    const normal = unit(lean([lip * u, lip * v - (Math.cos(phi) * rake) / d, Math.cos(phi)]));
    return {
      p,
      normal,
      uv: [1017 + (232 * dy) / d, 130 - (54 * dz) / h],
      occlusion: 0.94 + 0.06 * Math.cos(phi),
    };
  });
}

/** A stepped cylinder, including caps. Axis is always the shaft centre. */
export function drum(
  m: Sculpt,
  finish: Finish,
  start: V,
  end: V,
  r: number,
  other = r,
  sides = r > 29 ? 21 : 10,
) {
  const axis = unit(sub(end, start)),
    right = unit(cross(Math.abs(axis[2]) > 0.8 ? [0, 1, 0] : [0, 0, 1], axis)),
    out = cross(axis, right);
  const lip = Math.min(3.5, r * 0.17);
  const ratio = Math.min(0.32, lip / Math.hypot(...sub(end, start)));
  const rings = [0, 0, ratio, 1 - ratio, 1, 1];
  m.ring(
    finish,
    sides,
    5,
    (a, t) => {
      const f = rings[Math.round(5 * t)]!;
      const radial = add(mul(right, Math.sin(a)), mul(out, Math.cos(a)));
      const cap = f === 0 || f === 1;
      const radius = t === 0 || t === 1 ? 0.03 : lerp(r, other, f) - (cap ? lip : 0);
      const p = add(mix(start, end, f), mul(radial, radius));
      const normal = cap ? mul(axis, f * 2 - 1) : radial;
      return { p, normal, uv: [1211 + 145 * f, 112 - 16 * Math.cos(a)] };
    },
    true,
  );
}

export function hoop(
  m: Sculpt,
  finish: Finish,
  [x, y, z]: V,
  radius: number,
  thick: number,
  tall = thick,
  a = 0,
  span = TAU,
) {
  m.patch(
    finish,
    Math.max(7, Math.round((40 * span) / TAU)),
    8,
    (t, u) => {
      const theta = a + span * t,
        phi = u * TAU;
      const r = radius + thick * Math.cos(phi);
      const s = Math.sin(theta),
        c = Math.cos(theta);
      return {
        p: [x + s * r, y + c * r, z + Math.sin(phi) * tall],
        normal: unit([
          (s * Math.cos(phi)) / thick,
          (c * Math.cos(phi)) / thick,
          Math.sin(phi) / tall,
        ]),
        occlusion: 0.87 + 0.13 * Math.cos(phi),
      };
    },
    span === TAU,
    true,
  );
}

// Connect the existing recoil joints to the actual skirmish flash points.
export function shroud(m: Sculpt, x: number, z: number, tip: number) {
  const tube = (from: number, to: number, r: number, f: Finish, r2 = r) =>
    drum(m, f, [x, from, z], [x, to, z], r, r2, 16);
  tube(95, tip - 11, 18, "prop");
  tube(142, tip - 235, 31, "graphite", 25);
  for (let i = 0; i < 6; i++) {
    const a = 194 + 22 * i;
    tube(a, a + 12, 33 - i, "frame");
    if (i === 1 || i === 5) tube(a - 4, a, 32 - i, "decal");
  }
  tube(tip - 167, tip - 152, 21, "nickel");
  tube(tip - 139, tip - 127, 23, "brass");
  tube(tip - 112, tip - 12, 30, "graphite", 32);
  tube(tip - 95, tip - 87, 33, "nickel");
  tube(tip - 37, tip - 28, 33, "decal");
  tube(tip - 13, tip - 3, 34, "frame");
  tube(tip - 4, tip - 1, 27, "nickel");
  tube(tip - 1, tip, 20, "ink");
  for (const sign of [-1, 1]) {
    for (let i = 0; i < 3; i++)
      panel(m, "ink", [x + 30 * sign, tip - 73 + i * 13, z], [4, 7, 21], 1.7);
  }
}

/** Gimbal glass and a ring of cast alloy. The actual emitters can be
 * hidden separately during Magpie's takeover and restart. */
export function socket(m: Sculpt, x: number, y: number, z: number, r: number) {
  drum(m, "graphite", [x, y - r * 0.63, z], [x, y, z], r, r, 25);
  drum(m, "nickel", [x, y - 2, z], [x, y + 3, z], r * 0.86, r * 0.86, 26);
  m.stud("iris", [x, y, z], [r * 0.81, r * 0.32, r * 0.81], {}, 26);
  for (let i = 0; i < 4; i++) {
    const a = ((i + 0.5) * TAU) / 4;
    m.stud(
      "frame",
      [x + r * 0.854 * Math.sin(a), y + 3, z + r * 0.854 * Math.cos(a)],
      [2.1, 1, 2.1],
      {},
      6,
    );
  }
}
