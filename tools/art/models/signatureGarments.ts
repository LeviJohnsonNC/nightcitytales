import { add } from "@/features/play/people/frames";
import { leatherSleeve } from "./arms";
import { lowerLeg } from "./guards";
import { point } from "./jackets";
import { leather } from "./leather";
import { lerp, smooth, bell, section, type Finish, type Sculpt, type Vertex } from "./mesh";
import { shell } from "./outfit";
import { sleeveCut } from "./sleeves";

type Side = 1 | -1;
const sides = [1, -1] as const;
type Trace = (t: number) => Vertex;
type Panel = (u: number, t: number, h: number) => Vertex;

// Run every edge, ferrule and stitch on the surface's own two-bone
// weights. Continuous piping stays on the material all the way to a crouch.
function pipe(m: Sculpt, path: Trace, material: Finish, radius: number, rows = 18) {
  m.tube(
    material,
    7,
    rows,
    (t) => path(t).p,
    radius,
    (t) => ({ joint: path(t).joint }),
  );
}
function inset(m: Sculpt, p: Vertex, mat: Finish, r: number) {
  m.stud(mat, p.p, [r, r * 0.89, r], { joint: p.joint }, 9);
}
function bind(m: Sculpt, panel: Panel, mat: Finish, r: number) {
  for (const side of [0, 1]) {
    pipe(m, (t) => panel(t, side, 0), mat, r);
    pipe(m, (t) => panel(side, t, 0), mat, r);
  }
}

/** Slim articulated kneecap over riding leathers or a larger overlapping
 * pair on the road gear. The leg underneath is thinner at Null's knee. */
function knee(m: Sculpt, s: Side, slim: boolean) {
  const tight = slim ? -15 : 1;
  const wrap = (a: number, z: number, h: number) => lowerLeg(s, a, z, h + tight);
  const shape: Panel = (u, t, h) => {
    const corner = smooth(0.26, 0.5, Math.abs(u - 0.5));
    const angle = (u - 0.5) * (slim ? 1.85 : 2.04) * (1 - 0.28 * t + 0.08 * Math.sin(t * Math.PI));
    const z = lerp(605 - 22 * corner, 440 + 25 * corner, t) + 6 * angle;
    const edge = smooth(0, 0.17, Math.min(u, t, 1 - u, 1 - t));
    const arch = Math.sin(t * Math.PI) * Math.sin(u * Math.PI);
    return {
      ...wrap(angle, z, 9 + h + 7 * edge + 9 * arch),
      uv: [208 + 149 * u, 166 + 156 * t],
      occlusion: 0.65 + 0.3 * edge,
    };
  };
  for (const height of [477, 557]) {
    m.ring(
      "frame",
      38,
      6,
      (a, t) => wrap(a, height - 21 * t, 7 + 2 * Math.sin(t * Math.PI)),
      s < 0,
    );
  }
  m.patch("rubber", 22, 17, (u, t) => shape(u, t, -3), false, s < 0);
  for (const end of [0, 1]) {
    m.patch("ink", 17, 6, (u, t) => shape(u, end, -4 - 14 * t), false, end === 0 ? s > 0 : s < 0);
    m.patch("ink", 6, 16, (u, t) => shape(end, t, -4 - 14 * u), false, end === 0 ? s < 0 : s > 0);
  }
  for (const cap of [false, true]) {
    const slice: Panel = (u, t, h) => {
      const middle = 0.36 + 0.18 * Math.sin(u * Math.PI);
      const v = cap ? lerp(0, middle, t) : lerp(middle + 0.035, 1, t);
      const crown = cap ? 4 : 1.4;
      const bevel = smooth(0, 0.15, Math.min(t, u, 1 - t, 1 - u));
      return shape(u, v, h + crown + bevel * 3);
    };
    m.patch("guard", 23, 12, (u, t) => slice(u, t, 0), false, s < 0);
    bind(m, slice, "frame", 2.35);
    pipe(m, (t) => slice(0.086 + 0.81 * t, cap ? 0.895 : 0.11, 1.6), cap ? "lining" : "ink", 2.1);
    if (cap) {
      for (const u of [0.12, 0.88]) {
        inset(m, slice(u, 0.29, 2), "frame", 5.6);
        inset(m, slice(u, 0.29, 6), "nickel", 2.7);
      }
      pipe(m, (t) => slice(0.295 + 0.39 * t, 0.898, 3.8), "glow", 1.7);
    }
  }
}

/** A pair of angled satin peaks rising off the pinstripe coat. Fold
 * away from the tie at the top. The long edge ends at the waist button. */
function suit(m: Sculpt, s: Side) {
  const lapel: Panel = (u, t, h) => {
    const d = lerp(13 - u * 21, 318 - 13 * u, t);
    const outer = section(
      [
        [0, 0.97],
        [0.11, 0.84],
        [0.16, 0.61],
        [0.22, 0.85],
        [0.41, 0.65],
        [0.7, 0.36],
        [1, 0.07],
      ],
      t,
      1,
      0.4,
    );
    const inner = section(
      [
        [0, 0.62],
        [0.1, 0.428],
        [0.24, 0.357],
        [0.56, 0.244],
        [0.87, 0.068],
        [1, 0.022],
      ],
      t,
      1,
    );
    const a = s * lerp(inner, outer, u);
    const rise = bell(t - 0.19, 0.31) * 7.8 + 6;
    const blade = Math.sin(Math.PI * u) * rise;
    const depth = h + 2.8 + blade + 3.5 * (1 - u);
    return {
      ...point("formal", a, d, depth),
      uv: [u * 74, t * 346, 0, 0, 0],
      occlusion: 0.75 + 0.23 * Math.sin(Math.PI * u),
    };
  };
  m.patch("satin", 17, 42, (u, t) => lapel(u, t, 0), false, s < 0);
  for (const edge of [0, 1])
    m.patch(
      "ink",
      5,
      42,
      (u, t) => lapel(edge, t, -11 * u),
      false,
      s > 0 ? edge === 1 : edge === 0,
    );
  pipe(m, (t) => lapel(0.023, t, 0.4), "frame", 3.1, 31);
  pipe(m, (t) => lapel(0.059, t, 2.6), "brass", 1.59, 31);
  pipe(m, (t) => lapel(0.92, t, 1.4), "ink", 2.84, 33);
  pipe(m, (t) => lapel(0.82, 0.026 + 0.21 * t, 2.9), "brass", 1.97);
  // The left brass pin is two machined wings over a contrasting stone.
  if (s < 0) {
    const path = (side: number, t: number, h: number) =>
      lapel(0.5 + side * 0.221 * t, 0.337 - 0.048 * t, h);
    for (const dir of [-1, 1]) {
      pipe(m, (t) => path(dir, t, 0.5), "frame", 6.1, 8);
      pipe(m, (t) => path(dir, t, 5.1), "brass", 3.8, 8);
    }
    inset(m, lapel(0.5, 0.335, 3), "frame", 8.4);
    inset(m, lapel(0.5, 0.335, 9.8), "glow", 4.15);
  }
  const { span } = sleeveCut(s, "formal");
  // Etched rank bars run down the cuff, following the moving forearm.
  const cuff = (t: number, d: number, h: number) => span(lerp(-0.23, 2.51, t), d + t * 17, h);
  for (const d of [466, 484]) {
    pipe(m, (t) => cuff(t, d, 2), "frame", 5.4);
    pipe(m, (t) => cuff(t, d, 5.6), "brass", 2.37);
  }
  inset(m, cuff(0.36, 484, 7), "nickel", 5.81);
  // Small vent with a turned edge across the back shoulder.
  const seam = (t: number, h: number) => point("formal", s * (3.14159 - 1.08 * t), 94 - 52 * t, h);
  pipe(m, (t) => seam(t, 1.8), "frame", 3.6);
  pipe(m, (t) => seam(t, 4.1), "brass", 1.84);
}

/** Null. A flexible lead follows the yoke to three sockets on the right
 * breast. Each sleeve gets one reflective break above a woven rib. */
function harness(m: Sculpt, s: Side) {
  const { span } = sleeveCut(s, "street");
  const lane = (a: number, d: number, h: number) =>
    span(lerp(-0.57, 3.09, a), d + 6 * Math.sin(a * Math.PI), h);
  for (const d of [34, 419, 450]) {
    const high = d < 90;
    const path: Panel = (u, t, h) => ({
      ...lane(u, d + (high ? 22 : 21) * t, h + (high ? 6.4 : 2.3) + Math.sin(Math.PI * t) * 4),
      uv: leather(-92 + u * 82, 143 + t * 52, 0.115, 0.28, 0.39),
    });
    m.patch("welt", 29, 8, (u, t) => path(u, t, 0), false, s < 0);
    pipe(m, (t) => path(t, 0.13, 1.3), "frame", 2.57);
    pipe(m, (t) => path(0.12 + 0.71 * t, 0.72, 1.5), high ? "lining" : "nickel", 2.57);
    if (high || d === 419) pipe(m, (t) => path(0.18 + 0.47 * t, 0.74, 3.5), "glow", 1.89);
  }
  const shoulder = (u: number, t: number, h: number) => {
    const angle = lerp(0.9 + 0.24 * u, 0.44 + 0.29 * u, t) + 0.038 * Math.cos(6 * t);
    const d = lerp(9 - u * 5, 237 - 19 * u, t);
    return {
      ...point("street", s * angle, d, h + 4.5 + 2 * Math.sin(Math.PI * u)),
      uv: leather(-74 + u * 49, 136 + 111 * t, 0.163, 0.12, 0.21),
    };
  };
  m.patch("welt", 10, 24, (u, t) => shoulder(u, t, 0), false, s < 0);
  bind(m, shoulder, "frame", 2.67);
  pipe(m, (t) => shoulder(0.86, t, 2.76), "lining", 2.92);
  pipe(m, (t) => shoulder(0.84, 0.03 + 0.31 * t, 5.29), "glow", 2.15);
  for (const t of [0.33, 0.38, 0.88, 0.933])
    pipe(m, (u) => shoulder(0.09 + 0.82 * u, t, 4.2), "nickel", 2.94, 9);
  if (s === 1) {
    for (let i = 0; i < 3; i++) {
      const t = 0.51 + 0.106 * i;
      inset(m, shoulder(0.49, t, 2), "frame", 12.4);
      inset(m, shoulder(0.49, t, 9.4), "nickel", 8.5);
      inset(m, shoulder(0.49, t, 13.1), "ink", 6.62);
      inset(m, shoulder(0.49, t, 17.8), "glow", 3.75);
    }
    const lead = (t: number, h: number) => {
      const v = point(
        "street",
        0.479 + 0.373 * t - 0.126 * Math.sin(t * Math.PI),
        13 + 84 * t,
        h + 7 + 7 * Math.sin(t * Math.PI),
      );
      return v;
    };
    pipe(m, (t) => lead(t, 0), "rubber", 7.47);
    pipe(m, (t) => lead(t, 5.7), "glow", 2.03);
    for (const t of [0, 1]) {
      inset(m, lead(t, 0), "frame", 10.45);
      inset(m, lead(t, 6), "brass", 6.7);
    }
  }
  for (const h of [2, 17]) {
    const seam = (t: number, height: number) =>
      point("street", s * (3.06 - 0.77 * t), 92 - 58 * t + h, height);
    pipe(m, (t) => seam(t, 8), "frame", 4.32);
    pipe(m, (t) => seam(t, 11.2), h ? "nickel" : "glow", 2.62);
  }
}

/** The two road jackets share their original torso. The old leather
 * carries a weathered yoke and diagonal buckles. The racer takes two
 * narrow inset stripes, following the player's trim and dye. */
function road(m: Sculpt, s: Side, racer: boolean) {
  const sleeve = leatherSleeve(s, s === 1 ? "armR" : "armL", s === 1 ? "foreR" : "foreL");
  const band: Panel = (u, t, h) => {
    const a = lerp(-0.3, 3.24, u);
    const crest = Math.sin(Math.PI * u);
    const d = lerp(49 + 21 * crest, 89 + 31 * crest, t);
    return {
      ...sleeve(a, d, 7 + h + 3 * Math.sin(Math.PI * t)),
      uv: leather(-94 + u * 98, 156 + 35 * t, 0.38, 0.11, 0.38),
    };
  };
  m.patch("welt", 26, 8, (u, t) => band(u, t, 0), false, s < 0);
  bind(m, band, "rubber", 2.8);
  for (const edge of [0.24, 0.716]) {
    pipe(m, (t) => band(t, edge, 1.7), racer ? "lining" : "brass", racer ? 4.28 : 2.41);
    if (racer && (s < 0 || edge > 0.5))
      pipe(m, (t) => band(0.17 + 0.41 * t, edge, 5.1), "glow", 2.29);
  }
  if (!racer) {
    for (const u of [0.12, 0.23, 0.65, 0.76]) {
      inset(m, band(u, 0.47, 2), "frame", 7);
      inset(m, band(u, 0.47, 7.1), "nickel", 4.43);
    }
  }
  // Trace the back yoke and anchor an offset vent at the raised seam.
  const yoke: Panel = (u, t, h) => {
    const x = lerp(0, 96, u),
      y = 197 + 35 * t + 8 * Math.sin(u * 2.9) + 7 * (1 - u);
    const v = shell(x * s, y, false);
    return {
      ...v,
      p: add(v.p, [s * h * u, -h - 3.2, 0]),
      uv: leather(-96 + u * 82, 137 + 96 * t, 0.51, racer ? 0.26 : 0.15, 0.29),
    };
  };
  m.patch("welt", 23, 9, (u, t) => yoke(u, t, 4), false, s > 0);
  pipe(m, (u) => yoke(u, 0.97, 5.2), "frame", 4.62);
  pipe(m, (u) => yoke(u, 0.923, 6.8), "lining", 3.95);
  pipe(m, (u) => yoke(u * 0.66 + 0.09, 0.91, 10), racer ? "glow" : "brass", 2.4);
  // The front tab sits below the exposed lapel and above the belt.
  // It remains on its own half of the jacket throughout the fold.
  const tab: Panel = (u, t, h) => {
    const x = lerp(41, 87, u),
      y = lerp(275, 299, t) - u * 8;
    const v = shell(x * s, y);
    return {
      ...v,
      p: add(v.p, [s * 0.27 * (h + 6), h + 6, 0]),
      uv: leather(-96 + u * 82, 137 + 56 * t, 0.37, 0.06, 0.18),
    };
  };
  if (s === (racer ? -1 : 1)) {
    m.patch("welt", 17, 6, (u, t) => tab(u, t, 0.26), false, s < 0);
    bind(m, tab, "ink", 2.58);
    for (const x of [0.12, 0.87]) inset(m, tab(x, 0.48, 2), racer ? "nickel" : "brass", 5.79);
    pipe(m, (t) => tab(0.26 + t * 0.48, 0.48, 1.4), "frame", 7.48);
    for (const gap of [0.26, 0.55]) {
      pipe(m, (t) => tab(gap + t * 0.19, 0.48, 8.1), racer ? "glow" : "brass", 2.67, 8);
    }
  }
}

/** Loose folds tucked into Diesel's lapels. The short upper roll stays
 * below the jaw. The longer fold falls onto the chest over the shirt. */
function gaiter(m: Sculpt) {
  const fold: Panel = (u, t, h) => {
    const a = (u - 0.5) * Math.PI * 2,
      side = Math.sin(a),
      front = Math.cos(a);
    const fall = Math.max(0, front) ** 2;
    const line = Math.sin(3 * a + 1.2 * t);
    const v = t + 0.088 * line + 0.045 * side;
    const peak =
      bell(v - 0.171, 0.063) + 0.91 * bell(v - 0.45, 0.102) + 0.98 * bell(v - 0.76, 0.068);
    const edge = lerp(1560 + 4 * side - 17 * fall, 1474 - 66 * fall - 11 * side, t);
    const x = side * (84 + 12 * t + h + 6 * peak);
    const y = front * (91 + 64 * t + 17 * peak + 5 * line + h) - 14;
    return {
      p: [x, y, edge - 7 * line + 7 * peak * side],
      joint: "chest",
      uv: [1216 + 101 * side, 136 + 204 * t],
      occlusion: 0.57 + 0.41 * peak,
    };
  };
  m.patch("canvas", 60, 32, (u, t) => fold(u, t, 0), true);
  for (const edge of [0, 1]) {
    m.patch("frame", 52, 5, (u, t) => fold(u, edge, -29 * t), true, edge === 1);
    pipe(m, (u) => fold(u, edge, 0), "rubber", 4.21, 52);
  }
  pipe(m, (u) => fold(u, 0.089, 1.91), "lining", 2.81, 52);
  pipe(m, (u) => fold(0.396 + 0.197 * u, 0.71 + 0.24 * u, 2.17), "lining", 1.92, 30);
  pipe(m, (u) => fold(0.399 + 0.218 * u, 0.893, 2.49), "ink", 4.73, 24);
  for (const start of [0.427, 0.446, 0.465]) {
    pipe(m, (u) => fold(start + 0.014 * u, 0.898, 6.81), "brass", 3.78, 5);
  }
}

/** Ember's street leathers. Follow the lower zip and turn under the
 * waist, clear of the chosen print. A short seam returns over the rib. */
function fairing(m: Sculpt, s: Side) {
  const shape: Panel = (u, t, h) => {
    const front = 50 + 6 * t + 16 * Math.sin(t * Math.PI);
    const back = 91 - 6 * t;
    const x = s * lerp(front, back, u);
    const y = lerp(308 - 31 * u, 395 - 24 * u, t);
    const v = shell(x, y);
    const lip = 2.6 + 4.6 * Math.sin(u * Math.PI) + h;
    return {
      ...v,
      p: add(v.p, [s * lip * (0.21 + 0.63 * u), lip * (1.06 - 0.67 * u), 0]),
      uv: leather(-147 + u * 83, 106 + t * 151, 0.185, 0.08, 0.17),
    };
  };
  m.patch("welt", 14, 28, (u, t) => shape(u, t, 0), false, s < 0);
  bind(m, shape, "ink", 3.21);
  pipe(m, (t) => shape(0.12, 0.02 + t * 0.96, 1.8), "lining", 4.21, 27);
  pipe(m, (t) => shape(0.12, 0.046 + t * 0.41, 5.2), "glow", 1.97, 14);
  for (let n = 0; n < 4; n++) {
    const groove = (t: number, h: number) =>
      shape(0.35 + 0.575 * t, 0.34 + 0.143 * n - 0.178 * t, h);
    pipe(m, (t) => groove(t, 1.62), "frame", 6.31, 10);
    pipe(m, (t) => groove(t, 3.73), "rubber", 4.3, 10);
  }
}

/** The existing coat carries an inset canvas strap on the front. Continue
 * the painted path over the shoulder and out to the top of the actual
 * satchel, with its weight shifting onto the chest joint at the clasp. */
function messenger(m: Sculpt) {
  const lane = [
    [170, -119],
    [180, -99],
    [200, -65],
    [224, -30],
    [250, 7],
    [270, 36],
    [294, 77],
    [310, 108],
    [327, 141],
    [349, 157],
  ];
  const web: Panel = (u, t, h) => {
    const y = lerp(173, 349, t);
    const x = section(lane, y, 1) + (u - 0.5) * 82;
    const v = shell(Math.min(87, x / 1.87), y, false);
    const curl = smooth(292, 342, y);
    const depth = lerp(v.p[1] - 10 - 7 * bell(y - 230, 35), -153, curl);
    return {
      p: [x, depth - h - 2 * bell(Math.abs(u - 0.5) - 0.45, 0.04), v.p[2]],
      uv: [u * 65, t * 762],
      joint: t < 0.72 ? v.joint : "chest",
    };
  };
  m.patch("webbing", 14, 39, (u, t) => web(u, t, 0), false, true);
  for (const u of [0.05, 0.95]) pipe(m, (t) => web(u, t, 2.2), "ink", 2.2, 34);
  for (const t of [0.525, 0.61, 0.638]) pipe(m, (u) => web(u, t, 5), "nickel", 3.81, 10);
  for (const u of [0.062, 0.938]) pipe(m, (t) => web(u, 0.517 + t * 0.128, 6), "frame", 5.18, 11);
  pipe(m, (t) => web(0.28 + t * 0.44, 0.572, 8), "lining", 4.45, 8);
}
export function signatureGarments(m: Sculpt, id: string) {
  m.joint = "chest";
  m.cast = false;
  m.detail = false;
  if (id === "ren") {
    m.part = "fitted-ren-lapel";
    for (const side of sides) suit(m, side);
  }
  if (id === "nia") {
    m.part = "fitted-nia-harness";
    for (const side of sides) harness(m, side);
  }
  if (id === "nia" || id === "canyon") {
    m.part = "fitted-" + id + "-knees";
    for (const side of sides) knee(m, side, id === "nia");
  }
  if (id === "canyon") {
    m.part = "fitted-canyon-road";
    for (const side of sides) road(m, side, false);
    m.part = "fitted-canyon-scarf";
    m.cast = true;
    gaiter(m);
    m.cast = false;
    m.part = "fitted-canyon-messenger";
    messenger(m);
  }
  if (id === "kaia") {
    m.part = "fitted-kaia-racing";
    for (const side of sides) {
      road(m, side, true);
      fairing(m, side);
    }
  }
}
