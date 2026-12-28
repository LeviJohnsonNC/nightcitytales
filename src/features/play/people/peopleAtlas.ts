/** Somebody put together from their body and head, for their picture.
 *
 * The parts are read once, colored on this side and laid over each other into one small
 * sheet that holds only the poses they need, each cut down to what is drawn in it. */
import { paintSurface } from "../courtyard/staticTexture";
import { partsOf, type Appearance } from "./appearance";
import { colorIn, colorTable } from "./peoplePaint";
import { PERSON_CELL, poseCell, SHEET, SHEET_COLUMNS, type PoseName } from "./peopleSheet";

const { width: W, height: H } = PERSON_CELL;
type Cut = {
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
  left: number;
  top: number;
};
export type Figure = {
  look: Appearance;
  sheet: HTMLCanvasElement;
  cuts: Cut[];
};
export const frameName = (pose: PoseName, back: boolean) => `${pose}/${back ? "b" : "f"}`;

const partUrl = (part: string, made = false) => `/images/people/${part}${made ? ".made" : ""}.webp`;

type Files = Map<string, Promise<Blob>>;
function load(files: Files, url: string): Promise<Blob> {
  let file = files.get(url);
  if (!file) {
    file = fetch(url).then((answer) => {
      if (!answer.ok) throw new Error(`No picture at ${url}`);
      return answer.blob();
    });
    // Whichever fails first is the answer; the rest are not to complain about it as well.
    file.catch(() => {});
    files.set(url, file);
  }
  return file;
}
const loadParts = (files: Files, parts: readonly string[]) =>
  parts.map((part) => ({
    part,
    both: [load(files, partUrl(part)), load(files, partUrl(part, true))] as const,
  }));
/** Exact values: one of the two says what each pixel is made of. */
const decode = async (file: Promise<Blob>) =>
  createImageBitmap(await file, { premultiplyAlpha: "none", colorSpaceConversion: "none" });

let scratch: ReturnType<typeof paintSurface>[] | undefined;
/** The pixels of a part, a cell at a time. Both sheets go through the same two canvases. */
function reader(lit: ImageBitmap, made: ImageBitmap) {
  scratch ??= [paintSurface(SHEET.width, SHEET.height), paintSurface(SHEET.width, SHEET.height)];
  const [light, matter] = [lit, made].map((image, i) => {
    const { context } = scratch![i]!;
    context.clearRect(0, 0, SHEET.width, SHEET.height);
    context.drawImage(image, 0, 0);
    image.close();
    return (cell: number) =>
      context.getImageData((cell % SHEET_COLUMNS) * W, Math.floor(cell / SHEET_COLUMNS) * H, W, H)
        .data;
  });
  return { light: light!, matter: matter! };
}

/** Lay one picture over another, both with their alpha apart. */
export function layOver(under: Uint8ClampedArray, over: Uint8ClampedArray): void {
  for (let i = 0; i < over.length; i += 4) {
    const a = over[i + 3]! / 255;
    if (!a) continue;
    const b = (under[i + 3]! / 255) * (1 - a),
      all = a + b;
    for (let c = 0; c < 3; c++) under[i + c] = (over[i + c]! * a + under[i + c]! * b) / all;
    under[i + 3] = all * 255;
  }
}

/** The part of a cell anything is drawn in, on even numbers so that half of it is whole. */
export function inkIn(data: Uint8ClampedArray, width: number = W, height: number = H) {
  let [left, top, right, bottom] = [width, height, 0, 0];
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++)
      if (data[(y * width + x) * 4 + 3]! > 3) {
        left = Math.min(left, x);
        right = Math.max(right, x + 1);
        top = Math.min(top, y);
        bottom = Math.max(bottom, y + 1);
      }
  if (right <= left) return { left: 0, top: 0, width: 2, height: 2 };
  const even = (n: number) => n + (n % 2);
  left -= left % 2;
  top -= top % 2;
  return { left, top, width: even(right - left), height: even(bottom - top) };
}

const ACROSS = 1024;
const GAP = 4;

export async function paintFigure(
  look: Appearance,
  /** The poses that are wanted. */
  poses: readonly PoseName[],
  files: Files = new Map(),
): Promise<Figure> {
  const cells = poses.flatMap((pose) =>
    [false, true].map((back) => ({
      pose,
      name: frameName(pose, back),
      cell: poseCell(pose, back),
      data: new Uint8ClampedArray(W * H * 4),
    })),
  );
  for (const { part, both } of loadParts(files, partsOf(look))) {
    // Both are read before anybody else can use the canvases they go through.
    const pixels = reader(await decode(both[0]), await decode(both[1]));
    const kind = part.split("/")[0];
    const table = colorTable(kind === "head" ? { ...look.colors, ...look.hat } : look.colors);
    for (const { pose, cell, data } of cells) {
      const over = pixels.light(cell);
      colorIn(over, pixels.matter(cell), table);
      layOver(data, over);
    }
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
  // Tallest first, a shelf at a time.
  let [x, y, shelf] = [0, 0, 0];
  const packed = cells
    .map((c) => ({ ...c, ink: inkIn(c.data) }))
    .sort((a, b) => b.ink.height - a.ink.height)
    .map(({ name, data, ink }) => {
      if (x + ink.width > ACROSS) [x, y, shelf] = [0, y + shelf + GAP, 0];
      const cut: Cut = { name, x, y, ...ink };
      x += ink.width + GAP;
      shelf = Math.max(shelf, ink.height);
      return { cut, data };
    });
  const tall = y + shelf + GAP;
  const full = paintSurface(ACROSS, tall + (tall % 2));
  for (const { cut, data } of packed)
    full.context.putImageData(
      new ImageData(data as Uint8ClampedArray<ArrayBuffer>, W, H),
      cut.x - cut.left,
      cut.y - cut.top,
      cut.left,
      cut.top,
      cut.width,
      cut.height,
    );
  return { look, sheet: full.canvas, cuts: packed.map((p) => p.cut) };
}
