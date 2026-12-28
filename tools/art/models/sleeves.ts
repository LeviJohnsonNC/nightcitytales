import { MATERIALS } from "@/features/likeness/models/wardrobe";
import { bind } from "@/features/likeness/models/hands";
import { mix } from "@/features/play/people/frames";
import { armSpace } from "./arms";
import { leather } from "./leather";
import { shoulder as topPanel } from "./yoke";
import { patterns, type Cut } from "./patterns";
import { Sculpt, type Vertex, section, bell, smooth, clamp, lerp, TAU } from "./mesh";

type Side = 1 | -1;
// Reach from the shoulder, two radii in mm. A bent elbow has a small
// allowance inside the fold. Deltoid wraps back around the shoulder pivot.
const limb = [
  [-55, 6, 6],
  [-46, 37, 35],
  [-28, 55, 53],
  [-2, 63, 65],
  [31, 66, 69],
  [74, 61, 63],
  [112, 54, 61],
  [152, 53, 64],
  [184, 51, 61],
  [219, 47, 55],
  [250, 44, 48],
  [275, 45, 46],
  [291, 46, 47],
  [319, 48, 54],
  [354, 52, 58],
  [389, 50, 56],
  [428, 44, 48],
  [463, 38, 43],
  [500, 32, 38],
  [524, 30, 35],
  [536, 29, 33],
];

// Skin crosses the shoulder joint without a sleeve seam. Build the three
// heads of the deltoid broadly around it and let them narrow to a point
// between the biceps and triceps. Distances are from the glenoid socket.
function upperArm(d: number, s: number, c: number) {
  const top = bell(d - 24, 67);
  const side = bell(s - 0.99, 0.58);
  const front = bell(c - 0.93, 0.44);
  const back = bell(c + 0.89, 0.52);
  const channel = bell(d - 121 + 54 * c * c, 23) * smooth(-0.1, 0.5, s);
  return (
    top * (3.3 * side + 3.2 * front + 2.4 * back) -
    channel * 2.9 +
    4.8 * back * bell(d - 174, 68) +
    3.1 * side * bell(d - 169, 57) -
    1.83 * bell(c - 0.49, 0.21) * side * bell(d - 167, 68) -
    2.1 * front * bell(d - 240, 29)
  );
}

export function sleeveCut(side: Side, cut: Cut | "bare" | "bionic") {
  const right = side === 1;
  const suffix = right ? "R" : "L",
    arm = right ? "armR" : "armL",
    fore = right ? "foreR" : "foreL";
  const shoulder = armSpace(bind[arm], side, 0.47),
    elbow = armSpace(bind[fore], side, 0.44);
  const exposed = cut === "bare" || cut === "bionic";
  const chrome = cut === "bionic",
    tight = cut === "shell" || cut === "cardigan",
    crisp = cut === "formal" || cut === "lapel" || cut === "host";
  const fabric = exposed ? null : patterns[cut];
  const pattern = fabric?.arm;
  const short = !exposed && MATERIALS[cut][2] === "short";
  const rolled = !exposed && MATERIALS[cut][2] === "rolled";
  const reach = short ? 172 : rolled ? 335 : 527;
  const ease = exposed ? 0 : crisp ? 9 : tight ? 6 : 15;
  const span = (a: number, d: number, lift = 0): Vertex => {
    const s = Math.sin(a),
      c = Math.cos(a);
    const start = smooth(-55, 3, d);
    const joint = smooth(222, 338, d);
    const accordion = clamp(bell(d - 293, 77) + 0.69 * bell(d - 462, 54));
    const wave =
      (2.91 * Math.sin(0.12 * d + 3 * c) +
        1.67 * Math.cos(0.19 * d + s * 4) +
        1.8 * Math.cos(0.07 * d + 3 * s)) *
      accordion;
    const cuff = bell(d - 489, 15) * 5.7 - bell(d - 501, 4) * 4;
    const fold = exposed ? 0 : tight ? 0.23 * wave : crisp ? 0.41 * wave : wave + cuff;
    const add = start * ease + fold + lift + (cut === "bare" ? upperArm(d, s, c) : 0);
    const outside = section(limb, d, 1) + add;
    const biceps = bell(d - 145, 61) * bell(c - 1, 0.28);
    const radius = section(limb, d, 2) + add + biceps * (exposed ? 4 : 1.6);
    const x = outside * s,
      z = radius * c;
    // Tuck the open ring inside the yoke. Near the clavicle the fabric
    // stays with the chest as the arm rolls forward into aim.
    const turn = smooth(exposed ? 63 : 53, -55, d);
    const tuck = exposed ? 0.24 * smooth(-34, -55, d) : smooth(-17, -55, d);
    const seat = mix(shoulder(x, d, z), [side * (exposed ? 144 : 132), -18, 1472], tuck * 0.79);
    const mixed = mix(seat, elbow(x, d - 285, z), joint);
    // Round the exposed shoulder above the armhole. Allow the mass of
    // the deltoid to build above the pivot and taper down to the arm.
    const cap = exposed ? bell(d + 6, 45) * smooth(-0.46, 0.79, s) : 0;
    const p: typeof mixed = [mixed[0] + 2.65 * cap * side, mixed[1], mixed[2] + 5 * cap];
    const bone =
      turn > 0
        ? ([arm, "chest", turn * (exposed ? 0.32 : 0.67)] as const)
        : joint === 1
          ? fore
          : ([arm, fore, joint] as const);
    const occlusion = 1 - 0.27 * smooth(-0.29, -0.97, s) - 0.08 * bell(d - 306, 20);
    if (pattern) {
      const y = lerp(pattern[0]![0]! + 22, pattern.at(-1)![0]! - 3, clamp((d + 54) / (reach + 54)));
      const outer = section(pattern, y, 1),
        inner = section(pattern, y, 2);
      // Unroll around the shoulder. A projected sine can flatten a
      // single column of pixels across the entire outside of the arm.
      const angle = Math.asin(s) / (Math.PI * 0.5);
      const across = lerp(inner, outer, 0.47 + 0.411 * (s * 0.27 + angle * 0.73));
      const front = right ? across : 887 - across;
      return {
        p,
        joint: bone,
        occlusion,
        uv: [front, y, 1774 - front, y, smooth(0.24, -0.24, c)],
      };
    }
    // Sample a continuous strip of skin or brushed alloy, not jacket pixels.
    const scan = lerp(88, 428, clamp((d + 55) / 592));
    const reverse = 1 - smooth(-0.27, 0.25, s);
    return {
      p,
      joint: bone,
      occlusion,
      uv: [
        (chrome ? 959 : 181) + c * side * 59,
        scan,
        (chrome ? 1331 : 581) - c * side * 57,
        scan,
        reverse,
      ],
    };
  };
  return {
    span,
    arm,
    fore,
    exposed,
    chrome,
    suffix,
    short,
    reach,
    right,
    crisp,
    rolled,
    tight,
    pattern,
  } as const;
}
// Cut the utility pocket below the rolled leather cap. Join all
// four edges to the sleeve, including the recessed track for the pull.
function flightPocket(
  m: Sculpt,
  span: ReturnType<typeof sleeveCut>["span"],
  right: boolean,
  coat: boolean,
) {
  const edge = (u: number, t: number, lift = 0): Vertex => {
    const a = 0.575 + 1.5 * u;
    const bevel = smooth(0, 0.117, Math.min(u, 1 - u, t, 1 - t));
    const d =
      (coat ? 92 : 75) + t * 111 + (u - 0.5) * 13 - 9 * smooth(0.81, 1, t) * Math.abs(u - 0.5);
    const track = bell(t - 0.227, 0.041);
    const bead = bell(Math.min(u, 1 - u, t, 1 - t) - 0.065, 0.038);
    const tip = span(a, d, 0.52 + bevel * 6.79 + lift - 3.1 * track + bead * 1.88);
    return {
      ...tip,
      uv: leather((u - 0.5) * 108, t * 102, 0.34 + 0.13 * bevel, 0.027, 0.47 * bead),
      occlusion: 0.71 + 0.24 * bevel - 0.23 * track,
    };
  };
  m.patch("welt", 15, 16, edge, false, !right);
  m.detail = true;
  for (const v of [0.177, 0.255])
    m.tube("frame", 5, 19, (t) => edge(0.096 + 0.81 * t, v, 2.39).p, 1.43);
  for (const side of [0.086, 0.914])
    m.tube("ink", 4, 10, (t) => edge(side, 0.09 + 0.82 * t, 1.06).p, 1.01);
  const pull = edge(0.184, 0.231, 5).p;
  m.stud("nickel", pull, [5.82, 5.43, 5.48], {}, 8);
  const tag = (u: number, t: number) =>
    edge(0.173 + 0.102 * u + 0.085 * t, 0.22 + t * 0.34, 5 + 2.3 * t);
  m.patch(
    "welt",
    4,
    9,
    (u, t) => ({ ...tag(u, t), uv: leather(u * 12, t * 44, 0.68, 0.67, 0.47) }),
    false,
    !right,
  );
  m.tube("nickel", 5, 5, (t) => tag(t, 0.765).p, 1.41);
  m.detail = false;
}

function tailor(m: Sculpt, side: Side, cut: Cut | "bare" | "bionic") {
  const {
    span,
    arm,
    fore,
    exposed,
    chrome,
    suffix,
    short,
    reach,
    right,
    crisp,
    rolled,
    tight,
    pattern,
  } = sleeveCut(side, cut);
  const finish = exposed ? (chrome ? "alloy" : "skin") : "sleeve";
  m.part = exposed ? cut + suffix : "upper-" + cut + suffix;
  m.joint = arm;
  const bare = cut === "bare";
  m.ring(
    finish,
    30,
    bare ? 48 : short ? 21 : 33,
    // Spend a few more rings around the bare shoulder cap. Moving
    // down a long arm at a fixed step made the deltoid look squared off.
    (a, t) =>
      span(
        a,
        lerp(
          -55,
          bare ? 544 : Math.min(344, reach),
          bare ? (t * (1 - 0.67 * Math.exp(-6 * t))) / (1 - 0.67 * Math.exp(-6)) : t,
        ),
      ),
    !right,
  );
  if (cut === "street" || cut === "duster") topPanel(m, span, right, cut === "duster");
  if (!exposed) {
    // Bind a narrow welt into the top of the sleeve. No trim over bare skin.
    m.detail = true;
    const start = crisp ? -0.52 : -1.02;
    const edge = (t: number) =>
      span(
        lerp(start, Math.PI - start, t),
        9 + 12 * Math.cos(t * TAU) + 7 * Math.sin(t * TAU),
        0.34,
      );
    // Dye thread from the same sleeve. The shadow line stays narrow
    // on a white shirt and the stitch carries the same skin weights.
    const thread = (t: number) => ({ uv: edge(t).uv!, joint: edge(t).joint!, occlusion: 0.73 });
    m.tube("sleeve", 6, 28, (t) => edge(t).p, crisp ? 0.86 : 1.24, thread);
    for (let i = 0; i < 14; i++) {
      const at = (t: number) => (i + 0.09 + 0.46 * t) / 14;
      m.tube(
        "sleeve",
        4,
        2,
        (t) => edge(at(t)).p,
        crisp ? 1.03 : 1.45,
        (t) => ({ ...thread(at(t)), occlusion: 1.06 }),
      );
    }
    m.detail = false;
  }
  if (short || rolled || cut === "worker") {
    if (cut === "worker") m.part = "fold-" + cut + suffix;
    const at = cut === "worker" ? 344 : reach;
    const width = rolled || cut === "worker" ? 47 : 18;
    m.ring(
      finish,
      29,
      11,
      (a, t) => span(a, at - width * (1 - t), 2 + Math.sin(t * Math.PI) * (short ? 2.4 : 7)),
      !right,
    );
    m.ring("rubber", 29, 4, (a, t) => span(a, at + 1 - 4 * t, 2 - t * 22), !right);
    if (cut !== "worker") return;
    m.part = "upper-" + cut + suffix;
  }
  if (!exposed) {
    if (cut === "street" || cut === "duster") flightPocket(m, span, right, cut === "duster");
    else if (!tight && !crisp) {
      // Folded pen pocket on the outer arm. Its piping bridges the
      // photographic front/back seam even when the elbow points at camera.
      const at = (u: number, t: number, h: number) =>
        span(0.89 + u * 1.38, 47 + t * 119 + 8 * u, h);
      m.patch(
        "sleeve",
        10,
        9,
        (u, t) => {
          const v = at(u, t, 1 + 5.9 * smooth(0, 0.17, Math.min(u, t, 1 - u, 1 - t)));
          const y = pattern![0]![0]!;
          const down = lerp(y + 110, y + 232, t);
          const x = lerp(section(pattern!, down, 2), section(pattern!, down, 1), 0.21 + u * 0.61);
          return {
            ...v,
            uv: [right ? x : 887 - x, down],
            occlusion: 0.78 + 0.22 * Math.sin(u * Math.PI),
          };
        },
        false,
        !right,
      );
      m.tube("frame", 5, 17, (t) => at(t, 0.19, 7).p, 2.21);
      m.detail = true;
      m.tube("nickel", 6, 9, (t) => at(0.08 + 0.094 * t, 0.19 + 0.19 * t, 8).p, 2.03);
      for (const u of [0, 1]) m.tube("rubber", 5, 13, (t) => at(u, t, 1.6).p, 1.2);
      m.detail = false;
    }
    m.part = "cuff-" + cut + suffix;
    m.joint = fore;
    m.ring(finish, 27, 24, (a, t) => span(a, lerp(330, 544, t)), !right);
    m.ring("rubber", 26, 4, (a, t) => span(a, 543 - 3 * t, 1 - t * 17), !right);
    m.detail = true;
    for (const d of crisp ? [515] : [496, 521]) {
      m.tube("rubber", 5, 28, (t) => span(t * TAU, d, 2.6).p, 1.64);
    }
    if (crisp)
      for (let i = 0; i < 3; i++)
        m.stud("nickel", span(1.55, 472 + i * 14, 2.33).p, [5, 5, 5], {}, 8);
    m.detail = false;
  }
}
export function sleeves(m: Sculpt) {
  for (const side of [-1, 1] as const) {
    for (const name of Object.keys(patterns) as Cut[])
      if (patterns[name].arm) tailor(m, side, name);
    tailor(m, side, "bare");
    tailor(m, side, "bionic");
  }
}
