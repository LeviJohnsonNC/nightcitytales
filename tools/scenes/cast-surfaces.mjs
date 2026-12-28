/** A phone can take away a WebGL surface while a sheet is open.
 * Verify that the selected role and the player's equipment come back
 * without a reload, including a paused pose and a change during the loss. */
import { strict as assert } from "node:assert";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { launchBrowser, positional, verifyRenderer } from "../art/models/browser.mjs";

const [base, dir] = positional;
if (!base || !dir || !["localhost", "127.0.0.1"].includes(new URL(base).hostname))
  throw Error("Use a local Vite server");
await mkdir(dir, { recursive: true });
const browser = await launchBrowser();
try {
  const page = await browser.newPage({
    viewport: { width: 390, height: 765 },
    hasTouch: true,
    reducedMotion: "reduce",
  });
  await page.route("**/*", (r) =>
    new URL(r.request().url()).origin === new URL(base).origin ? r.continue() : r.abort(),
  );
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (/GL_INVALID|WebGL: INVALID|GL_OUT_OF_MEMORY|compact figures/.test(message.text()))
      errors.push(message.text().slice(0, 150));
  });
  await page.addInitScript(() => localStorage.setItem("combat-muted", "true"));
  const shot = (name) => page.screenshot({ path: join(dir, name + ".png") });
  const button = (name) => page.getByRole("button", { name, exact: true });
  const tick = async () =>
    page.evaluate(
      () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))),
    );
  async function pixels(selector) {
    const canvas = page.locator(selector);
    await canvas.waitFor();
    await page.waitForFunction(
      (sel) => {
        const c = document.querySelector(sel);
        const gl = c?.getContext("webgl2");
        if (!gl || gl.isContextLost() || c.width < 32) return false;
        const px = new Uint8Array(c.width * c.height * 4);
        gl.readPixels(0, 0, c.width, c.height, gl.RGBA, gl.UNSIGNED_BYTE, px);
        return px.some((n, i) => i % 4 === 3 && n > 120);
      },
      selector,
      { timeout: 26000, polling: 180 },
    );
    await tick();
    return canvas.evaluate((c) => {
      const gl = c.getContext("webgl2");
      const ext = gl.getExtension("WEBGL_debug_renderer_info");
      const px = new Uint8Array(c.width * c.height * 4);
      gl.readPixels(0, 0, c.width, c.height, gl.RGBA, gl.UNSIGNED_BYTE, px);
      let area = 0,
        sum = 0;
      for (let i = 0; i < px.length; i += 4) {
        if (px[i + 3] < 120) continue;
        area++;
        sum += px[i] + 2 * px[i + 1] + px[i + 2];
      }
      return {
        width: c.width,
        height: c.height,
        area,
        sum,
        renderer: gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER),
      };
    });
  }
  async function lose(selector) {
    return page.locator(selector).evaluate(
      (c) =>
        new Promise((resolve, reject) => {
          const ext = c.getContext("webgl2")?.getExtension("WEBGL_lose_context");
          if (!ext) return reject(Error("Context loss simulation unavailable"));
          window.recoverNow = () => ext.restoreContext();
          c.addEventListener("webglcontextlost", (e) => resolve(e.defaultPrevented), {
            once: true,
          });
          ext.loseContext();
        }),
    );
  }
  async function restore(selector, before) {
    await page.evaluate(() => window.recoverNow());
    const after = await pixels(selector);
    console.log(selector, after);
    verifyRenderer(after.renderer);
    assert.equal(after.width, before.width);
    assert.equal(after.height, before.height);
    assert.ok(after.area > 1000);
    assert.ok(Math.abs(after.area / before.area - 1) < 0.01);
    assert.ok(Math.abs(after.sum / before.sum - 1) < 0.015);
  }

  const model = ".pc-surface canvas";
  await page.goto(base + "/test-home?model=ember&chrome=cyberarm,wolvers&body=light_armorjack");
  await button("Inspect equipment").click();
  await page.locator(model).waitFor();
  const message = page.locator(".pc-stage [role=status]");
  await message.waitFor({ state: "hidden" });
  await button("Close-up").click();
  await button("Neon").click();
  await button("Rotate left").click();
  await tick();
  const kit = await pixels(model);
  await shot("kit");
  assert.equal(await lose(model), true, "The mirror must allow the browser to restore its context");
  await message.waitFor();
  await restore(model, kit);
  await message.waitFor({ state: "hidden" });
  await shot("restored");
  assert.equal(await button("Neon").getAttribute("aria-pressed"), "true");
  await button("Full body").click();
  await button("Deploy Wolvers").click();
  await button("Retract").waitFor();
  await shot("deployed");

  // A long device label used to cover the helmet at phone width.
  // This unsaved display fixture cycles each mechanism through the same control.
  const devices = [
    "popup_ranged",
    "popup_melee",
    "popup_grenade_launcher",
    "rippers",
    "scratchers",
    "slice_n_dice",
    "wolvers",
    "talon_foot",
  ];
  await page.goto(
    base +
      "/test-home?model=rook&head=light_armorjack&body=heavy_armorjack&chrome=cyberarm," +
      devices.slice(0, -1).join(",") +
      ",cyberleg," +
      devices.at(-1),
  );
  await button("Inspect equipment").click();
  await button("Deploy Popup Ranged Weapon").waitFor();
  const deploy = page.locator(".pc-deploy");
  for (const [width, height] of [
    [320, 568],
    [390, 765],
    [780, 360],
    [1280, 800],
  ]) {
    await page.setViewportSize({ width, height });
    for (const lens of ["Close-up", "Full body"]) {
      await button(lens).click();
      await tick();
      const frame = await page.locator(model).evaluate((c) => {
        const a = c.getBoundingClientRect();
        const b = document.querySelector(".pc-deploy").getBoundingClientRect();
        const bar = document.querySelector(".pc-camera").getBoundingClientRect();
        return {
          clear: b.top >= a.bottom - 1 && bar.top >= b.bottom - 1,
          ratio: c.width / c.height,
          visible: a.width / a.height,
        };
      });
      assert.ok(frame.clear, "Equipment control overlaps the figure or camera");
      if (lens === "Close-up")
        assert.ok(
          Math.abs(frame.ratio - Math.min(2, frame.visible)) < 0.02,
          "The shoulders end inside the preview",
        );
      await shot("inspector-" + width + (lens === "Close-up" ? "-face" : "-body"));
    }
  }
  await page.setViewportSize({ width: 320, height: 568 });
  const labels = new Set();
  for (let i = 0; i < devices.length; i++) {
    const label = await deploy.innerText();
    assert.match(label, /^Deploy /);
    labels.add(label);
    await deploy.click();
  }
  assert.equal(labels.size, devices.length);
  await button("Retract").click();
  await button("Deploy Popup Ranged Weapon").waitFor();
  await page.setViewportSize({ width: 390, height: 765 });

  const file = ".sk-photo canvas";
  await page.goto(base + "/test-fight?seed=5&who=solo&fight=club");
  await page.waitForFunction(() => performance.getEntriesByName("courtyard-rendered").length > 0);
  const solo = await pixels(file);
  await shot("solo");
  assert.equal(await lose(file), true);
  const fallback = page.locator(".sk-photo img");
  await fallback.waitFor();
  await restore(file, solo);
  await fallback.waitFor({ state: "hidden" });
  assert.equal(await lose(file), true);
  await fallback.waitFor();
  const start = await fallback.getAttribute("src");
  await page.getByText("Netrunner", { exact: true }).last().click();
  await page.getByRole("radio", { name: "Netrunner", checked: true }).waitFor();
  assert.notEqual(await fallback.getAttribute("src"), start);
  await shot("reserve");
  await page.evaluate(() => window.recoverNow());
  await fallback.waitFor({ state: "hidden" });
  const netrunner = await pixels(file);
  assert.notEqual(netrunner.sum, solo.sum);
  await shot("netrunner");
  await page.getByRole("button", { name: /one team/i }).click();
  await page.getByText("Your turn").waitFor();
  await page.keyboard.press("1");
  await page.locator(".sk-target-face[data-ready]").waitFor();
  await shot("battle");
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
