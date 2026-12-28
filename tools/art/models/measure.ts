/** bun tools/art/models/measure.ts
 * The neutral front and side turnarounds carry both colour and structure.
 * Read the silhouettes offline, so shape is identical on both meshes,
 * irrespective of the texture resolution or any phone's JPEG/WEBP decoder.
 * The Solo is already fitted to his own photographs. */
import { writeFileSync } from "node:fs";
import { format, resolveConfig } from "prettier";
import { PLATES, type Plate } from "../../../src/features/likeness/models/plates";
import { scalp } from "./head";
import { clamp } from "./mesh";
import sharp from "sharp";
const ids = (Object.keys(PLATES) as Plate[]).filter((x) => x !== "vex");
const mid = (a: number[]) => a.sort((u, v) => u - v)[Math.floor(a.length / 2)]!;
const map = (id: Plate, row: number) => {
  const [, eyes, , nose, mouth, chin] = PLATES[id];
  return Math.round(
    row < 402
      ? 10 + ((row - 10) * (eyes - 10)) / 392
      : row < 515
        ? eyes + ((row - 402) * (nose - eyes)) / 113
        : row < 612
          ? nose + ((row - 515) * (mouth - nose)) / 97
          : mouth + ((row - 612) * (chin - mouth)) / 155,
  );
};
async function scan(id: Plate) {
  const {
    data,
    info: { width, height, channels },
  } = await sharp("public/images/people/models/" + id + ".webp")
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  if (width !== height * 2 || channels !== 3) throw Error(id + " " + [width, height, channels]);
  // A chroma or luminance break from the neutral plate background.
  // Take the median over five scanlines to ignore individual eyelashes.
  function outline(row: number, start: number, step: number, end: number) {
    const scale = width / 1774;
    row = Math.round(row * scale);
    start = Math.round(start * scale);
    end = Math.round(end * scale);
    const s = width * row * 3,
      i0 = s + start * 3;
    const r = data[i0]!,
      g = data[i0 + 1]!,
      b = data[i0 + 2]!;
    for (let x = start; x !== end; x += step) {
      const i = s + x * 3;
      const dr = data[i]! - r,
        dg = data[i + 1]! - g,
        db = data[i + 2]! - b;
      if (dr * dr + dg * dg + db * db > 740 || dr - db > 21) return x / scale;
    }
    throw Error("no edge " + id + " " + [start, row]);
  }
  const sagittal = (row: number) =>
    mid([-2, -1, 0, 1, 2].map((z) => outline(map(id, row) + z, 890, 1, 1320)));
  const frontal = (row: number) =>
    mid(
      [-2, -1, 0, 1, 2].map((z) => {
        const y = map(id, row) + z;
        return (outline(y, 842, -1, 463) - outline(y, 57, 1, 405)) / 2;
      }),
    );
  const unit = 245 / PLATES[id][5];
  return { sagittal, frontal, unit };
}

const limits = (v: number, lo = -11, hi = 11) => Math.round(10 * clamp(v, lo, hi)) / 10;
async function profile(id: Plate) {
  const { sagittal, frontal, unit } = await scan(id);
  const anchor = mid([350, 355, 360, 365, 370].map(sagittal));
  const base = scalp(0, 361)[1];
  const projection = (row: number) => {
    const screen = mid([-4, 0, 4].map((i) => sagittal(i + row)));
    return limits((anchor - screen) * unit - (scalp(0, row)[1] - base));
  };
  const tip = Array.from({ length: 20 }, (_, i) => 477 + i * 2);
  const nose = tip.map(sagittal);
  const apex = mid(tip.filter((_, i) => nose[i]! <= Math.min(...nose) + 1.25));
  const ear = PLATES[id][8];
  // Relative to the bridge, in millimetres. Spread sparse corrections
  // across the brow, lower face and bone plane rather than moving isolated
  // points. The ears at 370–540 and neckline below 670 occlude the jaw.
  return [
    projection(245),
    projection(403),
    projection(464),
    projection(504),
    projection(556),
    projection(585),
    projection(635),
    projection(708),
    limits(frontal(296) * unit - 79, -6, 6),
    limits(frontal(602) * unit - 66, -7, 10),
    limits((frontal(627) - frontal(666)) * unit - 3, -4, 6),
    limits(frontal(799) * unit - 58, -8, 12),
    limits((503 - apex) * unit, -6, 6),
    limits((map(id, 443) - ear) * unit, -5, 5),
    limits((PLATES[id][5] - PLATES[id][1]) * unit - 124, -9, 9),
    limits((frontal(328) - frontal(262)) * unit, -4, 4),
  ];
}
const data: Record<Plate, number[]> = { vex: Array(16).fill(0) } as Record<Plate, number[]>;
for (const id of ids) data[id] = await profile(id);
const path = "src/features/likeness/models/profiles.json";
const body = Object.entries(data)
  .map(([name, values]) => "  " + JSON.stringify(name) + ": [" + values.join(", ") + "]")
  .join(",\n");
const options = await resolveConfig(path);
writeFileSync(path, await format("{\n" + body + "\n}\n", { ...options, filepath: path }));
