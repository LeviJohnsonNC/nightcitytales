/**
 * Measured layouts for the things a place is remembered for, drawn for the fight map's
 * own angle. Attach one to its prompt in `docs/art-style.md`.
 *
 *     node tools/art/place-prop-guides.mjs      write docs/place-props/<id>-layout.png
 */
import { mkdir } from "node:fs/promises";
import sharp from "sharp";

const N = 1254;
const PPM = 540;
const [C, D] = [Math.cos(Math.PI / 6), Math.sin(Math.PI / 6)];
/** Metres to pixels: `along` the wall runs down to the right, `out` from it down to the left. */
const at = (along, out, up) => [
  773 + (along - out) * C * PPM,
  623 + (along + out) * D * PPM - up * PPM,
];
const poly = (points, fill, stroke = "none", dash = "") =>
  `<polygon points="${points.map((p) => p.map((n) => n.toFixed(1)).join(",")).join(" ")}" fill="${fill}" stroke="${stroke}" stroke-width="3" ${dash && `stroke-dasharray="${dash}"`}/>`;
/** The three faces of a box the board can see. */
const box = ([a0, a1], [o0, o1], [z0, z1], [front, end, top]) =>
  poly([at(a0, o1, z0), at(a1, o1, z0), at(a1, o1, z1), at(a0, o1, z1)], front) +
  poly([at(a1, o0, z0), at(a1, o1, z0), at(a1, o1, z1), at(a1, o0, z1)], end) +
  poly([at(a0, o0, z1), at(a1, o0, z1), at(a1, o1, z1), at(a0, o1, z1)], top);

const bear = [
  // The shield it is screwed to: 0.95 m across, 1.2 m tall, 6 cm thick.
  box([-0.475, 0.475], [0, 0.06], [-0.6, 0.6], ["#8a8a8a", "#6d6d6d", "#a6a6a6"]),
  // The neck, then the head: what the fur may fill.
  box([-0.36, 0.36], [0.06, 0.36], [-0.4, 0.42], ["#b2b2b2", "#8f8f8f", "#cccccc"]),
  box([-0.3, 0.3], [0.36, 0.8], [-0.3, 0.32], ["#c6c6c6", "#a2a2a2", "#e0e0e0"]),
  // Straight down the middle: the muzzle points along this line.
  `<line x1="${at(0, 0.8, 0)[0]}" y1="${at(0, 0.8, 0)[1]}" x2="${at(0, 1.1, 0)[0]}" y2="${at(0, 1.1, 0)[1]}" stroke="#ff4fa3" stroke-width="6"/>`,
].join("");

await mkdir("docs/place-props", { recursive: true });
await sharp(
  Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${N}" height="${N}"><rect width="${N}" height="${N}" fill="#fff"/>${bear}</svg>`,
  ),
)
  .png({ palette: true })
  .toFile("docs/place-props/bear-mount-layout.png");
