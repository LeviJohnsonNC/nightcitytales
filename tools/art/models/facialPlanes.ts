import type { Nostril, SittingData } from "./measure";
import { bell, clamp, lerp, section, smooth } from "./mesh";

/** Frontal planes between the two registered silhouettes. Measured in
 * bind mm with a neutral eye apex at 77. Reference for the orbit and
 * zygomatic arch: Blender Studio Human Base Meshes 1.4.1, CC0.
 * Columns turn from the midline through the socket, temple and ear.
 * Nose, lids, lip volumes and chin follow the sitter below. */
const spans = [0, 15, 24, 32, 41, 50, 59, 66, 71, 74];
const turns = spans.map((x) => Math.asin(x / 74));
const planes = [
  [232, 79, 78, 76, 72, 66, 57, 44, 32, 15, -9],
  [285, 87, 86, 84, 80, 75, 66, 53, 39, 20, -9],
  [321, 89, 88, 86, 83, 78, 70, 58, 41, 23, -12],
  [349, 90, 89, 87, 85, 81, 74, 60, 43, 24, -13],
  [367, 89, 87, 84, 82, 80, 73, 59, 42, 23, -13],
  [387, 85, 80, 78, 78, 76, 70, 57, 42, 24, -13],
  [406, 83, 77, 73, 74, 71, 66, 55, 42, 25, -13],
  [429, 82, 76, 74, 75, 72, 66, 56, 44, 27, -13],
  [460, 83, 80, 77, 76, 75, 71, 61, 48, 29, -13],
  [493, 85, 81, 78, 77, 75, 70, 59, 46, 28, -12],
  [530, 88, 84, 80, 77, 73, 67, 56, 42, 26, -11],
  [561, 92, 87, 82, 78, 73, 65, 53, 39, 23, -10],
  [597, 94, 89, 84, 78, 72, 64, 53, 39, 23, -8],
  [625, 94, 90, 83, 78, 72, 65, 53, 40, 24, -5],
  [657, 91, 89, 84, 79, 73, 65, 53, 41, 28, 2],
  [693, 93, 91, 86, 80, 74, 66, 56, 46, 33, 12],
  [730, 90, 89, 86, 83, 79, 75, 69, 63, 53, 38],
  [767, 70, 70, 70, 70, 70, 70, 70, 70, 70, 70],
];

export function facialPlanes(
  data: Pick<SittingData, "pivot" | "profile" | "mm" | "relief" | "cornea">,
  pupil: number,
  nose: number,
  lip: number,
  nostril: Nostril,
) {
  const { pivot, profile, mm, relief, cornea } = data;
  const wing = relief[0] * mm,
    lobe = relief[1] * mm,
    chin = relief[2] * mm,
    orbit = relief[3] * mm,
    hollow = relief[4] * mm;
  const depth = (at: number) => (pivot - section(profile, at, 1)) * mm;
  const apex = depth(nose);
  const short = clamp((13 - (apex - depth(lip - 5))) / 10);
  const length = profile.at(-1)![0]! - lip;
  const mentum = depth(lip + 0.55 * length);
  const jaw = clamp((13 - (apex - mentum)) / 11);
  const iris = (pivot - cornea) * mm;
  const broad = smooth(17, 27, chin);
  // Fit the pad to this person's lower lip and chin. A shallow fold
  // separates the two, even on very broad or forward-projecting jaws.
  const lowerLip = depth(lip + 0.11 * length) - 4.04 * short - jaw;
  const point = mentum - 7.12 * jaw;
  const projection = lerp(point, lowerLip - 4.3, 0.41) + 0.36 - 1.59 * broad;
  const creaseDepth = 1.81 + 0.57 * broad + 0.224 * hollow;
  const peak = 699 + 6.7 * broad - 4 * jaw;
  const roundness = 18.58 + 4.2 * broad + 0.76 * hollow;
  const pad = [
    [637, lowerLip - 1.6],
    [657, projection - creaseDepth + 0.39],
    [665, projection - creaseDepth],
    [683, projection - 0.86],
    [peak, projection],
    [peak + 17, projection - 0.71],
  ];
  const arch = (section(profile, nose, 2) - section(profile, nose, 1)) * mm;
  const bridgeWidth = lerp(7.4, 9.3, smooth(13, 25, arch));
  const naris = clamp((nostril.x * pupil) / 97.5, 0.61 * wing, 0.92 * wing);
  const base = clamp((nostril.row - 402) * 0.317, 37, 42);
  const upperLip = depth(lip - 0.48 * (lip - nose));
  const longBridge = smooth(13, 21, apex - upperLip);
  const muzzle = 0.22 * (depth(lip - 14) - 94) - short * 1.03;
  const set = (iris - 77) * 0.42;

  // Reuse the horizontal section across a whole ring. Accessories may
  // sample the surface in any order, including fractional positions.
  const sectionAt = turns.map((u) => [u, 0]);
  let lastRow = NaN;
  return (x: number, row: number, front: number, a: number, turn: number) => {
    // The front and back of the last rings share one rounded underside.
    // End the arc at a single point regardless of the angle of approach.
    if (row >= 767) return projection - roundness;
    if (a <= 0 && row <= 682) return turn;
    const fall = clamp((row - peak) / (767 - peak));
    const outline =
      row < peak ? section(pad, row, 1) : projection - roundness * (1 - Math.sqrt(1 - fall * fall));
    const collapse = smooth(682, 744, row);
    const depthAround = 41 + (2.91 + 12.03 * broad) * (1 + a);
    const under = outline - (1 - a) * depthAround * Math.sqrt(1 - fall);
    if (collapse === 1) return under;
    if (a <= 0) return lerp(turn, under, collapse);
    if (row !== lastRow) {
      for (let i = 0; i < turns.length; i++) sectionAt[i]![1] = section(planes, row, i + 1);
      lastRow = row;
    }
    const angle = Math.acos(clamp(a));
    const crest = section(sectionAt, angle, 1);
    const mid = sectionAt[0]![1]!;
    const ear = sectionAt.at(-1)![1]!;
    // Reference millimetres below the eye line. This canonical row
    // stays on the same feature across different nose and chin lengths.
    const y = (row - 402) * 0.317;
    const dx = x - pupil;
    const mound = (u: number, v: number, w: number, h: number) => bell(x - u, w) * bell(y - v, h);
    // Maintain the breadth of the sitter's own jaw without extruding
    // the profile of the mouth across the whole cheek.
    const taper = smooth(0, 0.42, a);
    const earTurn = crest + (turn - ear) * (1 - smooth(0, 0.66, a));
    const lower = smooth(455, 623, row);
    const cheek = lerp(turn, mid, a ** (1.02 - 0.21 * lower));
    const bony = 0.31 + 0.26 * lower;
    const bias = set + muzzle * bell(y - 57, 25);
    let f = lerp(earTurn, cheek, bony) + taper * bias;
    f += (orbit - 1.6) * mound(pupil - 2, -15 + 0.074 * dx, 19, 8);
    // The cheek pad continues below the bone. Blend out the hollow
    // towards the mouth instead of cutting a groove across the face.
    f -= 0.21 * hollow * mound(49, 46 - 0.26 * (x - 47), 21, 22);
    f += (1.19 + 0.58 * broad) * mound(41, 21 - 0.14 * (x - 45), 22, 19);
    f += (1.34 + 0.22 * hollow) * mound(44, 44, 24, 27);
    // Beyond the corners of the mouth the cheek turns into the
    // masseter. It retreats more quickly below the hinge.
    f -= (3.1 + 5.9 * broad) * mound(49, 78 + 0.28 * (42 - x), 28, 36);
    f += (0.27 + 0.87 * broad) * mound(57, 64, 13, 16);
    f -= 1.28 * mound(59, -7, 13, 22);

    // Both lid positions and the cornea live on one globe. Let the
    // lateral canthus sit behind the tear duct and meet the orbital rim
    // before the forehead and cheek turn back towards the temple.
    const height = y - 0.86 + dx * 0.062;
    const fit = smooth(27, 12, Math.abs(dx)) * smooth(15, 3.7, Math.abs(height));
    const globe = iris + 0.37 - dx * (0.147 + dx / 47) - (height * height) / 58;
    f = lerp(f, globe, fit);
    f +=
      1.31 * mound(pupil + 3, 7.1, 14, 2.96) -
      (0.31 + orbit * 0.31) * mound(pupil - 6, 10.46 + dx * 0.19, 14, 3.4);
    const bridge = smooth(358, 399, row) * smooth(567, 530, row);
    // A rounded tip above two wings. Narrow the central column as the
    // wings turn underneath, independently of the width of the bridge.
    const tip = (1.76 + 2.24 * short) * bell(y - 32.53, 6.36);
    const upper = smooth(1, 34, y);
    const width =
      lerp(bridgeWidth * 1.13, 7.72 + 0.154 * wing, upper) -
      5.32 * smooth(base - 5.87, base + 3.52, y);
    const r = (x / width) ** 2;
    const cap = Math.exp(-r) * (1 + r * (0.31 + 0.39 * upper));
    const alar =
      12.11 * mound(naris + 3.68, base - 2.78, lobe * 0.78, 6.23) -
      6.17 * mound(naris - 0.98, base - 0.33 - 0.18 * (x - naris), 4.58, 2.47) +
      0.97 * mound(0, base + 1.7, 3.78, 4.64) -
      1.68 * mound(naris - 0.28, base - 5.44 - 0.37 * (x - naris), 3.41, 4.3);
    const crease = 2.23 * mound(wing + 4.5 + (y - 38) * 0.25, 45, 3.6, 11.9);
    const bow = 1.35 * mound(3.78, 53.3, 2.92, 7.1) - 0.79 * mound(0, 54, 2.3, 7.5);
    f += alar * (1 - cap * smooth(23, 32, y) * smooth(base + 4, base, y)) - crease + bow;
    const contact = 4.38 * short * bell(y - 61, 20.1) + 7.12 * jaw * bell(y - 94, 22);
    const span = lerp(21, chin + 2, smooth(632, 704, row));
    const lips = bell(x, span);
    const shape = lerp(lips, cap, bridge);
    // The leading edge of a long nose can still be far in front of
    // the mouth as it turns under. Keep that overhang between the
    // nostrils, away from the cheek and the side of the upper lip.
    const edge = smooth(520, 546, row) * smooth(580, 553, row);
    const excess = Math.max(0, front - upperLip);
    const bottom = lerp(apex, upperLip, smooth(511, 550, row));
    const ease = 0.85 * Math.max(0, front - bottom) * smooth(498, 515, row) * smooth(579, 557, row);
    const tipRoll = 1.72 * longBridge * bell(y - 32, 10.3);
    const noseOnly = shape - cap;
    f += (front - mid - bias - contact + tip) * shape - excess * edge * noseOnly;
    f -= (ease + tipRoll) * cap;
    // The corners retreat around the teeth. The lower lip rolls over a
    // shallow furrow above the chin and the jaw flares at the hinge.
    f += 0.95 * mound(15.7, 64, 11, 11) - 2.18 * mound(24.1, 66.1, 5.6, 5.8);
    f -= 1.39 * mound(0, 80, 14, 6.4);
    const spread = 58 + 6 * broad;
    const rounded = outline - (x * x) / spread;
    f = lerp(f, rounded, smooth(637, 669, row) * bell(x, chin * 1.13));
    // Continue around the hinge with a tangent. Stopping the front
    // at the widest point would leave a ridge under the jaw.
    const hinge = turn + a * (mid - turn) * (1 - 0.34 * lower);
    return lerp(lerp(hinge, f, taper), under, collapse);
  };
}
