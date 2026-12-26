/** Sample the same unsaved room in a dev build at two viewport sizes.
 * node tools/scenes/home-view.mjs http://localhost:5199
 * Keep the GPU free. These are submission intervals, not hardware frame
 * times. Both sizes use the same computer and a pixel ratio of one.
 */
import { chromium } from "playwright";

const base = process.argv[2] ?? "http://localhost:5199";
const room = new URL("/test-home?who=solo&model=ember&chrome=cybereye,cyberarm,techhair", base);
const browser = await chromium.launch({
  args: ["--enable-unsafe-swiftshader"],
  ...(process.env.CHROMIUM && { executablePath: process.env.CHROMIUM }),
});
async function sample(width, height) {
  const page = await browser.newPage({ viewport: { width, height } });
  page.setDefaultTimeout(180_000);
  page.on("pageerror", (error) => {
    console.error(error);
    process.exitCode = 1;
  });
  await page.goto(room.href, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(
    () => window.homeStage?.painter?.front || window.homeStage?.seen.failed,
  );
  const firstFrame = await page.evaluate(() => {
    const s = window.homeStage;
    if (s.seen.failed) throw Error(s.seen.failed);
    // Leave the player breathing and looking around. Don't compare watching
    // television or going to bed with somebody standing in the doorway.
    s.alone = () => {};
    return Math.round(performance.now());
  });
  await page.waitForFunction(() => window.homeStage.painter.finished);
  const stats = await page.evaluate(async () => {
    const { painter } = window.homeStage;
    const ready = Math.round(performance.now());
    const { gl } = painter;
    const extension = gl.getExtension("WEBGL_debug_renderer_info");
    const renderer = extension
      ? gl.getParameter(extension.UNMASKED_RENDERER_WEBGL)
      : gl.getParameter(gl.RENDERER);
    const frames = [];
    for (let i = 0; i < 35; i++) {
      const t = await new Promise(requestAnimationFrame);
      if (i >= 4) frames.push(t);
    }
    const seconds = (frames.at(-1) - frames[0]) / 1000;
    const intervals = frames
      .slice(1)
      .map((v, i) => v - frames[i])
      .sort((a, b) => a - b);
    return {
      renderer,
      finishedMs: ready,
      room: [painter.front.px, painter.front.py],
      rounds: painter.front.rounds,
      updatesPerSecond: +((frames.length - 1) / seconds).toFixed(2),
      medianMs: +intervals[15].toFixed(1),
      p90Ms: +intervals[26].toFixed(1),
    };
  });
  console.log({ width, height, firstFrameMs: firstFrame, ...stats });
  await page.close();
}
try {
  await sample(1440, 900);
  await sample(390, 844);
} finally {
  await browser.close();
}
