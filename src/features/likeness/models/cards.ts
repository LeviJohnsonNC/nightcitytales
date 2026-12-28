/** Draw the older campaign board's fixed poses with the same costume
 * as a live encounter. Keep the original cell, camera, muzzle and clock.
 * The result is an ordinary cut sheet, so playback and game state are
 * unchanged. This module is loaded only on demand. */
import { bonesOf, REST } from "@/features/play/people/bones";
import { BUILT } from "@/features/play/people/figureParts";
import { POSES } from "@/features/play/people/sheetPoses";
import { skeleton } from "@/features/play/people/skeleton";
import { PERSON_CELL, WEAPON_POSES, type PoseName } from "@/features/play/people/peopleSheet";
import type { Appearance, WeaponKind } from "@/features/play/people/appearance";
import { figureOf } from "@/features/skirmish/skirmishCast";
import { leant, photograph } from "@/features/skirmish/figures/portrait";
import { Studio, TO, WIDE, type Sitter } from "@/features/skirmish/figures/studio";
import { clothing } from "../dress";

type Cell = { pose: PoseName; name: string; back: boolean; data: Uint8ClampedArray };
const { width, height, foot, metre } = PERSON_CELL;
const pitch = (31 * Math.PI) / 180 - Math.asin(TO[2]);
const loose = new Float32Array([0.69, 0.54, 0.5, 0.46, 0.75, 0.55, 0.51, 0.46]);

// Share the temporary canvas across a group, including successive
// portraits. Let the browser reclaim it once the cutouts are on the board.
let current: Studio | undefined;
let retire: ReturnType<typeof setTimeout> | undefined;
let drawing = 0;
async function borrow<T>(work: (studio: Studio) => Promise<T>) {
  const studio = (current ??= new Studio(1024, 1024));
  clearTimeout(retire);
  drawing++;
  try {
    return await work(studio);
  } finally {
    if (--drawing === 0)
      retire = setTimeout(() => {
        if (current === studio) current = undefined;
        studio.dispose();
      }, 8500);
  }
}
export function prepare(look: Appearance, weapon: WeaponKind | null) {
  const { body, head, held } = figureOf(look, weapon);
  const parts = clothing(look, body, head, weapon);
  const ready = held ? [...parts, { part: held, colors: look.colors }] : parts;
  const frame = BUILT[body]!;
  const rest = bonesOf(skeleton(REST, frame));
  function actor(id: string, pose: PoseName, heading: number, tilt?: number): Sitter {
    const armed = weapon && WEAPON_POSES[pose] !== "none";
    const bones = bonesOf(skeleton(POSES[pose], frame));
    return {
      id,
      parts: armed ? ready : parts,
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
    ready,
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
      group.flatMap(({ look, weapon }) => prepare(look, weapon).ready.map((p) => p.part)),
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
    await studio.load(
      rig.ready.map((p) => p.part),
      [look],
      "room",
    );
    return badge(studio, rig);
  });
}
export async function impressions(
  look: Appearance,
  weapon: WeaponKind | null,
  cells: readonly Cell[],
) {
  return borrow(async (studio) => {
    const rig = prepare(look, weapon);
    await studio.load(
      rig.ready.map((p) => p.part),
      [look],
      "room",
    );
    const face = badge(studio, rig);
    const pad = document.createElement("canvas");
    const across = 4;
    pad.width = width * across;
    pad.height = height * 2;
    const pen = pad.getContext("2d", { willReadFrequently: true })!;
    pen.imageSmoothingQuality = "high";
    const scale = 2;
    for (let i = 0; i < cells.length; i += across * 2) {
      const batch = cells.slice(i, i + across * 2);
      const cast = batch.map(rig.cell);
      const cuts = studio.draw(cast, (metre * scale) / WIDE);
      const by = studio.scale * scale;
      pen.clearRect(0, 0, pad.width, pad.height);
      for (const [n, c] of batch.entries()) {
        const x = (n % across) * width,
          y = Math.floor(n / across) * height;
        const patch = cuts.get(c.name)!;
        pen.save();
        pen.beginPath();
        pen.rect(x, y, width, height);
        pen.clip();
        pen.drawImage(
          studio.canvas,
          patch.x,
          patch.y,
          patch.width,
          patch.height,
          x + width * 0.5 - patch.footX / by,
          y + foot - patch.footY / by,
          patch.width / by,
          patch.height / by,
        );
        pen.restore();
      }
      const data = pen.getImageData(0, 0, pad.width, pad.height).data;
      for (const [n, c] of batch.entries()) {
        const start = ((n % across) * width + Math.floor(n / across) * height * pad.width) * 4;
        for (let row = 0; row < height; row++) {
          const from = start + row * pad.width * 4;
          c.data.set(data.subarray(from, from + width * 4), row * width * 4);
        }
        if (!c.data.some((n, i) => i % 4 === 3 && n > 120)) throw new Error("Empty character pose");
      }
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
    return face;
  });
}
