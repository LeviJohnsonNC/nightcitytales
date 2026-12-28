/** Draw the people.
 *
 *     bun run tools/art/people/bake.ts               everything (about ten minutes on four cores)
 *     bun run tools/art/people/bake.ts body/nurse    only what starts with that
 *
 * Writes `public/images/people/<kind>/<name>.webp`, how lit each pixel is, and
 * `<name>.made.webp`, what it is made of. Nothing here is random: the same shapes
 * always come out as the same pictures. */
import { mkdirSync } from "node:fs";
import { cpus } from "node:os";
import sharp from "sharp";
import {
  FULL_SHEETS,
  MADE_STEP,
  PERSON_CELL,
  POSE_NAMES,
  SHEET,
  SHEET_COLUMNS,
  poseCell,
  type PoseName,
} from "@/features/play/people/peopleSheet";
import { body, headOn, slightBody, slightHead } from "./figure";
import { gloss } from "./gloss";
import { POSES } from "./poses";
import { holdout, render, type Group, type View } from "./sdf";
import { HEADS, OUTFITS, headOf, outfit } from "./wardrobe";

type Job = { name: string; draw: (pose: PoseName) => { draw: Group[]; shade?: Group[] } };
const each = <T extends string>(ids: T[], make: (id: T, woman: boolean) => Job): Job[] =>
  ids.flatMap((id) => [make(id, false), make(id, true)]);

const jobs: Job[] = [
  ...each(Object.keys(OUTFITS) as (keyof typeof OUTFITS)[], (id, woman) => ({
    name: `body/${id}-${woman ? "w" : "m"}`,
    draw: (pose) => ({
      draw: body(outfit(id, woman), POSES[pose]),
      shade: slightHead(POSES[pose]),
    }),
  })),
  ...each(Object.keys(HEADS) as (keyof typeof HEADS)[], (id, woman) => ({
    name: `head/${id}-${woman ? "w" : "m"}`,
    draw: (pose) => ({
      draw: [...headOn(headOf(id, woman), POSES[pose]), ...holdout(slightBody(POSES[pose], woman))],
    }),
  })),
];
async function make(job: Job): Promise<void> {
  const { width: w, height: h } = PERSON_CELL;
  const lit = Buffer.alloc(SHEET.width * SHEET.height * 4);
  const made = Buffer.alloc(SHEET.width * SHEET.height * 3);
  for (const pose of POSE_NAMES) {
    const got = job.draw(pose);
    for (const view of ["front", "back"] as View[]) {
      const r = render(got.draw, view, PERSON_CELL, gloss, 3, got.shade);
      const cell = poseCell(pose, view === "back");
      const x0 = (cell % SHEET_COLUMNS) * w,
        y0 = Math.floor(cell / SHEET_COLUMNS) * h;
      const edge = (x: number, y: number) => r.alpha[y * w + x]! > 0.3;
      if (
        Array.from({ length: w }, (_, x) => edge(x, 0) || edge(x, h - 1)).some(Boolean) ||
        Array.from({ length: h }, (_, y) => edge(0, y) || edge(w - 1, y)).some(Boolean)
      )
        console.warn(`${job.name} ${pose} ${view}: reaches the edge of its cell`);
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          const i = y * w + x,
            o = (y0 + y) * SHEET.width + x0 + x;
          const v = Math.round(r.value[i]! * 255);
          lit[o * 4] = lit[o * 4 + 1] = lit[o * 4 + 2] = v;
          lit[o * 4 + 3] = Math.round(r.alpha[i]! * 255);
          made[o * 3] = made[o * 3 + 1] = made[o * 3 + 2] = r.made[i]! * MADE_STEP;
        }
    }
  }
  const raw = { width: SHEET.width, height: SHEET.height };
  await sharp(lit, { raw: { ...raw, channels: 4 } })
    .webp({ quality: 82, alphaQuality: 90, effort: 6 })
    .toFile(`${FULL_SHEETS}/${job.name}.webp`);
  await sharp(made, { raw: { ...raw, channels: 3 } })
    .webp({ lossless: true, effort: 6 })
    .toFile(`${FULL_SHEETS}/${job.name}.made.webp`);
  console.log(job.name);
}

const only = process.argv[2] ?? "";
const [part, parts] = (process.env["PART"] ?? "").split("/").map(Number);
const mine = jobs.filter((j) => j.name.startsWith(only));
if (!parts) {
  for (const kind of ["body", "head"]) mkdirSync(`${FULL_SHEETS}/${kind}`, { recursive: true });
  const n = Math.min(Number(process.env["CORES"] ?? cpus().length), mine.length);
  const codes = await Promise.all(
    Array.from(
      { length: n },
      (_, i) =>
        Bun.spawn(["bun", import.meta.path, only], {
          env: { ...process.env, PART: `${i + 1}/${n}` },
          stdout: "inherit",
          stderr: "inherit",
        }).exited,
    ),
  );
  if (codes.some(Boolean)) process.exit(1);
} else for (const [i, job] of mine.entries()) if (i % parts === part! - 1) await make(job);
