// The pictures of what the furniture shops sell, for their counters, and of what somebody can
// have on the shelf when they move in (public/images/home-goods).
// Run `bun run dev`, then: node tools/home/goods.mjs [http://localhost:8080] [good ...]
// Needs Playwright's Chromium and ImageMagick's `convert`. Run it again after changing a model.
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");

const [base = "http://localhost:8080", ...asked] = process.argv.slice(2);
const to = process.env.TO ?? "public/images/home-goods";
mkdirSync(to, { recursive: true });
const dir = mkdtempSync(join(tmpdir(), "goods-"));
const browser = await chromium.launch(
  process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {},
);
const page = await browser.newPage({ viewport: { width: 640, height: 480 } });
await page.goto(`${base}/test-home`, { waitUntil: "domcontentloaded" });
await page.waitForFunction(() => window.homeStage?.seen.ready, null, { timeout: 60000 });
const goods = await page.evaluate(async () => {
  const { GOODS } = await import("/src/engine/homeRoom/index.ts");
  const { SHELF } = await import("/src/engine/firstDoors.ts");
  const keepsakes = new Set(SHELF.map((thing) => thing.stands));
  return GOODS.filter((g) => g.shop || keepsakes.has(g.id)).map((g) => g.id);
});
for (const id of asked.length ? asked : goods) {
  const url = await page.evaluate(
    (good) => window.homeStage.portrait(good, {}, 512)?.toDataURL("image/png") ?? null,
    id,
  );
  if (!url) throw new Error(`no picture of ${id}`);
  const shot = join(dir, `${id}.png`);
  writeFileSync(shot, Buffer.from(url.split(",")[1], "base64"));
  execFileSync("convert", [shot, "-quality", "84", join(to, `${id}.webp`)]);
}
await browser.close();
