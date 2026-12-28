/** Takes the small picture of each of the ten characters in the new fight.
 *
 *     node tools/scenes/skirmish-faces.mjs [http://localhost:5199]
 *
 * Needs the dev server, and `CHROMIUM` set where Playwright's own browser is not installed. They are drawn by the fight's own code (`figures/portrait.ts`), so run
 * this again whenever a look in `skirmishCast.ts` changes. */
import { strict as assert } from "node:assert";
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";

const base = process.argv[2] ?? "http://localhost:5199";
assert.ok(["127.0.0.1", "localhost"].includes(new URL(base).hostname), "Use the local Vite server");
const out = "public/images/people/skirmish";
mkdirSync(out, { recursive: true });
const { CHROMIUM } = process.env;
const browser = await chromium.launch({
  args: ["--enable-unsafe-swiftshader"],
  ...(CHROMIUM && { executablePath: CHROMIUM }),
});
try {
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (/Using compact figures|GL_INVALID|WebGL: INVALID|GL_OUT_OF_MEMORY/.test(message.text()))
      errors.push(message.text().slice(0, 192));
  });
  await page.goto(`${base}/robots.txt`);
  const faces = await page.evaluate(async () => {
    const { CHARACTERS } = await import("/src/engine/skirmish/index.ts");
    const { mugshot } = await import("/src/features/skirmish/figures/portrait.ts");
    const list = [];
    for (const who of CHARACTERS) {
      const portrait = await mugshot(who, 168, 192);
      const pixels = portrait.getContext("2d").getImageData(0, 0, 168, 192).data;
      let opaque = 0;
      for (let i = 3; i < pixels.length; i += 4) if (pixels[i] > 128) opaque++;
      if (opaque < 3000 || opaque > 31000)
        throw Error("Check framing for " + who + " (" + opaque + " pixels)");
      list.push([who, portrait.toDataURL("image/webp", 0.94)]);
    }
    return list;
  });
  assert.deepEqual(errors, []);
  assert.equal(new Set(faces.map(([, image]) => image)).size, faces.length);
  assert.ok(faces.every(([, image]) => image.startsWith("data:image/webp;base64,")));
  for (const [who, url] of faces)
    writeFileSync(`${out}/${who}.webp`, Buffer.from(url.split(",")[1], "base64"));
  console.log(`${faces.length} faces in ${out}`);
} finally {
  await browser.close();
}
