// The stills of the ten outfits, on both frames (public/images/creator).
// They are the small pictures an outfit is picked from, the silhouette on the file before
// there is a photograph, and who stands there when a device cannot draw the figure.
// Run `bun run dev`, then: node tools/creator/outfits.mjs [http://localhost:8080] [outfit ...]
// Needs Playwright's Chromium and ImageMagick's `convert`.
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");

const [base = "http://localhost:8080", ...asked] = process.argv.slice(2);
const dir = mkdtempSync(join(tmpdir(), "outfits-"));
const browser = await chromium.launch({
  ...(process.env.CHROMIUM && { executablePath: process.env.CHROMIUM }),
  args: [
    "--use-gl=angle",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
    "--ignore-gpu-blocklist",
  ],
});
// Hold the same first frame through every costume change, including the
// pocket contact. Keep the hands-free pose for inspecting deployed hardware.
const page = await browser.newPage({ reducedMotion: "reduce" });
await page.goto(`${base}/style`, { waitUntil: "networkidle" });
const outfits = asked.length
  ? asked
  : await page.evaluate(async () =>
      (await import("/src/engine/index.ts")).OUTFITS.map((o) => o.id),
    );
// Two people, so the row of them reads as clothes on somebody and not as ten strangers.
const FACES = {
  straight: { height: 180, build: "athletic", skin: "#935741", hair: "fade", color: "#17151e" },
  curved: { height: 171, build: "athletic", skin: "#af7351", hair: "bun", color: "#17151e" },
};
for (const outfit of outfits)
  for (const [frame, face] of Object.entries(FACES)) {
    const url = await page.evaluate(
      async ({ outfit, frame, face }) => {
        const { dressed } = await import("/src/features/creator/figureLook.ts");
        const { Preview } = await import("/src/features/likeness/preview.ts");
        const { BASE_FACE } = await import("/src/engine/likeness.ts");
        const canvas = document.createElement("canvas");
        canvas.width = 640;
        canvas.height = 1100;
        const view = new Preview(canvas);
        await view.dress(
          dressed({
            role: "solo",
            outfit,
            manner: "loose",
            face: { ...BASE_FACE, ...face, frame },
          }),
          "idle",
        );
        view.view(14, false, "neon", true);
        const picture = canvas.toDataURL("image/png");
        view.dispose();
        return picture;
      },
      { outfit, frame, face },
    );
    const name = `${outfit.replaceAll("_", "-")}-${frame}`;
    const shot = join(dir, `${name}.png`);
    writeFileSync(shot, Buffer.from(url.split(",")[1], "base64"));
    execFileSync("convert", [
      shot,
      "-resize",
      "480x825",
      "-quality",
      "80",
      `public/images/creator/${name}.webp`,
    ]);
    console.log(name);
  }
await browser.close();
