/** Offline renderer checks, on a local development server. Simulate a
 * failed image, missing mesh, a retry and WebGL context restoration.
 * node tools/scenes/cast-recovery.mjs http://127.0.0.1:5837 /tmp/recovery
 */
import { strict as assert } from "node:assert";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { launchBrowser, positional } from "../art/models/browser.mjs";

const [base, dir] = positional;
if (!base || !dir || !["localhost", "127.0.0.1"].includes(new URL(base).hostname))
  throw Error("Use a local Vite server");
await mkdir(dir, { recursive: true });
const browser = await launchBrowser();
try {
  const errors = [];
  const page = await browser.newPage();
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (/GL_INVALID|WebGL: INVALID|GL_OUT_OF_MEMORY/.test(message.text()))
      errors.push(message.text().slice(0, 150));
  });
  const paths = [];
  let blocked = [];
  await page.route("**/*", (r) => {
    const u = new URL(r.request().url());
    if (u.origin !== new URL(base).origin) return r.abort();
    if (u.pathname === "/recovery")
      return r.fulfill({ contentType: "text/html", body: "<!doctype html><body></body>" });
    if (u.pathname.startsWith("/images/people/")) {
      const file = u.pathname.includes("/models/room/")
        ? "room/" + u.pathname.split("/").at(-1)
        : u.pathname.split("/").at(-1);
      paths.push(file);
      if (blocked.includes(file)) return r.abort();
    }
    return r.continue();
  });
  await page.goto(base + "/recovery");
  await page.evaluate(async () => {
    const [{ Studio }, { CAST }, { sitterForCard }] = await Promise.all([
      import("/src/features/skirmish/figures/studio.ts"),
      import("/src/features/skirmish/skirmishCast.ts"),
      import("/src/features/skirmish/figures/portrait.ts"),
    ]);
    // A decoded image can satisfy a later Image.src without a request
    // in WebKit. Isolate fixtures but leave retries on the same URL.
    let fixture = 0;
    const imageSrc = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, "src");
    Object.defineProperty(HTMLImageElement.prototype, "src", {
      ...imageSrc,
      set(path) {
        imageSrc.set.call(
          this,
          path.startsWith("/images/people/models/") ? path + "?fixture=" + fixture : path,
        );
      },
    });
    let actors, rigs, uniforms;
    window.test = {
      choose(fitted) {
        this.show([
          CAST.solo.look,
          fitted === "solo" ? CAST.solo.look : fitted ? CAST.netrunner.look : CAST.saint.look,
        ]);
      },
      show(looks) {
        actors = looks;
        rigs = actors.map(sitterForCard);
        uniforms = rigs.map((r) => r.parts.map((p) => p.part));
      },
      open(mode, fitted) {
        this.choose(fitted);
        fixture++;
        this.mode = mode;
        this.studio?.dispose();
        this.studio = new Studio(560, 520);
        return uniforms;
      },
      async load() {
        await this.studio.load(uniforms.flat(), actors, this.mode);
      },
      ready() {
        return actors.map((look) => this.studio.models.covers(look));
      },
      render() {
        const pair = document.createElement("canvas");
        pair.width = 560;
        pair.height = 520;
        const pen = pair.getContext("2d");
        rigs.forEach((rig, i) => {
          this.studio.stamp({ ...rig, id: "actor" + i }, 280, 520, 235, { x: 140, y: 482 });
          pen.drawImage(this.studio.canvas, 0, 0, 280, 520, 280 * i, 0, 280, 520);
        });
        const pixels = pen.getImageData(0, 0, 560, 520).data;
        const alpha = [0, 0];
        // These figures stand at x=140 and x=420 with their knees at y=350.
        // Several trouser panels share a surface name. Dropping the first
        // panel leaves the overall silhouette count high but a gap above a knee.
        const thighs = Array.from({ length: 4 }, () => new Uint16Array(36));
        for (let i = 0; i < pixels.length; i += 4) {
          if (pixels[i + 3] <= 127) continue;
          const x = (i / 4) % 560;
          const y = Math.floor(i / (4 * 560));
          alpha[Number(x >= 280)]++;
          if (y >= 304 && y < 340) thighs[Math.floor(x / 140)][y - 304]++;
        }
        return {
          alpha,
          widths: thighs.map((rows) => Math.min(...rows)),
          ready: this.ready(),
          picture: pair.toDataURL().split(",")[1],
        };
      },
    };
  });
  const results = {};
  async function sample(id, ready) {
    const { alpha, ready: actual, picture } = await page.evaluate(() => window.test.render());
    await writeFile(join(dir, id + ".png"), Buffer.from(picture, "base64"));
    assert.deepEqual(actual, ready, id);
    assert.ok(
      alpha.every((a) => a > 12000),
      id + " missing actor " + alpha,
    );
    results[id] = { alpha, ready };
  }
  for (const [id, mode, assets, ready] of [
    ["missing-face", "portrait", ["vex.webp"], [false, true]],
    ["missing-small", "room", ["room/hide.webp"], [true, true]],
    ["missing-board", "room", ["board.bin"], [true, true]],
    ["missing-cut", "room", ["room-hair-mohawk.bin"], [true, true]],
    ["lost-cut", "board", ["room-hair-mohawk.bin", "crests.bin"], [true, false]],
    ["missing-close", "portrait", ["crests.bin"], [true, true]],
    ["missing-both", "board", ["crests.bin", "board.bin"], [true, false]],
    ["lost-saint", "board", ["fitted-sol.bin", "board-sol.bin"], [true, false]],
    ["phone-brief", "brief", [], [true, true]],
    ["phone-fight", "board", ["room/strand.webp"], [true, true]],
    ["fitted-room", "room", ["board-nia.bin"], [true, true]],
    ["fitted-portrait", "portrait", ["fitted-nia.bin"], [true, true]],
    ["fitted-both", "board", ["fitted-nia.bin", "board-nia.bin"], [true, false]],
    ["normal", "portrait", [], [true, true]],
  ]) {
    paths.length = 0;
    blocked = assets;
    const phone = id.startsWith("phone-");
    await page.setViewportSize(phone ? { width: 390, height: 764 } : { width: 1280, height: 864 });
    const fitted = id.startsWith("fitted-");
    const uniforms = await page.evaluate(
      async ([mode, fitted]) => {
        const parts = window.test.open(mode, fitted);
        await window.test.load();
        return parts;
      },
      [mode, fitted],
    );
    assert.deepEqual(
      paths.filter((file) => file.startsWith("board-")),
      fitted
        ? ["board-nia.bin"]
        : mode === "room" || mode === "board" || id === "missing-close"
          ? ["board-sol.bin"]
          : [],
      id,
    );
    if (id === "fitted-portrait") {
      // A second failed attempt must still draw with the board geometry.
      await page.evaluate(() => window.test.load());
      await sample("fitted-repeated", ready);
    }
    for (const file of assets) assert.ok(paths.includes(file), "Missing injection " + file);
    if (mode === "room") {
      assert.ok(paths.includes("room/hide.webp") && paths.includes("room/strand.webp"));
      assert.equal(paths.includes("hide.webp"), id === "missing-small");
      assert.ok(!paths.includes("strand.webp"));
    } else if (phone) {
      assert.ok(paths.includes("hide.webp") && paths.includes("vex.webp"));
      assert.ok(paths.includes("room/crown.webp") && paths.includes("room/strand.webp"));
      assert.equal(paths.includes("strand.webp"), id === "phone-fight");
      assert.equal(paths.includes("board.bin"), mode === "board");
    } else assert.ok(!paths.some((path) => path.startsWith("room/")));
    if (!assets.length)
      assert.ok(!paths.includes("board.bin"), "Portrait loaded an unused shadow mesh");
    const wanted = uniforms.flatMap((parts, i) => (ready[i] ? [] : parts.map((p) => p + ".fig")));
    const compact = paths.filter((p) => p.endsWith(".fig"));
    assert.deepEqual(compact.sort(), [...new Set(wanted)].sort(), id);
    await sample(id, ready);
    if (assets.length) {
      blocked = [];
      paths.length = 0;
      await page.evaluate(() => window.test.load());
      await sample("fixed-" + id, [true, true]);
      assert.deepEqual(
        paths.sort(),
        assets.filter((path) => !path.startsWith("room/")).sort(),
        "A retry must retain successful uploads",
      );
    }
  }
  // Start with Vex alone. Loading a second character later
  // must update that same context, retain both actors and avoid swapping
  // the program again when the player switches back.
  const transition = await page.evaluate(async () => {
    const test = window.test;
    test.open("portrait", "solo");
    await test.load();
    const bank = test.studio.models.bank;
    const first = bank.light;
    test.choose(true);
    await test.load();
    const second = bank.light;
    const mixed = test.render().alpha;
    test.choose(false);
    await test.load();
    return [first.kind, second.kind, bank.light === second, mixed.every((n) => n > 12000)];
  });
  assert.deepEqual(transition, ["standard", "mixed", true, true]);
  await sample("returned", [true, true]);
  assert.deepEqual(results.returned.alpha, results.normal.alpha);
  await page.evaluate(async () => {
    window.test.choose(true);
    await window.test.load();
  });
  await sample("mixed", [true, true]);
  const restored = await page.evaluate(async () => {
    const studio = window.test.studio;
    const canvas = studio.canvas;
    const extension = studio.gl.getExtension("WEBGL_lose_context");
    if (!extension) return false;
    const lost = new Promise((done) =>
      canvas.addEventListener("webglcontextlost", () => done(), { once: true }),
    );
    extension.loseContext();
    await lost;
    await new Promise((done) => setTimeout(done, 100));
    extension.restoreContext();
    return true;
  });
  if (restored) {
    await page.waitForFunction(
      () => !window.test.studio.gl.isContextLost() && window.test.ready().every(Boolean),
      {},
      { timeout: 30000 },
    );
    await sample("restored", [true, true]);
    assert.deepEqual(results.restored.alpha, results.mixed.alpha);
  }
  // Start with a fitted head, then load armor on another fitted head.
  // The new mesh finishes alone must trigger the upgrade, without Vex.
  const fitting = await page.evaluate(async () => {
    const [{ dressed }, { BASE_FACE }, { CAST }] = await Promise.all([
      import("/src/features/creator/figureLook.ts"),
      import("/src/engine/likeness.ts"),
      import("/src/features/skirmish/skirmishCast.ts"),
    ]);
    const look = (outfit) =>
      dressed({ role: "tech", manner: "steady", outfit, face: { ...BASE_FACE, hair: "bun" } });
    const pair = [look("asia_pop"), look("businesswear")];
    const test = window.test;
    test.open("portrait");
    test.show(pair);
    await test.load();
    const bank = test.studio.models.bank;
    const first = bank.light.kind;
    const firstFrame = test.render();
    const steady = test.render().picture === firstFrame.picture;
    test.show([pair[0], CAST.bulwark.look]);
    await test.load();
    const second = bank.light;
    const armored = test.render();
    test.show(pair);
    await test.load();
    return {
      kinds: [first, second.kind],
      retained: bank.light === second,
      equipped: armored.ready.every(Boolean) && armored.alpha.every((n) => n > 12000),
      before: firstFrame.alpha,
      steady,
      widths: firstFrame.widths,
      after: test.render().alpha,
    };
  });
  assert.deepEqual(fitting.kinds, ["portrait", "mixed"]);
  assert.ok(fitting.retained && fitting.equipped);
  assert.deepEqual(fitting.after, fitting.before);
  assert.ok(fitting.steady, "Repeated stills changed");
  assert.ok(
    fitting.widths.every((w) => w >= 12),
    "Missing trouser panel " + fitting.widths,
  );
  assert.deepEqual(errors, []);
  console.log(JSON.stringify({ results, restored }));
} finally {
  await browser.close();
}
