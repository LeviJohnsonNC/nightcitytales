// Record actual Chromium frames with the live game clocks. Only trim cuts
// between takes and crop the review toolbar away from the street. No audio.
// node tools/night-city-broadcast/reel.mjs <output> [--metal] [--phone] [--full]
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import assert from "node:assert/strict";
import { launchBrowser } from "../scenes/timing-browser.mjs";
import { apartment, street } from "../../e2e/fixtures/night-city-broadcast/local.ts";

const directory = resolve(process.argv[2]);
const phone = process.argv.includes("--phone");
const viewport = phone ? { width: 390, height: 844 } : { width: 1280, height: 800 };
const baseURL = "http://127.0.0.1:" + (process.env.PW_PORT ?? 5815);
const fps = 24;
const takes = [];
await mkdir(directory, { recursive: true });

async function encode(args, frames = []) {
  const process = spawn("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", ...args], {
    cwd: directory,
    stdio: ["pipe", "ignore", "inherit"],
  });
  const ended = once(process, "exit");
  for (const frame of frames) if (!process.stdin.write(frame)) await once(process.stdin, "drain");
  process.stdin.end();
  const [code] = await ended;
  assert.equal(code, 0);
}

// Keep the previous frame when Chrome omits an unchanged picture. Encoding
// happens after each take so the compressor can't affect playback.
async function take(page, name, play, top = 0) {
  const dev = await page.context().newCDPSession(page);
  const frames = [];
  const origin = performance.now();
  let previous;
  let held = false;
  const advance = () => {
    const now = Math.round(((performance.now() - origin) * fps) / 1000);
    while (frames.length < now && previous) frames.push(previous);
  };
  dev.on("Page.screencastFrame", ({ data, sessionId }) => {
    void dev.send("Page.screencastFrameAck", { sessionId }).catch(() => {});
    if (held) return;
    advance();
    previous = Buffer.from(data, "base64");
  });
  // The viewer intentionally stops its animation loop on opening a cutting.
  // Chromium can omit the last composited frame from the screencast. Sample
  // the actual paused viewport and keep it for the rest of this take.
  const holdCutting = async (ms) => {
    await page.locator(".nc-cutting:focus-within").waitFor();
    const still = await page.screenshot({ type: "jpeg", quality: 96 });
    held = true;
    advance();
    previous = still;
    await page.waitForTimeout(ms);
  };
  await dev.send("Page.startScreencast", { format: "jpeg", quality: 96 });
  await play(holdCutting);
  await dev.send("Page.stopScreencast");
  advance();
  await dev.detach();
  const count = new Set(frames).size;
  console.log(name, frames.length, count, "distinct capture events");
  assert.ok(frames.length > 24 && count > 0);
  const crop = [viewport.width, viewport.height, 0, top].join(":");
  await encode(
    [
      "-f",
      "image2pipe",
      "-framerate",
      String(fps),
      "-c:v",
      "mjpeg",
      "-i",
      "pipe:0",
      "-an",
      "-vf",
      "crop=" + crop + ",scale=iw:ih:out_color_matrix=bt709:out_range=tv,format=yuv420p",
      "-colorspace",
      "bt709",
      "-color_primaries",
      "bt709",
      "-color_trc",
      "bt709",
      "-c:v",
      "libx264",
      "-threads",
      "3",
      "-preset",
      "medium",
      "-crf",
      "22",
      name + ".mp4",
    ],
    frames,
  );
  takes.push("file '" + name + ".mp4'");
}

const browser = await launchBrowser();
try {
  const page = await browser.newPage({ baseURL, viewport, isMobile: phone, hasTouch: phone });
  const click = (name) =>
    page.getByRole("button", { name, exact: typeof name === "string" }).click();
  const esc = () => page.keyboard.press("Escape");
  const wait = (ms) => page.waitForTimeout(ms);
  const errors = await apartment(page);
  await click("Your place");
  await page.waitForFunction(() => window.homeStage?.painter?.finished, null, { timeout: 60000 });
  await page.evaluate(() => {
    const s = window.homeStage;
    s.zoom(2.8, s.onPage([4.5, 5.9, 1.4]));
  });
  await wait(6600);
  await page.waitForFunction(
    () => !window.homeStage.read().said && !window.homeStage.read().bubble,
  );
  await click("Watch TV");
  await click("Vellum");
  await take(page, "sponsors", async () => {
    await wait(4500);
    await click("Ratwire");
    await wait(3400);
    if (!process.argv.includes("--full")) return;
    await click("Sunspit");
    await wait(4080);
    await click("Sleepwalk");
    await wait(3480);
    await click("Traffic");
    await wait(2400);
  });
  await click("Vellum");
  await page.waitForFunction(() => window.homeStage.broadcast.seconds > 5.95);
  await esc();
  await page.locator(".nc-viewer").waitFor({ state: "detached" });
  await take(page, "home", async (holdCutting) => {
    await page.waitForFunction(() => window.homeStage.broadcast.current.show === "desk");
    await wait(1540);
    await click("Watch TV");
    await wait(2340);
    await click(/^Read cutting/);
    await holdCutting(2200);
  });
  const printed = await page.locator(".nc-cutting article").innerText();
  await esc();
  await esc();
  await click("Leave");
  const paper = async () => {
    await click(/open full status/);
    if (!(await page.getByRole("button", { name: /^Screamsheet/ }).isVisible()))
      await page.getByText("More status and tools", { exact: true }).click();
    await click(/^Screamsheet/);
  };
  await paper();
  await page.getByTestId("sheet-item").first().waitFor();
  await wait(600);
  await page.screenshot({ path: directory + "/agent.png" });
  await take(page, "paper", async (holdCutting) => {
    await wait(1560);
    await page
      .getByRole("button", { name: /^Read cutting/ })
      .first()
      .click();
    await holdCutting(2140);
  });
  assert.equal(await page.locator(".nc-cutting article").innerText(), printed);
  await page.evaluate(() => window.broadcastFixture.swap());
  await page.locator(".nc-cutting").waitFor({ state: "detached" });
  await paper();
  await page.getByTestId("sheet-empty").waitFor();
  await wait(500);
  await page.screenshot({ path: directory + "/empty.png" });
  const emptyEdition = async () => {
    await wait(1880);
    await esc();
    await click("Broadcast");
    assert.equal(await page.getByRole("button", { name: "City desk" }).count(), 0);
    await click("Sleepwalk");
    await wait(3500);
  };
  if (process.argv.includes("--full")) await take(page, "empty", emptyEdition);
  else await emptyEdition();
  await page.screenshot({ path: directory + "/quiet.png" });
  assert.deepEqual(errors, []);
  await page.close();
  if (!phone) {
    const outside = await browser.newPage({
      baseURL,
      viewport: { width: viewport.width, height: 1160 },
    });
    const errors = await street(outside, "o3", "day", "&cam=-405,-126,2.6");
    const stage = outside.locator(".scene-review-canvas canvas").first();
    await stage.waitFor();
    // Catch the actual Vellum → Ratwire loop and the second sign's cut
    // at Ganymede Street Market. Neither sign has a manual programme API.
    await outside.waitForTimeout(6100);
    const rect = await stage.boundingBox();
    console.log("Street", rect);
    assert.ok(rect.height >= viewport.height);
    await take(outside, "daylight", () => outside.waitForTimeout(4440), Math.ceil(rect.y));
    assert.ok(
      await outside.evaluate(() =>
        performance
          .getEntriesByType("resource")
          .some((r) => r.name.endsWith("/ratwire-panel.webp")),
      ),
    );
    assert.deepEqual(errors, []);
    await outside.close();
  }
  await writeFile(directory + "/takes.txt", takes.join("\n") + "\n");
  await encode([
    "-f",
    "concat",
    "-safe",
    "1",
    "-i",
    "takes.txt",
    "-c",
    "copy",
    "-movflags",
    "+faststart",
    "broadcast.mp4",
  ]);
} finally {
  await browser.close();
}
