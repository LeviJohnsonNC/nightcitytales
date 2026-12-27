/** Time one repeatable rifle shot in the unsaved test fight.
 * node tools/scenes/skirmish-shot.mjs http://localhost:5199 [screenshot-directory] [--metal] [--retina]
 * Run without other tests competing for the GPU. Phone width uses the same
 * computer and pixel ratio as desktop. Use --retina to double the pixel ratio.
 */
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { density, launchBrowser, positional, verifyRenderer } from "./timing-browser.mjs";

const [base = "http://localhost:5199", out] = positional;
const url = new URL("/test-fight?seed=5&fight=club&who=solo", base);
if (out) mkdirSync(out, { recursive: true });
const browser = await launchBrowser();

async function shot(width, height) {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: density });
  page.setDefaultTimeout(90000);
  page.on("pageerror", (error) => {
    console.error(error);
    process.exitCode = 1;
  });
  const still = async (name) => {
    if (out) await page.screenshot({ path: join(out, width + "-" + name + ".png") });
  };
  const settle = (n) =>
    page.evaluate(
      (n) =>
        new Promise((resolve) => {
          const step = () => (--n ? requestAnimationFrame(step) : resolve());
          requestAnimationFrame(step);
        }),
      n,
    );
  // The figure sheet is painted once per board update. Observe submission,
  // not GPU completion. Avoid readback and screenshots inside the interval.
  await page.addInitScript(() => {
    const gl = WebGL2RenderingContext.prototype;
    const clear = gl.clear,
      draw = gl.drawElements;
    const frames = (window.framesDrawn = []);
    gl.clear = function (bits) {
      if (
        (!this.canvas.isConnected || this.canvas.classList.contains("sk-close-up")) &&
        this.canvas.width >= 256 &&
        bits & this.DEPTH_BUFFER_BIT &&
        document.querySelector(".sk-you")
      ) {
        if (!frames.length) {
          const debug = this.getExtension("WEBGL_debug_renderer_info");
          window.figureRenderer = debug
            ? this.getParameter(debug.UNMASKED_RENDERER_WEBGL)
            : "unavailable";
        }
        frames.push({
          time: performance.now(),
          width: this.canvas.width,
          height: this.canvas.height,
          triangles: 0,
        });
      }
      return clear.apply(this, arguments);
    };
    gl.drawElements = function (mode, count) {
      if (
        (!this.canvas.isConnected || this.canvas.classList.contains("sk-close-up")) &&
        frames.length &&
        mode === this.TRIANGLES
      )
        frames.at(-1).triangles += count / 3;
      return draw.apply(this, arguments);
    };
  });
  await page.goto(url.href, { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: /one team/i }).click();
  await page.locator("button.sk-plate:enabled").first().waitFor({ state: "attached" });
  await page.mouse.move(5, 5);
  await page.waitForTimeout(3300);
  await settle(20);
  await still("floor");
  await page.keyboard.press("1");
  await page.locator('.sk-target[aria-label="Aiming at Saint"]').waitFor();
  await settle(11);
  await still("aim");
  await page.evaluate(() => {
    // The odds tab sits above the card. An edge marker should still clear it.
    const tabs = Array.from(document.querySelectorAll(".sk-luck, .sk-why"), (el) =>
      el.getBoundingClientRect(),
    );
    for (const label of document.querySelectorAll(".sk-intent")) {
      const box = label.getBoundingClientRect();
      if (
        tabs.some(
          (t) =>
            box.left < t.right && box.right > t.left && box.bottom > t.top && box.top < t.bottom,
        )
      )
        throw Error("Enemy warning overlaps the aim controls");
    }
    const record = (window.shot = {});
    document.addEventListener(
      "keydown",
      (e) => {
        if (e.key === "Enter") record.start = performance.now();
      },
      { once: true },
    );
    const controls = new MutationObserver(() => {
      if (!record.start) return;
      if (!document.querySelector("button.sk-plate:enabled")) record.busy = true;
      else if (record.busy) {
        record.end = performance.now();
        controls.disconnect();
      }
    });
    controls.observe(document.body, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ["disabled"],
    });
  });
  await page.keyboard.press("Enter");
  await page.waitForFunction(() => window.shot.end);
  await settle(15);
  await still("return");
  const result = await page.evaluate(() => {
    const { start, end } = window.shot;
    const frames = window.framesDrawn.filter((f) => f.time >= start && f.time <= end);
    if (frames.length < 2) throw Error("No measurable figure updates");
    if (!document.body.innerText.includes("You hit Saint for 6"))
      throw Error("Unexpected shot result");
    const last = window.framesDrawn.at(-1);
    return {
      renderer: window.figureRenderer,
      timeToControlMs: Math.round(end - start),
      figureUpdates: frames.length,
      updatesPerSecond: +(
        (1000 * (frames.length - 1)) /
        (frames.at(-1).time - frames[0].time)
      ).toFixed(2),
      returnSheet: [last.width, last.height],
      returnTriangles: last.triangles,
    };
  });
  verifyRenderer(result.renderer);
  console.log({ width, height, density, ...result });
  await page.close();
}

try {
  await shot(1440, 900);
  await shot(390, 844);
} finally {
  await browser.close();
}
