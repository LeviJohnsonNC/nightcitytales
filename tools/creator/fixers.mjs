/**
 * The six fixers, moving without ever stopping.
 *
 * Their films start and end on nearly the same pose. This dissolves the last moment of each
 * into its first, so it plays round and round with no seam, and cuts a small one of the face
 * for the corner of every other scene. Run with ffmpeg on the path:
 *   node tools/creator/fixers.mjs
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, statSync } from "node:fs";

const FROM = "public/images/faces-of-night-city";
const TO = "public/images/creator";
/** Seconds of the end laid over the start. */
const SEAM = 0.9;
/** Where the face is in each film: left, top and side of a square, in pixels of 864 by 1152. */
const FACES = {
  dinh: [150, 0, 560],
  ilsa: [150, 0, 560],
  kit: [180, 0, 560],
  rosalind: [170, 40, 560],
  tally: [170, 0, 560],
  yuri: [130, 0, 560],
};

mkdirSync(TO, { recursive: true });
const run = (command, args) => execFileSync(command, args, { encoding: "utf8" }).trim();
for (const [who, [x, y, side]] of Object.entries(FACES)) {
  const film = `${FROM}/${who}.webm`;
  const long = Number(
    run("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", film]),
  );
  const loop =
    `[0:v]fps=24,format=yuv420p,split[a][b];` +
    `[a]trim=start=${SEAM},setpts=PTS-STARTPTS[body];` +
    `[b]trim=end=${SEAM},setpts=PTS-STARTPTS[head];` +
    `[body][head]xfade=transition=fade:duration=${SEAM - 0.05}:offset=${(long - 2 * SEAM).toFixed(3)}`;
  const make = (name, size, crf) => {
    const file = `${TO}/fixer-${who}${name}.webm`;
    run("ffmpeg", [
      ...["-v", "error", "-y", "-i", film, "-filter_complex", `${loop},${size}[out]`],
      ...["-map", "[out]", "-an", "-c:v", "libvpx-vp9", "-b:v", "0", "-crf", String(crf)],
      ...["-row-mt", "1", "-cpu-used", "2", "-g", "240", file],
    ]);
    console.log(file, `${Math.round(statSync(file).size / 1024)} KB`);
  };
  make("", "scale=720:960", 36);
  make("-face", `crop=${side}:${side}:${x}:${y},scale=176:176`, 36);
}
