import { add, type V } from "@/features/play/people/frames";
import { type Finish, type Sculpt, TAU, lerp, smooth, spow } from "./mesh";
import { spline } from "./weft";

type Cap = "kevlarcap" | "leathercap";
type Shell = (a: number, t: number, lift?: number) => V;

/** The light helmets leave the eyes and expression exposed. The
 * padding and trim follow the same crown, including at the temples. */
export function panels(m: Sculpt, id: Cap, shell: Shell) {
  const rider = id === "leathercap";
  const trim: Finish = rider ? "brass" : "hatEdge";
  m.tube("rubber", 8, 49, (t) => shell(t * TAU, 0.976, 2.1), 5.4);
  m.tube(trim, 6, 47, (t) => shell(t * TAU, 0.94, 4.8), 1.26);

  // A padded yoke in the centre. Separate cheeks overlap it at the
  // temple where the strap clips on, with a clean gap for the piping.
  for (let sector = 0; sector < 6; sector++) {
    const centre = (sector * TAU) / 6;
    const raised = sector % 3 === 0;
    const scale = raised ? 0.422 : 0.5;
    function pad(u: number, v: number, offset = 0): V {
      const bevel = Math.min(u, 1 - u, v, 1 - v);
      const span = scale * (0.85 + 0.15 * smooth(0.0, 0.45, v));
      const a = centre + (u - 0.5) * 2 * span;
      const t = lerp(0.116, 0.88 - (raised ? 0.063 : 0), v);
      const rib = rider ? 0.85 * Math.cos(6 * Math.PI * u) : 0;
      const profile = 1.5 + smooth(0, 0.117, bevel) * (raised ? 5 : 3.6);
      return shell(a, t, profile + offset + rib);
    }
    m.patch(rider ? "quilt" : "aramid", 16, 17, (u, v) => ({
      p: pad(u, v),
      uv: rider ? [154 + 374 * u, 472 + 208 * v - 46 * u] : [1113 + 305 * u, 288 + 374 * v],
      occlusion: 0.65 + 0.35 * smooth(0, 0.17, Math.min(u, v, 1 - u, 1 - v)),
    }));
    m.tube(rider ? "rubber" : "frame", 6, 14, (t) => pad(t, 0.99, 0.46), 1.82);
    if (rider) m.tube("hatEdge", 4, 16, (t) => pad(t, 0.947, 0.82), 0.69);
    if (raised) {
      for (const edge of [0.04, 0.96]) {
        m.tube("frame", 6, 19, (t) => pad(edge, t, 1), 3.14);
        m.tube(trim, 5, 18, (t) => pad(edge, lerp(0.12, 0.94, t), 3.85), 1.25);
      }
      // Short ribs step down over the brow. The soft cap keeps the
      // quilted hide exposed all the way to its bound edge.
      if (!rider)
        for (let j = 0; j < 4; j++) {
          const y = 0.55 + 0.104 * j;
          m.tube(
            "ink",
            6,
            8,
            (t) => pad(0.21 + 0.58 * t, y + 0.042 * Math.abs(2 * t - 1), 0.4),
            3.4,
          );
          m.tube(
            j === 2 ? "led" : "frame",
            5,
            7,
            (t) => pad(0.24 + 0.52 * t, y + 0.035 * Math.abs(2 * t - 1), 3.4),
            1.23,
          );
        }
    } else {
      for (const x of [0.14, 0.86]) {
        const at = pad(x, 0.83, 0.7);
        m.stud("frame", at, [4.8, 4.8, 4.8], {}, 8);
        m.stud(rider ? "brass" : "nickel", pad(x, 0.83, 4.3), [2.2, 2.2, 2.2], {}, 8);
      }
      if (!rider)
        for (let j = 0; j < 3; j++) {
          m.tube(
            "hatEdge",
            5,
            8,
            (t) => pad(0.29 + 0.15 * j + 0.095 * t, 0.57 + 0.175 * t, 0.56),
            1.91,
          );
        }
    }
  }
  // Visor peak with a dark underside, cut from the same curve as the brow.

  const peak = (x: number, t: number): V => {
    const a = (x - 0.5) * 1.95;
    const s = Math.sin(Math.PI * x) ** 0.72;
    const [rx, ry, z] = shell(a, 0.92, 1);
    return [
      rx * (1 + t * 0.14),
      ry + s * t * (rider ? 17 : 26),
      z - 4 * t - 5 * t * Math.abs(2 * x - 1),
    ];
  };
  m.patch(rider ? "hat" : "frame", 28, 6, (x, t) => ({
    p: peak(x, t),
    uv: [1114 + 252 * x, 462 + 44 * t],
  }));
  m.tube("rubber", 7, 26, (t) => peak(t, 1), 2.89);
  m.tube(trim, 5, 23, (t) => add(peak(0.11 + 0.78 * t, 0.85), [0, 0, 1.42]), 0.84);
  for (const s of [-1, 1]) earFlap(m, s, id);
}

// A two-point anchor, padded ear and the visible end of a clasp.
function earFlap(m: Sculpt, s: number, id: Cap) {
  const rider = id === "leathercap";
  // The left and right cheek clips compress the padding against a
  // mount below the rim. Keep the contacts inside the buckle.
  const mount = spline(
    [s * 67, 55, 1704],
    [s * 83, 38, 1694],
    [s * 91, 14, 1685],
    [s * 89, -39, 1688],
  );
  m.tube("rubber", 9, 13, mount, 8.21);
  m.tube("frame", 7, 14, (t) => add(mount(t), [s * 4, 1, 3]), 5.27);
  m.tube("led", 5, 8, (t) => add(mount(0.1 + t * 0.33), [s * 7, 5, 4.43]), 1.57);
  const at = (a: number, k: number, lift = 0): V => {
    const y = spow(Math.sin(a), 0.82),
      z = spow(Math.cos(a), 0.74);
    return [
      s * (86 + 9 * k + lift),
      -8 + 34 * y * (1 - 0.27 * k) - 7 * z,
      1662 + z * (46 - 16 * k),
    ];
  };
  m.ring(
    rider ? "hat" : "aramid",
    32,
    7,
    (a, t) => ({
      p: at(a, t),
      uv: [1274 + 108 * Math.sin(a), 421 + 100 * Math.cos(a)],
    }),
    s < 0,
  );
  m.tube("frame", 7, 32, (t) => at(t * TAU, 0), 4.54);
  m.tube(rider ? "brass" : "hatEdge", 6, 29, (t) => at(t * TAU, 0.92), 2.14);
  const panel = (u: number, v: number): V => [
    s * (94 + 4 * (1 - u * u - v * v)),
    -7 + 26 * u - 6 * v,
    1662 + 31 * v,
  ];
  m.stud("rubber", [s * 78, -9, 1661], [14.4, 30.5, 41.4], {}, 15);
  m.stud("frame", [s * 93, -8, 1662], [6, 30, 36], {}, 18);
  if (rider) {
    // Slotted brass puck, set into a leather pad.
    const ring = (a: number, w: number, h: number): V => [
      s * h,
      -8 + w * Math.sin(a),
      1662 + w * Math.cos(a),
    ];
    m.tube("brass", 8, 24, (t) => ring(t * TAU, 17.7, 98), 3.6);
    for (const i of [-1, 0, 1]) {
      m.tube("nickel", 6, 7, (t) => [s * 100, lerp(-16, 0, t), 1662 + i * 6 - 4 * t], 1.27);
    }
  } else {
    for (let j = 0; j < 5; j++) {
      const cut = (t: number) => panel(lerp(-0.59, 0.62, t), -0.61 + j * 0.28 + 0.12 * t);
      m.tube("ink", 6, 7, cut, 3.33);
      m.tube(j === 1 ? "led" : "frame", 5, 6, (t) => add(cut(t), [s * 3, 0, 1.62]), 1.38);
    }
  }
  const strap = spline(
    [s * 87, 10, 1652],
    [s * 69, 25, 1610],
    [s * 58, 39, 1583],
    [s * 35, 57, 1554],
    [0, 70, 1543],
  );
  const split = spline([s * 84, -7, 1634], [s * 78, 3, 1613], strap(0.355));
  m.tube("rubber", 6, 9, split, 5.11);
  m.patch(
    "webbing",
    6,
    23,
    (u, t) => {
      const p = add(strap(t), [0, 17 * (u - 0.5), -6 * (u - 0.5) * (1 - t)]);
      return { p, uv: [64 * u, 284 * t] };
    },
    false,
    s > 0,
  );
  for (const dy of [-8, 8])
    m.tube("rubber", 6, 21, (t) => add(strap(t), [0, dy, -dy * (1 - t) * 0.34]), 1.85);
  m.tube(
    "frame",
    9,
    9,
    (t) => strap(0.793 + 0.207 * t),
    (t) => 5.1 + 1.25 * t,
  );
  m.tube("nickel", 5, 4, (t) => add(strap(0.885 + t * 0.081), [0, 5.67, -1.9]), 1.24);
  m.stud("frame", strap(0.45), [6.5, 13, 11], {}, 10);
  m.stud(rider ? "brass" : "hatEdge", add(strap(0.45), [s * 5.5, 0, 0]), [2.3, 8, 6.3], {}, 9);
  m.stud("ink", add(strap(0.45), [s * 7.6, 0, 0]), [0.88, 3.6, 2.9], {}, 7);
}
