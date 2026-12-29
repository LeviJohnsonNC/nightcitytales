/** Hand registration against the neutral front and profile photographs.
 * All distances in a sitting are in pixels of its original WebP. Ear and
 * neck interrupt the front outline. Continue the jaw INSIDE those shapes.
 * Profile X at the mouth must come forward again after the philtrum. */
import type { V } from "@/features/play/people/frames";
import { PLATES } from "@/features/likeness/models/plates";
import { mouth } from "./lips";
import { measure, trace, type SittingData } from "./measure";
import type { Traced } from "./landmarks";
import { fittedPiece, type Sitting } from "@/features/likeness/models/sittings";
import {
  bell,
  clamp,
  lerp,
  section,
  smooth,
  type Sculpt,
  type Sections,
  type Vertex,
} from "./mesh";
import { signatureGarments } from "./signatureGarments";
import { trim } from "./trim";
import { facialHair, piercing, scalp } from "./head";
import { eyes } from "./eyes";
import { braids } from "./braids";
import { updo, fringe } from "./signatureHair";
import { ports } from "./ports";
import { inlays } from "./inlays";

const measured: Record<Exclude<Sitting, Traced>, SittingData> = {
  nia: {
    width: 1400,
    mm: 0.385,
    pivot: 1071,
    cornea: 871,
    outline: [
      [190, 196],
      [249, 194],
      [283, 186],
      [311, 180],
      [345, 178],
      [372, 174],
      [407, 166],
      [435, 163],
      [466, 158],
      [490, 150],
      [510, 140],
      [527, 127],
      [547, 107],
      [568, 84],
      [588, 53],
      [597, 31],
      [600, 1],
    ],
    profile: [
      [191, 834, 834],
      [231, 824, 824],
      [263, 820, 820],
      [283, 822, 825],
      [309, 833, 844],
      [325, 830, 846],
      [361, 810, 845],
      [390, 790, 844],
      [406, 785, 841],
      [419, 790, 839],
      [427, 799, 833],
      [435, 817, 818],
      [443, 818, 818],
      [454, 814, 814],
      [466, 808, 808],
      [475, 810, 810],
      [484, 815, 815],
      [491, 826, 826],
      [501, 818, 818],
      [514, 817, 817],
      [522, 822, 822],
      [530, 830, 830],
      [540, 834, 834],
      [565, 832, 832],
      [578, 835, 835],
      [590, 844, 844],
      [597, 853, 853],
      [600, 868, 868],
    ],
    relief: [30, 15, 52, 6, 4],
  },
  ren: {
    width: 1400,
    mm: 0.383,
    pivot: 1068,
    cornea: 863,
    outline: [
      [180, 197],
      [223, 197],
      [254, 194],
      [290, 185],
      [325, 182],
      [346, 180],
      [380, 173],
      [416, 166],
      [447, 160],
      [470, 152],
      [487, 143],
      [506, 128],
      [525, 109],
      [548, 86],
      [568, 65],
      [583, 45],
      [590, 25],
      [593, 1],
    ],
    profile: [
      [179, 831, 831],
      [216, 823, 823],
      [245, 820, 820],
      [267, 825, 827],
      [292, 831, 840],
      [302, 829, 844],
      [326, 820, 845],
      [358, 802, 844],
      [380, 788, 842],
      [394, 783, 837],
      [407, 786, 833],
      [416, 795, 827],
      [425, 812, 814],
      [431, 814, 814],
      [444, 810, 810],
      [456, 802, 802],
      [463, 802, 802],
      [475, 810, 810],
      [482, 818, 818],
      [491, 811, 811],
      [504, 811, 811],
      [512, 818, 818],
      [522, 827, 827],
      [532, 829, 829],
      [556, 826, 826],
      [572, 830, 830],
      [583, 839, 839],
      [589, 849, 849],
      [593, 864, 864],
    ],
    relief: [28, 14, 48, 4, 2],
  },
  canyon: {
    width: 1480,
    mm: 0.378,
    pivot: 1128,
    cornea: 932,
    outline: [
      [182, 197],
      [232, 201],
      [274, 199],
      [306, 192],
      [344, 191],
      [373, 187],
      [408, 183],
      [442, 180],
      [480, 177],
      [511, 171],
      [530, 163],
      [548, 150],
      [571, 129],
      [602, 97],
      [624, 73],
      [634, 48],
      [639, 26],
      [641, 1],
    ],
    profile: [
      [183, 912, 912],
      [215, 897, 897],
      [245, 878, 878],
      [266, 876, 876],
      [282, 879, 883],
      [303, 886, 908],
      [321, 875, 910],
      [342, 862, 905],
      [363, 847, 900],
      [389, 830, 900],
      [411, 824, 893],
      [424, 826, 889],
      [435, 835, 882],
      [441, 848, 878],
      [447, 869, 869],
      [459, 868, 868],
      [479, 862, 862],
      [487, 861, 861],
      [499, 868, 868],
      [505, 875, 875],
      [516, 868, 868],
      [531, 866, 866],
      [541, 872, 872],
      [555, 879, 879],
      [564, 880, 880],
      [582, 871, 871],
      [600, 868, 868],
      [616, 872, 872],
      [626, 880, 880],
      [635, 893, 893],
      [641, 916, 916],
    ],
    relief: [36, 19, 69, 9, 9],
  },
  kaia: {
    width: 1400,
    mm: 0.38,
    pivot: 1075,
    cornea: 878,
    outline: [
      [182, 197],
      [222, 198],
      [255, 194],
      [295, 181],
      [328, 179],
      [351, 177],
      [384, 171],
      [409, 169],
      [444, 166],
      [468, 161],
      [489, 154],
      [509, 144],
      [528, 128],
      [554, 100],
      [575, 70],
      [589, 44],
      [595, 26],
      [597, 1],
    ],
    profile: [
      [185, 839, 839],
      [223, 830, 830],
      [256, 826, 826],
      [276, 832, 836],
      [302, 836, 852],
      [320, 831, 855],
      [349, 812, 850],
      [371, 794, 844],
      [388, 782, 839],
      [398, 781, 835],
      [410, 787, 831],
      [417, 795, 824],
      [425, 813, 813],
      [436, 808, 808],
      [451, 798, 798],
      [462, 797, 797],
      [475, 802, 802],
      [482, 810, 810],
      [491, 803, 803],
      [503, 800, 800],
      [516, 804, 804],
      [523, 817, 817],
      [533, 823, 823],
      [555, 820, 820],
      [573, 824, 824],
      [587, 834, 834],
      [594, 848, 848],
      [597, 863, 863],
    ],
    relief: [34, 18, 57, 8, 5],
  },
};

/** A row in the shared expression coordinates maps to a specific line
 * in this sitter's front view. Keep the head mounting points on the
 * original crown, but move the facial features into photograph space. */
function study(id: Sitting, data: SittingData) {
  const { width, mm, pivot, outline, profile, relief } = data;
  const [centre, eye, half, nose, lip, chin] = PLATES[id];
  const k = width / 1774;
  const [wing, alar, jaw, orbit, hollow] = relief;
  const bottom = outline.at(-1)![0]!;
  const levels = [
    [24, 24 * k],
    [402, eye * k],
    [515, nose * k],
    [612, lip * k],
    [767, bottom],
  ];
  const side = (a: number, row: number): Vertex => {
    const angle = Math.cos(a),
      l = Math.sin(a);
    const native = section(levels, row, 1, 0);
    const y = native - eye * k;
    const crown = scalp(a, row);
    const amount = smooth(219, 366, row);
    const radius = section(outline, native, 1);
    const x = radius * l,
      d = Math.abs(x);
    // The underside of the nose and the lip seam turn within a few
    // source pixels. Filter just those changes of direction at mesh scale.
    const edge = (column: number) =>
      0.58 * section(profile, native, column) +
      0.21 * (section(profile, native - 3.6, column) + section(profile, native + 3.6, column));
    const forward = edge(1);
    const plane = edge(2);
    const noseWidth = lerp(20, alar * 1.42 + 4, smooth(0, 105, y));
    const nasal = bell(d, noseWidth) * (plane - forward);
    // At the centre sample the lip and nostril profile exactly. Crossfade
    // depths, never rows. Dragging lip rows across the cheek cuts horizontal
    // furrows into the skin as far as the ear.
    const cheekPlane = section(profile, eye * k + 18, 2) - 6 * bell(y - 184, 76);
    const spread = lerp(48, jaw + 22, smooth((nose - eye) * k + 2, (nose - eye) * k + 48, y));
    const lateral = smooth(6, spread, d) * smooth(50, 95, y) * (1 - smooth(218, 292, y));
    const base = lerp(plane, cheekPlane, lateral);
    const mound = (h: number, v: number, rx: number, ry: number) =>
      bell(d - h, rx) * bell(y - v, ry);
    const malar = 10 * mound(96, 51, 52, 39);
    const socket = orbit * mound(half * k, 3, 53, 30);
    const upper = 9 * mound(88, -40, 61, 25);
    const tip = (nose - eye) * k;
    const mouth = (lip - eye) * k;
    const wingPlane = 20 * mound(wing, tip + 5, alar + 2, 17) - 5 * mound(wing - 5, tip + 15, 9, 6);
    const philtrum = 4 * mound(0, tip + 34, 7, 17);
    const corner = 3.1 * mound(61, mouth + 2, 36, 31);
    const chinShape = 3.8 * mound(jaw * 0.7, mouth + 69, jaw * 0.46, 34);
    const cheek = hollow * mound(129, 134, 48, 55);
    const eyeSurface = 7 * mound(half * k, 1, 26, 15);
    const depth =
      (pivot -
        base +
        nasal +
        wingPlane +
        upper -
        socket +
        eyeSurface +
        malar -
        philtrum -
        corner -
        cheek +
        chinShape) *
      mm;
    // The rear arc hinges onto the soft plane that runs back to the
    // ears. The varying exponent flattens the front across the jaw.
    const turn = scalp(Math.PI * 0.5, row)[1];
    const round = 1.03 - 0.17 * smooth(52, 136, y) * (1 - smooth(190, 282, y));
    let f = angle > 0 ? lerp(turn, depth, angle ** round) : crown[1];
    if (angle > 0.42 && Math.abs(y) < 42) {
      // Turn the orbital plane forwards. A pronounced cheek can otherwise
      // point each iris towards a different side of the room.
      const dx = (d - half * k) * mm,
        dz = y * mm;
      const globe = (pivot - data.cornea) * mm - (dx * dx + dz * dz) / 29;
      const centre = (1 - smooth(3, 15, Math.abs(dx))) * (1 - smooth(3.5, 14, Math.abs(dz)));
      f += 0.94 * centre * clamp(globe - f, -5.8, 5.8);
    }
    const jawLift = 3.7 * smooth(44, 129, d) * bell(y - 206, 54);
    const p: V = [
      lerp(crown[0], mm * x, amount),
      lerp(crown[1], f, amount),
      lerp(crown[2], 1665.36 - y * mm + jawLift, amount),
    ];
    const arc = smooth(0.76, 0.23, angle);
    const inner = d * (1 - 0.037 * smooth(0.39, 0.98, arc));
    // The skin outline narrows towards the crown. Keep both sources
    // inside the skull even with a shaved head or a very short fade.
    const head = centre - (Math.sign(x) * inner * smooth(24, 254, row)) / k;
    const frontY = lerp(eye * k, native, 1 - 0.036 * smooth(621, 764, row) * smooth(5, 79, d));
    const across = 447.5 + ((head - centre) * 97.5) / half;
    const down = section(
      [
        [24 * k, 24],
        [eye * k, 402],
        [nose * k, 515],
        [lip * k, 612],
        [chin * k, 764],
      ],
      frontY,
      1,
      0,
    );
    const planeY = Math.min(
      564,
      native - 26 * smooth(509, 590, native) * smooth(892, 1032, pivot - f / mm),
    );
    const safe = clamp(pivot - f / mm, eye * k + 540, width * 0.77);
    const clear = clamp(planeY, 32 + 67 * (1 - smooth(38, 172, row)), 568);
    return {
      p,
      uv: [across, down, safe / k, clear / k, arc],
      occlusion:
        1 -
        0.18 * bell(row - 701, 55) * smooth(0.77, -0.37, angle) -
        0.23 * bell(f + 21, 21) * bell(row - 456, 75),
    };
  };
  const front = (x: number, row: number): Vertex => {
    const reach = section(outline, section(levels, row, 1, 0), 1);
    return side(Math.asin(clamp((x * half * k) / 97.5 / reach, -0.966, 0.966)), row);
  };
  return { front, side };
}

export async function sitting(id: Sitting) {
  const scan = await trace(id);
  const data =
    id === "ren" || id === "nia" || id === "canyon" || id === "kaia"
      ? measured[id]
      : measure(id, scan);
  const { front, side } = study(id, data);
  const build = (m: Sculpt) => {
    m.joint = "head";
    m.remount = (name) => fittedPiece(id, name);
    const surface = (a: number, y: number) => side(a, y).p;
    m.cast = true;
    m.part = "base";
    // Spend the existing vertex budget on the eyelids and lip seam.
    const rows = [
      [0, 24],
      [0.19, 249],
      [0.4, 393],
      [0.62, 517],
      [0.8, 612],
      [0.94, 723],
      [1, 767],
    ];
    const surfaceAt = mouth(side, rows, scan.seam);
    // The lip boundaries at 80% and 82% land on rows in both tiers.
    m.ring("head", m.room ? 132 : 164, m.room ? 128 : 150, (angle, t) =>
      surfaceAt(angle - 0.37 * Math.sin(angle), t),
    );
    eyes(m, id, front);
    if (id === "ren") updo(m);
    if (id === "nia") fringe(m);
    if (id === "canyon") trim(m, front);
    if (id === "kaia") braids(m, true);
    facialHair(m, surface, id === "canyon");
    piercing(m, front);
    ports(m, front, id === "ren" || id === "canyon" ? id : undefined, surface);
    if (id === "nia" || id === "kai" || id === "sol" || id === "koa") inlays(m, surface);
    m.remount = undefined;
    signatureGarments(m, id);
    m.cast = true;
  };
  // A second sculpt can use the same registered surfaces without duplicating
  // how this portrait is measured or changing the usual mesh builder.
  return { front, side, build };
}
