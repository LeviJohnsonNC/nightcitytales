/** The faces of the people on the board, cut from the very drawings that stand on it, for
 * the turn order and the target card. Nobody has one until the board has drawn them, and
 * then whoever shows a face is told. */
import { useSyncExternalStore } from "react";
import { paintSurface } from "../courtyard/staticTexture";
import { frameName, type Figure } from "./peopleAtlas";

/** Head and shoulders, in pixels of the drawing. Badges are 42 by 48. */
const BUST = { width: 42, height: 48 };
/** Everybody in the fight that is on the board, by id. There is only ever one. */
let faces: ReadonlyMap<string, string> = new Map();
const listeners = new Set<() => void>();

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

function bustOf(figure: Figure): string | null {
  const cut = figure.cuts.find((c) => c.name === frameName("idle", false));
  if (!cut) return null;
  const context = figure.sheets[0].getContext("2d")!;
  const { data } = context.getImageData(cut.x, cut.y, cut.width, cut.height);
  const head = headIn((x, y) => data[(y * cut.width + x) * 4 + 3]!, cut.width, cut.height);
  if (!head) return null;
  const out = paintSurface(BUST.width * 2, BUST.height * 2);
  out.context.imageSmoothingQuality = "high";
  const from = { x: Math.round(head.x - BUST.width / 2), y: head.y - 6 };
  out.context.drawImage(
    figure.sheets[0],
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

const show = (next: ReadonlyMap<string, string>) => {
  faces = next;
  for (const tell of listeners) tell();
};
/** Another fight is about to be drawn: nobody here is anybody there. */
export const forgetFaces = () => show(new Map());
/** Remember these people's faces, along with everybody's already drawn. */
export function showFaces(people: ReadonlyMap<string, Figure>): void {
  const next = new Map(faces);
  for (const [id, figure] of people) {
    const face = bustOf(figure);
    if (face) next.set(id, face);
  }
  show(next);
}

/** One face, from whoever drew it some other way. */
export const showFace = (id: string, face: string) => show(new Map([...faces, [id, face]]));

/** Somebody's face, once the board has drawn them. */
export function useFace(id: string | undefined): string | null {
  const read = () => (id && faces.get(id)) || null;
  return useSyncExternalStore(
    (tell) => {
      listeners.add(tell);
      return () => void listeners.delete(tell);
    },
    read,
    () => null,
  );
}
