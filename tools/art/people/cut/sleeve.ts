import { fingers } from "@/features/likeness/fingers";
import {
  Form,
  type Bone,
  type Side,
  type Pin,
  type V,
  type Made,
  type Profile,
  base,
  MM,
  add,
  sub,
  unit,
  dot,
  mul,
  mix,
  cross,
  at,
  smooth,
  peak,
  between,
  sin,
  cos,
  crease,
  interpolate,
  tau,
} from "./form";

/** Rings follow the two lengths of the arm in its slightly bent bind pose.
 * The bend carries every seam, cuff and tattoo with the same blend. */
export function sleeve(b: Form, s: Side) {
  const { spec, stuff, bind } = b;
  const upper: Bone = s > 0 ? "armR" : "armL",
    lower: Bone = s > 0 ? "foreR" : "foreL",
    hand: Bone = s > 0 ? "handR" : "handL";
  const shoulder = MM(bind[upper].o),
    elbow = MM(bind[lower].o),
    wrist = MM(bind[hand].o);
  const reach = Math.hypot(...sub(elbow, shoulder)),
    tip = reach + Math.hypot(...sub(wrist, elbow));
  const length =
    spec.sleeve === "none"
      ? 0
      : spec.sleeve === "short"
        ? 183
        : spec.sleeve === "rolled"
          ? reach + 43
          : tip - 8;
  const big = (b.curved ? 0.91 : 1.04) * (1 + (b.build - 1) * 0.7);
  const metal = stuff.has("chromeArms") || (stuff.has("chromeArm") && s === 1);
  const chrome = metal || (stuff.has("chromeHand") && s === -1);
  const armor = spec.top === "plate",
    puffy = ["hoodie", "bomber", "coverall", "coat"].includes(spec.top);
  const cloth: Made = armor ? "inner" : "top";
  const fabric = length === 0 ? 0 : spec.top === "tee" ? 5 : puffy ? 18 : 12;
  const fore = unit(sub(wrist, elbow)),
    arm = unit(sub(elbow, shoulder));
  const distance = (p: V) => dot(sub(p, elbow), unit(add(fore, arm))) + reach;
  const pin: Pin = (p) => {
    const d = distance(p);
    if (d < 143) return between("chest", upper, smooth(-43, 86, d));
    if (d > tip - 45) return between(lower, hand, smooth(tip - 17, tip + 18, d));
    return between(upper, lower, smooth(reach - 68, reach + 73, d));
  };
  const axis = (d: number) => {
    const v = unit(mix(arm, fore, smooth(reach - 81, reach + 83, d)));
    const x = unit(cross(v, [0, 1, 0])),
      y = unit(cross(x, v));
    const o = d < reach ? add(shoulder, mul(arm, d)) : add(elbow, mul(fore, d - reach));
    return { x, y, z: mul(v, -1), o };
  };
  const armProfile: Profile = [
    [-64, 28, 45],
    [-46, 48, 56],
    [-15, 59, 64],
    [34, 65, 68],
    [72, 62, 65],
    [103, 54, 58],
    [154, 54, 60],
    [207, 50, 54],
    [248, 43, 49],
    [reach - 5, 39, 43],
    [reach + 26, 40, 43],
    [reach + 76, 43, 47],
    [reach + 120, 39, 42],
    [tip - 72, 33, 35],
    [tip - 26, 29, 31],
    [tip + 10, 29, 30],
  ];
  const cut = (a: number, d: number, offset = 0, covered = d <= length && length > 0): V => {
    const [width, depth] = interpolate(armProfile, d);
    const r = cos(a),
      f = sin(a);
    const fold = covered
      ? smooth(-34, 80, d) *
        crease(
          a,
          d,
          (2.2 + 8 * peak(d - reach, 83) + 6 * peak(d - length + 58, 42)) * (puffy ? 1 : 0.81),
          s * 3,
        )
      : 0;
    const cuff = smooth(length - 95, length - 42, d) * (1 - smooth(length - 42, length, d));
    const shell = covered
      ? fabric * (0.84 + 0.25 * cuff + 0.22 * peak(d - reach, 65)) + (puffy ? 8 : 4) * cuff
      : 0;
    const w = width * big + shell + fold + offset;
    const h = depth * big + shell + fold + offset;
    const p = at(axis(d), [w * f, h * r + 7 * peak(d - 169, 70) - 6 * peak(d - reach, 65), 0]);
    const cap = 1 - smooth(-57, 93, d);
    return [p[0] - s * cap * 16, p[1], p[2] - cap * (s * f * 12 + 1)];
  };
  b.fix(pin);
  const tube = (
    m: Made,
    start: number,
    end: number,
    rows: number,
    offset = 0,
    covered = false,
    col = 18,
    bias = 1,
  ) =>
    b.sheet(
      m,
      col,
      rows,
      (u, t) => cut(tau * u, end + (start - end) * t, offset, covered),
      true,
      bias,
    );
  const skin = metal ? "metal" : "skin";
  if (length < tip - 10) {
    const start = length === 0 ? -59 : length - 45;
    tube(skin, start, tip + 9, metal ? 22 : 27);
    if (metal) {
      for (const d of [71, 118, reach - 27, reach + 27, tip - 48, tip - 21]) {
        if (d < start + 30) continue;
        tube("dark", d - 7, d + 7, 2, 3);
        tube("trim", d + 1, d + 4, 1, 3.5);
      }
      for (let j = 0; j < 5; j++) {
        const a = (j * tau) / 5 + 0.2;
        b.line("dark", 9, (t) => cut(a + t * 0.065, reach + 44 + t * 163, 1, false), 3, 5);
        b.line(
          j === 2 ? "glow" : "inner",
          6,
          (t) => cut(a + 0.06, reach + 67 + t * 111, 2, false),
          1.3,
          5,
        );
      }
      b.bead("dark", elbow, [45, 44, 46], 12);
    }
  }
  if (length > 0) {
    tube(cloth, -64, length - 10, Math.ceil(length / 10), 0, true, 20);
    const welt = (t: number, off: number) =>
      cut(s * (t * 3.91 - 0.17), 38 - 14 * sin(t * 3.14) + off, 1.8, true);
    b.line(cloth, 15, (t) => welt(t, 0), 3.5, 5, 0.59);
    b.line(cloth, 15, (t) => welt(t, 7), 1.8, 5, 0.8);
    const cuff = length < 310 ? 20 : 33;
    tube(length < 210 ? cloth : "inner", length - cuff, length + 2, 3, 3, true, 20);
    // The lip turns back inside the sleeve.
    b.sheet(cloth, 20, 3, (u, t) => cut(tau * u, length + 1 - t * 4, 4 - 23 * t, true), true, 0.8);
    tube("dark", length - cuff - 4, length - cuff + 2, 1, 3, true);
    if (stuff.has("stripes") || length === reach + 43)
      tube("trim", length - 23, length - 10, 2, 4, true);
    if (stuff.has("stripes")) tube("trim", 103, 142, 3, 2, true);
    if (length > 265) {
      const seam = (t: number, a: number, h: number) =>
        cut(s * (1.06 + 0.32 * t + a), 44 + t * (length - 82), h, true);
      b.line("inner", 32, (t) => seam(t, 0, 0), 4.1, 6, 0.85);
      b.line(
        stuff.has("piping") ? "glow" : "top",
        32,
        (t) => seam(t, 0.02, 2.7),
        stuff.has("piping") ? 2.05 : 1.55,
        6,
      );
      b.line(cloth, 16, (t) => cut(-0.72 * s, 40 + t * (length - 80), 0, true), 1.6, 5, 0.57);
      // Tension band at biceps, double dart at the wrist.
      if (!armor && spec.top !== "shirt") {
        tube(cloth, 116, 127, 2, 2, true, 20, 0.7);
        tube("inner", length - 70, length - 65, 1, 2, true, 20, 0.84);
      }
      const seamPoint = (v: number, off: number) => cut(s * 1.23, 96 + v * 93, off, true);
      if (s === 1 || stuff.has("insignia")) {
        const patch = axis(130);
        b.plate("inner", seamPoint(0.45, 0), [12, 24, 34], 7, patch);
        for (let i = 0; i < 3; i++)
          b.plate(
            i === 0 ? "trim" : "metal",
            seamPoint(0.28 + i * 0.13, 11),
            [3, 14 - i * 3, 2],
            1,
            patch,
          );
      }
    }
    if (stuff.has("wristscreen") && s === -1) {
      const fr = axis(tip - 79);
      const c = cut(-1.53, tip - 79, 7, true);
      tube("leather", tip - 118, tip - 48, 5, 5, true);
      b.plate("dark", c, [12, 28, 49], 7, fr);
      b.plate("glow", add(c, mul(fr.x, -12)), [3, 21, 34], 2, fr);
      for (let i = 0; i < 4; i++)
        b.plate("inner", at({ ...fr, o: c }, [-15, 0, i * 12 - 14]), [1, 14 - i * 2, 2], 1, fr);
    }
  }
  if (stuff.has("pauldrons")) {
    b.fix(upper);
    // Overlap the deltoid. The higher section rolls over the joint and the
    // separate lower lames follow the arm clear of the stock of a rifle.
    const guard = (u: number, v: number, r = 0) => {
      const t = s > 0 ? u : 1 - u;
      const a = -0.24 + t * 3.55;
      const z = -26 + v * 187 + (t - 0.5) ** 2 * 103 - 25 * sin(a);
      return cut(s * a, z, r + 15 + 23 * sin(v * 2.71) + 10 * sin(a), true);
    };
    for (const [mat, start, end, offset] of [
      ["inner", 0.01, 1, 2],
      ["top", 0.04, 0.59, 9],
      ["top", 0.64, 0.94, 6],
    ] as const) {
      b.sheet(
        mat,
        18,
        8,
        (u, v) => guard(u, end + (start - end) * v, offset + (v === 1 || v === 0 ? -9 : 0)),
        false,
      );
    }
    b.line("trim", 16, (t) => guard(0.12 + t * 0.76, 0.52, 9), 3.2, 6);
    b.line("dark", 16, (t) => guard(0.05 + t * 0.9, 0.45, 9), 2.8, 5);
    for (const j of [0, 1, 2]) {
      b.line(
        j === 0 ? "trim" : "inner",
        4,
        (t) => guard(0.48 + t * 0.18, 0.19 + 0.09 * j, 10),
        3.6,
        5,
      );
    }
    for (const t of [0.12, 0.87])
      for (const h of [0.19, 0.81]) {
        b.bead("metal", guard(t, h, 6), [5.5, 5.5, 5.5], 6);
      }
  }
  b.fix(hand);
  if (chrome) {
    const hf = base(bind[hand]);
    b.plate("dark", at(hf, [0, 33, 0]), [26, 49, 39], 11, hf);
    b.plate("metal", at(hf, [-s * 15, 34, 0]), [17, 40, 42], 11, hf);
    for (const i of [-1, 0, 1]) b.plate("inner", at(hf, [-s * 32, 43, i * 21]), [2, 25, 3], 1, hf);
    b.plate("glow", at(hf, [-s * 32, 14, 0]), [2, 5, 19], 1, hf);
  }
  fingers(b, bind[hand], s, chrome ? "metal" : stuff.has("gloves") ? "leather" : "skin");
}
