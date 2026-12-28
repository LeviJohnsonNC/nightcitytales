/** Project the sneaker and buckled shoe onto their own lasts.
 * The two orthographic views share height but have different vanishing
 * points at the tongue and toe. Rows are (side y, heel, toe, half-width,
 * front y). All entries in plate pixels except half-width in mm. */
import { bind } from "@/features/likeness/models/hands";
import { add, mix, mul, type V } from "@/features/play/people/frames";
import { Sculpt, TAU, lerp, smooth, section, bell, spow, type Vertex, type Finish } from "./mesh";

const sprint = [
  [65, 151, 476, 45, 47],
  [92, 149, 481, 46, 91],
  [119, 146, 504, 47, 122],
  [148, 150, 501, 48, 153],
  [177, 140, 523, 47, 186],
  [207, 130, 547, 46, 214],
  [230, 121, 580, 45, 239],
  [250, 107, 642, 45, 260],
  [268, 98, 659, 46, 278],
  [294, 88, 737, 48, 301],
  [317, 76, 772, 50, 321],
  [330, 76, 788, 51, 330],
  [342, 75, 856, 52, 340],
  [353, 72, 937, 53, 357],
  [369, 75, 977, 54, 369],
  [391, 78, 1001, 55, 383],
  [414, 75, 1004, 56, 415],
  [430, 73, 1009, 57, 433],
  [456, 63, 1001, 58, 459],
  [478, 54, 988, 61, 471],
  [496, 50, 958, 62, 496],
  [509, 62, 925, 61, 513],
  [530, 123, 839, 58, 525],
];

const monk = [
  [724, 71, 622, 41, 714],
  [745, 61, 668, 42, 761],
  [771, 53, 681, 43, 793],
  [809, 47, 753, 45, 828],
  [834, 45, 816, 49, 850],
  [844, 46, 882, 51, 858],
  [859, 47, 959, 53, 872],
  [883, 50, 995, 55, 895],
  [901, 59, 1005, 55, 913],
  [920, 53, 1004, 56, 929],
  [937, 53, 1012, 58, 948],
  [951, 52, 1011, 58, 961],
  [969, 55, 944, 57, 974],
  [985, 61, 829, 55, 983],
];

export function cityShoes(m: Sculpt, side: 1 | -1, runner: boolean) {
  const id = side === 1 ? "R" : "L";
  const last = runner ? "trainers" : "shoes";
  const name = side === 1 ? "footR" : "footL",
    shin = side === 1 ? "shinR" : "shinL";
  const f = bind[name];
  const place = (x: number, y: number, h: number): V =>
    add(mul(f.o, 1000), add(mul(f.x, x), add(mul(f.y, y), mul(f.z, h - 80))));
  m.part = last + id;
  m.joint = name;
  m.cast = true;
  const book = runner ? sprint : monk;
  const top = runner ? 65 : 724;
  const bottom = runner ? 530 : 985;
  const trim = runner ? 474 : 947;
  const zAt = (v: number) => 4 + 0.306 * (bottom - v);
  const face = runner ? "runner" : "monk";
  const wall = (a: number, v: number, lift = 0): Vertex => {
    const s = Math.sin(a),
      c = Math.cos(a);
    const rear = section(book, v, 1, 0.65),
      toe = section(book, v, 2, 0.65);
    const forward = smooth(0.1, 0.98, c);
    const high = 1 - smooth(top, top + (runner ? 68 : 85), v);
    const ankle = 1 - smooth(top, top + (runner ? 243 : 123), v);
    const lip = high * (forward * (runner ? 24 : 105) + smooth(0.27, 1, -c) * (runner ? 13 : 53));
    const profile = v - lip;
    // Sole flexes upwards at the ball. Keep the top and bottom surfaces
    // separate as the last narrows at the toe.
    const narrow = runner ? 1.05 : 0.99;
    const u = lerp(rear, toe, 0.5 + 0.5 * spow(c, 0.902)) - (runner ? 0 : 119 * high * forward);
    const y = (u - (runner ? 306 : 284)) * (runner ? 0.309 : 0.301);
    const lower = smooth(trim - 48, bottom, v);
    const roll =
      lower *
      (runner ? 21 * smooth(145, 214, y) : 14 * smooth(136, 217, y) + 10 * bell(y - 28, 41));
    const welt = runner ? 0 : 7 * smooth(890, 958, v) * (1 - smooth(8, 88, y));
    const toeBox = smooth(runner ? 317 : 793, trim, v);
    const width =
      section(book, v, 3) *
      narrow *
      (1 - toeBox * (0.144 * bell(y - 55, 39) + 0.084 * (1 - smooth(-12, 47, y))));
    const x = spow(s, 0.82 - 0.132 * toeBox) * (width + lift);
    const z = zAt(profile) + roll + welt;
    const front = section(book, v, 4, 0.85) - lip;
    const k = smooth(0.7, 0.936, c);
    return {
      p: place(x, y + c * lift, z),
      uv: [u, profile - roll * 1.2, (runner ? 1306 : 1307) - side * x * 2.82, front, k],
      joint: [name, shin, (runner ? 0.41 : 0.14) * ankle],
      occlusion: 0.955 - 0.23 * high - 0.14 * bell(v - trim, 9),
    };
  };
  const edge = (finish: Finish, row: number, lift: number, r: number) => {
    m.tube(
      finish,
      7,
      42,
      (t) => wall(t * TAU, row, lift).p,
      r,
      (t) => ({ joint: wall(t * TAU, row).joint! }),
    );
  };
  // Knit extends inside the cuff and under the tongue in a stride.
  m.ring("sock", 33, 19, (a, t) => {
    const height = lerp(288, zAt(top) - 42, t);
    const atCuff = smooth(123, 248, height);
    // At the hem the shin centre is 10 mm inboard and 32 mm forward
    // of the ankle. Tuck the rib-knit under the narrowest slim cuff.
    const x = 39 - 7 * smooth(217, 259, height) + 0.72 * Math.cos(t * 21);
    return {
      p: add(place(Math.sin(a) * x, Math.cos(a) * x * 1.07, height), [
        -10 * side * atCuff,
        32 * atCuff,
        0,
      ]),
      uv: [a * 49, t * 146],
      joint: [name, shin, 0.45 + 0.55 * smooth(98, 216, height)],
    };
  });
  m.ring(
    "rubber",
    36,
    9,
    (a, t) => {
      const rim = wall(a, top);
      return {
        p: mix(rim.p, place(35 * Math.sin(a), 39 * Math.cos(a), zAt(top) - 19), t),
        joint: rim.joint,
      };
    },
    true,
  );
  m.ring(face, 48, runner ? 49 : 43, (a, t) => wall(a, lerp(top, bottom, t)));
  edge("ink", top, 0, 2.56);
  // Close the bottom. A segmented profile catches light when the heel lifts.
  m.patch("tread", 6, 27, (u, t) => {
    const a = lerp(0.001, Math.PI - 0.001, t);
    return { p: mix(wall(-a, bottom).p, wall(a, bottom).p, u) };
  });
  if (runner) {
    for (const y of [-48, -22, 2, 75, 99, 123, 147, 171]) {
      const half = y > 157 ? 35 : y < 16 ? 44 : 49;
      m.ring("tread", 14, 4, (a, t) => ({
        p: place(
          half * spow(Math.sin(a), 0.36),
          y + spow(Math.cos(a), 0.34) * 10,
          12 - 11 * t + 18 * smooth(150, 214, y),
        ),
      }));
    }
    // Raise flat, tightly threaded tapes off the tongue. Their endpoints
    // stay weighted to the same bend as the underlying eyelets.
    for (const s of [1, -1]) {
      for (const level of [153, 209, 249, 295]) {
        const at = (t: number, u: number) => {
          const v = level + 18 * (t - 0.5) * s + 12 * (u - 0.5);
          const a = lerp(0.57, -0.57, t);
          return wall(a, v, 3 + 3 * Math.sin(Math.PI * u) + 0.8 * s);
        };
        m.patch(
          "runner",
          19,
          5,
          (t, u) => ({
            ...at(t, u),
            uv: [1255 + 105 * t, 115 + 11 * u],
          }),
          false,
          true,
        );
        const tab = at(s > 0 ? 0.01 : 0.99, 0.5);
        m.stud("nickel", tab.p, [3.93, 3.7, 4.6], { joint: tab.joint! }, 8);
      }
      m.detail = true;
      for (const v of [184, 207])
        m.tube(
          "ink",
          7,
          8,
          (t) => wall(s * (1.62 + 0.11 * t), v + 13 * t, 2.81).p,
          1.5,
          (t) => ({ joint: wall(s * (1.62 + 0.11 * t), v + 13 * t).joint }),
        );
      m.detail = false;
    }
    // Wrap the moulded diamond heel cup all the way to the back seam.
    const heel = (u: number, t: number, lift = 2) => {
      const a = Math.PI + 1.27 * (u - 0.5);
      const row = lerp(314 - 21 * Math.sin(u * Math.PI), 402 + 14 * Math.sin(u * Math.PI), t);
      return wall(a, row, lift);
    };
    m.patch("runner", 23, 12, (u, t) => ({ ...heel(u, t), uv: [96 + 99 * u, 313 + 82 * t] }));
    for (const t of [0, 1]) m.tube("rubber", 6, 20, (u) => heel(u, t, 3).p, 2.06);
    edge("tread", 507, 1, 1.82);
    m.part = "light-" + last + id;
    edge("glow", 493, 0.82, 1.55);
  } else {
    // Low stacked heel and a raised pin in the instep buckle.
    m.ring("tread", 26, 7, (a, t) => ({
      p: place(43 * spow(Math.sin(a), 0.52), -31 + 34 * spow(Math.cos(a), 0.58), 1 + (1 - t) * 23),
    }));
    edge("ink", 949, 1, 1.57);
    m.tube(
      "nickel",
      7,
      13,
      (t) => wall(side * 0.656, 729 + 34 * t, 3).p,
      2.28,
      (t) => ({ joint: wall(side * 0.656, 729 + 34 * t).joint }),
    );
  }
}
