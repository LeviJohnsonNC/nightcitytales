/** Somebody put together from their body, head and weapon, ready for the board.
 *
 * The parts are read once, colored on this side and laid over each other into one small
 * sheet that holds only the poses they need, each cut down to what is drawn in it. */
import type Phaser from "phaser";
import type { LiveEncounter } from "@/features/campaign/encounterState";
import { paintSurface, uploadSurface } from "../courtyard/staticTexture";
import { appearances, partsOf, weaponIn, type Appearance, type WeaponKind } from "./appearance";
import { colorIn, colorTable } from "./peoplePaint";
import { posesFor } from "./peoplePose";
import {
  PERSON_CELL,
  poseCell,
  SHEET,
  SHEET_COLUMNS,
  WEAPON_POSES,
  type PoseName,
} from "./peopleSheet";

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
  weapon: WeaponKind | null;
  /** Full size, and half for when they are small on the screen. */
  sheets: [HTMLCanvasElement, HTMLCanvasElement];
  cuts: Cut[];
  portrait?: string;
  /** Other poses are made once, on first use, for a mounted board. */
  pose?: (pose: PoseName, back: boolean) => Figure | null;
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

function cellFor(pose: PoseName, back: boolean) {
  return {
    pose,
    name: frameName(pose, back),
    back,
    cell: poseCell(pose, back),
    data: new Uint8ClampedArray(W * H * 4),
  };
}
export async function paintFigure(
  look: Appearance,
  weapon: WeaponKind | null,
  /** Whether they fight, or just the poses that are wanted. */
  fights: boolean | readonly PoseName[],
  files: Files = new Map(),
  fitted = true,
  board?: AbortSignal,
): Promise<Figure> {
  const poses = typeof fights === "boolean" ? posesFor(weapon, fights) : fights;
  const pairs = (names: readonly PoseName[]) =>
    names.flatMap((p) => [cellFor(p, false), cellFor(p, true)]);
  let cells: ReturnType<typeof cellFor>[];
  if (fitted && typeof WebGL2RenderingContext !== "undefined") {
    try {
      const { impressions } = await import("../../likeness/models/cards");
      const opening = board
        ? poses.filter(
            (p) => p === "idle" || p === "guard" || p === "readyRifle" || p === "readyPistol",
          )
        : poses;
      cells = pairs(opening);
      const { face, draw } = await impressions(look, weapon, cells, board);
      const figure = pack(cells, look, weapon);
      figure.portrait = face;
      if (draw)
        figure.pose = (pose, back) => {
          const c = cellFor(pose, back);
          return draw(c) ? pack([c], look, weapon) : null;
        };
      return figure;
    } catch {
      // A lost context can interrupt a batch. Start from clean cells and
      // prepare the complete installed sheet in that case.
    }
  }
  cells = pairs(poses);
  for (const { part, both } of loadParts(files, partsOf(look, weapon))) {
    // Both are read before anybody else can use the canvases they go through.
    const pixels = reader(await decode(both[0]), await decode(both[1]));
    const kind = part.split("/")[0];
    const table = colorTable(
      kind === "head" ? { ...look.colors, ...look.hat } : kind === "weapon" ? {} : look.colors,
    );
    for (const { pose, cell, data } of cells) {
      if (kind === "weapon" && WEAPON_POSES[pose] === "none") continue;
      const over = pixels.light(cell);
      colorIn(over, pixels.matter(cell), table);
      layOver(data, over);
    }
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
  return pack(cells, look, weapon);
}

function pack(
  cells: ReturnType<typeof cellFor>[],
  look: Appearance,
  weapon: WeaponKind | null,
): Figure {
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
  const wide = Math.max(2, ...packed.map((p) => p.cut.x + p.cut.width + GAP));
  const full = paintSurface(wide, tall + (tall % 2));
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
  const half = paintSurface(wide / 2, full.canvas.height / 2);
  half.context.imageSmoothingQuality = "high";
  half.context.drawImage(full.canvas, 0, 0, half.canvas.width, half.canvas.height);
  return {
    look,
    weapon,
    sheets: [full.canvas, half.canvas],
    cuts: packed.map((p) => p.cut),
  };
}

/** Everybody in the fight who is not drawn yet. Their files come together, and are put
 * together one person at a time: the parts are big until they are cut down. */
export async function paintPeople(
  live: LiveEncounter,
  playerWeapon: WeaponKind | null,
  drawn: ReadonlyMap<string, Appearance> = new Map(),
  playerOutfit?: import("./boardOutfit").BoardOutfit,
  board?: AbortSignal,
): Promise<Map<string, Figure>> {
  const files: Files = new Map();
  const suit = playerOutfit ? await import("./boardOutfit") : undefined;
  const people = [...appearances(live, drawn)]
    .filter(([id]) => !drawn.has(id))
    .map(([id, look]) => {
      const { isPlayer, side } = live.state.combatants[id]!;
      const fights = side !== "neutral";
      const weapon = isPlayer ? playerWeapon : fights ? weaponIn(live.data[id]!) : null;
      const fitted =
        isPlayer && playerOutfit && suit ? suit.boardOutfit(live, id, look, playerOutfit) : look;
      return { id, look: fitted, weapon, fights };
    });
  let fitted = typeof WebGL2RenderingContext !== "undefined";
  if (fitted && people.length) {
    try {
      const { warm } = await import("../../likeness/models/cards");
      await warm(people);
    } catch {
      fitted = false;
    }
  }
  if (!fitted) for (const { look, weapon } of people) loadParts(files, partsOf(look, weapon));
  const out = new Map<string, Figure>();
  for (const { id, look, weapon, fights } of people) {
    if (board?.aborted) break;
    out.set(id, await paintFigure(look, weapon, fights, files, fitted, board));
  }
  return out;
}

/** Give the board a figure's two sheets. Every pose keeps the whole cell's size and foot,
 * so nothing that places somebody needs to know how it was cut. */
export function uploadFigure(scene: Phaser.Scene, key: string, figure: Figure): void {
  for (const [i, sheet] of figure.sheets.entries()) {
    const by = i ? 2 : 1;
    const texture = uploadSurface(scene, figureKey(key, !!i), sheet);
    for (const c of figure.cuts)
      texture
        .add(c.name, 0, c.x / by, c.y / by, c.width / by, c.height / by)
        ?.setTrim(W / by, H / by, c.left / by, c.top / by, c.width / by, c.height / by);
  }
}
export const figureKey = (key: string, small: boolean) => (small ? `${key}@half` : key);

/** Keep front and back, shadow and both zoom levels on the same frame.
 * A previously seen pose is just an ordinary Phaser texture lookup. */
export function poseSheet(
  scene: Phaser.Scene,
  key: string,
  figure: Figure | null,
  pose: PoseName,
  back: boolean,
  small: boolean,
) {
  const name = frameName(pose, back);
  const primary = figureKey(key, small);
  if (!figure?.pose || scene.textures.get(primary).has(name))
    return { texture: primary, poseIndex: name };
  const extra = key + "@" + name;
  const texture = figureKey(extra, small);
  if (scene.textures.exists(texture)) return { texture, poseIndex: name };
  try {
    const next = figure.pose(pose, back);
    if (next) {
      uploadFigure(scene, extra, next);
      return { texture, poseIndex: name };
    }
  } catch {
    // The drawing context can be lost independently of Phaser. Continue
    // showing this same person's silhouette until their next good frame.
  }
  return { texture: primary, poseIndex: frameName("idle", back) };
}
