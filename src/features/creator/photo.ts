/**
 * Prints: what the camera over the fixer's door saw, and a painting cut down to keep.
 *
 * The door camera's is made from the live figure on this device, so it costs nothing and is
 * always of who is standing there. It is meant to look like what it is.
 */
import { photoBoxAspect } from "@/features/chargen/polaroidCrop";
import type { PortraitMoment } from "@/features/chargen/portraitPrompt";

const WIDTH = 640;
const HEIGHT = Math.round(WIDTH / photoBoxAspect(true));
export const PRINT = { width: WIDTH, height: HEIGHT };

const loaded = (src: string) =>
  new Promise<HTMLImageElement | null>((done) => {
    const img = new Image();
    img.onload = () => done(img);
    img.onerror = () => done(null);
    img.src = src;
  });

/** Fill the frame with a picture, holding on to its top. */
function cover(g: CanvasRenderingContext2D, img: HTMLImageElement, grow = 1, top = 0.5): void {
  const k = Math.max(WIDTH / img.naturalWidth, HEIGHT / img.naturalHeight) * grow;
  const [w, h] = [img.naturalWidth * k, img.naturalHeight * k];
  g.drawImage(img, (WIDTH - w) / 2, (HEIGHT - h) * top, w, h);
}

const paper = (width: number, height: number) => {
  const canvas = document.createElement("canvas");
  [canvas.width, canvas.height] = [width, height];
  return { canvas, g: canvas.getContext("2d")! };
};

/** The figure on plain grey, for somebody painting from it. */
export function forThePainter(figure: HTMLCanvasElement): string {
  const { canvas, g } = paper(figure.width, figure.height);
  g.fillStyle = "#4a4c55";
  g.fillRect(0, 0, canvas.width, canvas.height);
  g.drawImage(figure, 0, 0);
  return canvas.toDataURL("image/jpeg", 0.88);
}

/** A picture somebody sat for: one good lamp, and as much warmth in it as there is in them. */
function lit(g: CanvasRenderingContext2D, cold: number): void {
  g.globalCompositeOperation = "saturation";
  g.fillStyle = `rgb(125 135 150 / ${cold * 0.75})`;
  g.fillRect(0, 0, WIDTH, HEIGHT);
  g.globalCompositeOperation = "soft-light";
  const lamp = g.createLinearGradient(0, 0, WIDTH, HEIGHT * 0.8);
  const warm = 1 - cold;
  lamp.addColorStop(0, `rgb(${170 + 85 * warm} ${205} ${255 - 110 * warm} / 0.62)`);
  lamp.addColorStop(1, `rgb(${40 + 90 * warm} 40 ${120 + 20 * cold} / 0.4)`);
  g.fillStyle = lamp;
  g.fillRect(0, 0, WIDTH, HEIGHT);
  g.globalCompositeOperation = "source-over";
  const edge = g.createRadialGradient(
    WIDTH / 2,
    HEIGHT * 0.4,
    HEIGHT * 0.34,
    WIDTH / 2,
    HEIGHT / 2,
    HEIGHT * 0.86,
  );
  edge.addColorStop(0, "#02060a00");
  edge.addColorStop(1, "#02060ac8");
  g.fillStyle = edge;
  g.fillRect(0, 0, WIDTH, HEIGHT);
}

const KINDS: [string, string][] = [
  ["iVBOR", "png"],
  ["/9j/", "jpeg"],
  ["UklGR", "webp"],
];
/** A painting as it came, cut down to what a browser can keep hold of. */
export async function printed(base64: string): Promise<string> {
  const kind = KINDS.find(([start]) => base64.startsWith(start))?.[1] ?? "png";
  const img = await loaded(`data:image/${kind};base64,${base64}`);
  if (!img) throw new Error("The picture came back damaged.");
  const { canvas, g } = paper(WIDTH, Math.round((WIDTH / img.naturalWidth) * img.naturalHeight));
  g.imageSmoothingQuality = "high";
  g.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/webp", 0.86);
}

export async function developed(shot: {
  moment: PortraitMoment;
  /** The room behind them. */
  room: string | null;
  /** How much of them has gone, out of one: the more there is, the less warmth there is in it. */
  cold?: number;
  /** The live figure, already cut out, or a still of the clothes on somebody else. */
  figure: HTMLCanvasElement | null;
  still: string;
}): Promise<string> {
  const { canvas: print, g } = paper(WIDTH, HEIGHT);
  const morning = shot.moment === "morning";
  const sat = shot.moment === "file";
  const cold = Math.min(1, shot.cold ?? 0);
  g.fillStyle = "#0b1118";
  g.fillRect(0, 0, WIDTH, HEIGHT);
  const room = shot.room ? await loaded(shot.room) : null;
  if (room) {
    g.filter = morning
      ? "blur(9px) brightness(1.3) saturate(0.3)"
      : sat
        ? `blur(8px) brightness(0.62) saturate(${1.15 - cold})`
        : "blur(7px) brightness(0.8)";
    cover(g, room, 1.25, 0.35);
    g.filter = "none";
  }
  // The strip light in the doorway, behind their head.
  const lamp = g.createRadialGradient(
    WIDTH * 0.5,
    HEIGHT * 0.3,
    20,
    WIDTH * 0.5,
    HEIGHT * 0.36,
    380,
  );
  lamp.addColorStop(0, "#9fd6dc88");
  lamp.addColorStop(1, "#9fd6dc00");
  g.fillStyle = lamp;
  g.fillRect(0, 0, WIDTH, HEIGHT);

  if (shot.figure) {
    g.filter = "contrast(1.06) brightness(1.04)";
    g.drawImage(shot.figure, 0, 0, WIDTH, HEIGHT);
    g.filter = "none";
  } else {
    // Nobody's own face can be drawn here, so the light is behind them and it stays dark.
    const still = await loaded(shot.still);
    if (still) {
      // The stills are full length, with air over the head; this is them from the chest up.
      const h = HEIGHT * 2.9;
      const w = (still.naturalWidth / still.naturalHeight) * h;
      g.filter = "brightness(0.16) saturate(0.6)";
      g.drawImage(still, (WIDTH - w) / 2, HEIGHT * 0.15 - h * 0.17, w, h);
      g.filter = "none";
    }
  }
  if (sat) {
    lit(g, cold);
    return print.toDataURL("image/webp", 0.9);
  }
  // A cheap camera: cold in the shadows, washed out, and drawn in lines.
  g.globalCompositeOperation = "saturation";
  g.fillStyle = morning ? "#8a8d9ab0" : "#7d8f8a80";
  g.fillRect(0, 0, WIDTH, HEIGHT);
  g.globalCompositeOperation = "soft-light";
  g.fillStyle = morning ? "#cfe0ff70" : "#39c6bd66";
  g.fillRect(0, 0, WIDTH, HEIGHT);
  g.globalCompositeOperation = "source-over";
  g.fillStyle = "#04080c38";
  for (let y = 0; y < HEIGHT; y += 4) g.fillRect(0, y, WIDTH, 1.5);
  const edge = g.createRadialGradient(
    WIDTH / 2,
    HEIGHT * 0.45,
    HEIGHT * 0.36,
    WIDTH / 2,
    HEIGHT / 2,
    HEIGHT * 0.82,
  );
  edge.addColorStop(0, "#02060a00");
  edge.addColorStop(1, "#02060ad0");
  g.fillStyle = edge;
  g.fillRect(0, 0, WIDTH, HEIGHT);
  g.font = "600 24px 'IBM Plex Mono', monospace";
  g.fillStyle = "#e8fffbdd";
  g.shadowColor = "#000";
  g.shadowBlur = 6;
  g.fillText(morning ? "06:14" : "DOOR 02", 26, HEIGHT - 28);
  g.textAlign = "right";
  g.fillStyle = "#ff6a6a";
  g.fillText("● REC", WIDTH - 26, 44);
  return print.toDataURL("image/webp", 0.86);
}
