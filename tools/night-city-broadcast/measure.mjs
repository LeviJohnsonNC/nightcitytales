// node tools/night-city-broadcast/measure.mjs <directory> [--before] [--metal]
// Same room, game clock and paper, one fresh tab per run. Routing disables the
// browser HTTP cache. Count actual transferred response bytes including headers.
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { launchBrowser, verifyRenderer } from "../scenes/timing-browser.mjs";
import { apartment } from "../../e2e/fixtures/night-city-broadcast/local.ts";

const output = process.argv[2];
const before = process.argv.includes("--before");
const browser = await launchBrowser();
const page = await browser.newPage({
  baseURL: "http://127.0.0.1:" + (process.env.PW_PORT ?? "5815"),
  viewport: { width: 1440, height: 900 },
});
const results = { before, visits: [], closeups: [] };
const cdp = await page.context().newCDPSession(page);
const plates = new Map();
const used = new Set();
let bytes = 0,
  art = 0,
  unique = 0;
await cdp.send("Network.enable");
cdp.on("Network.responseReceived", ({ requestId, response }) => {
  const file = new URL(response.url).pathname;
  if (file.includes("/images/night-city-broadcast/")) plates.set(requestId, file.split("/").pop());
});
cdp.on("Network.loadingFinished", ({ requestId, encodedDataLength: size }) => {
  bytes += size;
  const file = plates.get(requestId);
  if (!file) return;
  art += size;
  if (!used.has(file)) unique += size;
  used.add(file);
});

const button = (name) => page.getByRole("button", { name, exact: typeof name === "string" });
const click = (name) => button(name).click();
const exit = () => page.keyboard.press("Escape");
const state = () =>
  page.evaluate(() => ({
    writes: window.broadcastFixture.writes.length,
    seen: localStorage.getItem("nct.sheet.seen.camp-1"),
    time: window.broadcastFixture.clock(),
  }));
const sample = async () => {
  await cdp.send("HeapProfiler.collectGarbage");
  const { usedSize, backingStorageSize } = await cdp.send("Runtime.getHeapUsage");
  const { jsEventListeners, nodes } = await cdp.send("Memory.getDOMCounters");
  return {
    js: usedSize,
    backingStorageSize,
    jsEventListeners,
    nodes,
    canvases: await page.locator("canvas").count(),
    bytes,
    art,
    unique,
  };
};
const start = async () => {
  const t = performance.now();
  await click("Your place");
  await page.waitForFunction(() => {
    const s = window.homeStage;
    return s && !s.closed && s.read().ready && s.painter?.finished;
  });
  return Math.round(performance.now() - t);
};
const leave = async () => {
  await click("Scene");
  await page.getByRole("button", { name: "Scene", exact: true, pressed: true }).waitFor();
  await page.waitForFunction(() => window.homeStage.closed && !window.homeStage.broadcast);
  const released = await page.evaluate(() => {
    const s = window.homeStage;
    return s.gl.isContextLost() && !s.painter.tv?.texture;
  });
  assert.equal(released, true);
};
async function watch(trigger, station) {
  const origin = await state();
  const t = performance.now();
  await click(trigger);
  await click(station);
  await page.waitForTimeout(180);
  if (station === "City desk") {
    await click(/^Read cutting/);
    // Let the dialog take focus before dispatching Escape. Each nested
    // dialog returns focus to its opener after detaching the portal.
    await page.locator(".nc-cutting:focus-within").waitFor();
    await exit();
    await page.locator(".nc-cutting").waitFor({ state: "detached" });
    await page.locator(".nc-viewer .nc-inspect:focus").waitFor();
  }
  await exit();
  await page.locator(".nc-viewer").waitFor({ state: "detached" });
  await button(trigger).and(page.locator(":focus")).waitFor();
  assert.deepEqual(await state(), origin);
  const listeners = await page.evaluate(() => window.homeStage.broadcast?.listeners.size ?? 0);
  assert.equal(listeners, 0);
  return { station, ms: Math.round(performance.now() - t) };
}
async function paper(extra) {
  await button(/open full status/).click();
  if (extra) await watch("Broadcast", "City desk");
  await click(/^Screamsheet/);
  const first = page.getByTestId("sheet-item").first();
  await first.waitFor();
  await page.locator('[role="dialog"]:focus-within:has([data-testid="sheet-item"])').waitFor();
  await exit();
  await first.waitFor({ state: "detached" });
  await button(/^Screamsheet/)
    .and(page.locator(":focus"))
    .waitFor();
  await exit();
  await button(/open full status/)
    .and(page.locator(":focus"))
    .waitFor();
  await button("Your place").waitFor();
}
try {
  await mkdir(output, { recursive: true });
  page.setDefaultTimeout(50000);
  const errors = await apartment(page);
  await page.waitForTimeout(500);
  results.cold = await sample();
  assert.equal(art, 0);
  for (let i = 0; i < 6; i++) {
    const opening = await start();
    await page.waitForTimeout(450);
    if (!i) {
      results.open = await sample();
      const origin = await state();
      results.playback = await page.evaluate(async () => {
        const s = window.homeStage,
          gl = s.gl;
        const info = gl.getExtension("WEBGL_debug_renderer_info");
        const renderer = gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER);
        const frames = [],
          shows = [],
          changes = [],
          stalls = [];
        let last, first;
        for (;;) {
          const t = await new Promise(requestAnimationFrame);
          first ??= t;
          if (last) {
            frames.push(t - last);
            if (t - last > 17) stalls.push([Math.round(t - first), +(t - last).toFixed(2)]);
          }
          last = t;
          const show = s.broadcast?.current.show;
          if (show && shows.at(-1) !== show) {
            changes.push(Math.round(t - first));
            shows.push(show);
          }
          if (t - first >= 8500) break;
        }
        frames.sort((a, b) => a - b);
        const at = (f) => +frames[Math.ceil(frames.length * f) - 1].toFixed(2);
        return {
          renderer,
          shows,
          frames: frames.length,
          median: at(0.5),
          p95: at(0.95),
          p99: at(0.99),
          max: at(1),
          changes,
          stalls,
          glError: gl.getError(),
        };
      });
      const { renderer, shows, glError } = results.playback;
      verifyRenderer(renderer);
      assert.equal(glError, 0);
      assert.deepEqual(shows, before ? [] : ["vellum", "desk"]);
      assert.deepEqual(await state(), origin);
    }
    await leave();
    await paper(false);
    const closed = await sample();
    assert.equal(closed.canvases, results.cold.canvases);
    results.visits.push({ opening, ...closed });
    console.log("Visit", i + 1, opening, closed.js, closed.art, closed.canvases);
  }
  if (!before) {
    // The identical comparison ends here. Now stress just the extra surfaces.
    await page.emulateMedia({ reducedMotion: "reduce" });
    await start();
    await page.waitForTimeout(500);
    const stations = ["Vellum", "Sunspit", "Sleepwalk", "Ratwire", "Traffic", "City desk"];
    for (let pass = 0; pass < 3; pass++) {
      const times = [];
      for (const station of stations) times.push(await watch("Watch TV", station));
      const closed = await sample();
      assert.equal(closed.canvases, results.open.canvases);
      results.closeups.push({ times, ...closed });
      console.log(
        "Closed viewers",
        (pass + 1) * 6,
        closed.js,
        closed.jsEventListeners,
        closed.unique,
      );
    }
    await leave();
    for (let i = 0; i < 6; i++) await paper(true);
    results.after = await sample();
    assert.equal(results.after.canvases, results.cold.canvases);
  } else assert.equal(art, 0);
  results.files = [...used];
  console.log(results.playback, results.files);
  assert.deepEqual(errors, []);
  await writeFile(output + "/cycles.json", JSON.stringify(results, null, 2));
} catch (error) {
  await writeFile(output + "/incomplete.json", JSON.stringify(results, null, 2));
  await page.screenshot({ path: output + "/cycles-failure.png" }).catch(() => {});
  throw error;
} finally {
  await browser.close();
}
