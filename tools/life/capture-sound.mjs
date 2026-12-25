// Use the real Web Audio graph, locally served recordings and scripted Life turns.
import assert from "node:assert/strict";
import { join } from "node:path";

export async function captureSound(browser, url, out) {
  for (const [width, height] of [
    [1366, 768],
    [390, 844],
  ]) {
    const page = await browser.newPage({ viewport: { width, height }, reducedMotion: "reduce" });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    const requests = [];
    page.on("request", (req) => {
      if (req.url().includes("/audio/life-v1/")) requests.push(req.url().split("/").at(-1));
    });
    await page.route("**/*", (route) =>
      new URL(route.request().url()).origin === url ? route.continue() : route.abort(),
    );
    await page.addInitScript(() => {
      localStorage.setItem("nct.music", "off");
      const original = AudioBufferSourceNode.prototype.start;
      const filters = AudioContext.prototype.createBiquadFilter;
      window.roomFilters = [];
      AudioContext.prototype.createBiquadFilter = function () {
        const node = filters.call(this);
        window.roomFilters.push(node);
        return node;
      };
      window.lifeClips = [];
      AudioBufferSourceNode.prototype.start = function (...args) {
        if (this.buffer) {
          const clip = {
            seconds: this.buffer.duration,
            loop: this.loop,
            source: this,
            ended: false,
          };
          window.lifeClips.push(clip);
          this.addEventListener("ended", () => {
            clip.ended = true;
          });
        }
        return original.apply(this, args);
      };
    });
    const radio = page.getByRole("button", { name: "Radio", exact: true });
    const master = page.getByRole("switch", { name: "Life sound" });
    const intent = page.getByRole("textbox", { name: "What do you do?" });
    const route = async (place) => {
      await page.goto(url + "/?place=" + place);
      await radio.waitFor();
    };
    async function act(value) {
      await intent.fill(value);
      await intent.press("Enter");
    }
    const played = () => page.evaluate(() => window.lifeClips.map((c) => [c.seconds, c.loop]));
    await route("g6");
    await radio.click();
    await master.waitFor();
    assert.equal(await master.getAttribute("aria-checked"), "false");
    assert.deepEqual(requests, []);
    await master.click();
    await page.waitForFunction(() =>
      window.lifeClips.some((c) => c.loop && Math.abs(c.seconds - 60) < 0.1),
    );
    assert.deepEqual(requests, ["atlantis.mp3"]);
    await page.getByRole("switch", { name: /Reply cue/ }).click();
    await page.getByRole("slider", { name: "Effects" }).press("ArrowLeft");
    await page.screenshot({ path: join(out, "life-radio-" + width + ".png") });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
    const rect = await page.getByRole("group", { name: "Life sound", exact: true }).boundingBox();
    assert.ok(rect.x >= 0 && rect.x + rect.width <= width + 1 && rect.y + rect.height < height);
    await page.keyboard.press("Escape");
    await act("I walk into the velvet alcove.");
    await page.getByRole("heading", { name: "Velvet alcove", exact: true }).waitFor();
    await page.waitForFunction(() => window.roomFilters.some((node) => node.frequency.value < 930));
    await act("I look out the window.");
    await page.getByText("Seafoam flickers", { exact: false }).first().waitFor();
    assert.equal((await played()).length, 1);
    assert.ok(
      await page.evaluate(() => window.roomFilters.some((node) => node.frequency.value < 930)),
    );
    await act("I step out onto the street.");
    await page.waitForFunction(() => window.lifeClips.filter((c) => c.loop).length === 2);
    assert.equal(requests.length, 2);
    assert.match(requests.at(-1), /^street-(day|night)\.mp3$/);
    await route("p4&call=incoming");
    await radio.click();
    await page.waitForFunction(() => window.lifeClips.some((c) => c.loop));
    assert.equal((await played()).length, 1, "An existing Agent call must resume quietly.");
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Hang up", exact: true }).click();
    await page.waitForFunction(() => window.lifeClips.some((c) => !c.loop));
    assert.equal(requests.at(-1), "hangup.mp3");
    await route("o3");
    await radio.click();
    await page.waitForFunction(() => window.lifeClips.some((c) => c.loop));
    assert.equal(await master.getAttribute("aria-checked"), "true");
    assert.equal(
      await page.getByRole("switch", { name: /Reply cue/ }).getAttribute("aria-checked"),
      "true",
    );
    assert.equal(await page.getByRole("slider", { name: "Effects" }).inputValue(), "33");
    await page.keyboard.press("Escape");
    await act("She repays me.");
    await page.waitForFunction(() => window.lifeClips.some((c) => !c.loop));
    assert.equal(requests.at(-1), "credit.mp3");
    await page.evaluate(() => window.fixtureRefresh());
    assert.equal((await played()).filter(([, loop]) => !loop).length, 1);
    await radio.click();
    const room = page.getByRole("slider", { name: "Ambience" });
    await room.press("Home");
    await page.waitForFunction(
      () => !window.lifeClips[0].source.buffer || window.lifeClips[0].ended,
    );
    await master.click();
    await page.waitForFunction(() => window.lifeClips[0].source.context.state === "suspended");
    await page.reload();
    await radio.click();
    assert.equal(await master.getAttribute("aria-checked"), "false");
    assert.deepEqual(await played(), []);
    assert.deepEqual(errors, []);
    // Check every compressed file through this browser's real decoder.
    if (width === 390) {
      const decoded = await page.evaluate(
        async (names) => {
          const ctx = new AudioContext();
          try {
            for (const name of names) {
              const response = await fetch("/audio/life-v1/" + name + ".mp3");
              const b = await ctx.decodeAudioData(await response.arrayBuffer());
              const samples = b.getChannelData(0);
              if (b.duration < 0.1 || !samples.some((x) => Math.abs(x) > 0.001))
                throw Error("Empty " + name);
            }
            return names.length;
          } finally {
            await ctx.close();
          }
        },
        [
          "home",
          "street-day",
          "street-night",
          "bodega",
          "atlantis",
          "xanadu",
          "cab",
          "foot",
          "credit",
          "debit",
          "reply",
          "repair",
          "handoff",
          "incoming",
          "connect",
          "hangup",
        ],
      );
      assert.equal(decoded, 16);
    }
    await page.close();
  }
  console.log(
    "Life sound passed desktop and mobile playback, continuity, preferences, receipts and decoding.",
  );
}
