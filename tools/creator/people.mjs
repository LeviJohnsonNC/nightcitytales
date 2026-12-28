// The three people on the gender buttons (public/images/creator/sex-*.webp).
// The game's own figure, lit from behind, so the choice is somebody and not a symbol.
// Run `bun run dev`, then: node tools/creator/people.mjs [http://localhost:8080]
// Needs Playwright's Chromium and ImageMagick's `convert`.
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");

const [base = "http://localhost:8080", only] = process.argv.slice(2);
const dir = mkdtempSync(join(tmpdir(), "people-"));
const browser = await chromium.launch({
  ...(process.env.CHROMIUM && { executablePath: process.env.CHROMIUM }),
  args: [
    "--use-gl=angle",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
    "--ignore-gpu-blocklist",
  ],
});
const page = await browser.newPage();
await page.goto(`${base}/style`, { waitUntil: "networkidle" });

const PEOPLE = {
  male: {
    outfit: "nomad_leathers",
    manner: "steady",
    turn: 26,
    face: {
      ...{ frame: "straight", height: 184, build: "athletic", skin: "#935741", face: "square" },
      ...{ hair: "fade", color: "#17151e", beard: "stubble", brow: "heavy", scar: "brow" },
      ...{ metal: "earrings", ink: "circuit", iris: "#ea8a25" },
    },
  },
  female: {
    outfit: "gang_colors",
    manner: "steady",
    turn: -22,
    face: {
      ...{ frame: "curved", height: 171, build: "athletic", skin: "#c98b65", face: "heart" },
      ...{ hair: "bob", color: "#17151e", accent: "#ff499d", brow: "arched", makeup: "plum" },
      ...{ metal: "both", iris: "#17b7ad" },
    },
  },
  nonbinary: {
    outfit: "asia_pop",
    manner: "steady",
    turn: 18,
    face: {
      ...{ frame: "straight", height: 173, build: "lean", skin: "#784335", face: "heart" },
      ...{ hair: "undercut", length: "longer", color: "#8b49e6", accent: "#2fe8ff" },
      ...{ brow: "fine", makeup: "liner", metal: "septum", iris: "#a6ffff" },
    },
  },
};
for (const [name, who] of Object.entries(PEOPLE)) {
  if (only && only !== name) continue;
  const url = await page.evaluate(async ({ outfit, manner, turn, face }) => {
    const { dressed } = await import("/src/features/creator/figureLook.ts");
    const { Preview } = await import("/src/features/likeness/preview.ts");
    const { BASE_FACE } = await import("/src/engine/likeness.ts");
    const canvas = document.createElement("canvas");
    canvas.width = 720;
    canvas.height = 960;
    const view = new Preview(canvas);
    const look = dressed({ role: "solo", outfit, manner, face: { ...BASE_FACE, ...face } });
    await view.dress(look, "still");
    view.view(turn, true, "neon", true);
    const picture = canvas.toDataURL("image/png");
    view.dispose();
    return picture;
  }, who);
  const shot = join(dir, `${name}.png`);
  writeFileSync(shot, Buffer.from(url.split(",")[1], "base64"));
  execFileSync("convert", [
    ...[shot, "-crop", "468x624+126+108", "+repage", "-resize", "360x480", "-quality", "84"],
    `public/images/creator/sex-${name}.webp`,
  ]);
  console.log(name);
}
await browser.close();
