/**
 * The first picture on the file: them, off the camera over the fixer's door.
 *
 * Taken from the live figure on this device, so it costs nothing and is always of who is
 * standing there. The later pictures in the plan are clearer; this one is meant to look
 * like what it is.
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

/** Fill the frame with a picture, holding on to its top. */
function cover(g: CanvasRenderingContext2D, img: HTMLImageElement, grow = 1, top = 0.5): void {
  const k = Math.max(WIDTH / img.naturalWidth, HEIGHT / img.naturalHeight) * grow;
  const [w, h] = [img.naturalWidth * k, img.naturalHeight * k];
  g.drawImage(img, (WIDTH - w) / 2, (HEIGHT - h) * top, w, h);
}

export async function developed(shot: {
  /** The room behind them. */
  room: string | null;
  /** The live figure, already cut out, or a still of the clothes on somebody else. */
  figure: HTMLCanvasElement | null;
  still: string;
}): Promise<string> {
  const print = document.createElement("canvas");
  [print.width, print.height] = [WIDTH, HEIGHT];
  const g = print.getContext("2d")!;
  g.fillStyle = "#0b1118";
  g.fillRect(0, 0, WIDTH, HEIGHT);
  const room = shot.room ? await loaded(shot.room) : null;
  if (room) {
    g.filter = "blur(7px) brightness(0.8)";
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
  // A cheap camera: cold in the shadows, washed out, and drawn in lines.
  g.globalCompositeOperation = "saturation";
  g.fillStyle = "#7d8f8a80";
  g.fillRect(0, 0, WIDTH, HEIGHT);
  g.globalCompositeOperation = "soft-light";
  g.fillStyle = "#39c6bd66";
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
  g.fillText("DOOR 02", 26, HEIGHT - 28);
  g.textAlign = "right";
  g.fillStyle = "#ff6a6a";
  g.fillText("● REC", WIDTH - 26, 44);
  return print.toDataURL("image/webp", 0.86);
}
