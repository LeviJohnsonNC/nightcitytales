/** Prepare the story cast with the same local portrait renderer used in play.
 *   node tools/scenes/job-faces.mjs http://127.0.0.1:5199 [out-dir]
 * Use a local Vite server. Run again when a fixed appearance or the renderer changes. */
import { strict as assert } from "node:assert";
import { mkdir, writeFile } from "node:fs/promises";
import { join, basename } from "node:path";
import { launchBrowser, positional } from "./timing-browser.mjs";

const [base, dir = "public/images/people/stories"] = positional;
const url = new URL(base);
assert.ok(["127.0.0.1", "localhost"].includes(url.hostname));
const browser = await launchBrowser();
try {
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (message) => {
    if (/Using compact figures|GL_INVALID|GL_OUT_OF_MEMORY|WebGL: INVALID/.test(message.text()))
      errors.push(message.text().slice(0, 120));
  });
  await page.route("**/*", (route) => {
    const u = new URL(route.request().url());
    if (u.origin !== url.origin) return route.abort();
    if (u.pathname === "/job-cards")
      return route.fulfill({ contentType: "text/html", body: "<!doctype html><html></html>" });
    return route.continue();
  });
  await page.goto(url.origin + "/job-cards");
  const total = await page.evaluate(async () => {
    const [{ STORIES }, { jobFace, jobFaceKey }, { card }, { personAppearance }] =
      await Promise.all([
        import("/src/engine/stories/index.ts"),
        import("/src/features/play/people/jobFace.ts"),
        import("/src/features/likeness/models/cards.ts"),
        import("/src/features/play/people/appearance.ts"),
      ]);
    const cast = new Map();
    for (const { people } of STORIES)
      for (const { id, name, look } of people) {
        const key = jobFaceKey(id, name, look);
        cast.set(key, { file: jobFace(key), subject: personAppearance({ key: id, name, look }) });
      }
    const actors = [...cast.values()];
    window.nextCard = async (index) => {
      const { file, subject } = actors[index];
      const image = new Image();
      image.src = await card(subject);
      await image.decode();
      if (image.width !== 168 || image.height !== 192)
        throw Error("Wrong dimensions on card " + index);
      const canvas = document.createElement("canvas");
      canvas.width = image.width;
      canvas.height = image.height;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      ctx.drawImage(image, 0, 0);
      const pixels = ctx.getImageData(0, 0, image.width, image.height).data;
      let ink = 0;
      for (let a = 3; a < pixels.length; a += 4) if (pixels[a] > 128) ink++;
      if (ink < 3000 || ink > 31000)
        throw Error("Check framing for card " + index + " (" + ink + " opaque pixels)");
      return { file, src: image.src };
    };
    return actors.length;
  });
  await mkdir(dir, { recursive: true });
  const files = new Set(),
    pictures = new Set();
  console.log("Rendering", total, "local cards");
  for (let i = 0; i < total; i++) {
    const { file, src } = await page.evaluate((i) => window.nextCard(i), i);
    assert.match(file, /^\/images\/people\/stories\/[a-z0-9]+\.webp$/);
    assert.match(src, /^data:image\/webp;base64,/);
    assert.ok(!files.has(file));
    assert.deepEqual(errors, []);
    files.add(file);
    pictures.add(src);
    await writeFile(join(dir, basename(file)), Buffer.from(src.split(",")[1], "base64"));
    if ((i + 1) % 10 === 0) console.log(i + 1, "verified");
  }
  console.log(files.size, "files,", pictures.size, "distinct pictures");
} finally {
  await browser.close();
}
