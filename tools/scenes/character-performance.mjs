/**
 * Verify the real comparison controls, and optionally keep the review cues.
 * node tools/scenes/character-performance.mjs http://localhost:3000 [--metal | --webkit] [--phone] [--out=/tmp/study]
 */
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { launchBrowser, positional, verifyRenderer } from "../art/models/browser.mjs";

const site = new URL(positional[0]);
assert(["localhost", "127.0.0.1", "[::1]"].includes(site.hostname));
const phone = positional.includes("--phone");
const out = positional.find((x) => x.startsWith("--out="))?.slice(6);
if (out) await mkdir(out, { recursive: true });
const browser = await launchBrowser();
const roles = [
  ["koa", "Cuff"],
  ["echo", "Aim"],
  ["ember", "Read"],
];

async function check(name, focus) {
  const page = await browser.newPage({
    viewport: phone ? { width: 390, height: 844 } : { width: 1440, height: 900 },
    deviceScaleFactor: phone ? 2 : 1,
    isMobile: phone,
    hasTouch: phone,
    reducedMotion: "reduce",
  });
  const errors = [],
    heads = new Set();
  const button = (name) => page.getByRole("button", { name, exact: true });
  const output = page.locator(".take-transport output");
  const clock = async () => parseFloat(await output.innerText());
  const canvases = page.locator(".take-pair canvas");
  const images = () => canvases.evaluateAll((pair) => pair.map((c) => c.toDataURL()));
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("response", (r) => {
    const url = new URL(r.url());
    if (url.origin !== site.origin) return;
    if (!r.ok() && r.status() !== 304) errors.push(r.status() + " " + url.pathname);
    if (url.pathname.endsWith("/ember.bin")) heads.add(url.pathname.split("/").at(-2));
  });
  await page.route("**/*", (route) => {
    const request = route.request(),
      url = new URL(request.url());
    if (["data:", "blob:"].includes(url.protocol)) return route.continue();
    if (request.method() !== "GET" || /^\/(api|_serverFn)\//.test(url.pathname)) {
      errors.push(request.method() + " " + url.pathname);
      return route.abort();
    }
    return url.origin === site.origin ? route.continue() : route.abort();
  });
  await page.goto(new URL("/test-fight?performance=" + name, site).href, {
    waitUntil: "domcontentloaded",
  });
  await page.locator(".take-play:enabled").waitFor();
  await page.waitForTimeout(220);
  assert.equal(await clock(), 0);
  const [w, h, renderer] = await canvases.first().evaluate((c) => {
    const gl = c.getContext("webgl2"),
      info = gl.getExtension("WEBGL_debug_renderer_info");
    return [c.width, c.height, gl.getParameter(info?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER)];
  });
  verifyRenderer(renderer);
  assert.equal(await canvases.count(), 2);
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  assert.deepEqual(
    heads,
    name === "ember"
      ? new Set(["totentanz", "board-totentanz", "performance", "board-performance"])
      : new Set(),
  );
  if (out) await page.screenshot({ fullPage: true, path: join(out, name + "-opening.png") });
  await button(focus).click();
  await page.waitForTimeout(120);
  const at = await clock(),
    focused = await images();
  assert(focused.every((s) => s.length > 10000) && focused[0] !== focused[1]);
  if (out) await page.screenshot({ fullPage: true, path: join(out, name + "-focus.png") });
  await button("Previous frame").click();
  assert((await clock()) < at);
  await button("Next frame").click();
  await page.waitForTimeout(120);
  assert.equal(await clock(), at);
  assert(
    (await images()).every((s, i) => s === focused[i]),
    name + " changed on seek",
  );
  if (name !== "ember") {
    await button("Full body").click();
    await page.getByLabel("Camera angle").press("Home");
    await page.waitForTimeout(100);
    assert((await images()).every((s, i) => s !== focused[i]));
    await button("Reset view").click();
  }
  if (phone) {
    for (const side of ["After", "Before", "Both"]) {
      await button(side).click();
      assert.equal(
        await page.locator(".take-pair canvas:visible").count(),
        side === "Both" ? 2 : 1,
      );
      assert.equal(await clock(), at);
      if (out && side === "After")
        await page.screenshot({ fullPage: true, path: join(out, name + "-large.png") });
    }
  }
  // Time visible clock changes. These are capped review updates, not GPU measurements.
  for (const rate of [1, 0.5]) {
    await button(rate + "×").click();
    await page.locator(".take-cues button").first().click();
    const timing = await page.evaluate(async () => {
      const out = document.querySelector(".take-transport output");
      const play = document.querySelector(".take-play");
      const from = parseFloat(out.textContent);
      const start = performance.now(),
        times = [];
      const obs = new MutationObserver(() => times.push(performance.now()));
      obs.observe(out, { subtree: true, childList: true, characterData: true });
      play.click();
      await new Promise((resolve) => setTimeout(resolve, 2000));
      play.click();
      obs.disconnect();
      const elapsed = performance.now() - start;
      const ms = times
        .slice(1)
        .map((t, i) => t - times[i])
        .sort((a, b) => a - b);
      return {
        frames: times.length,
        median: ms[Math.floor(ms.length * 0.5)],
        p95: ms[Math.floor(ms.length * 0.95)],
        ratio: (1000 * (parseFloat(out.textContent) - from)) / elapsed,
      };
    });
    assert(timing.frames > 3);
    assert(Math.abs(timing.ratio - rate) < 0.23, name + " playback rate " + timing.ratio);
    console.log(name, w, h, renderer, rate + "x", JSON.stringify(timing));
  }
  assert(
    await canvases.evaluateAll((pair) =>
      pair.every((c) => {
        const gl = c.getContext("webgl2");
        return !gl.isContextLost() && gl.getError() === gl.NO_ERROR;
      }),
    ),
  );
  assert.deepEqual(errors, []);
  await page.close();
}
try {
  for (const [name, focus] of roles) await check(name, focus);
} finally {
  await browser.close();
}
