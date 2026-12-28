/** One deterministic shot in the unsaved club fixture. No campaign access.
 * Pass 'frames' to advance the local browser clock by 1/30 s per still.
 */
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { strict as assert } from "node:assert";
import { launchBrowser, positional, verifyRenderer, density } from "../art/hero/browser.mjs";
const [base, dir, ...options] = positional;
if (!base || !dir || !["localhost", "127.0.0.1"].includes(new URL(base).hostname))
  throw Error("Local Vite URL required");
const frames = options.includes("frames");
const phone = options.includes("phone");
const width = phone ? 390 : 1280,
  height = phone ? 760 : 720;
await mkdir(dir, { recursive: true });
const browser = await launchBrowser();
try {
  const page = await browser.newPage({
    viewport: { width, height },
    deviceScaleFactor: density,
    isMobile: phone,
    hasTouch: phone,
  });
  const errors = [];
  page.setDefaultTimeout(60000);
  const path = (id) => join(dir, id + ".png");
  const take = (id) => page.screenshot({ path: path(id) });
  page.on("pageerror", (e) => {
    errors.push(e.message);
    console.error(e.message);
  });
  page.on("console", (m) => {
    if (/GL_INVALID|WebGL: INVALID|GL_OUT_OF_MEMORY/.test(m.text()))
      errors.push(m.text().slice(0, 150));
  });
  await page.goto(base + "/test-fight?seed=5&fight=club&who=solo", {
    waitUntil: "domcontentloaded",
  });
  await page.getByRole("button", { name: /one team/i }).click();
  const control = page.locator("button.sk-plate:enabled").first();
  await control.waitFor({ state: "attached" }).catch(async (e) => {
    await take("setup");
    throw e;
  });
  await page.mouse.move(5, 5);
  await page.waitForTimeout(2900);
  if (options.includes("control")) await take("control");
  const gpu = await page.evaluate(async (light) => {
    const { fitFight } = await import("/tools/art/hero/fight.ts");
    const study = (window.testActor = await fitFight(light));
    const gl = study.gl,
      ext = gl.getExtension("WEBGL_debug_renderer_info");
    return gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER);
  }, options.includes("light"));
  verifyRenderer(gpu);
  console.log(gpu);
  await page.waitForTimeout(440);
  await take("floor");
  await page.keyboard.press("1");
  await page.locator('.sk-target[aria-label="Aiming at Saint"]').waitFor();
  await page.waitForTimeout(530);
  await take("aim");
  if (frames) {
    // Wait for the real fixture and its assets before taking control of
    // frame time. Continue from the clock already used by the director.
    const origin = Date.now();
    const elapsed = await page.evaluate(() => Math.ceil(performance.now()));
    await page.clock.install({ time: origin });
    await page.clock.pauseAt(origin + elapsed + 200);
  }
  await page.keyboard.press("Enter");
  if (frames) {
    let inserted = 0;
    for (let i = 0; i < 144; i++) {
      const active = await page.evaluate(() => ({
        close: !!document.querySelector(".sk-close-up"),
        fired: !!document.querySelector(".sk-optics[data-flash]"),
        done:
          !!document.querySelector("button.sk-plate:enabled") &&
          document.body.innerText.includes("You hit Saint for 6"),
      }));
      if (active.close) inserted++;
      if (active.close || active.fired || active.done) console.log("frame", i, active);
      await page.screenshot({ path: join(dir, String(i).padStart(3, "0") + ".jpg"), quality: 96 });
      if (inserted === 3 && active.close) await take("close");
      if (active.done) break;
      await page.clock.runFor(Math.round(((i + 1) * 1000) / 30) - Math.round((i * 1000) / 30));
    }
    await page.clock.resume();
  } else {
    await page.locator(".sk-close-up").waitFor({ state: "attached", timeout: 6000 });
    await take("close");
  }
  await control.waitFor({ state: "attached" });
  await page.waitForFunction(
    () => document.body.innerText.includes("You hit Saint for 6"),
    {},
    { timeout: 9000 },
  );
  await take("return");
  const state = await page.evaluate(() => {
    const { counts, gl, model } = window.testActor;
    // Capture and uninstall within one browser task. A frame can run between evaluates.
    window.testActor.close();
    return {
      counts,
      error: gl.getError(),
      triangles: model.triangles,
      close: model.closeTriangles,
    };
  });
  console.log(state);
  await page.waitForTimeout(280);
  const returned = await page.evaluate(() => window.testActor.counts);
  assert.deepEqual(returned, state.counts);
  assert.equal(state.error, 0);
  if (!options.includes("light")) assert.ok(state.close > state.triangles);
  for (const k of ["body", "gun", "insert", "others"]) assert.ok(state.counts[k] > 0, k);
  assert.deepEqual(errors, []);
  console.log("OK", width, height);
} finally {
  await browser.close();
}
