/** Read the two views at bake time. Use their actual pixels even when
 * the game's room renderer requests a smaller sheet. Coordinates are
 * those of PLATES. Return the same units as the hand-traced first four. */
import sharp from "sharp";
import { PLATES, type Plate } from "@/features/likeness/models/plates";
import { clamp, lerp, section, smooth, type Sections } from "./mesh";
import { landmarks, type Traced } from "./landmarks";

export type Nostril = { x: number; row: number };
export type SittingData = {
  width: number;
  mm: number;
  pivot: number;
  cornea: number;
  outline: Sections; // height, half width
  profile: Sections; // height, leading edge, plane behind nose
  relief: readonly [number, number, number, number, number];
};
const median = (v: number[]) => v.sort((a, b) => a - b)[Math.floor(v.length / 2)]!;

export async function trace(id: Plate) {
  const {
    data,
    info: { width, height, channels },
  } = await sharp("public/images/people/models/" + id + ".webp")
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  if (width !== height * 2 || channels !== 3) throw Error("Unpaired plate " + id);
  const k = width / 1774;
  const edge = (y: number, start: number, end: number) => {
    const row = Math.round(y * k) * width * 3;
    const x0 = Math.round(start * k);
    const p = row + 3 * x0;
    const step = Math.sign(end - start);
    for (let x = x0; x !== Math.round(end * k); x += step) {
      const i = row + 3 * x;
      const r = data[i]! - data[p]!,
        g = data[i + 1]! - data[p + 1]!,
        b = data[i + 2]! - data[p + 2]!;
      if (r * r + g * g + b * b > 740 || r - b > 21) return x / k;
    }
    throw Error("No edge on " + id + " at " + y);
  };
  // Filter out single highlights and lashes before looking for extrema.
  const sample = (y: number, measure: (v: number) => number) =>
    median([-2, -1, 0, 1, 2].map((d) => measure(y + d)));
  // The crease is a local minimum, not necessarily horizontal or
  // symmetric. Compare it with the two lips so a dark area of pigment
  // or a whisker cannot pull the line too far from the registered row.
  const [centre, , half, nose, lip, chin] = PLATES[id];
  const light = (x: number, dy: number) => {
    const u = Math.round((centre + (half * x) / 97.5) * k);
    const v = Math.round((lip + dy) * k);
    const i = 3 * (v * width + u);
    return 0.38 * data[i]! + 0.54 * data[i + 1]! + 0.08 * data[i + 2]!;
  };
  const tone = (x: number, d: number) => (light(x - 2, d) + light(x, d) + light(x + 2, d)) / 3;
  const seam = Array.from({ length: 17 }, (_, i) => {
    const x = (i - 8) * 8;
    let best = Infinity,
      offset = 0;
    for (let d = -15; d <= 15; d++) {
      const contrast = tone(x, d) - 0.18 * tone(x, d + 7) - 0.08 * tone(x, d - 5) + 0.043 * d * d;
      if (contrast < best) {
        best = contrast;
        offset = d;
      }
    }
    const scale = offset < 0 ? 97 / (lip - nose) : 155 / (chin - lip);
    return [x, 612 + offset * scale];
  });
  // Locate each nostril below the tip in the front view. Average a
  // small patch and use both sides so a mole can't pull an entire wing.
  const nostril = (side: number) => {
    let best = Infinity,
      x = 0,
      y = 0;
    for (let u = 15; u <= 47; u++)
      for (let v = 0; v <= 33; v++) {
        const dy = nose - lip + v;
        const shade = tone(side * u, dy) + 0.5 * (tone(side * u, dy - 2) + tone(side * u, dy + 2));
        if (shade < best) {
          best = shade;
          x = u;
          y = v;
        }
      }
    return { x, y };
  };
  const left = nostril(-1);
  const right = nostril(1);
  return {
    nostril: {
      x: (left.x + right.x) / 2,
      row: 515 + (97 * (left.y + right.y)) / (2 * (lip - nose)),
    },
    seam,
    profile: (y: number) => sample(y, (v) => edge(v, 893, 1330)),
    front: (y: number) => sample(y, (v) => (edge(v, 842, 461) - edge(v, 57, 398)) * 0.5),
  };
}

export function measure(id: Traced, scan: Awaited<ReturnType<typeof trace>>): SittingData {
  const [temple, jaw, reach, cornea, wing, point, socket, hollow] = landmarks[id];
  const [, eye, , nose, lip, chin] = PLATES[id];
  const { profile: side, front } = scan;
  // Use a consistent tracing scale. Respect the person's spacing while
  // keeping very wide set eyes under the glasses and issued goggles.
  const width = 1400,
    k = width / 1774;
  const scale = clamp(116.8 / (chin - eye), 0.283, 0.31);
  const mm = scale / k;
  const extrema = (centre: number, from: number, to: number, high = false) => {
    const rows = Array.from({ length: to - from + 1 }, (_, i) => centre + from + i);
    const values = rows.map(side);
    const limit = high ? Math.max(...values) : Math.min(...values);
    return median(rows.filter((_, i) => Math.abs(values[i]! - limit) < 1.35));
  };
  const apex = extrema(nose, -43, 12);
  const seam = extrema(lip, -12, 12, true);
  const fold = extrema(chin, -85, -18);
  const tip = side(apex);
  const pivot = tip * k + reach / mm;
  const cheek = clamp(front(lip - 28) * scale, jaw + 1, jaw + 5.5);
  const corner = lerp(jaw, cheek, 0.24);
  const forehead = clamp(front(274) * scale, temple - 2, temple + 4);
  // Fit through the visible cheek, then turn in before the neck crosses
  // the line of the jaw. Move the corner with the sitter's chin breadth.
  const outline = [
    [204, forehead],
    [266, forehead + 0.4],
    [eye - 47, temple + 1],
    [eye, temple],
    [eye + 49, temple - 1],
    [nose, lerp(temple, cheek, 0.69)],
    [lerp(nose, lip, 0.53), cheek],
    [lip, corner],
    [lerp(lip, chin, 0.23), corner - 3.2],
    [lerp(lip, chin, 0.4), corner * 0.873],
    [lerp(lip, chin, 0.59), lerp(corner, point, 0.45)],
    [lerp(lip, chin, 0.77), point * 1.43],
    [chin - 14, point],
    [chin - 5, point * 0.58],
    [chin, 0.32],
  ].map(([y, x]) => [y! * k, x! / mm]);
  // The profile can be a few rows above or below the front. Register
  // the lip seam on both views before taking a cross-section. Trace the
  // bridge and the base of the nose separately from the plane of the face.
  const anchor = side(eye - 42);
  const root = side(eye);
  const base = clamp(side(apex + 54), tip + 31, tip + 63);
  const nasal = [
    [eye - 60, anchor],
    [eye - 32, anchor + 2],
    [eye, root + 14],
    [apex - 43, lerp(root + 16, tip + 68, 0.59)],
    [apex, tip + 68],
    [apex + 29, tip + 57],
    [apex + 54, base],
  ];
  const profile: number[][] = [];
  const offset = clamp(seam - lip, -10, 10);
  for (let y = 200; y < chin; y += 4) {
    const nearLip = smooth(nose + 13, lip - 26, y) * (1 - smooth(lip + 25, chin, y));
    const source = y + offset * nearLip;
    // Reserve a smooth underside instead of following the line back to
    // the throat, particularly on the older and heavyset faces.
    const underside = side(fold) + 56;
    const leading = side(Math.min(source, chin - 8));
    const lipSetback = Math.max(0, tip + 19 - side(fold)) * 0.58 * smooth(nose + 30, lip + 36, y);
    const rim = lerp(
      Math.min(leading + lipSetback, underside),
      underside,
      smooth(chin - 12, chin, y),
    );
    const behind = section(nasal, y, 1);
    const amount = smooth(eye - 56, eye - 12, y) * (1 - smooth(apex + 27, apex + 54, y));
    const plane = lerp(rim, Math.max(rim, behind), amount);
    profile.push([y * k, rim * k, plane * k]);
  }
  profile.push([chin * k, (side(fold) + 56) * k, (side(fold) + 56) * k]);
  return {
    width,
    mm,
    pivot,
    cornea: pivot - cornea / mm,
    outline,
    profile,
    relief: [wing / mm, (wing * 0.49 + 0.49) / mm, point / mm, socket / mm, hollow / mm],
  };
}
