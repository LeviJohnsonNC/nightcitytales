import { add, sub, mul, mix, unit, cross, dot, type V } from "@/features/play/people/frames";
import { armSpace } from "./arms";
import { bind } from "@/features/likeness/models/hands";
import { CAP_PI, CAP_ROWS, SHOULDER_FLEX, SHOULDER_TWIST } from "@/features/likeness/models/format";
import { type Vertex, type Sculpt, section, smooth, lerp, bell } from "./mesh";
import { socket, STATIONS } from "./armhole";

type Side = 1 | -1;

// Sculpt a relaxed stance, the arm a handspan off the hip. Undo the
// weighted rest rotation offline, including for normals. The same vertex
// will now sit in the right place when Studio lowers the A-pose arm.
function relaxed(side: Side) {
  const space = armSpace(side > 0 ? bind.armR : bind.armL, side, SHOULDER_TWIST);
  const pivot = space(0, 0, 0);
  // Rotate the measuring frame 19 degrees off vertical. The skin is
  // halfway between the hanging and hand-on-belt extremes in this pose.
  const angle = 0.33,
    c = Math.cos(angle),
    s = Math.sin(angle);
  const out = sub(space(1, 0, 0), pivot);
  const down = sub(space(0, 1, 0), pivot);
  const lateral = mul(add(mul(out, c), mul(down, s)), side);
  const forward = sub(space(0, 0, 1), pivot);
  const up = sub(mul(out, s), mul(down, c));

  // A second sculpt at the point where the forearm crosses the chest.
  // A linear bone blend alone folds the front of the cap back on itself
  // during a large inward roll. Bend it over the leading edge instead.
  const aim = unit([-side, 3, -3]);
  const outside = mul(unit(cross([-0.15 * side, 1, 1], aim)), -side);
  const ahead = mul(cross(outside, aim), side);
  const reach = (p: V) => {
    const v = sub(p, pivot);
    return add(
      pivot,
      add(add(mul(outside, dot(v, out)), mul(aim, dot(v, down))), mul(ahead, dot(v, forward))),
    );
  };
  function corrective(a: number, u: number, p: V, w: number, end: V): V {
    const taper = smooth(0.105, 0.335, u) * smooth(0.99, 0.69, u);
    // Joint weights are packed as a byte. A row rounded onto a fixed
    // endpoint must keep its stitched position in both mesh tiers.
    if (!taper || Math.round(w * 255) === 0) return [0, 0, 0];
    const s = Math.sin(a),
      c = Math.cos(a);
    const top = add(pivot, [side * (19 + 68 * s), 110 * c, 52 * s + 21 * c]);
    const tip = reach(end);
    const base = add(sub(tip, mul(aim, 67)), [side * (8 + 29 * s), 8 * c, 9 * s + 17 * c]);
    const h = 1 - u;
    const arc = add(
      add(mul(socket(side, a), h ** 3), mul(tip, u ** 3)),
      mul(mix(top, base, u), 3 * u * h),
    );
    return mul(sub(arc, mix(p, reach(p), w)), taper);
  }
  function unpose(w: number, vector: V) {
    const x = mix([1, 0, 0], lateral, w);
    const y = mix([0, 1, 0], forward, w);
    const z = mix([0, 0, 1], up, w);
    const a = cross(y, z),
      b = cross(z, x),
      c = cross(x, y);
    return mul(add(add(mul(a, vector[0]), mul(b, vector[1])), mul(c, vector[2])), 1 / dot(a, x));
  }
  return {
    corrective,
    hang: (p: V): V => {
      const v = sub(p, pivot);
      return add(pivot, [dot(v, lateral), dot(v, forward), dot(v, up)]);
    },
    lift: (p: V, w: number) => add(pivot, unpose(w, sub(p, pivot))),
    normal: (n: V, w: number) => unit(unpose(w, n)),
  };
}

type Arm = (a: number, d: number) => Vertex;

// Sections run diagonally from the acromion down to the insertion on
// the humerus. The front of the shoulder wraps around the biceps. The
// inside travels only a few centimetres, turning into the axillary fold.
export function deltoid(m: Sculpt, side: Side, span: Arm, metal: boolean) {
  const { hang, lift, normal, corrective } = relaxed(side);
  const part = side === 1 ? "armR" : "armL";
  const end = (a: number) => 118 - 32 * Math.sin(a);
  const surface = (a: number, u: number): V => {
    const s = Math.sin(a),
      c = Math.cos(a);
    const root = socket(side, a);
    const to = end(a);
    const distal = (d: number) => hang(span(a, d).p);
    const ridge = (outer: number, centre: number, inner: number) =>
      centre + s * (outer - inner + s * (outer + inner - 2 * centre)) * 0.5;
    const row = (t: number, x: number, y: number, z: number) => [t, side * x, -18 + y * c, z];
    const roll = bell(s - 0.51, 0.36);
    const rows = [
      [0, ...root],
      row(0.19, ridge(205, 169, 171), 78 + 5 * roll, ridge(1492, 1415, 1357)),
      row(0.41, ridge(242, 191, 172), 80 + 2 * roll, ridge(1474, 1402, 1345)),
      row(0.64, ridge(264, 210, 179), 70, ridge(1440, 1380, 1329)),
      [0.83, ...distal(to - 21)],
      [1, ...distal(to)],
      [1.17, ...distal(to + 21)],
    ];
    // Round the front head and recess the diagonal fold between the
    // deltoid and biceps. Feather the relief into both sewn boundaries.
    const fold = bell(u - 0.695 - 0.111 * s, 0.108);
    const arch = bell(u - 0.45, 0.185) * roll;
    const relief = metal
      ? 0
      : (4.9 * arch - 4.1 * fold + 1.88 * bell(u - 0.435, 0.27)) * Math.sin(Math.PI * u);
    return [
      section(rows, u, 1) + side * s * relief,
      section(rows, u, 2) + c * relief,
      section(rows, u, 3),
    ];
  };
  const finish = metal ? "alloy" : "skin";
  // A short-sleeved shirt covers this range. It still uses exactly
  // the same lower arm, elbow and wrist as a vest.
  const limb = m.part;
  m.part = (metal ? "bionic" : "bare") + "-shoulder" + (side > 0 ? "R" : "L");
  m.ring(
    finish,
    STATIONS,
    18,
    (a, u) => {
      const s = Math.sin(a);
      const w = smooth(0.08 + 0.08 * s, 1, u);
      const across = sub(surface(a + 0.002, u), surface(a - 0.002, u));
      const down = sub(surface(a, Math.min(1, u + 0.002)), surface(a, Math.max(0, u - 0.002)));
      const n = mul(unit(cross(across, down)), side);
      const v = span(a, end(a));
      const p = lift(surface(a, u), w);
      const [x, y, bx, by, blend] = v.uv!;
      return {
        p,
        flex: [SHOULDER_FLEX, ...corrective(a, u, p, w, v.p)],
        // The raised arm uses the same two bytes as finger curl.
        // Across and around the stitched surface at both tessellations.
        curl: [(CAP_ROWS * u) / 3, (CAP_PI * a) / (3 * Math.PI)],
        normal: normal(n, w),
        joint: ["chest", part, w],
        uv: [x, lerp(111, y, u), bx!, lerp(111, by!, u), blend!],
        occlusion:
          (v.occlusion! - 0.36 * smooth(-0.06, -0.89, s) * smooth(0.87, 0.12, u)) *
          (1 - 0.51 * bell(u, 0.106)) *
          (metal ? 1 : 1 - 0.199 * bell(u - 0.695 - 0.111 * s, 0.104) * Math.cos(a) ** 2),
      };
    },
    side < 0,
  );
  m.part = limb;
  m.ring(
    finish,
    STATIONS,
    metal ? 17 : 39,
    (a, t) => span(a, lerp(end(a), metal ? 344 : 544, t)),
    side < 0,
  );
}
