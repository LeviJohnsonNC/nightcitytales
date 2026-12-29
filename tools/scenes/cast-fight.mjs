/** One deterministic shot in the unsaved club fixture. No campaign access.
 * Pass 'tower' to play the first drone capture instead.
 * Pass 'targets' to check the selected portrait, rapid switches and layout.
 * Pass 'frames' to advance the local browser clock by 1/30 s per still.
 */
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { strict as assert } from "node:assert";
import { launchBrowser, positional, verifyRenderer, density } from "../art/models/browser.mjs";
const [base, dir, ...options] = positional;
if (!base || !dir || !["localhost", "127.0.0.1"].includes(new URL(base).hostname))
  throw Error("Local Vite URL required");
const review = options.includes("targets");
const frames = options.includes("frames");
const archive = options.includes("archive");
const fallback = options.includes("fallback");
const phone = options.includes("phone");
const tower = options.includes("tower");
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
    if (!fallback && m.text().includes("Using compact figures"))
      errors.push(m.text().slice(0, 140));
    if (/GL_INVALID|WebGL: INVALID|GL_OUT_OF_MEMORY/.test(m.text()))
      errors.push(m.text().slice(0, 150));
  });
  const files = new Set();
  page.on("response", (response) => {
    const path = new URL(response.url()).pathname;
    if (path.includes("/images/people/models/") && response.ok()) files.add(path.split("/").at(-1));
  });
  const target = tower ? "thing-hunter.bin" : "board.bin";
  let refused = 0;
  if (fallback)
    await page.route(
      (url) => url.pathname === "/images/people/models/" + target,
      (r) => {
        refused++;
        return r.abort();
      },
    );
  let requests = 0;
  if (review)
    page.on("request", (r) => {
      if (r.url().includes("/images/people/")) requests++;
    });
  if (review)
    await page.addInitScript(() => {
      const context = HTMLCanvasElement.prototype.getContext;
      window.extraContexts = 0;
      const measured = new WeakSet();
      // New WebGL contexts created while selecting a target are a regression.
      HTMLCanvasElement.prototype.getContext = function (kind, ...params) {
        const gl = context.call(this, kind, ...params);
        if (gl && kind.includes("webgl") && !measured.has(gl)) {
          measured.add(gl);
          window.extraContexts++;
        }
        return gl;
      };
    });
  const reviewTarget = async () => {
    const face = page.locator(".sk-target-face[data-ready]");
    await face.waitFor({ state: "attached", timeout: 3500 });
    const result = await face.evaluate((node) => {
      const alpha = node.getContext("2d").getImageData(0, 0, node.width, node.height).data;
      let visible = 0;
      for (let i = 3; i < alpha.length; i += 4) if (alpha[i] > 150) visible++;
      return {
        name: document.querySelector(".sk-who h2").textContent,
        visible,
        photo: node.toDataURL(),
      };
    });
    assert.ok(result.visible > 450, "No portrait for " + result.name);
    return result;
  };
  const checkPanel = async () => {
    const failures = await page.evaluate(() => {
      // A browser trying to reveal a tooltip must never pan the fixed HUD.
      const screen = document.querySelector(".sk-screen");
      screen.scrollLeft = 100;
      const errors = [];
      for (const el of document.querySelectorAll(
        ".sk-screen,.sk-who,.sk-who h2,.sk-cover,.sk-side,.sk-target-face,.sk-ways button,.sk-fire",
      )) {
        const { x, right, y, bottom, width, height } = el.getBoundingClientRect();
        if (!width && !height) continue;
        if (
          x < -1 ||
          right > innerWidth + 1 ||
          y < -1 ||
          bottom > innerHeight + 1 ||
          (el.matches("button") && (height < 32 || width < 29)) ||
          (!el.matches(".sk-screen") && el.scrollWidth > el.clientWidth + 2)
        )
          errors.push([
            el.className || el.innerText,
            Math.round(x),
            Math.round(right),
            Math.round(y),
            Math.round(bottom),
            el.clientWidth,
            el.scrollWidth,
          ]);
      }
      return errors;
    });
    assert.deepEqual(failures, [], JSON.stringify([page.viewportSize(), failures]));
  };
  const setup = tower ? "tower&who=netrunner" : "club&who=solo";
  await page.goto(base + "/test-fight?seed=5&fight=" + setup, {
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
  if (fallback) assert.ok(refused > 0, "The unavailable asset was never requested");
  if (!fallback) {
    const required = tower
      ? ["board.bin", "detail.bin", target]
      : ["board.bin", "detail.bin", "vex.webp", "sol.webp"];
    for (const expected of required)
      assert.ok(files.has(expected), expected + " absent in " + [...files].join(","));
  }
  const contexts = review ? await page.evaluate(() => window.extraContexts) : 0;
  const loaded = requests;
  await take("floor");
  if (tower) {
    assert.ok(files.has("board.bin"), "No human model loaded");
    assert.ok(
      !files.has("thing-turret.bin") && !files.has("thing-drone.bin"),
      "Loaded another role's machines",
    );
    await page.keyboard.press("7");
    await page.getByRole("button", { name: /Turn them/ }).click();
    await page.getByRole("button", { name: "Next target" }).click();
    await page.locator(".sk-target h2", { hasText: "Magpie" }).waitFor();
    await page.waitForTimeout(780);
    if (review) {
      await reviewTarget();
      await checkPanel();
      assert.equal(await page.evaluate(() => window.extraContexts), contexts);
      assert.equal(requests, loaded);
    }
    await take("target");
    await page.locator("button.sk-fire").click();
    await page
      .locator("button.sk-plate[aria-label*='Yours for a turn']")
      .waitFor({ state: "attached", timeout: 9000 });
    await page.waitForTimeout(1180);
    await take("captured");
    const drones = page.locator("button.sk-plate[aria-label^='Magpie']");
    assert.equal(await drones.count(), 2);
    assert.equal((await drones.allTextContents()).filter((t) => t.includes("Yours")).length, 1);
    console.log("Two Magpies, one captured", target, refused);
  } else {
    await page.keyboard.press("1");
    await page.locator('.sk-target[aria-label="Aiming at Saint"]').waitFor();
    await page.waitForTimeout(530);
    await take("aim");
    if (review) {
      const first = await reviewTarget();
      await page.getByRole("button", { name: "Next target" }).click();
      const next = await reviewTarget();
      assert.notEqual(next.name, first.name);
      assert.notEqual(next.photo, first.photo);
      await take("next");
      await page.getByRole("button", { name: "Previous target" }).click();
      assert.deepEqual(await reviewTarget(), first);
      assert.equal(await page.evaluate(() => window.extraContexts), contexts);
      assert.equal(requests, loaded, "New model request during targeting");
      for (const [w, h] of phone
        ? [
            [390, 760],
            [375, 667],
            [320, 568],
            [360, 740],
            [414, 896],
            [568, 320],
            [844, 390],
          ]
        : [
            [1280, 720],
            [1024, 768],
            [768, 1024],
            [641, 720],
            [1366, 768],
          ]) {
        await page.setViewportSize({ width: w, height: h });
        await page.waitForTimeout(200);
        await take("aim-" + w);
        await checkPanel();
      }
      await page.setViewportSize({ width, height });
      await page.waitForTimeout(510);
      // Enter activates the focused arrow after a pointer switch.
      await page.locator("button.sk-fire").focus();
      console.log(
        "Two faces round trip",
        first.name,
        next.name,
        contexts,
        "WebGL surfaces",
        loaded,
        "requests",
      );
    }
    if (frames || archive) {
      // Wait for the real fixture and its assets before taking control of
      // frame time. Continue from the clock already used by the director.
      const origin = Date.now();
      const elapsed = await page.evaluate(() => Math.ceil(performance.now()));
      await page.clock.install({ time: origin });
      await page.clock.pauseAt(origin + elapsed + 200);
    }
    await page.evaluate(() => {
      window.measurements = { renderers: [], errors: [], close: false };
      const note = () => {
        const canvas = document.querySelector("canvas.sk-close-up");
        if (!canvas) return;
        const gl = canvas.getContext("webgl2");
        if (!gl || window.measurements.close) return;
        window.measurements.close = true;
        const ext = gl.getExtension("WEBGL_debug_renderer_info");
        window.measurements.renderers.push(
          gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER),
        );
        const err = gl.getError();
        if (err) window.measurements.errors.push(err);
      };
      const observer = new MutationObserver(note);
      observer.observe(document.body, { childList: true, subtree: true });
    });
    await page.keyboard.press("Enter");
    if (frames || archive) {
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
        if (frames)
          await page.screenshot({
            path: join(dir, String(i).padStart(3, "0") + ".jpg"),
            quality: 96,
          });
        if (archive && active.close && inserted % 5 === 1) await take("insert-" + inserted);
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
    const state = await page.evaluate(() => window.measurements);
    console.log("result", state, [...files]);
    assert.deepEqual(state.errors, []);
    assert.ok(state.close);
    verifyRenderer(state.renderers[0]);
  }
  assert.deepEqual(errors, []);
  console.log("OK", width, height);
} finally {
  await browser.close();
}
