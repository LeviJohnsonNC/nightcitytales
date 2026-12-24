/** Draw the people.
 *
 *     bun run tools/art/people/bake.ts               everything (about ten minutes on four cores)
 *     bun run tools/art/people/bake.ts body/nurse    only what starts with that
 *     bun run tools/art/people/bake.ts fight         only the second sheets (`FIGHT_PARTS`)
 *
 * Writes `public/images/people/<kind>/<name>.webp`, how lit each pixel is, and
 * `<name>.made.webp`, what it is made of (and the same pair again as `<name>.fight` for the
 * second sheet, `FIGHT_POSE_NAMES`), plus where every weapon's muzzle is
 * (`src/features/play/people/muzzles.json`). Nothing here is random: the same shapes
 * always come out as the same pictures. */
import { mkdirSync, writeFileSync } from "node:fs";
import { cpus } from "node:os";
import sharp from "sharp";
import {
  FIGHT_PARTS,
  FIGHT_POSE_NAMES,
  FULL_SHEETS,
  MADE_STEP,
  PERSON_CELL,
  POSE_NAMES,
  SHEET,
  SHEET_COLUMNS,
  WEAPON_POSES,
  poseCell,
  type PoseName,
} from "@/features/play/people/peopleSheet";
import { body, headOn, muzzle, slightBody, slightHead, weapon, WEAPONS } from "./figure";
import type { WeaponKind } from "./figure";
import { gloss } from "./gloss";
import { POSES } from "./poses";
import { holdout, onScreen, render, type Group, type View } from "./sdf";
import { HEADS, OUTFITS, headOf, outfit } from "./wardrobe";

type Job = {
  name: string;
  poses?: readonly PoseName[];
  draw: (pose: PoseName) => { draw: Group[]; shade?: Group[] } | null;
};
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
  ...WEAPONS.map((kind) => ({
    name: `weapon/${kind}`,
    draw: (pose: PoseName) =>
      WEAPON_POSES[pose] === "none" || !held(kind, pose)
        ? null
        : {
            draw: [
              ...weapon(kind, POSES[pose]),
              ...holdout([...slightBody(POSES[pose]), ...slightHead(POSES[pose])]),
            ],
          },
  })),
];
jobs.push(
  ...jobs
    .filter((j) => (FIGHT_PARTS as readonly string[]).includes(j.name))
    .map((j) => ({ ...j, name: `${j.name}.fight`, poses: FIGHT_POSE_NAMES })),
);
/** A rifle is only ever drawn the way a rifle is held, and a pistol the way a pistol is. */
function held(kind: WeaponKind, pose: PoseName): boolean {
  const need = WEAPON_POSES[pose];
  const long = ["shotgun", "rifle", "launcher", "bow"].includes(kind);
  const blunt = ["knife", "sword", "club"].includes(kind);
  if (need === "long") return long;
  if (need === "pistol") return !long && !blunt;
  if (need === "melee") return blunt;
  return true;
}

async function make(job: Job): Promise<void> {
  const { width: w, height: h } = PERSON_CELL;
  const lit = Buffer.alloc(SHEET.width * SHEET.height * 4);
  const made = Buffer.alloc(SHEET.width * SHEET.height * 3);
  for (const pose of job.poses ?? POSE_NAMES) {
    const got = job.draw(pose);
    if (!got) continue;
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
const mine = jobs.filter((j) => (only === "fight" ? !!j.poses : j.name.startsWith(only)));
if (!parts) {
  for (const kind of ["body", "head", "weapon"])
    mkdirSync(`${FULL_SHEETS}/${kind}`, { recursive: true });
  const muzzles: Record<string, Record<string, number[]>> = {};
  for (const kind of WEAPONS)
    for (const pose of [...POSE_NAMES, ...FIGHT_POSE_NAMES]) {
      if (!/^(fire|strike|down)/.test(pose) || !held(kind, pose)) continue;
      const tip = muzzle(kind, POSES[pose]);
      (muzzles[kind] ??= {})[pose] = (["front", "back"] as View[]).flatMap((view) =>
        onScreen(tip, view, PERSON_CELL).map(Math.round),
      );
    }
  writeFileSync(
    "src/features/play/people/muzzles.json",
    `${JSON.stringify({ _note: "Written by tools/art/people/bake.ts: front x, y, back x, y in a cell.", ...muzzles }, null, 2)}\n`,
  );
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
