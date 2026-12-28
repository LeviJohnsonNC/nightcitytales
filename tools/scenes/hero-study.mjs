/** Local screenshots of one player, without a login, campaign or save.
 * node tools/scenes/hero-study.mjs http://127.0.0.1:5837 /tmp/hero [--metal]
 */
import { strict as assert } from "node:assert";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { density, launchBrowser, positional, verifyRenderer } from "../art/hero/browser.mjs";
const [base, dir, ...options] = positional;
if (!base || !dir || !["localhost", "127.0.0.1"].includes(new URL(base).hostname))
  throw Error("Use the local Vite URL and an output folder");
await mkdir(dir, { recursive: true });
const browser = await launchBrowser();
const errors = [];
try {
  const page = await browser.newPage({
    viewport: { width: 390, height: 688 },
    deviceScaleFactor: Math.max(1.5, density),
    isMobile: true,
    hasTouch: true,
  });
  page.on("pageerror", (e) => {
    console.error(e.message);
    errors.push(e.message);
  });
  page.on("console", (m) => {
    if (/GL_INVALID|WebGL: INVALID|GL_OUT_OF_MEMORY/.test(m.text()))
      errors.push(m.text().slice(0, 160));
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
  const info = await page.evaluate(
    (heading) => {
      const s = window.homeStage,
        body = s.person.body,
        gl = s.painter.gl;
      const ext = gl.getExtension("WEBGL_debug_renderer_info");
      body.face = body.heading = Math.atan2(s.view.to[1], s.view.to[0]) + heading;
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
    },
    Number(options.find((f) => f.startsWith("angle="))?.slice(6) ?? 0.235),
  );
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
  const sample = async (label) => {
    if (!options.includes("timing")) return;
    const result = await page.evaluate(async () => {
      const times = [];
      const next = () => new Promise((r) => requestAnimationFrame(r));
      for (let i = 0; i < 7; i++) await next();
      const renders = window.study?.counts.count;
      for (let i = 0; i < 121; i++) times.push(await next());
      const gaps = times
        .slice(1)
        .map((t, i) => t - times[i])
        .sort((a, b) => a - b);
      return {
        mean: (times.at(-1) - times[0]) / 120,
        median: gaps[60],
        p95: gaps[113],
        worst: gaps.at(-1),
        renders: renders === undefined ? null : window.study.counts.count - renders,
      };
    });
    console.log("refresh", label, result);
  };
  const original = await page.evaluate(() => document.querySelector(".hm-who > button img")?.src);
  if (options.includes("control")) await shot("control");
  await sample("stock");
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
  await sample("study");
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
  if (options.includes("walk") || options.includes("frames")) {
    const record = options.includes("frames");
    const go = async (x, y) =>
      page.evaluate(
        ([x, y]) => {
          const stage = window.homeStage;
          if (!stage.person.goTo(stage.home, { x, y })) throw Error("No walkable route");
          return stage.person.way.map((s) => [+s.x.toFixed(2), +s.y.toFixed(2)]);
        },
        [x, y],
      );
    await page.evaluate((tight) => {
      const s = window.homeStage;
      if (tight) {
        // Keep the manually framed, reference-sized shot while the actor
        // follows the game's path. Only the local camera target is panned.
        const { x, y } = s.person.at;
        const start = { ...s.wanted };
        const aim = () => {
          const dx = s.person.at.x - x,
            dy = s.person.at.y - y;
          s.wanted.x = start.x + dx * s.view.right[0] + dy * s.view.right[1];
          s.wanted.y = start.y + dx * s.view.up[0] + dy * s.view.up[1];
          window.pan = requestAnimationFrame(aim);
        };
        aim();
      } else if (!s.seen.following) s.follow();
      s.set({ bubble: null, said: null, hint: null });
    }, options.includes("tight"));
    await page.waitForTimeout(600);
    await shot("follow");
    const poses = [];
    let n = 0;
    if (record) {
      const origin = Date.now();
      const elapsed = await page.evaluate(() => Math.ceil(performance.now()));
      await page.clock.install({ time: origin });
      await page.clock.pauseAt(origin + elapsed + 180);
    }
    const frames = async (count) => {
      if (!record) return page.waitForTimeout((count * 1000) / 30);
      for (let i = 0; i < count; i++) {
        // Keep the exact articulation beside the phone frames. The same
        // sequence can be viewed from the side on the detailed model.
        const pose = await page.evaluate(() => {
          const { person, view } = window.homeStage;
          const b = person.body;
          return {
            angle: ((b.heading - Math.atan2(view.to[1], view.to[0])) * 180) / Math.PI,
            bones: b.bones,
            expression: b.expression,
            fingers: Array.from(b.fingers ?? []),
          };
        });
        const { handR, handL, pelvis } = pose.bones;
        const raised = Math.max(handR.o[2], handL.o[2]) - pelvis.o[2];
        assert.ok(raised < 0.16, "The relaxed walk switched to a fighting guard");
        poses.push(pose);
        await page.screenshot({
          path: join(dir, String(n).padStart(3, "0") + ".jpg"),
          quality: 96,
        });
        await page.clock.runFor(Math.round(((n + 1) * 1000) / 30) - Math.round((n * 1000) / 30));
        n++;
      }
    };
    await frames(22);
    const back = info.at;
    for (const [leg, x, y] of [
      ["out", 5.61, 3.35],
      ["back", back.x, back.y],
    ]) {
      console.log(leg, "route", await go(x, y));
      let walking = false;
      for (let i = 0; i < 30; i++) {
        await frames(4);
        const state = await page.evaluate(() => {
          const b = window.homeStage.person.body;
          return { walking: window.homeStage.person.walking, speed: b.pace, at: b.at };
        });
        if (state.speed > 0.2) walking = true;
        if (!state.walking) {
          assert.ok(Math.hypot(state.at.x - x, state.at.y - y) < 0.06, "arrival");
          console.log(leg, "arrived", record ? "frame " + n : state.at);
          break;
        }
        if (i === 2 || i === 6) await shot(leg + i);
      }
      assert.ok(walking, "The test actor took a step");
      assert.equal(await page.evaluate(() => window.homeStage.person.walking), false);
      await frames(leg === "back" ? 37 : 12);
    }
    await shot("arrived");
    if (record) {
      await page.clock.resume();
      await writeFile(join(dir, "poses.json"), JSON.stringify(poses));
    }
  }
  const end = await page.evaluate(() => {
    cancelAnimationFrame(window.pan);
    const result = window.study.counts;
    window.study.close();
    return {
      result,
      gl: window.homeStage.painter.gl.getError(),
      icon: document.querySelector(".hm-who > button img")?.src,
    };
  });
  assert.equal(end.icon, original);
  assert.equal(end.gl, 0);
  assert.ok(end.result.count > 0 && end.result.shadows > 0);
  await page.waitForTimeout(220);
  assert.deepEqual(await page.evaluate(() => window.study.counts), end.result);
  console.log("OK", end.result.count, "body draws");
  if (errors.length) throw Error(errors.join("\n"));
} finally {
  await browser.close();
}
