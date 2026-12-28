/** Verify locally drawn portraits in Life with the real renderer and its fallback.
 * Run locally with the same arguments as cast-study.mjs, plus "fallback"
 * to withhold the WebGL2 API. */
import { strict as assert } from "node:assert";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { launchBrowser, positional } from "../art/models/browser.mjs";
const [base, dir, ...args] = positional;
if (!base || !dir || !["127.0.0.1", "localhost"].includes(new URL(base).hostname))
  throw Error("Use a local Vite server");
await mkdir(dir, { recursive: true });
const browser = await launchBrowser();
try {
  const errors = [];
  const page = await browser.newPage({
    viewport: { width: 1200, height: 960 },
    reducedMotion: "reduce",
  });
  page.on("pageerror", (e) => {
    errors.push(e.message);
    console.error(e.message);
  });
  page.on("console", (m) => {
    if (
      ["error", "warning"].includes(m.type()) &&
      /compac[t] figures|GL_|shader|error|INVALID/i.test(m.text())
    ) {
      console.log(m.text().slice(0, 1100));
      if (/compac[t] figures|GL_INVALID|GL_OUT_OF_MEMORY|WebGL: INVALID/.test(m.text()))
        errors.push(m.text());
    }
  });
  await page.route("**/*", (r) => {
    const u = new URL(r.request().url());
    if (u.origin !== new URL(base).origin) return r.abort();
    if (u.pathname === "/cast-sheet")
      return r.fulfill({
        contentType: "text/html",
        body: "<!doctype html><html><body></body></html>",
      });
    return r.continue();
  });
  await page.goto(base + "/cast-sheet");
  const info = await page.evaluate(async (fallback) => {
    if (fallback) Object.defineProperty(window, "WebGL2RenderingContext", { value: undefined });
    const [{ drawPerson }, { reviewDweller }] = await Promise.all([
      import("/src/features/play/people/drawnFace.ts"),
      import("/src/features/likeness/examples.ts"),
    ]);
    const actors = [
      ...["ember", "echo", "rook"].map((model) => {
        const { name, look } = reviewDweller(new URLSearchParams({ model }));
        return [model, name, look];
      }),
      ["street_thug_2", "Street Thug 2", { as: "street" }],
      ["ilsa-braun", "Ilsa Braun", { as: "exec" }],
      ["new", "Unknown day worker", { as: "street", gender: "male", head: "cap" }],
    ];
    const output = document.createElement("canvas");
    const [w, h] = fallback ? [84, 96] : [168, 192];
    output.width = w * actors.length;
    output.height = h;
    const context = output.getContext("2d", { willReadFrequently: true });
    let portraits = new Set();
    for (const [i, [key, name, look]] of actors.entries()) {
      const src = await drawPerson(key, name, look);
      if (!src) throw Error("No portrait for " + name);
      const image = new Image();
      image.src = src;
      await image.decode();
      if (image.width !== w || image.height !== h) throw Error("Unexpected renderer for " + name);
      context.drawImage(image, w * i, 0);
      const rgba = context.getImageData(w * i, 0, w, h).data;
      let ink = 0;
      for (let a = 3; a < rgba.length; a += 4) if (rgba[a] > 128) ink++;
      if (ink < w * h * 0.12) throw Error("Empty thumbnail for " + name);
      portraits.add(src);
    }
    if (!fallback && portraits.size !== actors.length)
      throw Error("Repeated identities in the fitted set");
    return { portraits: portraits.size, fallback, picture: output.toDataURL().split(",")[1] };
  }, args.includes("fallback"));
  await writeFile(join(dir, "Faces.png"), Buffer.from(info.picture, "base64"));
  assert.deepEqual(errors, []);
  console.log(JSON.stringify({ portraits: info.portraits, fallback: info.fallback }));
} finally {
  await browser.close();
}
