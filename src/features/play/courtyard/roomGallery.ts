/** A strip of the venue's own painting behind the bar, lobby or work floor.
 * The top of the painting carries the architecture. Keep the crowd at the
 * bottom out of the fight and recess the strip behind the building's trim. */
import type { Arena, Point } from "@/engine";
import { farWalls } from "./venueSurfaces";
import { brightness, lampStrength, lightOf, mix, shade, veil, type PlaceLook } from "./placeLook";
import type { Signature } from "./roomSignatures";
import type { PoolLight } from "./nightLighting";

export function roomGallery(
  arena: Arena,
  look: PlaceLook,
  project: (at: Point) => Point,
  ppm: number,
  image: HTMLImageElement,
): Signature[] {
  const { runs, innerEdge } = farWalls(arena);
  // Prefer the wall near the entrance. The opposite wall can run across
  // several rooms, so clip each pool to the room immediately beneath it.
  const run =
    runs.find((r) => r.west && r.end - r.start >= 6) ??
    runs.sort((a, b) => b.end - b.start - (a.end - a.start))[0];
  if (!run || run.end - run.start < 6) return [];
  const { west, start, end } = run;
  const width = Math.min(13.6, end - start - 0.36);
  const from = start + 0.18;
  const base = 0.76;
  const height = Math.min(3.32, width / 3.6);
  const back = arena.extent.height - innerEdge;
  const at = (s: number, inset: number) =>
    west ? { x: innerEdge + inset, y: from + s } : { x: from + s, y: back - inset };
  const rect = {
    ...at(0, west ? 0.05 : 0.09),
    width: west ? 0.04 : width,
    height: west ? width : 0.04,
  };
  const a = project(at(0, 0.05)),
    b = project(at(width, 0.05));
  const tone = look.glow ?? look.stage?.[0] ?? look.light;
  const edge = mix(tone, "#fff9e8", 0.32);
  // The night pass adds 2.5 times the incident light to the room ambient.
  // Allow less fill on the luminous glass in pale rooms such as Air.
  const fillLight = 0.38 - brightness(look.ambient) * 0.34;
  const { finish, trim, lower } = look.walls;
  const grille = ["shoji", "timber", "logs", "drape"].includes(finish);
  const utility = ["brick", "concrete", "hull", "plates", "block"].includes(finish);
  const colour = utility ? look.metal : trim;
  const spill: PoolLight[] = [];
  for (const t of [0.25, 0.75]) {
    const centre = at(width * t, 0.96);
    const zone = arena.environment!.zones.find((z) => {
      const r = z.rect;
      return (
        !z.floorUse &&
        z.kind !== "aisle" &&
        z.kind !== "doorway" &&
        r.x <= centre.x &&
        centre.x < r.x + r.width &&
        r.y <= centre.y &&
        centre.y < r.y + r.height
      );
    });
    if (zone)
      spill.push({
        kind: "pool",
        centre,
        bounds: zone.rect,
        sourceZ: base + 0.22,
        radius: Math.min(width * 0.48, 5.4),
        color: lightOf(t < 0.5 ? tone : (look.stage?.[1] ?? look.light)),
        intensity: 0.47 * lampStrength(look),
      });
  }
  return [
    {
      id: "room-gallery",
      owners: [],
      rect,
      thin: true,
      spill,
      elevation: { bottom: base, top: base + height },
      bounds: {
        x: a.x - 2,
        y: Math.min(a.y, b.y) - (height + base) * ppm - 2,
        width: b.x - a.x + 4,
        height: Math.abs(a.y - b.y) + height * ppm + 4,
      },
      paint(ctx, pass) {
        ctx.save();
        ctx.transform(
          (b.x - a.x) / width,
          (b.y - a.y) / width,
          0,
          ppm,
          a.x,
          a.y - (base + height) * ppm,
        );
        const fill = (x: number, y: number, w: number, h: number, color: string) => {
          ctx.fillStyle = color;
          ctx.fillRect(x, y, w, h);
        };
        const rail = utility ? 0.26 : 0.16;
        const reveal = height - 2 * rail;
        const bays = Math.max(3, Math.round(width / (grille ? 1.55 : utility ? 2.5 : 3.8)));
        const pitch = width / bays;
        const photo = (alpha: number) => {
          ctx.save();
          ctx.globalAlpha *= alpha;
          const w = image.naturalWidth,
            h = image.naturalHeight;
          const crop = Math.min(h * 0.325, (w * reveal) / (width - 0.3));
          ctx.drawImage(image, 0, h * 0.016, w, crop, 0.15, rail, width - 0.3, reveal);
          ctx.restore();
        };
        if (pass === "albedo") {
          fill(0, 0, width, height, shade(lower, 0.46));
          photo(1);
          // Angle of the protective glass, with a heavier gasket at the sill.
          const glass = ctx.createLinearGradient(0, 0, 0, height);
          glass.addColorStop(0, "#05060fb0");
          glass.addColorStop(0.22, "#080a1600");
          glass.addColorStop(0.8, "#07112612");
          glass.addColorStop(1, "#030819bb");
          ctx.fillStyle = glass;
          ctx.fillRect(0, 0, width, height);
          // Shallow hood, polished sill and metal uprights with a lit bevel.
          fill(0, 0, width, 0.07, colour);
          fill(0, rail, width, 0.15, "#02061075");
          fill(0, height - rail, width, 0.075, shade(colour, 0.76));
          for (let i = 0; i <= bays; i++) {
            const x = i * pitch;
            const w = utility ? 0.16 : 0.09;
            fill(
              Math.max(0, x - w / 2),
              0,
              i === 0 || i === bays ? w / 2 : w,
              height,
              shade(lower, 0.62),
            );
            fill(Math.max(0, x - w / 2), 0, 0.028, height, colour);
            if (grille && i < bays) {
              for (let k = 1; k <= 3; k++)
                fill(x + (pitch * k) / 4, rail, 0.028, reveal, veil(lower, 0.82));
              fill(x, rail + reveal * 0.75, pitch, 0.045, lower);
            }
            if (utility && i < bays) {
              for (let k = 0; k < 8; k++) fill(x + 0.17 + k * 0.09, 0.095, 0.052, 0.12, "#05070a");
              fill(x + pitch - 0.39, 0.08, 0.22, 0.11, colour);
            }
          }
        } else if (pass === "light") {
          fill(0, 0, width, height, veil(mix(tone, "#fff2da", 0.77), fillLight));
        } else {
          photo(0.26);
          // A broken diode rail, with glow confined to the metal surround.
          for (let i = 0; i < bays; i++) {
            const x = i * pitch + 0.12;
            fill(x, height - rail - 0.14, pitch - 0.24, 0.26, veil(tone, 0.18));
            fill(x, height - rail - 0.04, pitch - 0.24, 0.052, veil(edge, 0.86));
            if (utility) fill(x + pitch - 0.5, 0.1, 0.15, 0.055, tone);
            else fill(x, 0.06, pitch - 0.24, 0.028, veil(tone, 0.6));
          }
        }
        ctx.restore();
      },
    },
  ];
}
