import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdir } from "node:fs/promises";
import sharp from "sharp";
import { stage, type Take } from "./stage";
import { gio } from "./gio";
import { merle } from "./merle";
import { harlan } from "./harlan";
import { ilsa, ilsaSeated } from "./ilsa";
import { tavi } from "./tavi";
import { gioAlt, lenora } from "./club";
import { merleAlt, winnie } from "./rail";
import { olin, zuzu } from "./rinkside";
import { harlanAlt, inez, ayu } from "./park";
import { kit, kitSeated } from "./kit";
import { tallyTakes } from "./tally";
import { dinhTakes } from "./dinh";
import { rosalindTakes } from "./rosalind";
import { yuriTakes } from "./yuri";
import { anaTakes } from "./ana";
import { boroTakes } from "./boro";
import { meilingTakes } from "./meiling";
import { regTakes } from "./reg";
import { nessTakes } from "./ness";
import { priyaTakes } from "./priya";

const takes: Record<string, Take> = {
  ...priyaTakes,
  ...nessTakes,
  ...regTakes,
  ...meilingTakes,
  ...boroTakes,
  ...anaTakes,
  ...yuriTakes,
  ...rosalindTakes,
  ...dinhTakes,
  ...tallyTakes,
  kit,
  "kit-2": kitSeated(),
  "kit-3": kitSeated(true),
  ayu: ayu(),
  "ayu-day": ayu(false, true),
  "ayu-alt": ayu(true),
  "ayu-alt-day": ayu(true, true),
  inez: inez(),
  "inez-alt": inez(true),
  "harlan-alt": harlanAlt(),
  "harlan-alt-day": harlanAlt(true),
  zuzu: zuzu(),
  "zuzu-alt": zuzu(true),
  olin: olin(),
  "olin-alt": olin(true),
  "merle-alt": merleAlt,
  winnie: winnie(),
  "winnie-alt": winnie(true),
  "gio-alt": gioAlt,
  lenora: lenora(),
  "lenora-alt": lenora(true),
  tavi: tavi(),
  "tavi-alt": tavi(true),
  gio,
  ilsa,
  "ilsa-2": ilsaSeated(),
  "ilsa-3": ilsaSeated(true),
  merle,
  harlan: harlan(),
  "harlan-day": harlan(true),
};
const [id, folder = "faces.local/render", ...stills] = process.argv.slice(2);
const take = takes[id];
if (!take) throw new Error("Choose " + Object.keys(takes).join(", "));
await mkdir(folder, { recursive: true });
const { width, height, frame } = await stage(take, process.env["DRAFT"] ? 1 : 2);
const path = folder + "/" + id;
if (stills.length) {
  for (const key of stills) {
    await sharp(frame(Number(key)), { raw: { width, height, channels: 3 } })
      .png()
      .toFile(path + "-" + key + ".png");
  }
} else {
  const fps = 24;
  const ffmpeg = spawn(
    "ffmpeg",
    [
      "-loglevel",
      "error",
      "-y",
      "-f",
      "rawvideo",
      "-pix_fmt",
      "rgb24",
      "-video_size",
      width + "x" + height,
      "-framerate",
      String(fps),
      "-i",
      "pipe:0",
      "-an",
      "-vf",
      height > width ? "scale=864:-2:flags=lanczos" : "scale=1024:-2:flags=lanczos",
      "-c:v",
      "libvpx-vp9",
      "-row-mt",
      "1",
      "-cpu-used",
      "3",
      "-threads",
      "3",
      "-b:v",
      "0",
      "-crf",
      "24",
      "-pix_fmt",
      "yuv420p",
      path + ".webm",
    ],
    { stdio: ["pipe", "inherit", "inherit"] },
  );
  const result = once(ffmpeg, "close");
  for (let i = 0; i < Math.ceil(take.seconds * fps); i++) {
    if (!ffmpeg.stdin.write(Buffer.from(frame(i / fps)))) await once(ffmpeg.stdin, "drain");
  }
  ffmpeg.stdin.end();
  const [code] = await result;
  if (code !== 0) throw new Error("ffmpeg exited " + code);
}
