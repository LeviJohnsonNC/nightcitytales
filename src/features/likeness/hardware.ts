/** Mechanical parts are described in millimetres along the rest bone.
 * Its local y axis runs from elbow to wrist (or knee to ankle). */
import { REST, bonesOf, type Bone } from "../play/people/bones";
import { skeleton } from "../play/people/skeleton";
import { add, mul, type V } from "../play/people/frames";
import type { Made } from "../play/people/peopleSheet";
import type { Colors } from "../play/people/peoplePaint";
import { fingers } from "./fingers";
import { Sculpt, tau } from "./sculpt";
import { type Chrome, type Device, type Limb, sign } from "./chrome";

const straight = bonesOf(skeleton(REST, {})),
  curved = bonesOf(skeleton(REST, { woman: true }));
export function alloyColors(c: Chrome): Colors {
  return {
    metal: "#b3c8d3",
    dark: "#101520",
    inner: "#293145",
    top: "#425570",
    extra: "#d4672f",
    leather: "#64382e",
    white: "#effcff",
    glow: c.color,
    trim: "#f4b049",
    bottom: "#293a46",
  };
}
function lathe(b: Sculpt, c: Chrome, bone: Bone) {
  const f = (c.woman ? curved : straight)[bone];
  b.attach(bone, f.o);
  const point = (x: number, y: number, z: number) =>
    add(add(mul(f.x, x), mul(f.y, y)), mul(f.z, z));
  const collar = (
    mat: Made,
    from: number,
    to: number,
    r: number,
    end = r,
    x = 0,
    z = 0,
    depth = 1,
    n = 12,
  ) => {
    b.sheet(mat, n, 5, (u, v) => {
      const rim = v === 0 || v === 1 ? 0.04 : v === 0.2 || v === 0.8 ? 0.93 : 1;
      const t = [0, 0.02, 0.09, 0.91, 0.98, 1][Math.round(v * 5)]!;
      const radius = rim * (r + (end - r) * t);
      return point(
        x - Math.sin(tau * u) * radius,
        from + t * (to - from),
        z + depth * Math.cos(tau * u) * radius,
      );
    });
  };
  const rail = (mat: Made, path: V[], width: number | number[], depth = 1) =>
    b.strand(
      mat,
      path.map((p) => point(...p)),
      width,
      depth,
      7,
    );
  return { point, collar, rail };
}

function arm(b: Sculpt, c: Chrome, l: Limb) {
  const side = sign(l.side),
    R = side === 1;
  const shell =
    l.finish === "superchrome_covering"
      ? "metal"
      : l.finish === "plastic_covering"
        ? "extra"
        : "top";
  const plated = l.finish !== "alloy";
  // A sleeve covers the upper arm. The forearm cuff sits at its opening.
  if (!c.sleeves) {
    const { collar, rail } = lathe(b, c, R ? "armR" : "armL");
    collar("dark", -26, 271, 66, 50);
    collar(shell, 18, 174, 72, 62);
    collar("metal", 173, 195, 64, 60);
    collar("glow", 196, 201, 60);
    for (const s of [-1, 1])
      rail(
        "metal",
        [
          [s * 53, 161, -25],
          [s * 47, 235, -28],
          [s * 28, 277, -17],
        ],
        7,
      );
  }
  const outer = -side;
  if (!c.metalgear) {
    const { point, collar, rail } = lathe(b, c, R ? "foreR" : "foreL");
    b.bead("dark", point(0, 0, 0), [68, 66, 67], 12);
    b.bead("metal", point(outer * 48, 0, 0), [31, 28, 31], 12);
    b.bead("glow", point(outer * 72, 0, 0), [10, 11, 11], 10);
    collar("dark", 3, 270, 64, 43);
    // The edge of a full sleeve sits inside a closed elbow ring.
    // A bare arm leaves the actual joint visible.
    if (c.sleeves) {
      collar("dark", -19, 22, 89, 80);
      collar("metal", 14, 34, 82, 70);
    } else collar("metal", 10, 37, 70, 68);
    collar("glow", 38, 46, 66, 65);
    collar(shell, 49, plated ? 225 : 154, 69, plated ? 51 : 59, 0, 0, 1.06, 10);
    collar("inner", 154, 220, 56, 46);
    for (const s of [-1, 1]) {
      rail(
        "metal",
        [
          [s * 49, 102, -43],
          [s * 46, 151, -38],
          [s * 32, 228, -35],
        ],
        [8, 9, 5],
      );
      if (!plated)
        rail(
          "trim",
          [
            [s * 12, 135, -60],
            [s * 21, 182, -53],
            [s * 12, 226, -45],
          ],
          4,
        );
    }
    rail(
      "dark",
      [
        [0, 60, -73],
        [0, 137, -69],
        [0, 166, -55],
      ],
      [22, 19, 12],
      0.42,
    );
    rail(
      "glow",
      [
        [0, 63, -82],
        [0, 122, -78],
        [0, 161, -63],
      ],
      [3, 5, 2],
    );
    for (let i = 0; i < 3; i++)
      collar(i === 1 ? "glow" : "metal", 219 + 10 * i, 228 + 10 * i, 51 - i, 50 - i);
    if (l.options.some((k) => k.includes("scanner") || k === "cyberarm_cyberdeck")) {
      collar("dark", 66, 144, 26, 24, outer * 64);
      rail(
        "glow",
        [
          [outer * 82, 85, -16],
          [outer * 81, 125, -16],
        ],
        5,
      );
    }
  }
  const hand = lathe(b, c, R ? "handR" : "handL");
  hand.collar("dark", -6, 68, 50, 43, 0, 0, 0.94);
  hand.collar(shell, 3, 57, 53, 49, 0, 0, 0.94, 8);
  for (const x of [-24, -8, 8, 24]) {
    hand.rail(
      "metal",
      [
        [x, 38, -37],
        [x, 58, -33],
        [x, 66, -10],
      ],
      7,
    );
    hand.rail(
      "glow",
      [
        [x, 47, -39],
        [x, 55, -39],
      ],
      2,
    );
  }
  fingers(b, (c.woman ? curved : straight)[R ? "handR" : "handL"], side, "metal");
}
function leg(b: Sculpt, c: Chrome, l: Limb) {
  const R = l.side === "right",
    side = sign(l.side);
  const metal =
    l.finish === "superchrome_covering"
      ? "metal"
      : l.finish === "plastic_covering"
        ? "extra"
        : "top";
  const { collar, rail, point } = lathe(b, c, R ? "shinR" : "shinL");
  if (!c.metalgear) {
    // Leave the knee plate exposed on heavy armor and flak.
    collar("dark", 28, 375, 81, 58);
    collar(metal, 0, 70, 81, 84, 0, 0, 1.09, 10);
    rail(
      "metal",
      [
        [-40, 16, 88],
        [0, 26, 96],
        [40, 16, 88],
      ],
      6,
    );
    b.bead("metal", point(side * 68, 11, 2), [23, 39, 42], 12);
    b.bead("glow", point(side * 88, 9, 3), [7, 18, 19], 10);
    collar(metal, 92, 246, 86, 73, 0, 0, 1.07, 10);
    collar("glow", 247, 255, 74, 73);
    for (const s of [-1, 1]) {
      rail(
        "metal",
        [
          [s * 51, 170, 70],
          [s * 40, 248, 62],
          [s * 31, 362, 51],
        ],
        [11, 9, 6],
      );
      rail(
        "dark",
        [
          [s * 44, 155, -69],
          [s * 33, 280, -61],
          [s * 27, 349, -47],
        ],
        13,
      );
    }
    rail(
      "glow",
      [
        [0, 118, 92],
        [0, 202, 85],
        [0, 235, 81],
      ],
      4,
    );
    collar(metal, 321, 370, 72, 64);
  }
  if (l.options.includes("jump_booster")) {
    collar("dark", 126, 333, 36, 27, 0, -97);
    collar("metal", 236, 322, 39, 34, 0, -97);
    collar("glow", 324, 336, 29, 26, 0, -97);
  }
  const foot = lathe(b, c, R ? "footR" : "footL");
  foot.collar("dark", -37, 52, 58, 62, 0, 31, 0.99);
  foot.collar(metal, -48, 49, 65, 72, 0, 2, 0.8, 8);
  foot.collar("inner", 49, 109, 70, 73, 0, -12, 0.69, 8);
  foot.collar(metal, 106, 180, 76, 67, 0, -26, 0.53, 8);
  foot.collar("dark", -50, 180, 71, 70, 0, -59, 0.225, 8);
  foot.collar("glow", -36, -27, 69, 68, 0, 1, 0.88);
  if (l.options.includes("skate_foot"))
    for (const y of [-34, 32, 97, 157]) b.bead("metal", foot.point(0, y, -63), [28, 28, 28], 10);
}

export function hardwareMesh(c: Chrome, fitted = false) {
  const b = new Sculpt();
  // The fitted model owns the limb and its coverings. Mechanism housings,
  // the biomonitor and interface plugs continue to follow their live joints.
  if (!fitted)
    for (const l of c.sites) {
      if (l.finish === "realskinn_covering") continue;
      if (l.site === "arm") arm(b, c, l);
      if (l.site === "leg") leg(b, c, l);
    }
  // Ports and faceplates stay put even while the weapon is folded away.
  for (const d of c.devices) {
    const toe = d.kind === "talon_foot";
    const { collar } = lathe(
      b,
      c,
      toe ? (d.side === "right" ? "footR" : "footL") : d.side === "right" ? "handR" : "handL",
    );
    const y = toe ? 132 : 10;
    collar("dark", y - 33, y + 36, 30, 31, 0, toe ? -34 : -43, 0.6, 8);
    collar("metal", y + 14, y + 32, 33, 32, 0, toe ? -34 : -43, 0.62, 8);
    collar("glow", y + 32, y + 36, 26, 23, 0, toe ? -34 : -43, 0.53, 8);
  }
  if (c.watch || c.links) {
    const { collar, rail } = lathe(b, c, "foreL");
    if (c.watch) {
      collar("dark", 169, 211, 62, 59);
      rail(
        "glow",
        [
          [-20, 193, -60],
          [-8, 192, -64],
          [-3, 183, -64],
          [5, 201, -64],
          [10, 192, -64],
          [19, 192, -62],
        ],
        2,
      );
    }
    if (c.links)
      for (const s of [-1, 1]) {
        collar("metal", 209, 248, 12, 12, s * 13, -54);
        collar("dark", 248, 251, 9, 9, s * 13, -54);
      }
  }
  return b.finish();
}

/** One joint for the whole mechanism. In the shader the moving section slides
 * along the local axis, clipped behind the mouth of its housing. */
export function deployedMesh(d: Device, c: Chrome) {
  const rest = c.woman ? curved : straight;
  const b = new Sculpt();
  const toe = d.kind === "talon_foot",
    R = d.side === "right";
  const bone = toe ? (R ? "footR" : "footL") : R ? "handR" : "handL";
  const { collar, rail } = lathe(b, c, bone);
  const base = toe ? 164 : 45;
  const z = toe ? -34 : -43;
  const length = {
    wolvers: 294,
    rippers: 148,
    scratchers: 104,
    slice_n_dice: 372,
    popup_melee: 367,
    popup_ranged: 168,
    popup_grenade_launcher: 207,
    talon_foot: 170,
  }[d.kind];
  const end = base + length;
  if (d.kind === "popup_ranged" || d.kind === "popup_grenade_launcher") {
    const r = d.kind === "popup_ranged" ? 17 : 32;
    collar("dark", base, end - 8, r + 5, r);
    collar("metal", base + 32, end - 36, r + 7, r + 3);
    collar("glow", end - 34, end - 22, r + 3);
    collar("dark", end - 22, end, r + 5, r + 5);
    collar("metal", end - 5, end + 2, r + 6, r + 6);
    collar("inner", end + 2, end + 3, r - 3);
  } else {
    const count =
      d.kind === "wolvers" ? 3 : d.kind === "rippers" || d.kind === "scratchers" ? 4 : 1;
    const radius = count === 1 ? (d.kind === "slice_n_dice" ? 4 : 16) : 5;
    for (let i = 0; i < count; i++) {
      const x = 14 * (i - (count - 1) * 0.5);
      const tip = x * 2.15;
      rail(
        "metal",
        [
          [x, base, 0],
          [x * 1.32, base + length * 0.27, 0],
          [tip, end - 38, 3],
          [tip, end, 17],
        ],
        [radius, radius, radius * 0.78, 0.7],
        0.72,
      );
      rail(
        "glow",
        [
          [x, base + 8, -radius * 0.75],
          [x * 1.45, base + length * 0.39, -radius * 0.76],
          [tip, end - 26, 2],
        ],
        [2, 2, 0.4],
      );
    }
  }
  const mesh = b.finish();
  return {
    mesh,
    axis: rest[bone].y,
    origin: rest[bone].o,
    offset: mul(rest[bone].z, z / 1000),
    length: length / 1000,
    base: base / 1000,
  };
}
