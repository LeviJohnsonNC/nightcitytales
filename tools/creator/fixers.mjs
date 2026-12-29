/**
 * Run from the repo root with Bun and ffmpeg on PATH.
 *   bun tools/creator/fixers.mjs [fixer] [output folder]
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, statSync } from "node:fs";

// Preserve the existing Node entry point for the TypeScript renderer.
if (!process.versions.bun) {
  execFileSync("bun", process.argv.slice(1), { stdio: "inherit" });
} else {
  const { encode } = await import("../faces-of-night-city/encode.ts");
  const { loops } = await import("./fixerLoops.ts");
  const [only, folder = "public/images/creator"] = process.argv.slice(2);
  if (only && !Object.hasOwn(loops, only))
    throw new Error("Choose " + Object.keys(loops).join(", "));
  mkdirSync(folder, { recursive: true });
  for (const [who, take] of Object.entries(loops)) {
    if (only && who !== only) continue;
    const [x, y] = take.crop;
    const path = folder + "/fixer-" + who;
    const outputs = [
      { file: path + ".webm", filter: "scale=720:960:flags=lanczos", crf: 31 },
      {
        file: path + "-face.webm",
        filter: `scale=864:1152:flags=lanczos,crop=560:560:${x}:${y},scale=176:176:flags=lanczos`,
        // At 176px the default mode can code a small movement as a held
        // frame. Preserve the gentle movement through the cut in this crop.
        // Rosalind has a particularly quiet turn under the end of her braid.
        crf: who === "rosalind" ? 24 : 26,
        deadline: "realtime",
      },
    ];
    await encode(take, outputs);
    for (const { file } of outputs)
      console.log(file, Math.round(statSync(file).size / 1024) + " KB");
  }
}
