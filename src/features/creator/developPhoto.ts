/**
 * Prints: one that has not come up yet, and a painting cut down to keep.
 *
 * The figure in the mirror is never what is on the file. All that is kept of it is its
 * shadow, in front of a painted room, and it is made on this device for nothing.
 */
import { photoBoxAspect } from "@/features/chargen/polaroidCrop";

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

const paper = (width: number, height: number) => {
  const canvas = document.createElement("canvas");
  [canvas.width, canvas.height] = [width, height];
  return { canvas, g: canvas.getContext("2d")! };
};

/** The figure on plain grey, for somebody painting from it. Nobody else ever sees it. */
export function forThePainter(figure: HTMLCanvasElement): string {
  const { canvas, g } = paper(figure.width, figure.height);
  g.fillStyle = "#4a4c55";
  g.fillRect(0, 0, canvas.width, canvas.height);
  g.drawImage(figure, 0, 0);
  return canvas.toDataURL("image/jpeg", 0.88);
}

/** A painting as it came, cut down to what a page can keep hold of. */
export async function printed(picture: Blob): Promise<string> {
  const at = URL.createObjectURL(picture);
  const img = await loaded(at).finally(() => URL.revokeObjectURL(at));
  if (!img) throw new Error("The picture came back damaged.");
  const { canvas, g } = paper(WIDTH, Math.round((WIDTH / img.naturalWidth) * img.naturalHeight));
  g.imageSmoothingQuality = "high";
  g.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/webp", 0.86);
}

/** Whoever it is as a shadow and nothing else: every bit of them the one flat color. */
async function shadow(figure: HTMLCanvasElement | null, still: string): Promise<HTMLCanvasElement> {
  const { canvas, g } = paper(WIDTH, HEIGHT);
  if (figure) g.drawImage(figure, 0, 0, WIDTH, HEIGHT);
  else {
    const img = await loaded(still);
    if (img) {
      // The stills are full length, with air over the head; this is them from the chest up.
      const h = HEIGHT * 2.9;
      const w = (img.naturalWidth / img.naturalHeight) * h;
      g.drawImage(img, (WIDTH - w) / 2, HEIGHT * 0.15 - h * 0.17, w, h);
    }
  }
  g.globalCompositeOperation = "source-in";
  g.fillStyle = "#07050f";
  g.fillRect(0, 0, WIDTH, HEIGHT);
  return canvas;
}

/** The print as it comes out of the camera: somebody against the light, and no face yet. */
export async function undeveloped(shot: {
  /** The painted room behind them. */
  room: string | null;
  /** The live figure, already cut out, or a still of the clothes for whoever cannot draw one. */
  figure: HTMLCanvasElement | null;
  still: string;
}): Promise<string> {
  const { canvas: print, g } = paper(WIDTH, HEIGHT);
  g.fillStyle = "#1a1430";
  g.fillRect(0, 0, WIDTH, HEIGHT);
  const [room, them] = await Promise.all([
    shot.room ? loaded(shot.room) : null,
    shadow(shot.figure, shot.still),
  ]);
  if (room) {
    const k = Math.max(WIDTH / room.naturalWidth, HEIGHT / room.naturalHeight) * 1.15;
    const [w, h] = [room.naturalWidth * k, room.naturalHeight * k];
    g.filter = "blur(4px) brightness(1.5) saturate(1.25)";
    g.drawImage(room, (WIDTH - w) / 2, (HEIGHT - h) * 0.35, w, h);
    g.filter = "none";
  }
  // One light behind them, so there is an edge to see.
  const lamp = g.createRadialGradient(
    WIDTH / 2,
    HEIGHT * 0.32,
    20,
    WIDTH / 2,
    HEIGHT * 0.36,
    HEIGHT * 0.62,
  );
  lamp.addColorStop(0, "#ff9fcfe0");
  lamp.addColorStop(0.5, "#a06bff80");
  lamp.addColorStop(1, "#1a143000");
  g.fillStyle = lamp;
  g.fillRect(0, 0, WIDTH, HEIGHT);
  g.shadowColor = "#ff5cab";
  g.shadowBlur = 26;
  g.drawImage(them, 0, 0);
  g.shadowBlur = 0;
  // The chemicals are still on it, thinner at the top where it comes up first.
  const wash = g.createLinearGradient(0, 0, 0, HEIGHT);
  wash.addColorStop(0, "#3a2a6a10");
  wash.addColorStop(1, "#150f2a50");
  g.fillStyle = wash;
  g.fillRect(0, 0, WIDTH, HEIGHT);
  return print.toDataURL("image/webp", 0.88);
}
