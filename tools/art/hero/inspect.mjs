import { launchBrowser, positional } from "../../scenes/timing-browser.mjs";
import { mkdir } from "node:fs/promises";
import { pathToFileURL } from "node:url";
const [root, tag, width, height, json] = positional;
await mkdir(root + "/" + tag, { recursive: true });
const browser = await launchBrowser();
try {
  const page = await browser.newPage({
    viewport: { width: Number(width), height: Number(height) },
  });
  page.on("console", (m) => console.log(m.text().slice(0, 220)));
  page.on("pageerror", (e) => console.log("error", String(e).slice(0, 240)));
  await page.goto(pathToFileURL(root + "/stage.html").href + "?capture");
  await page.waitForFunction(() => window.model, {}, { timeout: 7000 });
  console.log(
    await page.evaluate(() => [window.model.sample.count, window.model.sample.triangles]),
  );
  for (const [id, p] of Object.entries(JSON.parse(json))) {
    await page.evaluate((p) => window.model.draw(p), p);
    await page.screenshot({ path: root + "/" + tag + "/" + id + ".png" });
  }
  await page.evaluate(() => window.model.check());
} finally {
  await browser.close();
}
