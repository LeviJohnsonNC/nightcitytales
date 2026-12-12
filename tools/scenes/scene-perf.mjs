/**
 * How a composed scene performs, measured apart from the benchmark's own waits.
 *
 *     node tools/scenes/scene-perf.mjs [port] [out.json]
 *
 * For seeds 7, 0 and 8 at play framing with characters, each run reports:
 *
 * - **Startup.** Diagram, scene ready and first render in ms since navigation.
 *   Board to display counts from art startup through two frame callbacks after
 *   first render. Assets, atlases and environment are durations within it.
 *   The diagram accepts input throughout.
 * - **Idle.** Frame times over a fixed few seconds with nothing touched.
 * - **Zooming.** Frame times while the board zooms in twice and out three times.
 *
 * Each frame set gives the frames actually sampled and their distribution. The
 * renderer's own string is recorded and labelled `software` when it is SwiftShader or
 * llvmpipe: only relative numbers mean anything there.
 *
 * Options:
 *
 * - `--chrome`: run in the installed Google Chrome with its real GPU. No Playwright
 *   browser download is needed. Use this on a Mac.
 * - `--headed`: show the window.
 * - `--runs N`: runs per seed (default 3).
 * - `--seeds 7,0,8`.
 * - `--place residential` (default intersection).
 * - `--viewport 1382x721` and `--dpr 2` to match a specific screen.
 * - `--startup` skips idle and zoom sampling.
 *
 * On a Mac:
 *
 *     bun install && bun run dev            # note the port it prints, e.g. 5173
 *     node tools/scenes/scene-perf.mjs 5173 perf-mac.json --chrome --headed
 */
import { writeFile } from "node:fs/promises";
import { chromium } from "playwright";

const argv = process.argv.slice(2);
const flag = (name) => argv.includes(name);
const option = (name, fallback) => {
  const i = argv.indexOf(name);
  return i >= 0 ? argv[i + 1] : fallback;
};
const positional = argv.filter(
  (a, i) =>
    !a.startsWith("--") &&
    !["--runs", "--seeds", "--place", "--viewport", "--dpr"].includes(argv[i - 1]),
);
const [port = "5180", out] = positional;
const runs = Number(option("--runs", "3"));
const seeds = option("--seeds", "7,0,8").split(",").map(Number);
const place = option("--place", "intersection");
const [width, height] = option("--viewport", "1600x1000").split("x").map(Number);
const deviceScaleFactor = Number(option("--dpr", "1"));
const useChrome = flag("--chrome");

const browser = await chromium.launch(
  useChrome
    ? { channel: "chrome", headless: !flag("--headed") }
    : {
        executablePath: process.env.CHROMIUM_PATH,
        headless: !flag("--headed"),
        args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--no-sandbox"],
      },
);

const stats = (frames) => {
  const f = [...frames].sort((a, b) => a - b);
  const q = (p) => +f[Math.min(f.length - 1, Math.floor(f.length * p))].toFixed(1);
  return {
    frames: f.length,
    meanMs: +(f.reduce((s, v) => s + v, 0) / f.length).toFixed(1),
    p50Ms: q(0.5),
    p90Ms: q(0.9),
    p99Ms: q(0.99),
    maxMs: +f.at(-1).toFixed(1),
  };
};

const results = [];
let renderer = "";
for (const seed of seeds)
  for (let run = 1; run <= runs; run++) {
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(
      `http://127.0.0.1:${port}/scene-review?place=${encodeURIComponent(place)}&seed=${seed}&actors=1&reveal=0&timings=1`,
    );
    // wait for the board's own mark, however long it takes; nothing below is timed from here
    await page.waitForFunction(
      () => performance.getEntriesByName("courtyard-start-to-display").length > 0,
      null,
      {
        timeout: 300000,
      },
    );
    const ready = await page.evaluate(() => {
      const gl = document.createElement("canvas").getContext("webgl");
      const ext = gl?.getExtension("WEBGL_debug_renderer_info");
      const time = (name, field = "startTime") =>
        Math.round(performance.getEntriesByName("courtyard-" + name)[0]?.[field] ?? NaN);
      return {
        sceneReadyMs: time("ready"),
        diagramMs: time("diagram"),
        renderedMs: time("rendered"),
        boardToDisplayMs: time("start-to-display", "duration"),
        assetsMs: time("assets", "duration"),
        atlasesMs: time("atlases", "duration"),
        environmentMs: time("environment", "duration"),
        renderer: ext
          ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)
          : (gl?.getParameter(gl.RENDERER) ?? "none"),
      };
    });
    const { renderer: name, ...timings } = ready;
    renderer = name;
    const row = { place, width, height, deviceScaleFactor, seed, run, ...timings, errors };
    console.log(
      `${place} seed ${seed} run ${run}: diagram ${row.diagramMs} ms, art ${row.renderedMs} ms from navigation, board to display ${row.boardToDisplayMs} ms (environment ${row.environmentMs} ms)`,
    );
    if (flag("--startup")) {
      results.push(row);
      await page.close();
      continue;
    }
    const sample = async (during, ms) => {
      await page.evaluate(() => {
        window.__frames = [];
        window.__sampling = true;
        let last = performance.now();
        const tick = (t) => {
          window.__frames.push(t - last);
          last = t;
          if (window.__sampling) requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      });
      await during();
      await page.waitForTimeout(ms);
      return page.evaluate(() => {
        window.__sampling = false;
        // the first deltas span the sampler's own start
        return window.__frames.slice(2);
      });
    };
    // let the first frames after ready settle before sampling
    await page.waitForTimeout(1000);
    const idle = await sample(async () => {}, 5000);
    const zooming = await sample(async () => {
      for (const label of ["Zoom in", "Zoom in", "Zoom out", "Zoom out", "Zoom out"]) {
        const b = page.locator(`button[aria-label="${label}"]`);
        if (await b.isEnabled()) await b.click();
        await page.waitForTimeout(800);
      }
    }, 1000);
    row.idle = stats(idle);
    row.zooming = stats(zooming);
    results.push(row);
    console.log(
      `idle ${row.idle.frames} frames p50 ${row.idle.p50Ms} p90 ${row.idle.p90Ms} p99 ${row.idle.p99Ms} ms; ` +
        `zooming ${row.zooming.frames} frames p50 ${row.zooming.p50Ms} p90 ${row.zooming.p90Ms} p99 ${row.zooming.p99Ms} ms` +
        (errors.length ? `; errors: ${errors.join(" | ")}` : ""),
    );
    await page.close();
  }
await browser.close();
const kind = /swiftshader|llvmpipe|software/i.test(renderer) ? "software" : "hardware";
console.log(`renderer: ${renderer} (${kind})`);
if (out) await writeFile(out, JSON.stringify({ renderer, kind, results }, null, 2));
