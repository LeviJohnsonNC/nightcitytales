import { GATLING_AXIS } from "@/features/skirmish/figures/moves";
import { Sculpt, lerp, type Finish } from "./mesh";
import { point as p, surfaces, indicator } from "./rifle";

// Readable silhouettes in the board view. Reuse the rider's scratched
// panels and wrap the UVs around the bevel, so there are no extra maps.
export function props(m: Sculpt) {
  m.joint = "grip";
  const shell = surfaces(m);
  const panels = {
    red: [99, 102, 338, 210],
    carbon: [897, 92, 1177, 166],
    signal: [514, 105, 879, 167],
    lock: [544, 11, 766, 55],
    badge: [392, 85, 871, 170],
    tape: [655, 193, 748, 334],
  } as const;
  function panel(
    name: keyof typeof panels,
    depth: number,
    start: number,
    end: number,
    z: number,
    h: number,
    bevel = Math.min(9, h * 0.46),
  ) {
    const [x, y, x1, y1] = panels[name];
    shell(depth, [
      [start, z - h + bevel, z + h - bevel, x, y + bevel, y1 - bevel],
      [start + bevel, z - h, z + h, x + bevel, y, y1],
      [end - bevel, z - h, z + h, x1 - bevel, y, y1],
      [end, z - h + bevel, z + h - bevel, x1, y + bevel, y1 - bevel],
    ]);
  }
  const band = (from: number, to: number, z: number, r: number, finish: Finish = "prop", x = 0) => {
    m.ring(finish, r > 27 ? 20 : 14, 4, (a, t) => ({
      p: p(x + r * Math.sin(a), lerp(from, to, t), z + r * Math.cos(a)),
      uv: [lerp(1206, 1368, t), 114 - 16 * Math.cos(a)],
    }));
  };
  const cap = (end: number, z: number, r: number, x = 0, finish: Finish = "ink") => {
    m.ring(finish, 20, 4, (a, t) => ({
      p: p(x + r * t * Math.sin(a), end, z + r * t * Math.cos(a)),
    }));
  };
  const tip = (start: number, end: number, r: number, z = 50, x = 0) => {
    band(start, end - 4, z, r, "prop", x);
    band(end - 12, end - 8, z, r + 1, "brass", x);
    band(end - 7, end, z, r + 1, "frame", x);
    cap(end, z, r + 1, x, "nickel");
    cap(end + 0.3, z, r * 0.74, x);
  };
  const led = (depth: number, from: number, to: number, z: number) => {
    for (const s of [1, -1]) m.tube("glow", 8, 3, (t) => p(depth * s, lerp(from, to, t), z), 1.66);
  };
  const handle = (back = -85) => {
    shell(15, [
      [-51, back, back + 14, 401, 300, 318],
      [-25, back - 1, 11, 434, 203, 322],
      [-6, back + 4, 17, 468, 187, 318],
      [16, -2, 17, 510, 186, 216],
    ]);
    m.tube("rubber", 8, 6, (t) => p(0, 2 + 53 * t, -23), 3.7);
    m.tube("rubber", 8, 4, (t) => p(0, 55, -23 + 36 * t), 3.7);
  };
  const stock = () => {
    shell(24, [
      [-309, -44, 58, 53, 103, 281],
      [-292, -48, 69, 71, 88, 283],
      [-265, -48, 70, 95, 88, 283],
      [-223, -14, 70, 147, 89, 229],
      [-116, -12, 70, 331, 90, 225],
      [-87, 14, 69, 359, 105, 173],
    ]);
  };
  const badge = (depth: number) => {
    for (const s of [-1, 1])
      for (const y of [-69, 107]) {
        m.stud("frame", p(depth * s, y, 61), [3, 5, 5], {}, 8);
        m.stud("nickel", p((depth + 2) * s, y, 61), [2, 2, 2], {}, 7);
      }
  };

  // High contrast tops, wrapped pommels and undercuts are visible
  // even from the lower phone camera.
  for (const heavy of [false, true]) {
    m.part = heavy ? "held-heavyPistol" : "held-pistol";
    const end = heavy ? 215 : 160,
      w = heavy ? 22 : 17;
    handle(heavy ? -78 : -65);
    panel("badge", w - 2, -49, end - 19, 29, 22, 7);
    panel(heavy ? "red" : "signal", w, -49, end - 6, 54, heavy ? 21 : 15, 7);
    panel("carbon", w + 1, end - 73, end - 4, 40, 28, 10);
    panel("lock", 12, -37, 23, heavy ? 82 : 71, heavy ? 10 : 6, 3);
    band(end - 18, end - 4, 31, 9, "frame");
    tip(end - 17, end, heavy ? 14 : 11);
    led(w, -33, 2, 54);
    indicator(m, -33, heavy ? 92 : 77, 10.6);
    const roof = heavy ? 75 : 69;
    for (const side of [-1, 1]) {
      m.tube("frame", 6, 5, (t) => p((w - 6) * side, 34 + (end - 57) * t, roof), 3.07);
      m.tube("nickel", 6, 5, (t) => p((w - 6) * side, 37 + (end - 66) * t, roof + 2.41), 1.22);
    }
    for (const y of [39, 54, 69])
      m.tube("frame", 7, 4, (t) => p((t - 0.5) * (w + 3), y + t * 9, roof), 3.49);
    m.stud("brass", p(0, end - 33, roof), [5, 10, 4], {}, 9);
    if (heavy)
      for (let i = 0; i < 4; i++) {
        const x = 26 + i * 18;
        for (const s of [-1, 1])
          m.tube("frame", 6, 3, (t) => p(s * (w + 1), x + 12 * t, 39 + 31 * t), 3.1);
      }
  }
  m.part = "held-smg";
  handle();
  panel("badge", 28, -86, 239, 46, 39);
  panel("red", 31, -86, -3, 46, 38);
  panel("lock", 17, -30, 141, 92, 12, 5);
  panel("carbon", 30, 131, 233, 38, 41);
  panel("tape", 18, 83, 133, -55, 76);
  tip(233, 302, 17);
  band(245, 253, 50, 21, "frame");
  indicator(m, -16, 104);
  led(28, 12, 68, 54);
  badge(30);

  m.part = "held-shotgun";
  handle();
  stock();
  panel("signal", 32, -96, 195, 43, 43);
  panel("red", 33, -85, 22, 43, 44);
  panel("lock", 16, -74, 81, 93, 10, 5);
  band(171, 568, 50, 21);
  band(154, 527, 7, 17);
  tip(539, 635, 25);
  tip(439, 556, 18, 7);
  panel("carbon", 35, 190, 418, 15, 35);
  for (let i = 0; i < 9; i++) {
    const y = 223 + 20 * i;
    band(y, y + 11, 16, 37, "rubber");
  }
  led(33, -58, -3, 47);
  indicator(m, -62, 103);
  badge(32);

  m.part = "held-sniper";
  stock();
  handle();
  panel("badge", 27, -94, 276, 53, 38);
  panel("tape", 17, 81, 152, -42, 59);
  panel("carbon", 26, 251, 524, 43, 31);
  panel("lock", 15, -48, 143, 94, 17, 4);
  band(-138, 226, 136, 26);
  for (const y of [-135, -118, 56, 160, 210]) band(y, y + 12, 136, 33, "frame");
  band(166, 239, 136, 36);
  cap(239, 136, 36);
  cap(240, 136, 26, 0, "lens");
  band(518, 955, 50, 13);
  for (const y of [528, 567, 758, 913]) band(y, y + 11, 50, 17, "frame");
  tip(932, 1105, 21);
  led(28, 63, 155, 51);
  badge(27);

  m.part = "held-launcher";
  handle();
  band(-374, 668, 62, 50);
  band(-409, -309, 62, 64, "frame");
  for (const y of [-382, -318, 172, 229, 532, 546]) band(y, y + 17, 62, 63, "frame");
  panel("red", 57, -281, -95, 59, 56);
  panel("badge", 59, -107, 261, 52, 63, 17);
  panel("lock", 25, -71, 99, 131, 23);
  panel("carbon", 54, 249, 541, 60, 67, 18);
  panel("red", 61, 560, 711, 50, 72, 20);
  tip(597, 722, 62);
  led(60, 75, 201, 81);
  indicator(m, -21, 154, 18);
  badge(59);

  m.part = "held-rail";
  stock();
  handle();
  panel("signal", 39, -94, 249, 43, 64);
  panel("lock", 24, -38, 173, 118, 22);
  panel("tape", 18, 78, 171, -64, 60);
  band(219, 977, 50, 19, "glow");
  for (const z of [87, 13]) {
    panel("carbon", 35, 245, 836, z, 16);
    panel("lock", 26, 829, 971, z, 14);
  }
  for (const y of [291, 432, 573, 714, 855]) band(y, y + 24, 50, 61, "frame");
  for (const y of [306, 447, 588, 729, 870]) band(y, y + 4, 50, 62, "nickel");
  tip(941, 1000, 45);
  led(39, 21, 208, 57);
  indicator(m, -18, 140, 19);
  badge(39);

  m.part = "held-zap";
  handle();
  panel("badge", 25, -56, 130, 46, 34);
  panel("lock", 15, -5, 93, 87, 13, 5);
  m.ring("prop", 30, 9, (a, t) => {
    const r = 20 + 49 * t * t;
    return {
      p: p(r * Math.sin(a), 128 + 69 * t, 50 + r * Math.cos(a)),
      uv: [103 + 183 * t, 139 - 35 * Math.cos(a)],
    };
  });
  band(194, 219, 50, 69, "frame");
  band(201, 211, 50, 71, "brass");
  cap(219, 50, 69);
  cap(220, 50, 51, 0, "glow");
  cap(221, 50, 42, 0, "lens");
  tip(210, 290, 8);
  indicator(m, 12, 100);
  led(25, -17, 61, 55);

  m.part = "held-gatling";
  const z = GATLING_AXIS * 1000;
  panel("signal", 62, -168, 283, z, 61);
  panel("carbon", 49, -138, 189, z - 116, 63);
  panel("red", 64, -147, -13, z, 61);
  panel("lock", 26, -91, 29, z + 63, 17);
  for (const y of [274, 449, 670, 849]) {
    band(y, y + 32, z, 67, "frame");
    band(y + 7, y + 12, z, 68, "nickel");
  }
  band(249, 369, z, 76);
  for (let i = 0; i < 6; i++) {
    const x = Math.cos((Math.PI * i) / 3) * 37,
      h = z + Math.sin((Math.PI * i) / 3) * 37;
    band(358, 883, h, 13, "prop", x);
    tip(871, 944, 14, h, x);
  }
  for (const y of [-32, 32, 205, 268])
    m.tube("rubber", 10, 4, (t) => p(0, y, lerp(z + 19, 15, t)), 11);
  for (const y of [-42, 144, 252]) m.tube("frame", 12, 4, (t) => p(0, y, lerp(z + 57, 31, t)), 11);
  band(-43, 275, 26, 13, "rubber");
  band(81, 111, 26, 15, "brass");
  led(63, 51, 191, z);

  m.part = "held-flame";
  panel("signal", 38, -123, 206, -41, 46);
  panel("red", 41, -125, -8, -39, 48);
  panel("lock", 22, 55, 295, 18, 14, 5);
  band(-81, 337, -137, 56);
  cap(337, -137, 56);
  for (const y of [-61, 32, 260, 319]) band(y, y + 18, -137, 59, "frame");
  for (const y of [-47, 135, 264]) m.tube("frame", 12, 4, (t) => p(0, y, lerp(-11, 31, t)), 11);
  band(-55, 276, 26, 13, "rubber");
  band(79, 94, 26, 14, "brass");
  band(173, 534, -36, 23);
  m.tube("frame", 16, 17, (t) => p(0, 429 + 356 * t, -36 + t * 86), 19);
  tip(780, 865, 32);
  for (const y of [484, 627, 742]) {
    const h = -36 + ((y - 429) * 86) / 356;
    band(y, y + 29, h, 32, "frame");
    band(y + 6, y + 13, h, 33, "brass");
  }
  band(764, 801, 50, 39, "brass");
  for (const s of [-1, 1]) m.tube("glow", 6, 21, (t) => p(s * 19, 445 + 327 * t, -38 + t * 83), 3);
  led(38, 30, 137, -37);
}
