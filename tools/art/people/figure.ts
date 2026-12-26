/** People, built out of what they wear. A body in its clothes, a head and a weapon are
 * drawn apart and laid over each other on the board, so any head goes on any body. All
 * three hang on the same bones (`skeleton`), which nothing about a person moves but how
 * wide their shoulders are. */
import type { HeldKind as Held } from "@/features/play/people/figureParts";
import { MADE } from "@/features/play/people/peopleSheet";
import { bonesOf } from "@/features/play/people/bones";
import { skeleton, type Pose } from "@/features/play/people/skeleton";
import { GATLING_AXIS, SHIELD_AT, stance } from "@/features/skirmish/figures/moves";
import { poseOf } from "@/features/skirmish/figures/pose";
import {
  WORLD,
  add,
  along,
  at,
  box,
  cross,
  dot,
  drape,
  ell,
  group,
  inFrame,
  len,
  limb,
  mix,
  mul,
  sub,
  turned,
  unit,
  type Frame,
  type Group,
  type Shape,
  type V,
} from "./sdf";

const M = MADE;
export type Hair =
  | "bald"
  | "buzz"
  | "short"
  | "swept"
  | "messy"
  | "fade"
  | "mohawk"
  | "bob"
  | "long"
  | "ponytail"
  | "bun"
  | "afro"
  | "locs"
  | "braid"
  | "undercut"
  | "thinning";
export type Top =
  | "tee"
  | "tank"
  | "shirt"
  | "jacket"
  | "bomber"
  | "hoodie"
  | "coat"
  | "scrubs"
  | "coverall"
  | "waistcoat"
  | "suit"
  | "dress"
  | "robe"
  | "vest"
  | "plate"
  | "cardigan"
  | "poncho"
  | "crop";
export type Extra =
  | "apron"
  | "toolbelt"
  | "stripes"
  | "badge"
  | "stethoscope"
  | "tie"
  | "scarf"
  | "bag"
  | "backpack"
  | "kneepads"
  | "pauldrons"
  | "chromeArm"
  | "chromeArms"
  | "gloves"
  | "collar"
  | "fur"
  | "chain"
  | "cross"
  | "camera"
  | "holster"
  | "studs"
  | "cape"
  | "medbag"
  | "beltbuckle"
  | "cables"
  | "insignia"
  // What makes it Night City, on anybody.
  | "piping"
  | "chromeHand"
  | "chromeLeg"
  | "neckport"
  | "wristscreen"
  | "glowsoles"
  | "harness"
  | "spine";
export type Outfit = {
  woman?: boolean;
  /** The player's jacket has a single surface for tailoring and screen printing. */
  patterned?: boolean;
  /** 1 is ordinary. */
  build?: number;
  belly?: number;
  top: Top;
  sleeve?: "none" | "short" | "rolled" | "long";
  legs?: "trousers" | "cargo" | "slim" | "skirt" | "shorts" | "longskirt" | "tights";
  shoes?: "boots" | "trainers" | "shoes" | "heels" | "platforms";
  extras?: readonly Extra[];
};
export type Head = {
  woman?: boolean;
  hair: Hair;
  beard?: "stubble" | "full" | "goatee" | "moustache";
  hat?:
    | "cap"
    | "beanie"
    | "hardhat"
    | "brim"
    | "helmet"
    | "visor"
    | "hood"
    | "bandana"
    | "peaked"
    | "firehat"
    | "chef"
    | "scrubcap"
    | "headscarf";
  face?: "shades" | "goggles" | "mask" | "glasses" | "optics" | "respirator" | "patch";
  /** What has been put in: a plate at the temple, a jaw, lit eyes, seams down the cheek. */
  chrome?: "temple" | "jaw" | "eyes" | "seams" | "antenna";
};

export function body(spec: Outfit, pose: Pose, moving = false): Group[] {
  const k = skeleton(pose, spec);
  const { chest, pelvis, head, neck } = k;
  const wears = new Set<Extra>(spec.extras ?? []);
  const woman = !!spec.woman;
  const b = spec.build ?? 1;
  const top = spec.top;
  const sleeve = spec.sleeve ?? "long";
  const legs = spec.legs ?? "trousers";
  const shoes = spec.shoes ?? "boots";
  const sway = pose.sway ?? ([0, 0] as const);
  const lying = Math.abs(pose.lean ?? 0) > 60;
  const out: Group[] = [];
  const push = (blend: number, shapes: (Shape | false | null | undefined)[]) => {
    const g = group(blend, shapes);
    if (g.shapes.length) out.push(g);
  };

  // --- the trunk ---------------------------------------------------------------------
  const loose =
    {
      hoodie: 0.022,
      bomber: 0.024,
      jacket: 0.018,
      coat: 0.02,
      coverall: 0.013,
      robe: 0.02,
      poncho: 0.012,
      cardigan: 0.014,
      suit: 0.014,
      plate: 0.018,
      scrubs: 0.012,
    }[top as string] ?? 0.004;
  const open = ["jacket", "suit", "coat", "cardigan"].includes(top);
  const f = open || top === "tee" || top === "tank" ? 0.003 : 0.0045;
  const wide = (woman ? 0.142 : 0.165) * (1 + (b - 1) * 0.75);
  const deep = (woman ? 0.098 : 0.112) * (1 + (b - 1) * 0.85);
  const belly = spec.belly ?? 0;
  const inChest = <T>(fn: (x: number, y: number, z: number) => T) => inFrame(chest, fn);
  const bare = top === "tank" || top === "crop" || top === "dress";
  /** What the front of the trunk shows, from where on the chest it is. */
  const shirt = inChest((x, y, z) => {
    const front = y > 0;
    if (top === "scrubs" || top === "tee") {
      if (front && z > 0.105 && Math.abs(x) < (z - 0.105) * 0.75) return M.skin;
      return M.top;
    }
    if (bare) {
      const neckline = front ? 0.075 : 0.1;
      if (z > neckline && Math.abs(x) < 0.075) return M.skin;
      if (z > 0.135 && Math.abs(x) > 0.115) return M.skin;
      if (top === "crop" && z < -0.12) return M.skin;
      return M.top;
    }
    if (top === "shirt" || top === "waistcoat") {
      if (front && Math.abs(x) < 0.006 && z < 0.12) return M.dark;
      if (front && z > 0.12 && Math.abs(x) < (z - 0.1) * 0.7) return M.skin;
      if (
        top === "waistcoat" &&
        z < 0.1 &&
        !(front && z > -0.03 && Math.abs(x) < (z + 0.03) * 0.55)
      )
        return M.extra;
      return M.top;
    }
    if (top === "coverall") {
      if (front && Math.abs(x) < 0.007) return M.metal;
      if (front && z > 0.11 && Math.abs(x) < (z - 0.1) * 0.7) return M.inner;
      if (wears.has("stripes") && ((z > -0.07 && z < -0.035) || (z > 0.02 && z < 0.035)))
        return M.trim;
      if (z > 0.15) return M.trim;
      return M.top;
    }
    if (top === "hoodie" || top === "bomber") {
      if (front && Math.abs(x) < 0.006) return M.metal;
      if (top === "hoodie" && front && z < -0.13 && z > -0.142 && Math.abs(x) < 0.1) return M.dark;
      return M.top;
    }
    if (top === "plate") return M.inner;
    if (top === "robe") {
      if (front && Math.abs(x + 0.02 - z * 0.2) < 0.012) return M.trim;
      return M.top;
    }
    if (spec.patterned) return M.top;
    if (open) return front && Math.abs(x) < 0.05 + Math.max(0, 0.1 - z) * 0.5 ? M.inner : M.top;
    return M.top;
  });
  const skinTop = top === "vest" && sleeve === "none";
  const trunk: (Shape | false)[] = [
    ell(chest, [0, 0, 0.005], [wide + loose, deep + loose, 0.165], shirt, { fold: f }),
    ell(chest, [0, -0.012, 0.095], [wide * 0.93 + loose, deep * 0.78 + loose, 0.08], shirt),
    limb(
      at(chest, [k.shoulder - 0.02, -0.01, 0.106]),
      at(chest, [-k.shoulder + 0.02, -0.01, 0.106]),
      0.05 * (0.7 + 0.3 * b) + loose * 0.6,
      0.05 * (0.7 + 0.3 * b) + loose * 0.6,
      shirt,
    ),
    ell(
      chest,
      [0, 0.004 + belly * 0.6, -0.2],
      [
        (woman ? 0.118 : 0.143) * (1 + (b - 1) * 0.8) + loose + belly * 0.5,
        deep * 0.93 + loose + belly,
        0.15,
      ],
      shirt,
      { fold: f * 1.4 },
    ),
    woman && !open && ell(chest, [0.06, deep * 0.66, 0.005], [0.06, 0.056, 0.06], shirt),
    woman && !open && ell(chest, [-0.06, deep * 0.66, 0.005], [0.06, 0.056, 0.06], shirt),
  ];
  if (spec.patterned) {
    // One piece from shoulder to waist. The old open front was several
    // overlapping shells and a floating light strip. A single join lets
    // the zipper and ink bend with the fabric through the whole stride.
    const suit = top === "suit",
      coat = top === "coat";
    const hem = suit ? -0.403 : coat ? -0.357 : -0.331;
    const drapeWidth = wide + (coat ? 0.034 : suit ? 0.016 : 0.023);
    trunk.push(
      drape(
        chest,
        hem,
        0.105,
        [drapeWidth, deep + (suit ? 0.021 : 0.029)],
        [wide + 0.012, deep + 0.013],
        M.top,
        { fold: 0.0032, round: 0.008 },
      ),
      ell(
        chest,
        [0, 0.042, 0.011],
        [wide * 0.87 + 0.011, deep * 0.69 + (woman ? 0.026 : 0.015), 0.123],
        M.top,
        { fold: 0.002 },
      ),
    );
  }
  push(spec.patterned ? 0.033 : 0.045, trunk);
  // Hips belong to the trousers, or to whatever hangs over them.
  const over = ["coat", "robe", "dress", "poncho", "coverall"].includes(top);
  const seat =
    top === "coverall" ? M.top : legs === "tights" && top !== "dress" ? M.bottom : M.bottom;
  const hipR: V = [(woman ? 0.155 : 0.146) * (1 + (b - 1) * 0.6), woman ? 0.12 : 0.115, 0.125];
  push(0.03, [
    ell(pelvis, [0, -0.008, 0.035], hipR, seat, { fold: 0.003 }),
    // A belt.
    !over &&
      !["hoodie", "scrubs"].includes(top) &&
      drape(
        pelvis,
        0.075,
        0.108,
        [hipR[0] * 0.97, hipR[1] * 0.98],
        [hipR[0] * 0.92, hipR[1] * 0.95],
        M.leather,
      ),
  ]);
  if (wears.has("beltbuckle"))
    push(0, [box(pelvis, [0, hipR[1] * 0.99, 0.09], [0.028, 0.012, 0.02], 0.004, M.metal)]);

  // --- what hangs off the trunk --------------------------------------------------------
  const hem = (z: number, wideBy: number, made: number, o: Parameters<typeof drape>[6] = {}) =>
    drape(
      chest,
      z,
      0.02,
      [wide + loose + wideBy, deep + loose + wideBy],
      [wide + loose * 0.8, deep + loose * 0.8],
      made,
      { sway: [sway[0] * 0.25, sway[1] * 0.25], ...o },
    );
  if (!spec.patterned && (top === "jacket" || top === "suit" || top === "cardigan")) {
    const z = top === "suit" ? -0.41 : top === "cardigan" ? -0.4 : -0.33;
    push(0.02, [
      drape(
        chest,
        z,
        0.13,
        [wide + 0.03 + belly * 0.7, deep + 0.034 + belly],
        [wide * 0.9 + 0.02, deep * 0.95 + 0.012],
        M.top,
        {
          slit: top === "suit" ? 0.036 : 0.066,
          fold: 0.004,
          sway: [0, sway[1] * 0.2],
          round: 0.012,
        },
      ),
      limb(
        at(chest, [k.shoulder - 0.015, -0.012, 0.11]),
        at(chest, [0.055, -0.03, 0.15]),
        0.058,
        0.04,
        M.top,
      ),
      limb(
        at(chest, [-k.shoulder + 0.015, -0.012, 0.11]),
        at(chest, [-0.055, -0.03, 0.15]),
        0.058,
        0.04,
        M.top,
      ),
    ]);
    // Lapels.
    const lapel = (s: number) =>
      limb(
        at(chest, [s * 0.07, 0.015, 0.165]),
        at(chest, [
          s * (top === "suit" ? 0.034 : 0.066),
          deep + 0.034,
          top === "suit" ? -0.07 : 0.02,
        ]),
        0.017,
        0.012,
        top === "suit" ? M.trim : M.top,
      );
    push(0, [lapel(1), lapel(-1)]);
  }
  if (woman && open && !spec.patterned)
    push(
      0.045,
      [1, -1].map((s) =>
        ell(chest, [s * 0.08, deep * 0.6, 0.006], [0.062, 0.052, 0.078], M.top, { fold: 0.002 }),
      ),
    );
  if (top === "bomber" || top === "hoodie") {
    push(0.012, [
      hem(-0.3, 0.018, M.top, { fold: 0.006, round: 0.018 }),
      drape(
        chest,
        -0.345,
        -0.292,
        [wide + loose - 0.004, deep + loose + 0.006],
        [wide + loose + 0.004, deep + loose + 0.012],
        top === "bomber" ? M.trim : M.top,
      ),
    ]);
  }
  if (top === "hoodie")
    push(0.03, [
      limb(at(chest, [0.085, -0.075, 0.165]), at(chest, [0, -0.115, 0.13]), 0.036, 0.046, M.top, {
        fold: 0.004,
      }),
      limb(at(chest, [-0.085, -0.075, 0.165]), at(chest, [0, -0.115, 0.13]), 0.036, 0.046, M.top, {
        fold: 0.004,
      }),
      limb(at(chest, [0.085, -0.07, 0.165]), at(chest, [0.035, 0.07, 0.125]), 0.034, 0.02, M.top),
      limb(at(chest, [-0.085, -0.07, 0.165]), at(chest, [-0.035, 0.07, 0.125]), 0.034, 0.02, M.top),
    ]);
  if (top === "coat") {
    // A long coat hangs from the shoulders, but its skirt goes with the hips.
    push(0.03, [
      !spec.patterned &&
        drape(
          chest,
          -0.36,
          0.13,
          [wide + 0.034, deep + 0.034],
          [wide * 0.9 + 0.02, deep * 0.95 + 0.014],
          M.top,
          { slit: 0.06, fold: 0.004, round: 0.012 },
        ),
      !spec.patterned &&
        limb(
          at(chest, [k.shoulder - 0.01, -0.012, 0.112]),
          at(chest, [0.055, -0.03, 0.15]),
          0.06,
          0.042,
          M.top,
        ),
      !spec.patterned &&
        limb(
          at(chest, [-k.shoulder + 0.01, -0.012, 0.112]),
          at(chest, [-0.055, -0.03, 0.15]),
          0.06,
          0.042,
          M.top,
        ),
      drape(pelvis, lying ? -0.3 : -0.47, 0.13, [0.235, 0.2], [wide + 0.036, deep + 0.036], M.top, {
        thick: 0.016,
        slit: 0.085,
        back: 0.02,
        sway,
        fold: 0.006,
        pleat: 0.008,
        round: 0.005,
      }),
    ]);
    const lapel = (s: number) =>
      limb(
        at(chest, [s * 0.075, 0.01, 0.175]),
        at(chest, [s * 0.06, deep + 0.036, -0.02]),
        0.021,
        0.013,
        M.top,
      );
    if (!spec.patterned) push(0, [lapel(1), lapel(-1)]);
  }
  if (top === "robe")
    push(0.03, [
      drape(
        pelvis,
        lying ? -0.55 : -0.8,
        0.14,
        [0.235, 0.21],
        [wide + 0.012, deep + 0.024],
        M.top,
        { sway: [sway[0], sway[1] * 0.7], fold: 0.006, pleat: 0.012 },
      ),
      drape(pelvis, 0.1, 0.14, [wide + 0.016, deep + 0.03], [wide + 0.014, deep + 0.028], M.trim),
    ]);
  if (top === "dress")
    push(0.03, [
      drape(pelvis, -0.3, 0.12, [0.205, 0.185], [0.128, 0.108], M.top, {
        sway: [sway[0], sway[1] * 0.6],
        fold: 0.005,
        pleat: 0.013,
      }),
    ]);
  if (top === "poncho")
    push(0.03, [
      drape(
        chest,
        -0.3,
        0.17,
        [0.31, 0.24],
        [0.07, 0.07],
        inChest((_x, _y, z) => (z < -0.24 || (z > -0.19 && z < -0.165) ? M.trim : M.top)),
        { fold: 0.012, pleat: 0.016, sway: [0, sway[1] * 0.4], round: 0.02 },
      ),
    ]);
  if (top === "vest")
    push(0.014, [
      drape(
        chest,
        -0.29,
        0.135,
        [wide + 0.024, deep + 0.028],
        [wide * 0.86, deep * 0.95 + 0.012],
        M.leather,
        { slit: 0.05, fold: 0.004, round: 0.014 },
      ),
      limb(
        at(chest, [k.shoulder - 0.055, -0.012, 0.135]),
        at(chest, [0.055, -0.02, 0.155]),
        0.034,
        0.03,
        M.leather,
      ),
      limb(
        at(chest, [-k.shoulder + 0.055, -0.012, 0.135]),
        at(chest, [-0.055, -0.02, 0.155]),
        0.034,
        0.03,
        M.leather,
      ),
    ]);
  if (top === "scrubs" || top === "shirt" || top === "tee")
    push(0.01, [
      hem(top === "scrubs" ? -0.42 : -0.35, top === "scrubs" ? 0.016 : 0.004, M.top, {
        fold: 0.005,
        round: 0.01,
      }),
      top === "scrubs" &&
        box(chest, [0.07, deep + 0.012, 0.03], [0.034, 0.008, 0.036], 0.006, M.top),
    ]);
  if (top === "waistcoat")
    push(0.01, [
      drape(
        chest,
        -0.33,
        -0.02,
        [wide * 0.93 + 0.01, deep + 0.012],
        [wide + 0.006, deep + 0.01],
        M.extra,
        { round: 0.01 },
      ),
    ]);
  if (top === "plate" || wears.has("holster")) {
    if (top === "plate")
      push(0.012, [
        box(chest, [0, deep * 0.62, 0.0], [wide * 0.8, 0.062, 0.135], 0.045, M.top),
        box(chest, [0, -deep * 0.66, 0.0], [wide * 0.82, 0.055, 0.15], 0.045, M.top),
        box(chest, [0, deep * 0.62, -0.2], [wide * 0.66, 0.056, 0.05], 0.03, M.top),
        box(chest, [0, deep * 0.55, -0.285], [wide * 0.6, 0.054, 0.034], 0.024, M.top),
      ]);
    if (top === "plate")
      push(0, [
        box(chest, [0.075, deep * 0.62 + 0.064, -0.045], [0.03, 0.02, 0.036], 0.008, M.leather),
        box(chest, [0.005, deep * 0.62 + 0.064, -0.045], [0.03, 0.02, 0.036], 0.008, M.leather),
        box(chest, [-0.066, deep * 0.62 + 0.064, -0.045], [0.03, 0.02, 0.036], 0.008, M.leather),
        box(chest, [0, deep * 0.62 + 0.06, 0.065], [0.05, 0.006, 0.012], 0.003, M.trim),
        box(chest, [0, -deep * 0.66 - 0.054, 0.06], [0.07, 0.006, 0.02], 0.003, M.trim),
      ]);
  }

  // --- arms ----------------------------------------------------------------------------
  const armR = (woman ? 0.041 : 0.049) * (0.55 + 0.45 * b) * (b > 1.15 ? 1.12 : 1);
  const wide2 =
    {
      hoodie: 0.017,
      bomber: 0.02,
      jacket: 0.014,
      coat: 0.016,
      coverall: 0.011,
      robe: 0.018,
      suit: 0.01,
      cardigan: 0.012,
      shirt: 0.007,
      waistcoat: 0.007,
      plate: 0.008,
    }[top as string] ?? 0.004;
  for (const s of [1, -1] as const) {
    const a = s > 0 ? k.arms.r : k.arms.l;
    const chrome = wears.has("chromeArms") || (wears.has("chromeArm") && s > 0);
    const cover =
      sleeve === "none" || (chrome && sleeve !== "long") ? 0 : sleeve === "short" ? 1 : 2;
    const flesh = chrome ? M.metal : M.skin;
    const cloth = top === "plate" ? M.inner : top === "vest" ? M.inner : M.top;
    const bulge = b > 1.15 ? 1.18 : 1;
    if (cover < 2 || sleeve === "rolled")
      push(0.02, [
        limb(a.from, a.elbow, armR * 1.05 * bulge, armR * 0.84, flesh),
        !chrome &&
          ell(
            along(mix(a.from, a.elbow, 0.45), sub(a.elbow, a.from)),
            [0, 0, 0],
            [armR * 1.12 * bulge, 0.1, armR * 1.12 * bulge],
            flesh,
          ),
        limb(a.elbow, a.wrist, armR * 0.88, armR * 0.6, flesh),
      ]);
    if (chrome)
      push(0, [
        ell(
          along(a.elbow, sub(a.wrist, a.from)),
          [0, 0, 0],
          [armR * 1.18, armR * 1.18, armR * 1.18],
          M.dark,
        ),
        limb(mix(a.from, a.elbow, 0.2), mix(a.from, a.elbow, 0.3), armR * 1.2, armR * 1.2, M.trim),
        limb(
          mix(a.elbow, a.wrist, 0.35),
          mix(a.elbow, a.wrist, 0.75),
          armR * 0.98,
          armR * 0.88,
          M.metal,
        ),
        limb(
          mix(a.elbow, a.wrist, 0.52),
          mix(a.elbow, a.wrist, 0.58),
          armR * 1.04,
          armR * 1.02,
          M.glow,
        ),
      ]);
    if (cover) {
      const r = armR + wide2;
      const end = sleeve === "short" ? mix(a.from, a.elbow, 0.62) : a.elbow;
      const shape = (p: number) => r * p;
      push(0.022, [
        limb(
          a.from,
          end,
          shape(b > 1.15 ? 1.22 : 1.1),
          shape(sleeve === "short" ? 1.12 : 0.98),
          cloth,
          { fold: 0.0045 },
        ),
        sleeve === "long" &&
          limb(
            a.elbow,
            mix(a.elbow, a.wrist, 0.94),
            shape(1.0),
            shape(top === "robe" ? 1.25 : 0.82),
            cloth,
            { fold: 0.005 },
          ),
        sleeve === "rolled" &&
          limb(a.elbow, mix(a.elbow, a.wrist, 0.12), shape(1.02), shape(1.06), cloth),
      ]);
      if (sleeve === "long" && ["bomber", "coverall", "suit", "coat"].includes(top))
        push(0, [
          limb(
            mix(a.elbow, a.wrist, top === "suit" ? 0.95 : 0.86),
            mix(a.elbow, a.wrist, top === "suit" ? 1.02 : 0.97),
            r * 0.86,
            r * 0.8,
            top === "suit" ? M.inner : top === "coat" ? M.top : M.trim,
          ),
        ]);
      if (wears.has("stripes") && sleeve === "long")
        push(0, [
          limb(mix(a.from, a.elbow, 0.6), mix(a.from, a.elbow, 0.76), r * 1.09, r * 1.06, M.trim),
        ]);
      if (wears.has("insignia"))
        push(0, [
          ell(
            along(mix(a.from, a.elbow, 0.34), sub(a.elbow, a.from)),
            [0, 0, 0],
            [r * 1.12, 0.034, r * 1.12],
            M.trim,
          ),
        ]);
    }
    // The hand, closed on something or open.
    const fore = unit(sub(a.wrist, a.elbow));
    const chromed = chrome || (wears.has("chromeHand") && s < 0);
    const gloved = chromed ? M.metal : wears.has("gloves") ? M.leather : M.skin;
    if (chromed && !chrome)
      push(0, [
        limb(mix(a.elbow, a.wrist, 0.7), a.wrist, armR * 1.04 + wide2 * 0.4, armR * 0.86, M.metal),
        limb(
          mix(a.elbow, a.wrist, 0.76),
          mix(a.elbow, a.wrist, 0.82),
          armR * 1.1 + wide2 * 0.4,
          armR * 1.06 + wide2 * 0.4,
          M.glow,
        ),
      ]);
    const palm = along(
      a.wrist,
      pose.palms ? mix(fore, [0, 0.2, pose.lean && pose.lean > 40 ? -0.4 : 0.9], 0.45) : fore,
    );
    push(
      pose.palms ? 0.012 : 0.004,
      pose.palms
        ? [
            ell(palm, [0, 0.045, 0], [0.04, 0.05, 0.02], gloved),
            limb(at(palm, [0.022, 0.07, 0]), at(palm, [0.03, 0.12, 0.012]), 0.0115, 0.009, gloved),
            limb(at(palm, [0, 0.075, 0]), at(palm, [0, 0.132, 0.012]), 0.0115, 0.009, gloved),
            limb(
              at(palm, [-0.022, 0.07, 0]),
              at(palm, [-0.028, 0.12, 0.012]),
              0.0115,
              0.009,
              gloved,
            ),
            limb(
              at(palm, [-s * 0.03, 0.03, 0.005]),
              at(palm, [-s * 0.058, 0.068, 0.02]),
              0.012,
              0.01,
              gloved,
            ),
          ]
        : [
            // Four fingers shut round it and a thumb over the top of them.
            ell(palm, [s * 0.004, 0.036, 0], [0.03, 0.044, 0.038], gloved),
            ...[0.027, 0.009, -0.009, -0.026].flatMap((z, i) => {
              const long = [0.082, 0.088, 0.085, 0.076][i]!;
              return [
                limb(
                  at(palm, [s * 0.026, 0.05, z]),
                  at(palm, [s * 0.017, long, z]),
                  0.0115,
                  0.0112,
                  gloved,
                ),
                limb(
                  at(palm, [s * 0.017, long, z]),
                  at(palm, [-s * 0.022, long - 0.008, z]),
                  0.0112,
                  0.0102,
                  gloved,
                ),
              ];
            }),
            limb(
              at(palm, [-s * 0.022, 0.018, 0.022]),
              at(palm, [-s * 0.03, 0.05, 0.034]),
              0.0135,
              0.012,
              gloved,
            ),
            limb(
              at(palm, [-s * 0.03, 0.05, 0.034]),
              at(palm, [-s * 0.012, 0.074, 0.037]),
              0.012,
              0.0105,
              gloved,
            ),
          ],
    );
  }
  if (wears.has("pauldrons"))
    for (const s of [1, -1] as const) {
      const a = s > 0 ? k.arms.r : k.arms.l;
      const f2: Frame = { ...chest, o: add(a.from, mul(chest.x, s * 0.018)) };
      if (moving) {
        // A raised lip and a smaller overlapping tile. The dark gap survives
        // downsampling, even on the far shoulder of somebody facing away.
        const pad = turned(f2, f2.o, 0, 0, s * 24);
        push(0, [
          box(pad, [0, 0, 0.008], [0.091, 0.108, 0.049], 0.03, M.dark),
          box(pad, [0, 0, 0.054], [0.098, 0.115, 0.036], 0.025, M.top),
          box(pad, [0.086 * s, 0, -0.007], [0.025, 0.095, 0.047], 0.016, M.top),
        ]);
        push(0, [
          box(pad, [0.05 * s, 0, 0.087], [0.018, 0.112, 0.008], 0.005, M.trim),
          box(pad, [0.05 * s, 0.032, 0.094], [0.01, 0.06, 0.006], 0.004, M.glow),
          box(pad, [0.05 * s, -0.075, 0.094], [0.01, 0.018, 0.006], 0.004, M.metal),
        ]);
        continue;
      }
      push(0.008, [
        ell(f2, [0, 0, 0.012], [0.088, 0.094, 0.078], M.top),
        { ...ell(f2, [-s * 0.012, 0, -0.07], [0.12, 0.13, 0.075], M.top), cut: true },
      ]);
      push(0, [
        limb(
          at(f2, [s * 0.05, 0.05, 0.035]),
          at(f2, [s * 0.05, -0.05, 0.035]),
          0.012,
          0.012,
          M.trim,
        ),
      ]);
    }

  // --- legs ----------------------------------------------------------------------------
  const cloth = top === "coverall" ? M.top : M.bottom;
  const slim =
    legs === "slim" || legs === "tights"
      ? -0.006
      : legs === "cargo" || top === "coverall"
        ? 0.013
        : 0.005;
  const barefoot = legs === "skirt" || legs === "shorts" || legs === "longskirt";
  for (const s of [1, -1] as const) {
    const g = s > 0 ? k.legs.r : k.legs.l;
    const thigh = (woman ? 0.074 : 0.073) * (0.6 + 0.4 * b),
      calf = 0.05 * (0.7 + 0.3 * b);
    const tone = barefoot ? M.skin : cloth;
    const fold = legs === "tights" || barefoot ? 0 : 0.0045;
    push(0.025, [
      limb(g.from, g.knee, thigh + slim, calf + 0.007 + slim, tone, { fold }),
      limb(
        g.knee,
        mix(g.knee, g.ankle, 0.95),
        calf + 0.004 + slim,
        (barefoot || legs === "slim" || legs === "tights" ? 0.034 : 0.044) + slim * 0.9,
        tone,
        { fold: fold * 1.3 },
      ),
      barefoot &&
        ell(
          along(mix(g.knee, g.ankle, 0.3), sub(g.ankle, g.knee)),
          [0, 0, -0.008],
          [0.044, 0.1, 0.05],
          tone,
        ),
    ]);
    if (wears.has("chromeLeg") && s < 0)
      push(0, [
        ell(
          along(g.knee, sub(g.ankle, g.from), [0, 1, 0.2]),
          [0, 0, 0],
          [0.062, 0.062, 0.062],
          M.dark,
        ),
        limb(mix(g.knee, g.ankle, 0.12), mix(g.knee, g.ankle, 0.9), calf + 0.014, 0.047, M.metal),
        limb(
          mix(g.from, g.knee, 0.62),
          mix(g.from, g.knee, 0.9),
          thigh * 0.9,
          calf + 0.022,
          M.metal,
        ),
        limb(
          mix(g.knee, g.ankle, 0.3),
          mix(g.knee, g.ankle, 0.36),
          calf + 0.019,
          calf + 0.018,
          M.glow,
        ),
      ]);
    if (legs === "shorts")
      push(0.02, [
        limb(g.from, mix(g.from, g.knee, 0.78), thigh + 0.016, calf + 0.03, M.bottom, {
          fold: 0.005,
        }),
      ]);
    if (legs === "cargo") {
      const fr = along(mix(g.from, g.knee, 0.62), sub(g.knee, g.from), [s, 0, 0.001]);
      push(0.006, [box(fr, [0, 0, thigh * 0.92 + 0.004], [0.042, 0.062, 0.018], 0.01, M.bottom)]);
    }
    if (wears.has("stripes"))
      push(0, [
        limb(
          mix(g.knee, g.ankle, 0.38),
          mix(g.knee, g.ankle, 0.52),
          calf + slim + 0.004,
          calf + slim + 0.001,
          M.trim,
        ),
      ]);
    if (wears.has("kneepads"))
      push(0.006, [
        ell(
          along(g.knee, sub(g.ankle, g.from), [0, 1, 0.2]),
          [0, 0, 0.03],
          [0.05, 0.068, 0.04],
          M.leather,
        ),
      ]);
    // Feet.
    const toe = unit(g.toe);
    const foot = along(g.ankle, toe);
    const m = M.shoes;
    const heel = shoes === "heels" ? 0.05 : 0;
    if (shoes === "boots" || shoes === "platforms")
      push(0.016, [
        limb(mix(g.ankle, g.knee, shoes === "platforms" ? 0.55 : 0.36), g.ankle, 0.05, 0.043, m, {
          fold: 0.002,
        }),
        limb(at(foot, [0, -0.02, -0.03]), at(foot, [0, 0.12, -0.042]), 0.045, 0.036, m),
      ]);
    else
      push(0.014, [
        limb(
          at(foot, [0, -0.03, -0.032]),
          at(foot, [0, 0.118, -0.05 - heel * 0.2]),
          shoes === "heels" ? 0.031 : 0.04,
          shoes === "heels" ? 0.025 : 0.034,
          m,
        ),
        shoes === "trainers" && ell(foot, [0, 0.01, -0.012], [0.038, 0.062, 0.03], m),
      ]);
    const sole = shoes === "platforms" ? 0.026 : shoes === "trainers" ? 0.013 : 0.011;
    if (shoes === "heels")
      push(0, [
        limb(at(foot, [0, -0.045, -0.03]), at(foot, [0, -0.05, -0.078]), 0.014, 0.008, M.shoes),
      ]);
    else
      push(0, [
        box(
          foot,
          [0, 0.043, -0.08 + sole],
          [0.042, 0.118, sole],
          0.01,
          wears.has("glowsoles") ? M.glow : shoes === "trainers" ? M.white : M.dark,
        ),
      ]);
  }
  if (legs === "skirt")
    push(0.02, [
      drape(pelvis, -0.29, 0.1, [0.19, 0.18], [0.14, 0.12], M.bottom, {
        fold: 0.004,
        sway: [0, sway[1] * 0.3],
      }),
    ]);
  if (legs === "longskirt")
    push(0.02, [
      drape(pelvis, lying ? -0.5 : -0.7, 0.1, [0.225, 0.205], [0.138, 0.118], M.bottom, {
        fold: 0.005,
        pleat: 0.012,
        sway: [0, sway[1] * 0.6],
      }),
    ]);

  push(0.02, [
    limb(
      neck,
      at(head, [0, -0.012, -0.06]),
      0.05 * (0.5 + 0.5 * b),
      0.049 * (0.6 + 0.4 * b),
      M.skin,
    ),
  ]);

  // --- the rest of it ------------------------------------------------------------------
  const dy = deep + loose;
  if (wears.has("piping")) {
    // A lit seam down each arm and round the hem or the open edge of whatever it is.
    for (const s of [1, -1] as const) {
      const a = s > 0 ? k.arms.r : k.arms.l;
      const r = armR + wide2 + 0.004;
      const out = (p: V, q: V): V => {
        const along = unit(sub(q, p));
        const side = add(mul(chest.x, s), mul(chest.y, 0.55));
        return unit(sub(side, mul(along, dot(side, along))));
      };
      const u = out(a.from, a.elbow),
        v = out(a.elbow, a.wrist);
      if (sleeve !== "none")
        push(0, [
          limb(
            add(mix(a.from, a.elbow, 0.1), mul(u, r * 1.04)),
            add(mix(a.from, a.elbow, sleeve === "short" ? 0.6 : 1), mul(u, r * 0.96)),
            0.0068,
            0.0068,
            M.glow,
          ),
          sleeve === "long" &&
            limb(
              add(a.elbow, mul(v, r * 0.97)),
              add(mix(a.elbow, a.wrist, 0.86), mul(v, r * 0.84)),
              0.0068,
              0.0068,
              M.glow,
            ),
        ]);
    }
    // The player's jacket front has illuminated piping in the shader.
    if (open && !spec.patterned)
      push(
        0,
        [1, -1].map((s) =>
          limb(
            at(chest, [s * (top === "suit" ? 0.042 : 0.074), deep + 0.046 + belly * 0.8, -0.02]),
            at(chest, [
              s * (top === "suit" ? 0.044 : 0.078),
              deep + 0.05 + belly,
              top === "coat" ? -0.35 : top === "suit" || top === "cardigan" ? -0.4 : -0.32,
            ]),
            0.0068,
            0.0068,
            M.glow,
          ),
        ),
      );
    else if (top === "scrubs" || top === "robe")
      push(0, [
        limb(
          at(chest, [0.07, dy * 0.72, 0.15]),
          at(chest, [0.004, dy + 0.012, 0.085]),
          0.008,
          0.008,
          M.glow,
        ),
        limb(
          at(chest, [-0.07, dy * 0.72, 0.15]),
          at(chest, [-0.004, dy + 0.012, 0.085]),
          0.008,
          0.008,
          M.glow,
        ),
      ]);
    else if (!spec.patterned && top !== "tank" && top !== "crop" && top !== "dress")
      push(0, [
        drape(
          chest,
          -0.075,
          -0.06,
          [wide + loose + 0.004, dy + 0.005],
          [wide + loose + 0.004, dy + 0.005],
          M.glow,
          { round: 0.003 },
        ),
      ]);
    if (top === "dress")
      push(0, [
        drape(pelvis, -0.3, -0.285, [0.212, 0.192], [0.21, 0.19], M.glow, {
          sway: [sway[0], sway[1] * 0.6],
          pleat: 0.013,
          round: 0.004,
        }),
      ]);
  }
  if (wears.has("neckport"))
    push(0, [
      drape(chest, 0.168, 0.2, [0.072, 0.07], [0.064, 0.064], M.metal, { round: 0.006 }),
      drape(chest, 0.18, 0.19, [0.076, 0.074], [0.074, 0.072], M.glow, { round: 0.004 }),
    ]);
  if (wears.has("spine"))
    push(0, [
      ...[0.13, 0.07, 0.01, -0.05, -0.11, -0.17].map((z, i) =>
        box(
          chest,
          [0, -dy - (z > 0.1 ? 0.0 : 0.012), z],
          [0.03, 0.014, 0.02],
          0.006,
          i % 2 ? M.metal : M.dark,
        ),
      ),
      limb(
        at(chest, [0, -dy - 0.024, 0.13]),
        at(chest, [0, -dy - 0.03, -0.17]),
        0.0085,
        0.0085,
        M.glow,
      ),
    ]);
  if (wears.has("wristscreen")) {
    const a = k.arms.l;
    const f2 = along(
      mix(a.elbow, a.wrist, 0.6),
      sub(a.wrist, a.elbow),
      add(mul(chest.x, -1), mul(chest.y, 0.8)),
    );
    push(0, [
      box(f2, [0, 0, armR * 0.86 + wide2], [0.034, 0.066, 0.012], 0.006, M.dark),
      box(f2, [0, 0, armR * 0.86 + wide2 + 0.01], [0.026, 0.055, 0.006], 0.002, M.glow),
    ]);
  }
  if (wears.has("harness")) {
    const strap = (p: V, q: V) => limb(at(chest, p), at(chest, q), 0.014, 0.014, M.leather);
    push(0, [
      ...[1, -1].flatMap((s) => [
        strap([s * 0.1, 0.0, 0.17], [s * 0.075, dy + 0.012, 0.03]),
        strap([s * 0.075, dy + 0.012, 0.03], [s * 0.1, dy * 0.9 + 0.012, -0.24]),
        strap([s * 0.1, -0.03, 0.17], [s * 0.05, -dy - 0.012, -0.05]),
      ]),
      strap([0.08, dy + 0.012, 0.02], [-0.08, dy + 0.012, 0.02]),
      box(chest, [0, dy + 0.024, 0.02], [0.024, 0.01, 0.018], 0.004, M.metal),
      ell(chest, [0, dy + 0.034, 0.02], [0.011, 0.007, 0.011], M.glow),
    ]);
  }
  if (wears.has("apron"))
    push(0.008, [
      box(chest, [0, dy + 0.004 + belly, -0.06], [0.098, 0.012, 0.13], 0.01, M.extra, {
        fold: 0.003,
      }),
      drape(pelvis, -0.37, 0.12, [0.17, 0.172], [0.15, 0.142], M.extra, {
        thick: 0.012,
        sway: [0, sway[1] * 0.3],
        fold: 0.004,
        back: 0.16,
      }),
    ]);
  if (wears.has("apron"))
    push(0, [
      limb(at(chest, [0.075, dy, 0.07]), at(chest, [0.05, -0.02, 0.17]), 0.008, 0.008, M.extra),
      limb(at(chest, [-0.075, dy, 0.07]), at(chest, [-0.05, -0.02, 0.17]), 0.008, 0.008, M.extra),
    ]);
  if (wears.has("toolbelt")) {
    push(0.006, [drape(pelvis, 0.05, 0.1, [0.175, 0.145], [0.172, 0.142], M.leather)]);
    push(0, [
      box(pelvis, [0.165, 0.03, 0.02], [0.034, 0.055, 0.07], 0.014, M.leather),
      box(pelvis, [-0.165, 0.03, 0.03], [0.03, 0.045, 0.055], 0.012, M.leather),
      limb(
        at(pelvis, [0.178, 0.055, 0.08]),
        at(pelvis, [0.182, 0.055, 0.15]),
        0.011,
        0.013,
        M.trim,
      ),
      limb(
        at(pelvis, [0.178, 0.015, 0.08]),
        at(pelvis, [0.18, 0.01, 0.135]),
        0.008,
        0.008,
        M.metal,
      ),
      box(pelvis, [0, 0.148, 0.076], [0.026, 0.01, 0.02], 0.004, M.metal),
    ]);
  }
  if (wears.has("badge"))
    push(0, [box(chest, [-0.075, dy + 0.012, 0.035], [0.02, 0.01, 0.026], 0.005, M.metal)]);
  if (wears.has("cross"))
    push(0, [
      box(chest, [0.078, dy + 0.012, 0.035], [0.03, 0.01, 0.009], 0.002, M.trim),
      box(chest, [0.078, dy + 0.012, 0.035], [0.009, 0.01, 0.03], 0.002, M.trim),
      box(chest, [0, -dy - 0.012, 0.03], [0.062, 0.01, 0.018], 0.002, M.trim),
      box(chest, [0, -dy - 0.012, 0.03], [0.018, 0.01, 0.062], 0.002, M.trim),
    ]);
  if (wears.has("stethoscope"))
    push(0.004, [
      limb(
        at(chest, [0.055, -0.03, 0.175]),
        at(chest, [0.055, dy + 0.012, 0.06]),
        0.009,
        0.009,
        M.dark,
      ),
      limb(
        at(chest, [-0.055, -0.03, 0.175]),
        at(chest, [-0.05, dy + 0.014, 0.0]),
        0.009,
        0.009,
        M.dark,
      ),
      ell(chest, [-0.05, dy + 0.018, -0.015], [0.018, 0.01, 0.018], M.metal),
    ]);
  if (wears.has("tie"))
    push(0.004, [
      limb(
        at(chest, [0, deep + 0.004, 0.11]),
        at(chest, [0, deep + 0.022, -0.02]),
        0.013,
        0.02,
        M.extra,
      ),
      limb(
        at(chest, [0, deep + 0.022, -0.02]),
        at(chest, [0, deep + 0.018, -0.16]),
        0.02,
        0.016,
        M.extra,
      ),
    ]);
  if (wears.has("scarf"))
    push(0.016, [
      drape(chest, 0.125, 0.205, [0.108, 0.105], [0.082, 0.085], M.trim, {
        fold: 0.01,
        round: 0.016,
      }),
      limb(
        at(chest, [0.05, dy * 0.9, 0.14]),
        at(chest, [0.075, dy + 0.02, -0.08]),
        0.032,
        0.036,
        M.trim,
        { fold: 0.008 },
      ),
      limb(
        at(chest, [-0.05, -dy * 0.8, 0.15]),
        at(chest, [-0.08, -dy - 0.05 + sway[1] * 0.5, 0.0]),
        0.034,
        0.028,
        M.trim,
        { fold: 0.008 },
      ),
    ]);
  if (wears.has("collar"))
    push(0.012, [
      drape(chest, 0.12, 0.225, [0.098, 0.09], [0.093, 0.095], M.top, {
        thick: 0.018,
        slit: 0.045,
        round: 0.007,
      }),
    ]);
  if (moving && top === "jacket" && wears.has("spine")) {
    // Runner jacket. Reflective tape follows the yoke around the spine socket.
    // The left shoulder has been stitched back onto a different shell.
    for (const s of [-1, 1]) {
      const back = (x: number, y: number, z: number) => at(chest, [x * s, y - deep, z]);
      const inner = back(0.025, -0.026, -0.018);
      const outer = back(wide * 0.86, 0.013, 0.095);
      push(0, [limb(inner, outer, 0.023, 0.029, M.dark)]);
      push(0, [
        limb(
          add(inner, mul(chest.y, -0.018)),
          add(outer, mul(chest.y, -0.021)),
          0.011,
          0.009,
          M.glow,
        ),
        limb(
          at(chest, [s * 0.068, 0.062, 0.212]),
          at(chest, [s * 0.09, -0.055, 0.218]),
          0.012,
          0.011,
          M.glow,
        ),
      ]);
    }
    const patch = turned(chest, k.arms.l.from, -9, 0, -30);
    push(0, [box(patch, [0, 0, 0.045], [0.074, 0.083, 0.032], 0.028, M.leather)]);
    push(0, [
      ...[-1, 0, 1].map((i) =>
        limb(
          at(patch, [-0.054, i * 0.033, 0.068]),
          at(patch, [0.025, i * 0.033 + 0.019, 0.078]),
          0.009,
          0.007,
          M.top,
        ),
      ),
      limb(
        at(patch, [-0.054, -0.033, 0.068]),
        at(patch, [-0.083, -0.068, 0.04]),
        0.008,
        0.004,
        M.top,
      ),
    ]);
    const { elbow, wrist } = k.arms.l;
    const cuff = (t: number) => mix(elbow, wrist, t);
    push(0, [
      limb(cuff(0.64), cuff(0.89), 0.074, 0.062, M.dark),
      limb(cuff(0.69), cuff(0.77), 0.076, 0.071, M.glow),
      limb(cuff(0.84), cuff(0.982), 0.068, 0.056, M.metal),
    ]);
  }
  if (wears.has("fur"))
    push(0.02, [
      limb(
        at(chest, [0.06, deep + 0.03, 0.04]),
        at(chest, [0.11, -0.02, 0.16]),
        0.034,
        0.044,
        M.trim,
        { fold: 0.012 },
      ),
      limb(
        at(chest, [-0.06, deep + 0.03, 0.04]),
        at(chest, [-0.11, -0.02, 0.16]),
        0.034,
        0.044,
        M.trim,
        { fold: 0.012 },
      ),
      limb(at(chest, [0.11, -0.03, 0.16]), at(chest, [-0.11, -0.03, 0.16]), 0.048, 0.048, M.trim, {
        fold: 0.012,
      }),
    ]);
  if (wears.has("chain"))
    push(0, [
      ell(chest, [0, dy + 0.014, 0.02], [0.02, 0.01, 0.022], M.metal),
      limb(
        at(chest, [0.055, 0.045, 0.15]),
        at(chest, [0.005, dy + 0.012, 0.035]),
        0.007,
        0.007,
        M.metal,
      ),
      limb(
        at(chest, [-0.055, 0.045, 0.15]),
        at(chest, [-0.005, dy + 0.012, 0.035]),
        0.007,
        0.007,
        M.metal,
      ),
    ]);
  if (wears.has("studs"))
    push(
      0,
      [1, -1].flatMap((s) =>
        [0, 1, 2].map((i) =>
          ell(
            chest,
            [s * (k.shoulder - 0.03 + i * 0.024), -0.02, 0.18 - i * 0.012],
            [0.01, 0.01, 0.02],
            M.metal,
          ),
        ),
      ),
    );
  if (wears.has("bag") || wears.has("medbag") || wears.has("camera")) {
    const made = wears.has("medbag") ? M.trim : M.leather;
    const strap = (a: V, c: V) => limb(at(chest, a), at(chest, c), 0.012, 0.012, M.leather);
    push(0, [
      strap([0.09, 0.02, 0.165], [0.0, dy + 0.014, 0.0]),
      strap([0.0, dy + 0.014, 0.0], [-0.15, dy * 0.6, -0.24]),
      strap([0.09, -0.02, 0.165], [0.0, -dy - 0.014, 0.0]),
      strap([0.0, -dy - 0.014, 0.0], [-0.15, -dy * 0.6, -0.24]),
    ]);
    if (wears.has("camera"))
      push(0, [
        box(chest, [0, dy + 0.045, -0.08], [0.052, 0.03, 0.036], 0.01, M.dark),
        limb(
          at(chest, [0, dy + 0.06, -0.08]),
          at(chest, [0, dy + 0.11, -0.08]),
          0.028,
          0.03,
          M.metal,
        ),
        ell(chest, [0, dy + 0.13, -0.08], [0.022, 0.012, 0.022], M.glow),
      ]);
    else
      push(0.008, [
        box(pelvis, [-0.205, -0.02, -0.02], [0.045, 0.105, 0.08], 0.022, made),
        box(pelvis, [-0.23, -0.02, 0.012], [0.026, 0.1, 0.042], 0.012, M.leather),
      ]);
  }
  if (wears.has("medbag"))
    push(0, [
      box(pelvis, [-0.252, -0.02, -0.045], [0.008, 0.026, 0.008], 0.002, M.white),
      box(pelvis, [-0.252, -0.02, -0.045], [0.008, 0.008, 0.026], 0.002, M.white),
    ]);
  if (wears.has("backpack"))
    push(0.014, [
      box(chest, [0, -dy - 0.075, -0.04], [0.125, 0.07, 0.17], 0.04, M.leather, { fold: 0.004 }),
      box(chest, [0, -dy - 0.13, -0.09], [0.085, 0.035, 0.08], 0.024, M.leather),
      limb(
        at(chest, [0.13, -dy - 0.06, 0.145]),
        at(chest, [-0.13, -dy - 0.06, 0.145]),
        0.05,
        0.05,
        M.trim,
        { fold: 0.004 },
      ),
    ]);
  if (wears.has("cables"))
    push(
      0.004,
      [1, -1].map((s) =>
        limb(
          at(head, [s * 0.06, -0.09, -0.01]),
          at(chest, [s * 0.05, -dy - 0.02, 0.04]),
          0.012,
          0.012,
          M.glow,
        ),
      ),
    );
  if (wears.has("holster"))
    push(0, [
      box(pelvis, [0.17, 0.0, -0.05], [0.022, 0.045, 0.085], 0.014, M.leather),
      box(pelvis, [0.176, -0.012, 0.045], [0.013, 0.02, 0.035], 0.008, M.dark),
    ]);
  if (wears.has("cape"))
    push(0.02, [
      drape(chest, lying ? -0.5 : -0.85, 0.15, [0.31, 0.22], [0.15, 0.1], M.trim, {
        thick: 0.014,
        slit: 0.2,
        sway: [sway[0], sway[1] * 1.2],
        fold: 0.008,
        pleat: 0.014,
      }),
    ]);
  return out;
}

export function headOn(spec: Head, pose: Pose): Group[] {
  const k = skeleton(pose, {});
  const { chest, head } = k;
  const woman = !!spec.woman;
  const sway = pose.sway ?? ([0, 0] as const);
  const deep = 0.12;
  const out: Group[] = [];
  const push = (blend: number, shapes: (Shape | false | null | undefined)[]) => {
    const g = group(blend, shapes);
    if (g.shapes.length) out.push(g);
  };
  const inHead = inFrame(head, (x, y, z) => {
    const ax = Math.abs(x);
    if (y > 0.045) {
      if (ax > 0.017 && ax < 0.049 && z > -0.012 && z < 0.009)
        return ax < 0.041 && ax > 0.026 ? M.dark : M.white;
      if (ax > 0.012 && ax < 0.055 && z > 0.02 && z < 0.032) return M.hair;
      if (ax < 0.026 && z > -0.075 && z < -0.066) return M.lip;
    }
    if (woman && y > 0.045 && ax < 0.02 && z > -0.08 && z < -0.062) return M.lip;
    const { beard } = spec;
    if (beard === "full" && z < -0.035 && y > -0.02 && !(ax < 0.02 && z > -0.076 && z < -0.066))
      return M.hair;
    if (beard === "goatee" && z < -0.05 && y > 0.05 && ax < 0.036 && !(ax < 0.02 && z > -0.076))
      return M.hair;
    if (
      (beard === "moustache" || beard === "goatee") &&
      y > 0.05 &&
      ax < 0.036 &&
      z > -0.064 &&
      z < -0.05
    )
      return M.hair;
    if (beard === "stubble" && z < -0.045 && y > -0.01) return M.extra;
    if (
      spec.hair === "buzz" ||
      spec.hair === "fade" ||
      spec.hair === "mohawk" ||
      spec.hair === "undercut" ||
      spec.hair === "thinning"
    ) {
      const line = y > 0.03 ? 0.062 : y > -0.02 ? 0.02 + (y + 0.02) * 0.8 : -0.03;
      if (z > line && !(spec.hair === "thinning" && z > 0.045 && y > -0.06)) return M.hair;
    }
    return M.skin;
  });
  push(0.02, [
    limb(at(head, [0, -0.015, -0.1]), at(head, [0, -0.012, -0.05]), 0.047, 0.047, M.skin),
    ell(head, [0, -0.006, 0.02], [0.083, 0.1, 0.1], inHead),
    ell(head, [0, 0.026, -0.05], [woman ? 0.058 : 0.066, 0.072, 0.062], inHead),
    ell(head, [0, 0.062, -0.082], [0.032, 0.03, 0.024], inHead),
    ell(head, [0.084, -0.008, -0.008], [0.012, 0.022, 0.03], M.skin),
    ell(head, [-0.084, -0.008, -0.008], [0.012, 0.022, 0.03], M.skin),
    spec.beard === "full" &&
      ell(head, [0, 0.045, -0.092], [0.058, 0.056, 0.05], inHead, { fold: 0.004 }),
  ]);
  push(0.008, [
    limb(at(head, [0, 0.092, 0.01]), at(head, [0, 0.112, -0.028]), 0.011, 0.015, M.skin),
    ell(head, [0, 0.09, 0.022], [0.052, 0.012, 0.012], inHead),
  ]);
  const under = spec.hat && spec.hat !== "visor";
  const face = (z = 0.055, y = 0.05): Shape => ({
    ...box(head, [0, y + 0.1, z - 0.13], [0.1, 0.1, 0.13], 0.03, 0),
    cut: true,
  });
  const H = M.hair;
  switch (spec.hair) {
    case "short":
    case "swept":
    case "messy": {
      const messy = spec.hair === "messy";
      if (!under)
        push(messy ? 0.018 : 0.02, [
          ell(head, [0, -0.012, 0.034], [0.096, 0.11, 0.1], H, { fold: messy ? 0.011 : 0.005 }),
          spec.hair === "swept" &&
            limb(at(head, [0.05, 0.065, 0.1]), at(head, [-0.045, 0.02, 0.135]), 0.035, 0.04, H, {
              fold: 0.005,
            }),
          messy &&
            limb(at(head, [0.03, 0.08, 0.1]), at(head, [-0.02, 0.105, 0.075]), 0.032, 0.016, H, {
              fold: 0.008,
            }),
          messy &&
            limb(at(head, [-0.03, 0.05, 0.125]), at(head, [-0.07, 0.07, 0.1]), 0.03, 0.014, H, {
              fold: 0.008,
            }),
          face(0.058, 0.035),
          { ...box(head, [0, 0.03, -0.07], [0.12, 0.05, 0.08], 0.03, 0), cut: true },
        ]);
      else push(0.01, [ell(head, [0, -0.03, 0.0], [0.092, 0.088, 0.06], H)]);
      break;
    }
    case "fade":
      if (!under)
        push(0.015, [ell(head, [0, 0.0, 0.082], [0.074, 0.092, 0.05], H, { fold: 0.005 })]);
      break;
    case "undercut":
      if (!under)
        push(0.02, [
          ell(head, [0, -0.005, 0.088], [0.07, 0.1, 0.05], H, { fold: 0.006 }),
          limb(at(head, [0.03, 0.05, 0.115]), at(head, [0.085, 0.045, 0.035]), 0.036, 0.018, H, {
            fold: 0.006,
          }),
          limb(at(head, [0.03, -0.03, 0.115]), at(head, [0.095, -0.02, -0.01]), 0.04, 0.022, H, {
            fold: 0.006,
          }),
        ]);
      break;
    case "mohawk":
      // One blade of hair from the brow to the nape, with a torn edge.
      push(0.02, [
        ell(head, [0, -0.012, 0.075], [0.017, 0.1, 0.085], H, { fold: 0.004 }),
        ell(head, [0, -0.085, 0.0], [0.016, 0.05, 0.085], H, { fold: 0.004 }),
        ...Array.from({ length: 9 }, (_, i) => {
          const way = 1.02 - i * 0.29;
          const far = [0.158, 0.19, 0.186, 0.205, 0.19, 0.198, 0.176, 0.172, 0.145][i]!;
          return limb(
            at(head, [0, Math.sin(way) * 0.075 - 0.012, Math.cos(way) * 0.075 + 0.01]),
            at(head, [0, Math.sin(way - 0.16) * far - 0.012, Math.cos(way - 0.16) * far + 0.01]),
            0.024,
            0.006,
            H,
          );
        }),
      ]);
      break;
    case "bob":
      push(0.02, [
        ell(head, [0, -0.012, 0.03], [0.1, 0.112, 0.104], H, { fold: 0.003 }),
        limb(at(head, [0.082, -0.015, 0.02]), at(head, [0.078, 0.02, -0.105]), 0.036, 0.026, H, {
          fold: 0.003,
        }),
        limb(at(head, [-0.082, -0.015, 0.02]), at(head, [-0.078, 0.02, -0.105]), 0.036, 0.026, H, {
          fold: 0.003,
        }),
        ell(head, [0, -0.06, -0.04], [0.095, 0.06, 0.085], H, { fold: 0.003 }),
        limb(at(head, [0.06, 0.075, 0.075]), at(head, [-0.055, 0.08, 0.07]), 0.026, 0.026, H),
        face(0.05, 0.03),
      ]);
      break;
    case "long":
    case "braid":
      push(0.022, [
        !under && ell(head, [0, -0.012, 0.032], [0.098, 0.112, 0.104], H, { fold: 0.005 }),
        under && ell(head, [0, -0.03, 0.0], [0.092, 0.088, 0.07], H),
        limb(at(head, [0.07, -0.04, 0.0]), at(chest, [0.085, -0.04, 0.09]), 0.042, 0.03, H, {
          fold: 0.007,
        }),
        limb(at(head, [-0.07, -0.04, 0.0]), at(chest, [-0.085, -0.04, 0.09]), 0.042, 0.03, H, {
          fold: 0.007,
        }),
        spec.hair === "long" &&
          limb(at(head, [0, -0.085, 0.0]), at(chest, [0, -deep - 0.03, 0.02]), 0.062, 0.045, H, {
            fold: 0.008,
          }),
        spec.hair === "long" &&
          limb(at(head, [0.075, 0.02, 0.05]), at(head, [0.085, 0.045, -0.09]), 0.03, 0.024, H, {
            fold: 0.006,
          }),
        spec.hair === "long" &&
          limb(at(head, [-0.075, 0.02, 0.05]), at(head, [-0.085, 0.045, -0.09]), 0.03, 0.024, H, {
            fold: 0.006,
          }),
        face(0.056, 0.035),
      ]);
      if (spec.hair === "braid")
        push(
          0.006,
          [0, 1, 2, 3, 4].map((i) =>
            ell(
              along(at(chest, [0.035 * Math.sin(i), -deep - 0.045, 0.13 - i * 0.05]), chest.z),
              [0, 0, 0],
              [0.03 - i * 0.003, 0.034, 0.028],
              H,
            ),
          ),
        );
      break;
    case "ponytail":
      push(0.02, [
        !under && ell(head, [0, -0.014, 0.03], [0.092, 0.106, 0.098], H, { fold: 0.003 }),
        under && ell(head, [0, -0.04, 0.0], [0.088, 0.08, 0.06], H),
        limb(
          at(head, [0, -0.1, 0.06]),
          at(head, [0, -0.17 + sway[1] * 0.2, 0.03]),
          0.03,
          0.036,
          H,
          { fold: 0.005 },
        ),
        limb(
          at(head, [0, -0.17 + sway[1] * 0.2, 0.03]),
          at(head, [0, -0.16 + sway[1] * 0.4, -0.13 - sway[1] * 0.3]),
          0.036,
          0.016,
          H,
          { fold: 0.007 },
        ),
        face(0.066, 0.045),
      ]);
      break;
    case "bun":
      push(0.016, [
        !under && ell(head, [0, -0.014, 0.03], [0.092, 0.106, 0.098], H, { fold: 0.003 }),
        under && ell(head, [0, -0.04, 0.0], [0.088, 0.08, 0.06], H),
        ell(head, [0, -0.11, 0.085], [0.045, 0.045, 0.042], H, { fold: 0.005 }),
        face(0.066, 0.045),
      ]);
      break;
    case "afro":
      push(0.02, [
        ell(head, [0, -0.025, 0.055], under ? [0.105, 0.1, 0.07] : [0.135, 0.14, 0.125], H, {
          fold: 0.012,
        }),
        face(0.05, 0.03),
      ]);
      break;
    case "locs": {
      const strands = Array.from({ length: 11 }, (_, i) => {
        const a = ((i - 5) / 5) * 2.35 - Math.PI / 2;
        const [x, y] = [Math.cos(a), Math.sin(a)];
        return limb(
          at(head, [x * 0.07, y * 0.08, 0.075]),
          at(head, [x * 0.105, y * 0.115, -0.1 - (i % 3) * 0.025]),
          0.021,
          0.014,
          H,
          { fold: 0.004 },
        );
      });
      push(0.008, [
        !under && ell(head, [0, -0.014, 0.036], [0.094, 0.108, 0.1], H, { fold: 0.006 }),
        ...strands,
        face(0.058, 0.035),
      ]);
      break;
    }
  }
  const cap = (made: number, puff = 0) => [
    ell(head, [0, -0.008, 0.05], [0.103 + puff, 0.116 + puff, 0.09 + puff], made),
    { ...box(head, [0, 0, -0.07], [0.2, 0.2, 0.105], 0.004, 0), cut: true } as Shape,
  ];
  switch (spec.hat) {
    case "cap":
      push(0.006, cap(M.extra));
      push(0.006, [ell(head, [0, 0.125, 0.045], [0.076, 0.078, 0.012], M.extra)]);
      push(0, [box(head, [0, 0.108, 0.08], [0.02, 0.012, 0.014], 0.004, M.trim)]);
      push(0, [
        limb(
          at(head, [0.062, 0.178, 0.045]),
          at(head, [-0.062, 0.178, 0.045]),
          0.007,
          0.007,
          M.glow,
        ),
      ]);
      break;
    case "peaked":
      push(0.008, [...cap(M.extra), ell(head, [0, 0.0, 0.125], [0.135, 0.14, 0.03], M.extra)]);
      push(0, [
        ell(head, [0, 0.118, 0.045], [0.076, 0.06, 0.012], M.dark),
        box(head, [0, 0.125, 0.105], [0.018, 0.008, 0.018], 0.004, M.metal),
      ]);
      break;
    case "beanie":
      push(0.012, [
        ...cap(M.extra, 0.004),
        drape(head, 0.034, 0.066, [0.106, 0.12], [0.105, 0.118], M.extra, { round: 0.008 }),
      ]);
      break;
    case "hardhat":
    case "firehat":
      push(0.006, [
        ...cap(M.extra, 0.014),
        limb(at(head, [0, 0.09, 0.1]), at(head, [0, -0.1, 0.1]), 0.045, 0.045, M.extra),
      ]);
      push(0, [
        ell(
          head,
          [0, spec.hat === "firehat" ? -0.03 : 0.045, 0.036],
          spec.hat === "firehat" ? [0.135, 0.19, 0.012] : [0.122, 0.15, 0.011],
          M.extra,
        ),
        box(head, [0, 0.13, 0.09], [0.026, 0.012, 0.022], 0.004, M.metal),
        ell(head, [0, 0.142, 0.09], [0.019, 0.01, 0.017], M.glow),
      ]);
      // A sheet of light in front of the eyes, with what the sensors make of the smoke.
      if (spec.hat === "firehat")
        push(0, [
          drape(
            head,
            -0.035,
            0.022,
            [0.094, 0.116],
            [0.1, 0.124],
            inFrame(head, (_x, y) => (y > 0.045 ? M.glow : M.dark)),
            { round: 0.004 },
          ),
        ]);
      break;
    case "brim":
      push(0.01, [
        ell(head, [0, -0.005, 0.085], [0.092, 0.108, 0.075], M.extra),
        { ...box(head, [0, 0, -0.06], [0.2, 0.2, 0.105], 0.004, 0), cut: true },
      ]);
      push(0, [
        ell(head, [0, 0, 0.05], [0.146, 0.158, 0.012], M.extra),
        drape(head, 0.055, 0.078, [0.099, 0.114], [0.097, 0.112], M.glow),
      ]);
      break;
    case "bandana":
      push(0.008, [
        ...cap(M.extra, -0.004),
        limb(at(head, [0.02, -0.11, 0.04]), at(head, [0.05, -0.16, -0.03]), 0.016, 0.01, M.extra),
        limb(at(head, [-0.01, -0.11, 0.04]), at(head, [-0.02, -0.17, -0.02]), 0.016, 0.01, M.extra),
      ]);
      break;
    case "chef":
      push(0.01, [
        drape(head, 0.045, 0.1, [0.1, 0.112], [0.098, 0.11], M.white),
        ell(head, [0, -0.01, 0.13], [0.115, 0.12, 0.05], M.white, { fold: 0.006 }),
      ]);
      break;
    case "hood":
      push(0.02, [
        ell(head, [0, -0.022, 0.03], [0.118, 0.13, 0.124], M.top, { fold: 0.004 }),
        limb(at(head, [0, -0.09, 0.04]), at(chest, [0, -0.08, 0.13]), 0.075, 0.08, M.top, {
          fold: 0.004,
        }),
        limb(at(head, [0.075, 0, -0.06]), at(chest, [0.07, 0.03, 0.15]), 0.04, 0.045, M.top),
        limb(at(head, [-0.075, 0, -0.06]), at(chest, [-0.07, 0.03, 0.15]), 0.04, 0.045, M.top),
        { ...ell(head, [0, 0.1, -0.02], [0.077, 0.11, 0.098], 0), cut: true },
      ]);
      break;
    case "helmet":
      push(0.01, [
        ell(head, [0, -0.008, 0.028], [0.112, 0.126, 0.118], M.extra),
        box(head, [0, 0.03, -0.075], [0.074, 0.075, 0.04], 0.03, M.extra),
        { ...box(head, [0, 0.13, 0.0], [0.082, 0.05, 0.034], 0.012, 0), cut: true },
      ]);
      push(0, [
        ell(head, [0, 0.022, 0.0], [0.098, 0.1, 0.04], M.dark),
        box(head, [0, 0.118, 0.002], [0.066, 0.01, 0.007], 0.003, M.glow),
        limb(at(head, [0, 0.08, 0.128]), at(head, [0, -0.1, 0.118]), 0.014, 0.014, M.trim),
        ell(head, [0.112, -0.005, -0.012], [0.016, 0.034, 0.034], M.metal),
        ell(head, [-0.112, -0.005, -0.012], [0.016, 0.034, 0.034], M.metal),
      ]);
      break;
    case "scrubcap":
      push(0.01, cap(M.extra, 0.006));
      break;
    case "headscarf":
      push(0.02, [
        ell(head, [0, -0.012, 0.025], [0.106, 0.12, 0.112], M.extra, { fold: 0.004 }),
        limb(at(head, [0, -0.03, -0.09]), at(chest, [0, 0.0, 0.17]), 0.084, 0.1, M.extra, {
          fold: 0.006,
        }),
        limb(
          at(chest, [0.05, 0.06, 0.15]),
          at(chest, [0.02, deep + 0.03, 0.06]),
          0.05,
          0.03,
          M.extra,
          {
            fold: 0.006,
          },
        ),
        { ...ell(head, [0, 0.1, -0.02], [0.066, 0.09, 0.084], 0), cut: true },
      ]);
      break;
    case "visor":
      push(0, [
        drape(
          head,
          -0.022,
          0.026,
          [0.095, 0.112],
          [0.096, 0.112],
          inFrame(head, (_x, y) => (y > 0.0 ? M.glow : M.dark)),
          { round: 0.006 },
        ),
        ell(head, [0.1, -0.02, 0.0], [0.014, 0.03, 0.03], M.metal),
        ell(head, [-0.1, -0.02, 0.0], [0.014, 0.03, 0.03], M.metal),
      ]);
      break;
  }
  switch (spec.face) {
    case "shades":
    case "glasses":
      push(
        0,
        [1, -1].map((s) =>
          ell(
            head,
            [s * 0.034, 0.1, 0.0],
            [0.03, 0.013, 0.02],
            spec.face === "shades" ? M.dark : M.metal,
          ),
        ),
      );
      if (spec.face === "glasses")
        push(
          0,
          [1, -1].map((s) => ell(head, [s * 0.034, 0.108, 0.0], [0.023, 0.01, 0.014], M.dark)),
        );
      push(0, [box(head, [0, 0.055, 0.004], [0.088, 0.05, 0.003], 0.002, M.dark)]);
      break;
    case "goggles":
      push(0.004, [drape(head, 0.064, 0.09, [0.107, 0.12], [0.1, 0.113], M.leather)]);
      push(
        0,
        [1, -1].map((s) => ell(head, [s * 0.04, 0.112, 0.082], [0.034, 0.024, 0.026], M.metal)),
      );
      push(
        0,
        [1, -1].map((s) => ell(head, [s * 0.04, 0.124, 0.084], [0.024, 0.018, 0.018], M.glow)),
      );
      break;
    case "patch":
      push(0, [
        ell(head, [0.036, 0.096, 0.0], [0.028, 0.016, 0.022], M.dark),
        limb(at(head, [0.05, 0.085, 0.01]), at(head, [-0.06, 0.07, 0.07]), 0.006, 0.006, M.dark),
      ]);
      break;
    case "optics":
      push(0, [
        box(head, [0, 0.085, 0.002], [0.074, 0.026, 0.022], 0.01, M.metal),
        ell(head, [0.034, 0.112, 0.002], [0.014, 0.01, 0.012], M.glow),
        ell(head, [-0.034, 0.112, 0.002], [0.014, 0.01, 0.012], M.glow),
      ]);
      break;
    case "mask":
      push(0.008, [
        ell(head, [0, 0.05, -0.052], [0.064, 0.062, 0.042], M.white),
        box(head, [0, 0.0, -0.035], [0.09, 0.05, 0.004], 0.003, M.white),
      ]);
      break;
    case "respirator":
      push(0.008, [ell(head, [0, 0.062, -0.052], [0.056, 0.056, 0.044], M.dark)]);
      push(
        0,
        [1, -1].map((s) =>
          limb(
            at(head, [s * 0.045, 0.09, -0.062]),
            at(head, [s * 0.066, 0.11, -0.07]),
            0.024,
            0.024,
            M.metal,
          ),
        ),
      );
      break;
  }

  switch (spec.chrome) {
    case "temple":
      push(0, [
        box(head, [0.079, 0.018, 0.018], [0.014, 0.046, 0.024], 0.008, M.metal),
        box(head, [0.09, 0.022, 0.018], [0.005, 0.03, 0.006], 0.002, M.glow),
        box(head, [-0.079, 0.018, 0.018], [0.014, 0.046, 0.024], 0.008, M.metal),
        box(head, [-0.09, 0.022, 0.018], [0.005, 0.03, 0.006], 0.002, M.glow),
      ]);
      break;
    case "jaw":
      push(0.004, [
        ell(head, [0, 0.03, -0.068], [0.071, 0.077, 0.05], M.metal),
        { ...box(head, [0, 0.1, 0.02], [0.12, 0.2, 0.062], 0.004, 0), cut: true },
      ]);
      push(0, [
        limb(
          at(head, [0.06, 0.075, -0.052]),
          at(head, [-0.06, 0.075, -0.052]),
          0.006,
          0.006,
          M.glow,
        ),
      ]);
      break;
    case "eyes":
      push(
        0,
        [1, -1].map((s) => ell(head, [s * 0.034, 0.096, -0.001], [0.018, 0.012, 0.011], M.glow)),
      );
      break;
    case "seams":
      push(0, [
        ...[1, -1].flatMap((s) => [
          limb(
            at(head, [s * 0.05, 0.086, -0.015]),
            at(head, [s * 0.062, 0.06, -0.07]),
            0.0055,
            0.0055,
            M.glow,
          ),
          limb(
            at(head, [s * 0.066, 0.066, -0.01]),
            at(head, [s * 0.074, 0.035, -0.055]),
            0.0055,
            0.0055,
            M.metal,
          ),
        ]),
      ]);
      break;
    case "antenna":
      push(0, [
        ell(head, [0.09, -0.008, 0.0], [0.02, 0.036, 0.036], M.metal),
        ell(head, [0.106, -0.008, 0.0], [0.008, 0.016, 0.016], M.glow),
        limb(
          at(head, [0.096, -0.025, 0.02]),
          at(head, [0.098, -0.07, 0.17]),
          0.007,
          0.004,
          M.metal,
        ),
        ell(head, [0.098, -0.07, 0.172], [0.009, 0.009, 0.009], M.glow),
      ]);
      break;
  }
  return out;
}

/** The least of a person there is, to stand behind or in front of what is drawn apart. */
export const slightBody = (pose: Pose, woman = false): Group[] =>
  body({ top: "tee", sleeve: "none", legs: "slim", build: 0.86, woman }, pose);
export const slightHead = (pose: Pose): Group[] => headOn({ hair: "buzz" }, pose);

export const WEAPONS = [
  "pistol",
  "heavyPistol",
  "smg",
  "shotgun",
  "rifle",
  "launcher",
  "knife",
  "sword",
  "club",
  "bow",
] as const;
export type WeaponKind = (typeof WEAPONS)[number];
/** What only the moving figures are ever given, so there is no sheet of it. */
/** What there is to hold, and what else there is to carry. */
export type HeldKind = Held | "shield" | "tank";

function grip(pose: Pose): Frame {
  const { elbow, wrist } = skeleton(pose, {}).arms.r;
  const aim = unit(pose.aim ?? [0, 1, 0]);
  return along(
    add(wrist, mul(unit(sub(wrist, elbow)), 0.045)),
    aim,
    Math.abs(aim[2]) > 0.9 ? cross(aim, [1, 0, 0]) : [0, 0, 1],
  );
}
/** The end of it that matters. */
export function muzzle(kind: WeaponKind, pose: Pose): V {
  const reach = {
    pistol: 0.17,
    heavyPistol: 0.22,
    smg: 0.3,
    shotgun: 0.63,
    rifle: 0.67,
    launcher: 0.68,
    knife: 0.25,
    sword: 0.74,
    club: 0.56,
    bow: 0.62,
  }[kind];
  return at(grip(pose), [0, reach, 0.045]);
}

/** Where a shield is, for an arm in this pose: upright in front of them, once that arm is where
 * they hold it to wait. */
function carried(pose: Pose): Frame {
  const spec = { build: 1.2 };
  const waits = bonesOf(skeleton(poseOf(stance("ready", "shield", "heavyPistol")), spec)).foreL;
  const now = bonesOf(skeleton(pose, spec)).foreL;
  const [x, y, z] = SHIELD_AT;
  const from = sub([x, y, z], waits.o);
  const turn = (v: V): V => {
    const [a, b, c] = [dot(v, waits.x), dot(v, waits.y), dot(v, waits.z)];
    return add(mul(now.x, a), add(mul(now.y, b), mul(now.z, c)));
  };
  return { o: add(now.o, turn(from)), x: turn([1, 0, 0]), y: turn([0, 1, 0]), z: turn([0, 0, 1]) };
}
/** What is in the right hand, with the hand round it. */
export function weapon(kind: HeldKind | "scabbard" | "knifesheath", pose: Pose): Group[] {
  const g = grip(pose);
  const b = (c: V, h: V, m: number, r = 0.005) => box(g, c, h, r, m);
  const tube = (y0: number, y1: number, z: number, r: number, m: number) =>
    limb(at(g, [0, y0, z]), at(g, [0, y1, z]), r, r, m);
  switch (kind) {
    case "pistol":
      return [
        group(0, [
          b([0, 0.055, 0.042], [0.015, 0.105, 0.02], M.metal),
          b([0, -0.012, -0.012], [0.014, 0.024, 0.045], M.dark),
          b([0, 0.03, 0.018], [0.013, 0.07, 0.009], M.dark),
        ]),
      ];
    case "heavyPistol":
      return [
        group(0, [
          b([0, 0.075, 0.05], [0.021, 0.14, 0.028], M.metal, 0.008),
          b([0, -0.012, -0.012], [0.017, 0.028, 0.05], M.dark),
          b([0, 0.05, 0.016], [0.018, 0.1, 0.012], M.dark),
          b([0, 0.0, 0.082], [0.008, 0.05, 0.008], M.trim),
        ]),
      ];
    case "smg":
      return [
        group(0, [
          b([0, 0.075, 0.045], [0.024, 0.15, 0.034], M.dark, 0.008),
          tube(0.2, 0.29, 0.05, 0.012, M.metal),
          b([0, -0.012, -0.02], [0.016, 0.025, 0.055], M.dark),
          b([0, 0.09, -0.05], [0.013, 0.022, 0.075], M.metal),
          b([0, 0.06, 0.086], [0.008, 0.07, 0.007], M.trim),
          b([0, -0.13, 0.045], [0.01, 0.06, 0.02], M.metal),
        ]),
      ];
    case "shotgun":
      return [
        group(0, [
          tube(0.06, 0.62, 0.055, 0.016, M.metal),
          tube(0.06, 0.54, 0.024, 0.014, M.dark),
          b([0, 0.02, 0.035], [0.022, 0.11, 0.032], M.metal, 0.008),
          limb(at(g, [0, 0.27, 0.022]), at(g, [0, 0.4, 0.022]), 0.027, 0.027, M.leather),
          limb(at(g, [0, -0.05, 0.02]), at(g, [0, -0.27, -0.03]), 0.022, 0.036, M.leather),
        ]),
      ];
    case "rifle":
      return [
        group(0, [
          b([0, 0.05, 0.045], [0.024, 0.17, 0.036], M.dark, 0.008),
          b([0, 0.32, 0.046], [0.022, 0.12, 0.026], M.metal, 0.008),
          tube(0.42, 0.62, 0.05, 0.011, M.metal),
          tube(0.6, 0.66, 0.05, 0.017, M.dark),
          b([0, 0.09, -0.035], [0.014, 0.03, 0.075], M.metal),
          b([0, 0.05, 0.1], [0.014, 0.075, 0.018], M.dark, 0.006),
          b([0, 0.125, 0.1], [0.009, 0.006, 0.01], M.glow),
          b([0, -0.22, 0.03], [0.018, 0.1, 0.042], M.dark, 0.012),
          b([0, 0.2, 0.082], [0.009, 0.1, 0.006], M.trim),
        ]),
      ];
    case "sniper":
      return [
        group(0, [
          b([0, 0.04, 0.045], [0.026, 0.19, 0.038], M.dark, 0.01),
          b([0, 0.36, 0.046], [0.03, 0.15, 0.024], M.metal, 0.008),
          b([0, 0.36, 0.074], [0.014, 0.17, 0.008], M.dark),
          tube(0.48, 1.02, 0.05, 0.0125, M.metal),
          b([0, 1.05, 0.05], [0.026, 0.055, 0.02], M.dark, 0.006),
          b([0, 0.13, -0.03], [0.016, 0.04, 0.05], M.metal),
          // Glass as long as a forearm.
          tube(-0.06, 0.2, 0.118, 0.026, M.dark),
          tube(0.16, 0.25, 0.118, 0.036, M.dark),
          ell(g, [0, 0.262, 0.118], [0.03, 0.01, 0.03], M.glow),
          b([0, 0.06, 0.088], [0.01, 0.05, 0.014], M.metal),
          // A stock with a hole through it.
          b([0, -0.24, 0.058], [0.015, 0.13, 0.014], M.dark),
          b([0, -0.22, -0.012], [0.012, 0.11, 0.011], M.dark),
          b([0, -0.36, 0.024], [0.02, 0.018, 0.056], M.leather, 0.01),
          b([0, 0.2, 0.082], [0.012, 0.09, 0.006], M.trim),
          limb(at(g, [0.02, 0.5, 0.03]), at(g, [0.026, 0.27, -0.004]), 0.008, 0.007, M.metal),
          limb(at(g, [-0.02, 0.5, 0.03]), at(g, [-0.026, 0.27, -0.004]), 0.008, 0.007, M.metal),
        ]),
      ];
    case "gatling": {
      // Carried low, by a handle at the back and one out to the side of it.
      const z = GATLING_AXIS;
      const barrels = Array.from({ length: 6 }, (_, i) => {
        const a = (i / 6) * Math.PI * 2;
        const [x, up] = [Math.cos(a) * 0.043, z + Math.sin(a) * 0.043];
        return limb(at(g, [x, 0.3, up]), at(g, [x, 0.93, up]), 0.0145, 0.0145, M.metal);
      });
      const round = (y0: number, y1: number, r: number, m: number) => tube(y0, y1, z, r, m);
      return [
        group(0, barrels),
        group(0, [round(0.49, 0.51, 0.065, M.dark), round(0.76, 0.78, 0.064, M.dark)]),
        // Recessed collars leave all six muzzle tips proud of the shroud.
        group(0, [round(0.34, 0.35, 0.07, M.glow)]),
        group(0, [round(0.355, 0.407, 0.077, M.dark)]),
        group(
          0,
          [-1, 1].flatMap((s) =>
            [0, 1, 2].map((i) =>
              b([0.074 * s, 0.39 + i * 0.052, z], [0.014, 0.014, 0.034], M.top, 0.006),
            ),
          ),
        ),
        group(0.008, [
          b([0, 0.12, z], [0.075, 0.18, 0.08], M.top, 0.03),
          b([0, -0.1, z], [0.055, 0.07, 0.06], M.dark, 0.02),
        ]),
        group(0, [b([0.078, 0.12, z], [0.006, 0.13, 0.02], M.trim, 0.004)]),
        group(0, [b([-0.078, 0.12, z], [0.006, 0.13, 0.02], M.trim, 0.004)]),
        // What it eats, hung off the side it is fed from.
        group(0.006, [
          b([0.02, 0.08, z - 0.17], [0.085, 0.125, 0.095], M.extra, 0.02),
          limb(at(g, [-0.05, 0.1, z - 0.1]), at(g, [-0.05, 0.1, z - 0.02]), 0.04, 0.04, M.dark),
        ]),
        group(0, [b([0.02, 0.08, z - 0.12], [0.088, 0.128, 0.012], M.trim, 0.004)]),
        // The handles.
        group(0, [
          limb(at(g, [0, -0.02, 0.0]), at(g, [0, 0.03, 0.0]), 0.02, 0.02, M.dark),
          b([0, 0.0, -0.02], [0.016, 0.06, 0.014], M.dark, 0.006),
          b([0, 0.34, -0.006], [0.018, 0.055, 0.016], M.leather, 0.008),
          limb(at(g, [0, 0.29, -0.004]), at(g, [0, 0.29, z]), 0.013, 0.013, M.metal),
          limb(at(g, [0, 0.39, -0.004]), at(g, [0, 0.39, z]), 0.013, 0.013, M.metal),
        ]),
      ];
    }
    case "flame": {
      // Carried low, as the big guns are: a bottle under it, and a nozzle in a basket at the
      // far end with a light burning in it.
      const z = -0.07;
      const ring = (y: number, r: number, m: number) => tube(y - 0.008, y + 0.008, z, r, m);
      const bars = Array.from({ length: 5 }, (_, i) => {
        const a = (i / 5) * Math.PI * 2 + 0.3;
        const [x, up] = [Math.cos(a) * 0.046, z + Math.sin(a) * 0.046];
        return limb(at(g, [x, 0.5, up]), at(g, [x, 0.78, up]), 0.0065, 0.0065, M.dark);
      });
      return [
        group(0.006, [
          b([0, 0.06, z], [0.036, 0.17, 0.042], M.dark, 0.014),
          b([0, 0.12, z + 0.05], [0.014, 0.16, 0.01], M.trim, 0.005),
        ]),
        group(0, [tube(0.2, 0.8, z, 0.017, M.metal), tube(0.78, 0.84, z, 0.026, M.dark)]),
        group(0, [...bars, ring(0.5, 0.05, M.metal), ring(0.64, 0.05, M.metal)]),
        group(0, [ring(0.78, 0.053, M.metal)]),
        group(0, [
          limb(at(g, [0, 0.72, z - 0.05]), at(g, [0, 0.85, z - 0.034]), 0.008, 0.011, M.glow),
        ]),
        // What burns.
        group(0, [tube(0.02, 0.36, z - 0.115, 0.066, M.extra)]),
        group(0, [
          tube(0.36, 0.4, z - 0.115, 0.03, M.metal),
          tube(0.1, 0.125, z - 0.115, 0.069, M.dark),
          tube(0.27, 0.295, z - 0.115, 0.069, M.dark),
          limb(at(g, [0, 0.4, z - 0.115]), at(g, [0.03, 0.47, z - 0.05]), 0.013, 0.013, M.dark),
          limb(at(g, [0.03, 0.47, z - 0.05]), at(g, [0, 0.5, z]), 0.013, 0.013, M.dark),
        ]),
        group(0, [
          limb(at(g, [0, -0.1, z]), at(g, [0.09, -0.2, z + 0.02]), 0.014, 0.014, M.dark),
          limb(at(g, [0.09, -0.2, z + 0.02]), at(g, [0.12, -0.32, z + 0.13]), 0.014, 0.013, M.dark),
        ]),
        group(0, [
          b([0, 0.0, -0.02], [0.016, 0.06, 0.014], M.dark, 0.006),
          b([0, 0.34, -0.006], [0.018, 0.05, 0.015], M.leather, 0.008),
          limb(at(g, [0, 0.34, -0.01]), at(g, [0, 0.34, z]), 0.013, 0.013, M.metal),
        ]),
      ];
    }
    case "rail": {
      // Two rails with the light between them, and coils the whole way up.
      const coils = [0.3, 0.42, 0.54, 0.66, 0.78].map((y) =>
        b([0, y, 0.045], [0.034, 0.014, 0.05], M.dark, 0.008),
      );
      return [
        group(0.006, [
          b([0, 0.06, 0.045], [0.034, 0.2, 0.05], M.extra, 0.016),
          b([0, -0.24, 0.02], [0.022, 0.12, 0.05], M.dark, 0.016),
          b([0, -0.08, 0.045], [0.026, 0.06, 0.034], M.dark, 0.012),
        ]),
        group(0, [b([0, 0.6, 0.082], [0.016, 0.4, 0.013], M.metal, 0.005)]),
        group(0, [b([0, 0.6, 0.01], [0.016, 0.4, 0.013], M.metal, 0.005)]),
        group(0, [b([0, 0.6, 0.046], [0.0075, 0.39, 0.0075], M.glow, 0.004)]),
        group(0, coils),
        group(0, [
          b([0.036, 0.06, 0.055], [0.004, 0.14, 0.008], M.glow, 0.002),
          b([-0.036, 0.06, 0.055], [0.004, 0.14, 0.008], M.glow, 0.002),
          b([0, 0.12, -0.035], [0.022, 0.05, 0.05], M.metal, 0.01),
          b([0, 0.06, 0.115], [0.016, 0.075, 0.02], M.dark, 0.008),
          b([0, 0.137, 0.118], [0.01, 0.006, 0.011], M.glow, 0.003),
          b([0, 0.02, -0.02], [0.013, 0.02, 0.045], M.dark, 0.006),
        ]),
      ];
    }
    case "zap":
      // A dish on a handle.
      return [
        group(0.004, [
          b([0, 0.05, 0.05], [0.028, 0.1, 0.034], M.extra, 0.014),
          b([0, -0.012, -0.012], [0.017, 0.028, 0.05], M.dark),
        ]),
        group(0, [
          limb(at(g, [0, 0.14, 0.05]), at(g, [0, 0.2, 0.05]), 0.016, 0.062, M.metal),
          limb(at(g, [0, 0.2, 0.05]), at(g, [0, 0.215, 0.05]), 0.066, 0.066, M.dark),
        ]),
        group(0, [ell(g, [0, 0.216, 0.05], [0.05, 0.008, 0.05], M.glow)]),
        group(0, [
          limb(at(g, [0, 0.21, 0.05]), at(g, [0, 0.285, 0.05]), 0.007, 0.005, M.metal),
          b([0, 0.03, 0.09], [0.012, 0.055, 0.008], M.trim, 0.004),
        ]),
      ];
    case "tank": {
      // Two of them on a frame, up behind the shoulders, and it says what is in them.
      const { chest } = bonesOf(skeleton(pose, {}));
      const back = (x: number, z0: number, z1: number, r: number, m: number, y = -0.235) =>
        limb(at(chest, [x, y, z0]), at(chest, [x, y, z1]), r, r, m);
      return [
        ...[1, -1].map((s) =>
          group(0, [
            back(s * 0.092, -0.2, 0.2, 0.079, M.extra),
            back(s * 0.092, 0.24, 0.3, 0.026, M.metal),
          ]),
        ),
        group(
          0,
          [1, -1].flatMap((s) => [
            back(s * 0.092, -0.13, -0.1, 0.084, M.dark),
            back(s * 0.092, 0.1, 0.13, 0.084, M.dark),
          ]),
        ),
        group(0, [
          box(chest, [0, -0.15, 0], [0.12, 0.016, 0.2], 0.01, M.dark),
          limb(
            at(chest, [0.092, -0.235, 0.3]),
            at(chest, [-0.092, -0.235, 0.3]),
            0.014,
            0.014,
            M.metal,
          ),
        ]),
        group(0, [back(0, -0.12, 0.13, 0.012, M.glow, -0.31)]),
        group(0, [
          limb(
            at(chest, [0.092, -0.235, 0.31]),
            at(chest, [0.2, -0.18, 0.2]),
            0.017,
            0.017,
            M.dark,
          ),
          limb(at(chest, [0.2, -0.18, 0.2]), at(chest, [0.225, -0.1, 0.02]), 0.017, 0.017, M.dark),
        ]),
      ];
    }
    case "shield": {
      // Cut the way it is carried, whichever way the arm happens to be now.
      const f = carried(pose);
      const s = (c: V, h: V, m: number, r = 0.01) => box(f, c, h, r, m);
      const wing = (side: number): Frame => turned(f, at(f, [side * 0.17, 0, 0]), -side * 24, 0);
      const [high, low] = [0.62, -0.62];
      return [
        group(0.012, [
          s([0, 0, 0], [0.18, 0.017, 0.62], M.top, 0.014),
          ...[1, -1].map((side) =>
            box(wing(side), [side * 0.085, 0, 0], [0.1, 0.016, 0.585], 0.014, M.top),
          ),
        ]),
        // Ribs, and a foot to plant it on.
        group(0, [
          s([0, 0.022, -0.3], [0.15, 0.012, 0.02], M.metal, 0.006),
          s([0, 0.022, 0.13], [0.15, 0.012, 0.02], M.metal, 0.006),
          s([0, 0.02, low + 0.03], [0.17, 0.02, 0.03], M.dark, 0.008),
          s([0, -0.035, 0], [0.03, 0.02, 0.2], M.dark, 0.01),
        ]),
        // A slot to look out of, and light all the way round the edge of it.
        group(0, [s([0, 0.02, 0.46], [0.125, 0.012, 0.055], M.dark, 0.008)]),
        group(0, [s([0, 0.031, 0.46], [0.105, 0.006, 0.02], M.glow, 0.004)]),
        ...[1, -1].map((side) =>
          group(0, [
            limb(
              at(wing(side), [side * 0.186, 0, high - 0.04]),
              at(wing(side), [side * 0.186, 0, low + 0.04]),
              0.017,
              0.017,
              M.glow,
            ),
            limb(
              at(wing(side), [side * 0.186, 0, high - 0.04]),
              at(f, [side * 0.16, 0, high]),
              0.017,
              0.017,
              M.glow,
            ),
          ]),
        ),
        group(0, [limb(at(f, [-0.16, 0, high]), at(f, [0.16, 0, high]), 0.017, 0.017, M.glow)]),
        // Whoever pays for it.
        group(0, [
          limb(at(f, [-0.1, 0.022, -0.16]), at(f, [0, 0.022, -0.05]), 0.02, 0.02, M.trim),
          limb(at(f, [0, 0.022, -0.05]), at(f, [0.1, 0.022, -0.16]), 0.02, 0.02, M.trim),
        ]),
      ];
    }
    case "claws": {
      // One out of each forearm, over the back of the hand, folded open.
      const { handR, handL } = bonesOf(skeleton(pose, {}));
      return [handR, handL].map((h) =>
        group(0, [
          box(h, [0, -0.13, 0.052], [0.021, 0.1, 0.016], 0.008, M.metal),
          ell(h, [0, -0.02, 0.066], [0.03, 0.034, 0.034], M.dark),
          box(h, [0, 0.1, 0.082], [0.0062, 0.13, 0.03], 0.004, M.white),
          box(h, [0, 0.3, 0.076], [0.0058, 0.12, 0.026], 0.004, M.white),
          limb(at(h, [0, 0.4, 0.072]), at(h, [0, 0.62, 0.03]), 0.017, 0.005, M.white),
          limb(at(h, [0, 0.02, 0.05]), at(h, [0, 0.42, 0.048]), 0.0075, 0.0075, M.glow),
          limb(at(h, [0, 0.42, 0.048]), at(h, [0, 0.6, 0.022]), 0.0075, 0.005, M.glow),
        ]),
      );
    }
    case "launcher":
      return [
        group(0, [
          tube(-0.35, 0.62, 0.08, 0.052, M.top),
          tube(0.55, 0.66, 0.08, 0.062, M.dark),
          tube(-0.4, -0.3, 0.08, 0.062, M.dark),
          b([0, 0, 0.0], [0.016, 0.026, 0.06], M.dark),
          b([-0.07, 0.1, 0.12], [0.02, 0.06, 0.03], M.dark),
          b([-0.07, 0.165, 0.12], [0.012, 0.005, 0.014], M.glow),
        ]),
      ];
    case "scabbard":
    case "knifesheath": {
      const long = kind === "scabbard";
      const end = long ? 0.81 : 0.34;
      return [
        group(0, [
          tube(long ? -0.15 : -0.06, 0.07, 0, 0.019, M.leather),
          b([0, 0.064, 0], [0.033, 0.014, long ? 0.051 : 0.037], M.metal),
          b([0, (0.08 + end) / 2, 0], [0.022, (end - 0.08) / 2, 0.034], M.dark),
          b([0, end, 0], [0.023, 0.024, 0.035], M.metal),
          ...[0.116, 0.15].map((y) => b([0, y, 0], [0.025, 0.009, 0.037], M.trim)),
          b([0, (end + 0.2) / 2, 0.034], [0.006, (end - 0.22) / 2, 0.002], M.glow),
        ]),
      ];
    }
    case "knife":
      return [
        group(0, [
          limb(at(g, [0, -0.06, 0]), at(g, [0, 0.05, 0]), 0.019, 0.017, M.leather),
          b([0, 0.055, 0], [0.014, 0.008, 0.034], M.dark, 0.003),
          box(g, [0, 0.18, 0.004], [0.008, 0.13, 0.025], 0.005, M.white),
          limb(at(g, [0, 0.07, -0.022]), at(g, [0, 0.29, -0.012]), 0.008, 0.005, M.glow),
        ]),
      ];
    case "sword":
      return [
        group(0, [
          limb(at(g, [0, -0.15, 0]), at(g, [0, 0.07, 0]), 0.019, 0.018, M.leather),
          ell(g, [0, 0.08, 0], [0.04, 0.011, 0.04], M.dark),
          limb(at(g, [0, 0.09, 0.006]), at(g, [0, 0.44, 0.014]), 0.019, 0.018, M.white),
          limb(at(g, [0, 0.44, 0.014]), at(g, [0, 0.77, 0.05]), 0.018, 0.008, M.white),
          limb(at(g, [0, 0.1, -0.012]), at(g, [0, 0.44, -0.004]), 0.0095, 0.0095, M.glow),
          limb(at(g, [0, 0.44, -0.004]), at(g, [0, 0.74, 0.034]), 0.0095, 0.006, M.glow),
        ]),
      ];
    case "club":
      return [
        group(0, [
          limb(at(g, [0, -0.09, 0]), at(g, [0, 0.12, 0]), 0.015, 0.016, M.leather),
          limb(at(g, [0, 0.1, 0]), at(g, [0, 0.56, 0]), 0.017, 0.031, M.metal),
          ell(g, [0, -0.095, 0], [0.022, 0.012, 0.022], M.metal),
        ]),
      ];
    case "bow":
      return [
        group(0, [
          limb(at(g, [0, 0.3, 0]), at(g, [0, 0.22, 0.38]), 0.017, 0.01, M.dark),
          limb(at(g, [0, 0.3, 0]), at(g, [0, 0.22, -0.38]), 0.017, 0.01, M.dark),
          limb(at(g, [0, 0.22, 0.38]), at(g, [0, 0.22, -0.38]), 0.003, 0.003, M.white),
          limb(at(g, [0, 0.02, 0]), at(g, [0, 0.62, 0]), 0.005, 0.005, M.trim),
          ell(g, [0, 0.3, 0], [0.02, 0.02, 0.06], M.metal),
        ]),
      ];
  }
}
