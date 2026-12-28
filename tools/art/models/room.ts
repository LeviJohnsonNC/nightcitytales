/** bun tools/art/models/room.ts
 * Recompile these alongside the full-size surfaces when the originals change. */
import { mkdir } from "node:fs/promises";
import sharp from "sharp";
import { ROOM_SHEETS, ROOM_WIDTH, ROOM_HEIGHT } from "@/features/likeness/models/room";

const root = "public/images/people/models";
await mkdir(root + "/room", { recursive: true });
for (const name of ROOM_SHEETS) {
  const file = name + ".webp";
  const result = await sharp(root + "/" + file)
    .resize({ width: ROOM_WIDTH, height: ROOM_HEIGHT, fit: "inside", withoutEnlargement: true })
    .webp({ quality: 94, effort: 4, smartSubsample: true })
    .toFile(root + "/room/" + file);
  console.log(file, result.width, result.height, result.size);
}
