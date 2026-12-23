/** A quick, rough look at people before baking them:
 *
 *     bun tools/art/people/try.ts out.png idle:front,run2:back nurse/bun nurse/short ...
 *
 * Each `outfit/head[/weapon]` is a woman and then a man, a row of them to a pose. */
import sharp from "sharp";
import looks from "@/data/cast/people-drawn.json";
import { PERSON_CELL, WEAPON_POSES, type PoseName } from "@/features/play/people/peopleSheet";
import { colorTable, type Colors } from "@/features/play/people/peoplePaint";
import { body, headOn, slightBody, slightHead, weapon, type WeaponKind } from "./figure";
import { gloss } from "./gloss";
import { POSES } from "./poses";
import { holdout, render, type Group, type View } from "./sdf";
import { headOf, outfit, type HEADS, type OUTFITS } from "./wardrobe";

const [, , file, shots = "idle:front", ...who] = process.argv;
const views = shots.split(",").map((s) => s.split(":") as [PoseName, View]);
const both = process.env["ONE"] ? [true] : [true, false];
const people = who.flatMap((w) => both.map((woman) => [w.split("/"), woman] as const));
const across = Number(process.env["COLS"] ?? 12);
const cut = process.env["WIDE"] ? { x: 0, w: 192, y: 0, h: 208 } : { x: 36, w: 120, y: 24, h: 172 };
const cols = Math.min(across, people.length * views.length);
const rows = Math.ceil((people.length * views.length) / across);
const out = Buffer.alloc(cols * cut.w * rows * cut.h * 3, 0);
const wardrobe = looks.outfits as unknown as Record<string, { colors: Colors[] }>;
const hats = looks.heads.hats as Record<string, string[]>;
const pick = <T>(list: readonly T[], n: number) => list[n % list.length]!;
let n = 0;
for (const [i, [[clothes, hair, held], woman]] of people.entries())
  for (const [name, view] of views) {
    const pose = POSES[name];
    const look = pick(wardrobe[clothes!]!.colors, i >> 1);
    const skin = pick(looks.skin, i * 3 + 1);
    const table = colorTable({ skin, ...look });
    const top = colorTable({
      skin,
      hair: pick([...looks.hair.natural, ...looks.hair.dyed], i * 5),
      top: look.top ?? "#555555",
      extra: pick(["#33404f", "#c4702c", "#8d3a34", "#5a6b5a"], i >> 1),
      ...(hats[hair!] && { extra: pick(hats[hair!]!, i >> 1) }),
    });
    const layers: [Group[], Group[], Uint8ClampedArray][] = [
      [body(outfit(clothes as keyof typeof OUTFITS, woman), pose), slightHead(pose), table],
      [
        [
          ...headOn(headOf(hair as keyof typeof HEADS, woman), pose),
          ...holdout(slightBody(pose, woman)),
        ],
        [],
        top,
      ],
    ];
    if (held && WEAPON_POSES[name] !== "none")
      layers.push([
        [
          ...weapon(held as WeaponKind, pose),
          ...holdout([...slightBody(pose), ...slightHead(pose)]),
        ],
        [],
        colorTable({}),
      ]);
    const ox = (n % across) * cut.w,
      oy = Math.floor(n / across) * cut.h;
    n++;
    for (let y = 0; y < cut.h; y++)
      for (let x = 0; x < cut.w; x++)
        out.set(
          process.env["DARK"] ? [34, 33, 44] : [72, 76, 86],
          ((oy + y) * cols * cut.w + ox + x) * 3,
        );
    for (const [draw, shade, colors] of layers) {
      const r = render(draw, view, PERSON_CELL, gloss, 2, shade);
      for (let y = 0; y < cut.h; y++)
        for (let x = 0; x < cut.w; x++) {
          const at = (y + cut.y) * PERSON_CELL.width + x + cut.x,
            a = r.alpha[at]!;
          if (!a) continue;
          const o = ((oy + y) * cols * cut.w + ox + x) * 3;
          const t = (r.made[at]! * 256 + Math.round(r.value[at]! * 255)) * 3;
          for (let c = 0; c < 3; c++) out[o + c] = out[o + c]! * (1 - a) + colors[t + c]! * a;
        }
    }
  }
await sharp(out, { raw: { width: cols * cut.w, height: rows * cut.h, channels: 3 } })
  .resize({
    width: Math.round(cols * cut.w * Number(process.env["ZOOM"] ?? 1)),
    kernel: "lanczos3",
  })
  .png()
  .toFile(file!);
