/** The role buttons, a local wardrobe change and the same custom player
 * in a game-style encounter. Only unsaved fixtures on a local server. */
import { strict as assert } from "node:assert";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { launchBrowser, positional } from "../art/models/browser.mjs";
const [base, dir, ...args] = positional;
if (!base || !dir || !["127.0.0.1", "localhost"].includes(new URL(base).hostname))
  throw Error("Use local Vite URL");
await mkdir(dir, { recursive: true });
const browser = await launchBrowser();
try {
  const page = await browser.newPage({
    viewport: { width: 390, height: 751 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
  });
  const errors = [];
  page.on("pageerror", (e) => {
    console.error(e.message);
    errors.push(e.message);
  });
  page.on("console", (m) => {
    if (/compact figures|GL_INVALID|WebGL: INVALID|GL_OUT_OF_MEMORY/.test(m.text()))
      errors.push(m.text().slice(0, 160));
  });
  await page.route("**/api/generate-portrait", (r) => {
    errors.push("Called portrait service");
    return r.abort();
  });
  const at = async (path) => page.goto(base + path, { waitUntil: "domcontentloaded" });
  const shot = async (id) => page.screenshot({ path: join(dir, id + ".png") });
  page.setDefaultTimeout(25000);
  const images = [];
  if (!args.includes("roles")) {
    const model = args.find((v) => v.startsWith("model="))?.slice(6) ?? "echo";
    const common =
      "model=" +
      model +
      "&guns=heavy_pistol&chrome=cybereye,cyberarm&body=light_armorjack&cut=duster&dye=ice";
    const source = async (selector, prev = "") => {
      await page.waitForFunction(
        ({ selector, prev }) => {
          const img = document.querySelector(selector);
          return (
            img instanceof HTMLImageElement &&
            img.complete &&
            img.naturalWidth === 168 &&
            img.naturalHeight === 192 &&
            img.src.startsWith("data:image/") &&
            img.src !== prev
          );
        },
        { selector, prev },
      );
      return page.locator(selector).getAttribute("src");
    };
    const photo = ".hm-who > button img";
    await at("/test-home?" + common);
    await page.waitForFunction(
      () => window.homeStage?.seen?.ready && window.homeStage.painter?.finished,
    );
    const hero = await source(photo);
    images.push(["Equipped", hero]);
    await page.waitForTimeout(380);
    await shot("apartment");
    const label = await page.locator(".hm-who > button").getAttribute("aria-label");
    assert.ok(label.toLowerCase().endsWith(model));
    await page.evaluate(async () => {
      const stage = window.homeStage;
      const current = stage.home.wardrobe;
      if (!(await stage.wear({ ...current, wear: "home", color: "cinder" })))
        throw Error("Couldn't try second outfit");
    });
    const red = await source(photo, hero);
    images.push(["At home", red]);
    await shot("casual");
    await page.locator(".hm-who > button").click();
    assert.equal(await page.locator(".hm-cast input:checked").count(), 0);
    await page.locator(".hm-cast label").first().click();
    await page.waitForFunction(() =>
      document.querySelector(".hm-who > button img")?.src.endsWith("/solo.webp"),
    );
    await page.locator(".hm-who > button").click();
    await page.waitForTimeout(1100);
    await shot("role");
    await at(
      "/test-fight?at=g6&fight=The%20bouncer:pistol,The%20second%20bouncer:fists&crowd=few&seed=5&" +
        common,
    );
    const fighter = await source(".sk-face img");
    assert.notEqual(fighter, red);
    assert.ok(hero === fighter, "The same equipped model should give the same card in both places");
    images.push(["Combat", fighter]);
    await page.locator("button.sk-plate:enabled").first().waitFor({ state: "attached" });
    await page.waitForTimeout(950);
    await shot("encounter");
    console.log(
      "Local cards",
      label,
      images.map(([name, src]) => [name, src.length]),
      "exact match",
      hero === fighter,
    );
  }
  await at("/robots.txt");
  await page.setViewportSize({ width: 985, height: 775 });
  await page.evaluate(async (images) => {
    const [{ CHARACTERS }, { CAST, faceOf }] = await Promise.all([
      import("/src/engine/skirmish/index.ts"),
      import("/src/features/skirmish/skirmishCast.ts"),
    ]);
    document.body.replaceChildren();
    document.body.style = "margin:0;background:#0a111b";
    const grid = document.createElement("div");
    grid.style =
      "display:grid;grid-template-columns:repeat(5,168px);background:#0c121b;gap:9px;padding:14px;width:max-content";
    document.body.append(grid);
    for (const [who, url] of [...CHARACTERS.map((id) => [CAST[id].name, faceOf(id)]), ...images]) {
      const img = new Image();
      img.src = url;
      await img.decode();
      if (img.naturalWidth !== 168 || img.naturalHeight !== 192)
        throw Error("Unexpected size " + who);
      img.style = "display:block;background:linear-gradient(155deg,#263145,#10161e)";
      const label = document.createElement("figcaption");
      label.textContent = who;
      label.style =
        "background:#182634;color:#c7e7ea;padding:7px 9px;font:600 13px monospace;letter-spacing:.08em;text-transform:uppercase";
      const box = document.createElement("figure");
      box.style = "margin:0";
      box.append(img, label);
      grid.append(box);
    }
  }, images);
  await page.locator("body > div").screenshot({ path: join(dir, "Sheet.png"), scale: "css" });
  assert.deepEqual(errors, []);
} catch (e) {
  const p = browser.contexts().at(-1)?.pages()[0];
  await p?.screenshot({ path: join(dir, "failure.png") }).catch(() => {});
  throw e;
} finally {
  await browser.close();
}
