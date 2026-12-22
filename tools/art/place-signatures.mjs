/**
 * Cut the thing a place is remembered for out of that place's own painting.
 *
 *     node tools/art/place-signatures.mjs            write public/images/combat/places/<id>.webp
 *     node tools/art/place-signatures.mjs --check    report, write nothing
 *
 * WHY THIS EXISTS
 * The fight map of Bear's has to have the bear. It is already painted, in the
 * picture the dossier shows, so the map uses that bear rather than a second one:
 * an outline placed by eye (in the source's own pixels) is cut out, feathered, and
 * lifted, because the map puts its own light on it. Move a point here and re-run;
 * never edit a WebP. `courtyard/roomSignatures.ts` hangs it on the wall.
 */
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";

const OUT = "public/images/combat/places";
const check = process.argv.includes("--check");

const CUTS = [
  {
    id: "bears-head",
    source: "public/images/places/bears.webp",
    width: 512,
    /** How far the cut edge fades, in source pixels. */
    feather: 1.3,
    lift: { brightness: 1.65, saturation: 1.08 },
    // Left ear, over the shoulders, down the far tatters and back under the jaw.
    outline: [
      [866, 95],
      [868, 80],
      [877, 75],
      [890, 77],
      [903, 83],
      [912, 72],
      [930, 62],
      [953, 50],
      [980, 37],
      [1007, 25],
      [1033, 21],
      [1063, 23],
      [1093, 28],
      [1117, 35],
      [1143, 53],
      [1160, 72],
      [1175, 97],
      [1182, 127],
      [1192, 153],
      [1197, 187],
      [1200, 220],
      [1205, 242],
      [1195, 253],
      [1192, 287],
      [1182, 298],
      [1176, 322],
      [1167, 290],
      [1153, 306],
      [1140, 280],
      [1120, 290],
      [1100, 283],
      [1080, 295],
      [1060, 284],
      [1038, 286],
      [1015, 282],
      [1010, 306],
      [1000, 288],
      [992, 281],
      [980, 281],
      [967, 288],
      [960, 309],
      [953, 293],
      [943, 283],
      [933, 293],
      [931, 312],
      [918, 303],
      [907, 291],
      [900, 283],
      [890, 284],
      [887, 263],
      [873, 260],
      [878, 233],
      [880, 207],
      [873, 187],
      [875, 167],
      [879, 140],
      [882, 122],
      [871, 108],
    ],
  },
];

if (!check) await mkdir(OUT, { recursive: true });
for (const { id, source, outline, width, feather, lift } of CUTS) {
  const size = await sharp(source).metadata();
  const xs = outline.map(([x]) => x),
    ys = outline.map(([, y]) => y);
  const box = {
    left: Math.min(...xs) - 4,
    top: Math.min(...ys) - 4,
    width: Math.max(...xs) - Math.min(...xs) + 8,
    height: Math.max(...ys) - Math.min(...ys) + 8,
  };
  if (
    box.left < 0 ||
    box.top < 0 ||
    box.left + box.width > size.width ||
    box.top + box.height > size.height
  ) {
    console.error(`${id}: the outline leaves ${source}`);
    process.exitCode = 1;
    continue;
  }
  if (check) continue;
  const points = outline.map(([x, y]) => `${x - box.left},${y - box.top}`).join(" ");
  const mask = await sharp(
    Buffer.from(
      `<svg xmlns="http://www.w3.org/2000/svg" width="${box.width}" height="${box.height}"><polygon points="${points}" fill="#fff"/></svg>`,
    ),
  )
    .blur(feather)
    .png()
    .toBuffer();
  const cut = await sharp(source)
    .extract(box)
    .modulate(lift)
    .ensureAlpha()
    .composite([{ input: mask, blend: "dest-in" }])
    .png()
    .toBuffer();
  const made = await sharp(cut)
    .resize(width, null, { kernel: "lanczos3" })
    .webp({ quality: 86, alphaQuality: 92 })
    .toFile(join(OUT, `${id}.webp`));
  console.log(`${id}: ${made.width}x${made.height}, ${Math.round(made.size / 1024)} KB`);
}
