/** Local screenshots of one player, without a login, campaign or save.
 * node tools/scenes/hero-study.mjs http://127.0.0.1:5837 /tmp/hero [--metal]
 */
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { launchBrowser, positional, verifyRenderer } from "./timing-browser.mjs";
const [base, dir, ...options] = positional;
if (!base || !dir || !["localhost", "127.0.0.1"].includes(new URL(base).hostname))
  throw Error("Use the local Vite URL and an output folder");
await mkdir(dir, { recursive: true });
const browser = await launchBrowser();
const errors = [];
try {
  const page = await browser.newPage({
    viewport: { width: 390, height: 688 },
    deviceScaleFactor: 1.5,
    isMobile: true,
    hasTouch: true,
  });
  page.on("pageerror", (e) => {
    console.error(e.message);
    errors.push(e.message);
  });
  page.on("console", (m) => {
    if (["error", "warning"].includes(m.type()) && /error|GL_|INVALID/i.test(m.text()))
      console.warn(m.text().slice(0, 160));
  });
  const shot = async (id) => page.screenshot({ path: join(dir, id + ".png") });
  await page.goto(base + "/test-home", { waitUntil: "domcontentloaded" });
  await page.waitForFunction(
    () => window.homeStage?.seen?.ready && window.homeStage.painter?.finished,
    {},
    { timeout: 75000 },
  );
  await page.evaluate(() => {
    window.homeStage.alone = () => {};
  });
  await page.waitForFunction(() => !window.homeStage.person.walking);
  const spot = options.find((f) => f.startsWith("at="));
  if (spot) {
    await page.evaluate(([x, y]) => {
      const s = window.homeStage;
      if (!s.person.goTo(s.home, { x, y })) throw Error("Unavailable spot");
    }, spot.slice(3).split(",").map(Number));
    await page.waitForFunction(() => !window.homeStage.person.walking);
  }
  const info = await page.evaluate(() => {
    const s = window.homeStage,
      body = s.person.body,
      gl = s.painter.gl;
    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    body.face = body.heading = Math.atan2(s.view.to[1], s.view.to[0]) + 0.235;
    body.settle();
    if (!s.seen.following) s.follow();
    s.set({ hint: null });
    return {
      renderer: gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER),
      size: body.size,
      at: body.at,
      spec: body.spec,
      hour: s.seen.hour,
    };
  });
  verifyRenderer(info.renderer);
  console.log(info);
  await page.waitForTimeout(840);
  await page.evaluate(() => {
    const s = window.homeStage;
    s.set({ bubble: null, said: null, hint: null });
    s.zoom(124.3 / s.camera.zoom);
    s.wanted.x -= 0.25;
    s.wanted.y -= 0.2;
  });
  await page.waitForTimeout(524);
  if (options.includes("control")) await shot("control");
  console.log(
    "construction, ms",
    await page.evaluate(async (full) => {
      const { fit } = await import("/tools/art/hero/room.ts");
      window.study = await fit(window.homeStage, full);
      return window.study.built;
    }, options.includes("full")),
  );
  await page.waitForTimeout(985);
  await shot("room");
  for (const hour of ["day", "night"]) {
    await page.evaluate((hour) => window.homeStage.hour(hour), hour);
    await page.waitForTimeout(620);
    await shot(hour);
  }
  console.log(
    await page.evaluate(() => {
      const s = window.homeStage;
      return {
        counts: window.study.counts,
        gl: s.painter.gl.getError(),
        position: s.person.at,
        facing: s.person.facing,
        projection: s.camera,
      };
    }),
  );
  await page.evaluate(() => window.study.close());
  if (errors.length) throw Error(errors.join("\n"));
} finally {
  await browser.close();
}
