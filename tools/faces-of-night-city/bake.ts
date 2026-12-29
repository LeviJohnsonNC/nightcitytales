import { mkdir } from "node:fs/promises";
import sharp from "sharp";
import { encode } from "./encode";
import { stage } from "./stage";
import { takes } from "./takes";

const [id, folder = "faces.local/render", ...stills] = process.argv.slice(2);
const take = takes[id];
if (!take) throw new Error("Choose " + Object.keys(takes).join(", "));
await mkdir(folder, { recursive: true });
const path = folder + "/" + id;
if (stills.length) {
  const { width, height, frame } = await stage(take, process.env["DRAFT"] ? 1 : 2);
  for (const key of stills) {
    await sharp(frame(Number(key)), { raw: { width, height, channels: 3 } })
      .png()
      .toFile(path + "-" + key + ".png");
  }
} else {
  await encode(take, [
    {
      file: path + ".webm",
      filter: "scale=if(gt(ih\\,iw)\\,864\\,1024):-2:flags=lanczos",
      crf: 24,
    },
  ]);
}
