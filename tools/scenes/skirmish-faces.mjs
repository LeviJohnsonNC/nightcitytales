/** Takes the small picture of each of the ten characters in the new fight.
 *
 *     node tools/scenes/skirmish-faces.mjs [http://localhost:5199]
 *
 * Needs the dev server, and `CHROMIUM` set where Playwright's own browser is not installed. They are drawn by the fight's own code (`figures/portrait.ts`), so run
 * this again whenever a look in `skirmishCast.ts` changes. */
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";

const base = process.argv[2] ?? "http://localhost:5199";
const out = "public/images/people/skirmish";
mkdirSync(out, { recursive: true });
const { CHROMIUM } = process.env;
const browser = await chromium.launch({
  args: ["--enable-unsafe-swiftshader"],
  ...(CHROMIUM && { executablePath: CHROMIUM }),
});
const page = await browser.newPage();
await page.goto(`${base}/robots.txt`);
const faces = await page.evaluate(async () => {
  const { CHARACTERS } = await import("/src/engine/skirmish/index.ts");
  const { mugshot } = await import("/src/features/skirmish/figures/portrait.ts");
  const list = [];
  for (const who of CHARACTERS)
    list.push([who, (await mugshot(who, 168, 192)).toDataURL("image/webp", 0.86)]);
  return list;
});
for (const [who, url] of faces)
  writeFileSync(`${out}/${who}.webp`, Buffer.from(url.split(",")[1], "base64"));
console.log(`${faces.length} faces in ${out}`);
await browser.close();
