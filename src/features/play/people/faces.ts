/** Somebody's face, cut from their own drawing. */
import { paintSurface } from "../courtyard/staticTexture";
import { frameName, type Figure } from "./peopleAtlas";

/** Head and shoulders, in pixels of the drawing. Badges are 42 by 48. */
const BUST = { width: 42, height: 48 };

/** Where the head is in a drawing: the top of it, and the middle of what is up there. */
export function headIn(alpha: (x: number, y: number) => number, width: number, height: number) {
  let top = -1;
  let [sum, n] = [0, 0];
  for (let y = 0; y < height && (top < 0 || y < top + 14); y++)
    for (let x = 0; x < width; x++)
      if (alpha(x, y) > 120) {
        if (top < 0) top = y;
        sum += x;
        n++;
      }
  return n ? { x: sum / n, y: top } : null;
}

export function bustOf(figure: Figure): string | null {
  const cut = figure.cuts.find((c) => c.name === frameName("idle", false));
  if (!cut) return null;
  const context = figure.sheet.getContext("2d")!;
  const { data } = context.getImageData(cut.x, cut.y, cut.width, cut.height);
  const head = headIn((x, y) => data[(y * cut.width + x) * 4 + 3]!, cut.width, cut.height);
  if (!head) return null;
  const out = paintSurface(BUST.width * 2, BUST.height * 2);
  out.context.imageSmoothingQuality = "high";
  const from = { x: Math.round(head.x - BUST.width / 2), y: head.y - 6 };
  out.context.drawImage(
    figure.sheet,
    cut.x,
    cut.y,
    cut.width,
    cut.height,
    -from.x * 2,
    -from.y * 2,
    cut.width * 2,
    cut.height * 2,
  );
  return out.canvas.toDataURL("image/webp", 0.9);
}
