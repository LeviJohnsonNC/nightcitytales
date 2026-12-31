/** Play the three real, unsaved takes on a local app.
 * node tools/scenes/totentanz-standoff.mjs http://localhost:3000 [--metal | --webkit] [--ember]
 * No hosted campaign, server actions or remote assets. */
import assert from "node:assert/strict";
import { launchBrowser, positional, verifyRenderer } from "../art/models/browser.mjs";

const address = new URL("/test-fight?standoff=totentanz", positional[0]);
const study = positional.includes("--ember");
if (study) address.searchParams.set("performance", "ember");
assert(["localhost", "127.0.0.1", "[::1]"].includes(address.hostname));
const browser = await launchBrowser();

async function watch(width, height, deviceScaleFactor) {
  const page = await browser.newPage({
    viewport: { width, height },
    deviceScaleFactor,
    reducedMotion: "no-preference",
  });
  const errors = [];
  const heads = new Set();
  page.on("response", (r) => {
    const file = new URL(r.url()).pathname;
    if (file.includes("/people/models/") && file.endsWith("/ember.bin") && r.ok())
      heads.add(file.split("/").at(-2));
  });
  page.on("pageerror", (error) => errors.push(error.message));
  page.setDefaultTimeout(60000);
  await page.route("**/*", (route) => {
    const request = route.request(),
      url = new URL(request.url());
    if (["data:", "blob:"].includes(url.protocol)) return route.continue();
    if (request.method() !== "GET" || /^\/(api|_serverFn)\//.test(url.pathname)) {
      errors.push(request.method() + " " + url.pathname);
      return route.abort();
    }
    return url.origin === address.origin ? route.continue() : route.abort();
  });
  await page.goto(address.href, { waitUntil: "domcontentloaded" });
  const title = page.locator(".tz[data-ready=ready] .tz-title");
  const take = async (name) => title.getByRole("button", { name }).click();
  const result = (clip) => page.locator(`.tz[data-phase=decision][data-clip=${clip}]`).waitFor();
  await title.waitFor();
  const pack = study ? "performance" : "totentanz";
  assert.deepEqual(heads, new Set([pack, "board-" + pack]));
  await title
    .getByRole("heading", { name: "Two Fingers of Chrome" })
    .waitFor({ state: "attached" });
  // Observe the final full-screen pass. Counting animation callbacks would
  // also count skipped idle frames. This measures submissions, not GPU time.
  const renderer = await page.evaluate(() => {
    const canvas = document.querySelector(".tz-screen canvas");
    const gl = canvas.getContext("webgl2");
    const info = gl.getExtension("WEBGL_debug_renderer_info");
    const draw = gl.drawArrays.bind(gl);
    window.totentanzTiming = {};
    let last, clip;
    gl.drawArrays = (mode, start, count) => {
      draw(mode, start, count);
      // The fight can replace the stage before its pending frame retires.
      if (mode !== gl.TRIANGLES || count !== 3 || !canvas.isConnected) return;
      const { phase, clip: next } = canvas.closest("main").dataset;
      if (phase !== "scene") {
        clip = null;
        return;
      }
      const now = performance.now();
      if (clip === next) (window.totentanzTiming[clip] ??= []).push(now - last);
      last = now;
      clip = next;
    };
    return gl.getParameter(info?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER);
  });
  verifyRenderer(renderer);
  await page.getByRole("button", { name: "Mute sound" }).click();
  if (!study) await page.getByRole("button", { name: "Turn sound on" }).click();
  await take(/Both walk/);
  await result("win");
  assert.equal(await page.locator(".tz-result strong").innerText(), "They both back off");
  assert.equal(await page.locator(".sk-screen,.tz-moves").count(), 0);
  await page.getByRole("button", { name: "All takes" }).click();

  await take(/One stays/);
  await page.locator(".tz-skip").click();
  await result("split");
  assert.equal(await page.locator(".tz-info strong").innerText(), "Krail");
  assert.equal(await page.locator(".tz-moves button:enabled").count(), 4);
  await page.keyboard.press("Escape");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: /They draw/ })
    .click();
  await page.locator(".tz-skip").click();
  await result("warn");
  assert.equal(await page.getByRole("img", { name: "1 of 2 remaining" }).count(), 1);
  assert.equal(await page.locator(".tz-moves").getByText("Face him down").count(), 0);
  await page.locator(".tz[data-clip=draw]").waitFor();
  const banner = page.locator(".sk-round");
  await banner.waitFor();
  assert.match(await banner.innerText(), /Round 1\s+Their turn/);
  assert(await page.locator(".sk-end").isDisabled());
  const playerTurn = (round) =>
    page.waitForFunction((n) => {
      const text = document.querySelector(".sk-round")?.innerText;
      return (
        text?.includes("Round " + n) &&
        text.includes("Your turn") &&
        !document.querySelector(".sk-end")?.disabled
      );
    }, round);
  await playerTurn(2);
  await page.locator(".sk-end").click();
  await playerTurn(3);
  await page.getByRole("button", { name: "Back to takes" }).click();
  await title.waitFor();
  assert.deepEqual(errors, []);
  const timing = await page.evaluate(() =>
    Object.entries(window.totentanzTiming).map(([clip, ms]) => {
      ms.sort((a, b) => a - b);
      return {
        clip,
        frames: ms.length,
        median: ms[Math.floor(ms.length * 0.5)].toFixed(1),
        p95: ms[Math.floor(ms.length * 0.95)].toFixed(1),
      };
    }),
  );
  assert.deepEqual(
    timing.map((t) => t.clip),
    ["enter", "win", "split", "warn", "draw"],
  );
  console.log(width, height, deviceScaleFactor, renderer);
  console.table(timing);
  await page.close();
}

try {
  await watch(1440, 900, 1);
  await watch(390, 844, 2);
} finally {
  await browser.close();
}
