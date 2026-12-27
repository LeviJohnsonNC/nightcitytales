// Matched stills and a real-time transition on the shipping controls.
// node tools/night-city-broadcast/receiver.mjs <directory> [--metal] [--phone] [--paper=long]
import { mkdir, writeFile } from "node:fs/promises";
import { launchBrowser, verifyRenderer } from "../scenes/timing-browser.mjs";
import { apartment } from "../../e2e/fixtures/night-city-broadcast/local.ts";

const dir = process.argv[2];
const phone = process.argv.includes("--phone");
const paper = process.argv.find((x) => x.startsWith("--paper=")) ?? "--paper=mixed";
const viewport = phone ? { width: 390, height: 844 } : { width: 1440, height: 900 };
const browser = await launchBrowser();
const page = await browser.newPage({
  baseURL: "http://127.0.0.1:" + (process.env.PW_PORT ?? "5815"),
  viewport,
  hasTouch: phone,
  isMobile: phone,
  reducedMotion: "reduce",
});
await mkdir(dir, { recursive: true });
const button = (name) => page.getByRole("button", { name, exact: typeof name === "string" });
const click = (name) => button(name).click();
const capture = async (name) => {
  await page.waitForTimeout(300);
  await page.screenshot({ path: dir + "/" + name + ".png" });
  const box = await page
    .locator(".nc-viewer,.nc-cutting")
    .evaluateAll((dialogs) =>
      dialogs.map((d) => [
        d.className,
        d.clientWidth,
        d.scrollWidth,
        d.clientHeight,
        d.scrollHeight,
      ]),
    );
  console.log(
    name,
    box,
    await page.evaluate(() => document.activeElement?.getAttribute("aria-label")),
  );
};
page.setDefaultTimeout(18000);
page.on("pageerror", (error) => console.error(error.message));
page.on("console", (msg) => {
  if (msg.type() === "error" && !msg.text().includes("Failed to load resource"))
    console.error(msg.text().slice(0, 200));
});

try {
  const errors = await apartment(page, paper.slice(2));
  await click("Your place");
  await page.waitForFunction(() => window.homeStage?.painter?.finished, null, { timeout: 60000 });
  const renderer = await page.evaluate(() => {
    const gl = window.homeStage.gl;
    const info = gl.getExtension("WEBGL_debug_renderer_info");
    return gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER);
  });
  verifyRenderer(renderer);
  await capture("room");
  await click("Watch TV");
  await capture("vellum");
  for (const spot of ["Sunspit", "Sleepwalk", "Ratwire", "Traffic", "City desk"]) {
    if (!(await button(spot).count())) continue;
    await click(spot);
    await capture(spot.toLowerCase().replace(" ", "-"));
  }
  if (await button(/^Read cutting/).count()) {
    await click(/^Read cutting/);
    await capture("cutting");
    await page.keyboard.press("Escape");
    await page.locator(".nc-cutting").waitFor({ state: "hidden" });
  }
  await page.keyboard.press("Escape");
  await page.locator(".nc-viewer").waitFor({ state: "hidden" });
  await page.evaluate(() => {
    const s = window.homeStage;
    s.zoom(2.8, s.onPage([4.5, 5.9, 1.4]));
  });
  await page.waitForTimeout(900);
  await capture("home-news");
  await click("Watch TV");
  await click("Vellum");
  await page.keyboard.press("Escape");
  await page.waitForTimeout(900);
  await capture("home-ad");
  const performance = await page.evaluate(async () => {
    const s = window.homeStage;
    const r = s.broadcast;
    r.pause(false);
    const intervals = [];
    let last,
      cut = 0,
      finish = 0;
    for (let i = 0; i < 460; i++) {
      const t = await new Promise(requestAnimationFrame);
      if (last) intervals.push(t - last);
      last = t;
      if (r.current.show === "desk" && !cut) cut = i;
      if (cut && i > cut && s.painter.finished && !finish) finish = i;
    }
    return {
      intervals,
      cut,
      finish,
      writes: window.broadcastFixture.writes,
      glError: s.gl.getError(),
    };
  });
  const metrics = performance.intervals.slice().sort((a, b) => a - b);
  console.log(
    "Motion",
    performance.cut,
    performance.finish,
    { median: metrics[229], p95: metrics[436], worst: metrics.at(-1) },
    "WebGL",
    performance.glError,
    "writes",
    performance.writes,
  );
  await writeFile(dir + "/motion.json", JSON.stringify(performance));
  if (errors.length) throw Error(JSON.stringify(errors));
} catch (e) {
  await page.screenshot({ path: dir + "/failure.png" }).catch(() => {});
  throw e;
} finally {
  await browser.close();
}
