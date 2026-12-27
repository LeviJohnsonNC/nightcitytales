// One browser, one page at a time. Supply the same viewport and renderer on both revisions.
// node tools/night-city-broadcast/review.mjs <output> [--metal] [--home|--street]
import { mkdir, writeFile } from "node:fs/promises";
import { launchBrowser, verifyRenderer } from "../scenes/timing-browser.mjs";
import { apartment, street } from "../../e2e/fixtures/night-city-broadcast/local.ts";

const directory = process.argv[2];
const close = process.argv.includes("--close");
await mkdir(directory, { recursive: true });
const baseURL = "http://127.0.0.1:" + (process.env.PW_PORT ?? "5815");
const browser = await launchBrowser();
const metrics = {};
const button = (page, name) => page.getByRole("button", { name, exact: true });
async function sample(name, visit) {
  const page = await browser.newPage({ baseURL, viewport: { width: 1440, height: 900 } });
  page.setDefaultTimeout(60000);
  const debug = await page.context().newCDPSession(page);
  const bytes = new Map();
  const assets = new Set();
  await debug.send("Network.enable");
  debug.on("Network.responseReceived", (e) => {
    if (e.response.url.includes("/images/night-city-broadcast/")) assets.add(e.requestId);
  });
  debug.on("Network.loadingFinished", (e) => bytes.set(e.requestId, e.encodedDataLength));
  const capture = (id) => page.screenshot({ path: directory + "/" + id + ".png" });
  page.on("pageerror", (e) => console.error(e.message));
  try {
    const errors = await visit(page, capture);
    if (errors.length) throw Error(JSON.stringify(errors));
    const timing = await page.evaluate(async () => {
      const stage = window.homeStage;
      const gl = stage?.gl;
      const info = gl?.getExtension("WEBGL_debug_renderer_info");
      const renderer = gl && gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER);
      const intervals = [];
      let last;
      for (let i = 0; i < 125; i++) {
        const t = await new Promise(requestAnimationFrame);
        if (i >= 5) intervals.push(t - last);
        last = t;
      }
      intervals.sort((a, b) => a - b);
      return {
        renderer,
        median: +intervals[59].toFixed(2),
        p95: +intervals[113].toFixed(2),
        mean: +(intervals.reduce((a, b) => a + b, 0) / intervals.length).toFixed(2),
        glError: gl?.getError(),
        canvases: document.querySelectorAll("canvas").length,
      };
    });
    if (timing.renderer) verifyRenderer(timing.renderer);
    await debug.send("HeapProfiler.collectGarbage");
    const heap = await debug.send("Runtime.getHeapUsage");
    const count = (ids) => Math.round([...ids].reduce((n, id) => n + (bytes.get(id) ?? 0), 0));
    metrics[name] = {
      ...timing,
      heap: heap.usedSize,
      totalBytes: count(bytes.keys()),
      broadcastBytes: count(assets),
    };
    console.log(name, metrics[name]);
    await writeFile(directory + "/timings.json", JSON.stringify(metrics, null, 2));
  } catch (error) {
    await capture(name + "-failure").catch(() => {});
    console.error((await page.locator("body").innerText()).slice(0, 400));
    throw error;
  } finally {
    await page.close();
  }
}
try {
  if (!process.argv.includes("--street")) {
    await sample("apartment", async (page, capture) => {
      const errors = await apartment(page);
      await page.getByRole("button", { name: /open full status/ }).click();
      await page
        .getByRole("button", { name: /Screamsheet/ })
        .first()
        .click();
      await page.locator("[data-testid=sheet-item]").first().waitFor();
      await page.waitForTimeout(500);
      await capture("paper");
      await page.keyboard.press("Escape");
      await page.locator("[data-testid=sheet-item]").first().waitFor({ state: "hidden" });
      await page.keyboard.press("Escape");
      await button(page, "Your place").click();
      await page.waitForFunction(() => window.homeStage?.painter?.finished);
      await page.evaluate(() => {
        window.homeStage.alone = () => {};
      });
      await page.waitForTimeout(1200);
      if (close) {
        await page.evaluate(() => {
          const s = window.homeStage;
          s.zoom(2.8, s.onPage([4.5, 5.9, 1.4]));
        });
        await page.waitForTimeout(1200);
      }
      await capture("apartment");
      return errors;
    });
  }
  if (!process.argv.includes("--home")) {
    for (const at of process.argv.includes("--park") ? ["g11", "x4"] : ["o3", "g11", "x4"])
      for (const hour of ["day", "night"]) {
        const name = at + "-" + hour;
        await sample(name, async (page, capture) => {
          const framing =
            at === "g11"
              ? "&cam=-395,-164,2.3"
              : at === "x4"
                ? "&cam=-456,-127,2.15"
                : "&cam=-355,-113,2.6";
          const errors = await street(page, at, hour, close ? framing : "");
          await page.waitForTimeout(500);
          await capture(name);
          return errors;
        });
      }
  }
} finally {
  await browser.close();
}
