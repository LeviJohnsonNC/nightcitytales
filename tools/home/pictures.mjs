// The pictures of each home on the cards where they are picked (public/images/homes).
// Run `bun run dev`, then: node tools/home/pictures.mjs [http://localhost:8080] [plan ...]
// Needs Playwright's Chromium and ImageMagick's `convert`.
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");

const [base = "http://localhost:8080", ...asked] = process.argv.slice(2);
const plans = asked.length
  ? asked
  : ["cube", "container", "studio", "two_bedroom", "corporate", "upscale", "penthouse"];
const dir = mkdtempSync(join(tmpdir(), "homes-"));
const browser = await chromium.launch(
  process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {},
);
for (const plan of plans) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await page.goto(`${base}/test-home`, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => window.homeStage?.seen.ready, null, { timeout: 60000 });
  await page.evaluate(async (id) => {
    const { moveIn } = await import("/src/engine/homeRoom/index.ts");
    window.homeStage.kept = () => {};
    localStorage.setItem("test-home", JSON.stringify(moveIn(id)));
  }, plan);
  await page.addInitScript(
    (home) => localStorage.setItem("test-home", home),
    await page.evaluate(() => localStorage.getItem("test-home")),
  );
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => window.homeStage?.seen.ready, null, { timeout: 60000 });
  await page.addStyleTag({ content: ".hm-over{display:none!important}" });
  await page.waitForTimeout(2500);
  await page.waitForFunction(() => window.homeStage.painter.settled, null, { timeout: 60000 });
  const shot = join(dir, `${plan}.png`);
  writeFileSync(shot, await page.screenshot());
  execFileSync("convert", [
    shot,
    "-resize",
    "640x400",
    "-quality",
    "82",
    `public/images/homes/${plan}.webp`,
  ]);
  await page.close();
  console.log(plan);
}
await browser.close();
