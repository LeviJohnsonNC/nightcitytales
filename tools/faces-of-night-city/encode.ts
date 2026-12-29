import { spawn } from "node:child_process";
import { once } from "node:events";
import { stage, type Take } from "./stage";

export const fps = 24;
type Output = { file: string; filter: string; crf: number; deadline?: "good" | "realtime" };

/** One render, one clock, any number of crops. Sample [0, seconds) so a
 * looping film never displays the initial pose twice at the join. */
export async function encode(take: Take, outputs: Output[]) {
  const { width, height, frame } = await stage(take, process.env["DRAFT"] ? 1 : 2);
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
      ...outputs.flatMap(({ file, filter, crf, deadline = "good" }) => [
        "-map",
        "0:v:0",
        "-an",
        "-vf",
        filter,
        "-c:v",
        "libvpx-vp9",
        "-deadline",
        deadline,
        "-row-mt",
        "1",
        "-cpu-used",
        "3",
        "-threads",
        "3",
        "-b:v",
        "0",
        "-crf",
        String(crf),
        "-pix_fmt",
        "yuv420p",
        file,
      ]),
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
