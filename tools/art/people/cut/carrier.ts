import {
  Form,
  type V,
  type Profile,
  sideList,
  torso,
  interpolate,
  sin,
  cos,
  abs,
  tau,
} from "./form";

/** Wrap the carrier around the chest. Articulated ribs close down over
 * the abdomen and the two ballistic panels stop clear of the armpits. */
export function carrier(b: Form) {
  b.fix(torso);
  const frame = (b.curved ? 0.93 : 1) * (1 + 0.7 * (b.build - 1));
  const sections: Profile = [
    [1020, 163, 110, 4],
    [1096, 157, 114, 2],
    [1160, 158, 117, 2],
    [1247, 181, 137, 0],
    [1320, 199, 148, -2],
    [1388, 200, 144, -4],
    [1440, 188, 130, -7],
    [1495, 136, 96, -10],
  ];
  const shell = (a: number, z: number, r = 0): V => {
    const [x, y, o] = interpolate(sections, z);
    return [(x * frame + r) * sin(a), (y + 14 * (frame - 1) + r) * cos(a) + o, z];
  };
  b.sheet("inner", 32, 22, (u, v) => shell(u * tau, 1034 + 432 * v), true, 0.84);
  for (const back of [true, false]) {
    const zero = back ? Math.PI : 0;
    for (const s of sideList) {
      // Fold the rim back into the flak vest. A shallow ridge splits the
      // hard plates. Each follows the torso on the way to a kneel.
      const plate = (u: number, t: number, r = 0) => {
        const z = 1246 + 202 * t + u * 36 - 12 * abs(2 * u - 1) ** 8 - 14 * u * t;
        const angle = 0.026 + u * (1.13 - 0.14 * t - 0.72 * (t - 0.4) ** 2);
        return shell(zero + s * angle, z, 14 + 11 * sin(u * 3.14) + r);
      };
      b.sheet(
        "top",
        12,
        10,
        (u, v) => plate(s > 0 ? u : 1 - u, v, v === 0 || v === 1 || u === 0 || u === 1 ? -14 : 0),
        false,
      );
      for (const edge of [0, 1]) b.line("inner", 12, (t) => plate(edge, t, -5), 6.2, 6, 0.76);
      b.line("inner", 12, (t) => plate(0.02 + 0.95 * t, 0.25, 1), 4.5, 6);
      b.line("trim", 11, (t) => plate(0.12 + 0.75 * t, 0.285, 1), 2.4, 5);
      for (let j = 0; j < 3; j++)
        b.line("dark", 7, (t) => plate(0.12 + 0.22 * t, 0.5 + j * 0.061, 1), 3, 6);
      for (const u of [0.08, 0.86]) b.bead("metal", plate(u, 0.14), [5, 6, 5], 7);
      if (!back && s === 1) b.line("glow", 5, (t) => plate(0.14 + 0.105 * t, 0.695, 1), 3, 6);
    }
  }
  for (const s of sideList) {
    const x = frame * s * 101;
    const path: V[] = [
      [x, 131, 1300],
      [x, 127, 1392],
      [x, 99, 1468],
      [x, 43, 1509],
      [x, -24, 1514],
      [x, -94, 1484],
      [x, -142, 1415],
      [x, -161, 1334],
      [x, -141, 1277],
    ];
    b.pipe("dark", path, 35, 10, 0.59);
    b.pipe("leather", path, 27, 10, 0.86);
    b.plate("metal", [x, 138, 1390], [27, 16, 27], 7);
    b.plate("inner", [x, 152, 1389], [21, 6, 19], 3);
    b.plate("trim", [x, 158, 1394], [16, 2, 4], 2);
    b.plate("dark", [x, 148, 1340], [27, 16, 6], 4);
  }
  for (let i = 0; i < 4; i++) {
    const rib = (u: number, t: number, off: number) => {
      const a = (u - 0.5) * 2.84;
      const z = 1072 + i * 49 + 57 * t + 25 * (1 - cos(a));
      return shell(a, z, off + (0.55 + 0.45 * t) * 23);
    };
    b.sheet("top", 22, 4, (u, v) => rib(u, v, v === 0 || v === 1 ? -15 : 0), false, 0.94);
    b.line("inner", 22, (t) => rib(t, 0.18, 1), 4, 5);
    b.line("top", 22, (t) => rib(t, 0.32, 1), 1.6, 5);
  }
  for (let i = -1; i < 2; i++) {
    const x = i * 70,
      y = 150 - i * i * 11;
    b.plate("leather", [x, y, 1090], [33, 27, 65], 8);
    b.plate("inner", [x, y + 18, 1111], [32, 12, 36], 6);
    b.plate("dark", [x, y + 27, 1093], [11, 6, 32], 3);
    b.plate("metal", [x, y + 33, 1086], [9, 4, 8], 2);
    b.plate("trim", [x, y + 24, 1134], [19, 5, 3], 1);
  }
}
