/** Draw the older campaign board's fixed poses with the same costume
 * as a live encounter. Keep the original cell, camera, muzzle and clock.
 * The result is an ordinary cut sheet, so playback and game state are
 * unchanged. This module is loaded only on demand. */
import { bonesOf, REST } from "@/features/play/people/bones";
import { BUILT } from "@/features/play/people/figureParts";
import { holdOf } from "@/features/play/people/peoplePose";
import { POSES } from "@/features/play/people/sheetPoses";
import { skeleton } from "@/features/play/people/skeleton";
import { PERSON_CELL, WEAPON_POSES, type PoseName } from "@/features/play/people/peopleSheet";
import type { Appearance, WeaponKind } from "@/features/play/people/appearance";
import { figureOf } from "@/features/skirmish/skirmishCast";
import { leant, photograph } from "@/features/skirmish/figures/portrait";
import { Studio, TO, type Sitter } from "@/features/skirmish/figures/studio";
import { clothing } from "../dress";

type Cell = { pose: PoseName; name: string; back: boolean; data: Uint8ClampedArray };
const { width, height, foot, metre } = PERSON_CELL;
// MSAA on the scratch canvas resolves the same samples again when
// downscaling. One 2× render keeps the sharp portrait and pose edges.
const scale = 2,
  across = 3;
const cell = { x: width * scale * 0.5, y: foot * scale };
const pitch = (31 * Math.PI) / 180 - Math.asin(TO[2]);
const loose = new Float32Array([0.69, 0.54, 0.5, 0.46, 0.75, 0.55, 0.51, 0.46]);

// Share the temporary canvas across a group, including successive
// portraits. Let the browser reclaim it once the cutouts are on the board.
let current: Studio | undefined;
let retire: ReturnType<typeof setTimeout> | undefined;
let drawing = 0;
const boards = new WeakSet<AbortSignal>();
function release(studio: Studio) {
  if (--drawing === 0)
    retire = setTimeout(() => {
      if (current === studio) {
        current = undefined;
        pixels = undefined;
      }
      studio.dispose();
    }, 8500);
}

async function borrow<T>(work: (studio: Studio) => Promise<T>) {
  const studio = (current ??= new Studio(
    width * across * scale,
    height * 2 * scale,
    undefined,
    false,
  ));
  clearTimeout(retire);
  drawing++;
  try {
    return await work(studio);
  } finally {
    release(studio);
  }
}
export function prepare(look: Appearance, weapon: WeaponKind | null) {
  const { body, head, held } = figureOf(look, weapon);
  const parts = clothing(look, body, head, weapon);
  const ready = held ? [...parts, { part: held, colors: look.colors }] : parts;
  const stowed = look.kit && weapon ? clothing(look, body, head) : parts;
  const frame = BUILT[body]!;
  const rest = bonesOf(skeleton(REST, frame));
  function actor(id: string, pose: PoseName, heading: number, tilt?: number): Sitter {
    const need = WEAPON_POSES[pose];
    const armed = weapon && (need === "any" || need === holdOf(weapon));
    const bones = bonesOf(skeleton(POSES[pose], frame));
    return {
      id,
      parts: armed ? ready : pose === "dead" ? parts : stowed,
      rest,
      heading,
      size: 1,
      fingers: armed || pose === "guard" || pose === "strike" ? undefined : loose,
      low: [0.92, 0.94, 1.02],
      high: [1.12, 1.049, 1.03],
      bones: leant(bones, heading, tilt),
    };
  }
  return {
    wardrobe: [...new Set([...ready, ...stowed].map((p) => p.part))],
    actor,
    cell: ({ name, pose, back }: Pick<Cell, "name" | "pose" | "back">) =>
      actor(name, pose, back ? Math.PI / 2 : 0, pitch),
  };
}
type Request = { look: Appearance; weapon: WeaponKind | null };
export async function warm(group: readonly Request[]) {
  if (!group.length) return;
  await borrow((studio) =>
    studio.load(
      group.flatMap(({ look, weapon }) => prepare(look, weapon).wardrobe),
      group.map((p) => p.look),
      "room",
    ),
  );
}
function badge(studio: Studio, rig: ReturnType<typeof prepare>) {
  const portrait = photograph(
    studio,
    rig.actor("card", "idle", -Math.PI / 4 + 0.36, -0.501),
    168,
    192,
  );
  const pixels = portrait.getContext("2d")!.getImageData(0, 0, 168, 192);
  if (!pixels.data.some((n, i) => i % 4 === 3 && n > 120)) throw new Error("Empty character card");
  return portrait.toDataURL("image/webp", 0.92);
}
export async function card(look: Appearance) {
  return borrow(async (studio) => {
    const rig = prepare(look, null);
    await studio.load(rig.wardrobe, [look], "room");
    return badge(studio, rig);
  });
}
type Rig = ReturnType<typeof prepare>;

// Resolve four premultiplied samples per pixel in the same way on every
// browser. drawImage chooses a different filter on WebKit depending on
// how many other sitters share the source. Never resample the whole page
// to make a single new pose.
let pixels: Uint8Array | undefined;
function render(studio: Studio, rig: Rig, batch: readonly Cell[]) {
  const columns = Math.min(batch.length, across);
  const high = height * scale * Math.ceil(batch.length / columns);
  const wide = width * scale * columns;
  studio.stamp(batch.map(rig.cell), columns, width * scale, height * scale, metre * scale, cell);
  if (!pixels || pixels.length < wide * high * 4) pixels = new Uint8Array(wide * high * 4);
  const bytes = pixels;
  studio.readStamp(wide, high, bytes);
  const pitch = wide * 4;
  for (const [n, c] of batch.entries()) {
    const x0 = (n % columns) * width * scale;
    const y0 = high - 1 - Math.floor(n / columns) * height * scale;
    const dst = c.data;
    let opaque = false;
    for (let y = 0, k = 0; y < height; y++) {
      let at = (y0 - y * scale) * pitch + x0 * 4;
      for (let x = 0; x < width; x++, k += 4, at += 8) {
        const other = at - pitch;
        const alpha = bytes[at + 3]! + bytes[at + 7]! + bytes[other + 3]! + bytes[other + 7]!;
        if (!alpha) continue;
        if (alpha > 480) opaque = true;
        dst[k + 3] = alpha * 0.25;
        const factor = 255 / alpha;
        for (let j = 0; j < 3; j++)
          dst[k + j] =
            factor *
            (bytes[at + j]! + bytes[at + j + 4]! + bytes[other + j]! + bytes[other + j + 4]!);
      }
    }
    if (!opaque) throw new Error("Empty character pose");
  }
}

export async function impressions(
  look: Appearance,
  weapon: WeaponKind | null,
  cells: readonly Cell[],
  board?: AbortSignal,
) {
  return borrow(async (studio) => {
    const rig = prepare(look, weapon);
    await studio.load(rig.wardrobe, [look], "room");
    const face = badge(studio, rig);
    for (let i = 0; i < cells.length; i += across * 2) {
      render(studio, rig, cells.slice(i, i + across * 2));
      if (i + across * 2 < cells.length) await new Promise((resolve) => setTimeout(resolve, 0));
    }
    if (!board || board.aborted) return { face };
    // One hold for the entire mounted board. The same studio can still take
    // a Life portrait, stage a newcomer or prepare a weapon change.
    if (!boards.has(board)) {
      boards.add(board);
      drawing++;
      board.addEventListener("abort", () => release(studio), { once: true });
    }
    return {
      face,
      draw: (cell: Cell) => {
        if (board.aborted) return false;
        render(studio, rig, [cell]);
        return true;
      },
    };
  });
}
