/** Smoke-test a built Solo viewer directly from disk, with networking blocked. */
import { strict as assert } from "node:assert";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { launchBrowser, positional, useWebKit } from "./browser.mjs";
const [file, output] = positional;
await mkdir(output, { recursive: true });
const browser = await launchBrowser();
try {
  for (const [width, height] of [
    [1280, 816],
    [390, 760],
    [320, 568],
    [832, 384],
  ]) {
    const mobile = width < 500;
    const page = await browser.newPage({
      viewport: { width, height },
      hasTouch: mobile,
      isMobile: mobile,
      // WebKit's simulated offline mode blocks file: navigations too.
      offline: !useWebKit,
      reducedMotion: mobile ? "reduce" : "no-preference",
    });
    if (useWebKit) await page.route(/^https?:/, (route) => route.abort());
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("request", (r) => {
      if (!/^(file|data):/.test(r.url())) errors.push(r.url().slice(0, 100));
    });
    await page.goto(pathToFileURL(file).href);
    await page.waitForFunction(() => window.model, {}, { timeout: 15000 });
    const shot = async (name) =>
      page.screenshot({ path: join(output, width + "-" + name + ".png") });
    const press = async (id) => (mobile ? page.tap(id) : page.click(id));
    const settle = () =>
      page.evaluate(
        () =>
          new Promise((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
          ),
      );
    await settle();
    const play = page.locator("#play");
    assert.equal(await play.getAttribute("aria-label"), mobile ? "Play" : "Pause");
    if (!mobile) await press("#play");
    await shot("face");
    const turn = () => page.locator("#meter span").textContent();
    const before = await turn();
    await page.mouse.move(width * 0.46, height * 0.54);
    await page.mouse.down();
    await page.mouse.move(width * 0.69, height * 0.47, { steps: 6 });
    await page.mouse.up();
    await settle();
    assert.notEqual(await turn(), before);
    await press("#glasses");
    await press("#light");
    await press("#focus button:nth-child(2)");
    await page.waitForTimeout(mobile ? 70 : 500);
    assert.equal(await page.getAttribute("#glasses", "aria-pressed"), "true");
    assert.equal(await page.getAttribute("body", "data-light"), "1");
    await shot("jacket");
    await press("#focus button:nth-child(3)");
    await page.waitForTimeout(mobile ? 70 : 500);
    await shot("body");
    await press("#pose");
    await press("#play");
    await page.waitForFunction(() => window.model.body.at.y > 0.46);
    await press("#play");
    await settle();
    const distance = () => page.evaluate(() => window.model.body.at.y);
    const at = await distance();
    await shot("walk");
    await page.waitForTimeout(85);
    assert.equal(await distance(), at);
    await page.keyboard.press("p");
    await settle();
    assert.equal(await page.textContent("#pose span"), "Guard");
    await press("#pose");
    await settle();
    assert.equal(await page.textContent("#pose span"), "Aim");
    assert.equal(await page.evaluate(() => window.model.sample.carry), true);
    await shot("aim");
    await press("#light");
    assert.equal(await page.getAttribute("body", "data-light"), "2");
    await press("#focus button:nth-child(1)");
    await page.waitForTimeout(mobile ? 60 : 540);
    await shot("aimFace");
    await page.keyboard.press("r");
    await settle();
    assert.equal(await turn(), before);
    const issues = await page.evaluate(() => {
      window.model.check();
      const buttons = [...document.querySelectorAll("button")];
      return buttons
        .filter((b) => {
          const r = b.getBoundingClientRect();
          return (
            r.left < 0 ||
            r.right > innerWidth ||
            r.top < 0 ||
            r.bottom > innerHeight ||
            !b.contains(
              document.elementFromPoint((r.left + r.right) * 0.5, (r.top + r.bottom) * 0.5),
            )
          );
        })
        .map((b) => b.id || b.textContent);
    });
    assert.deepEqual(issues, []);
    assert.deepEqual(errors, []);
    await page.close();
    console.log(width, height, "OK");
  }
} finally {
  await browser.close();
}
