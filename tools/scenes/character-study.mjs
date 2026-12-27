/**
 * Render the shipping wardrobe, Role presets and local apartment at fixed sizes.
 * node tools/scenes/character-study.mjs http://127.0.0.1:5173 /tmp/cast --metal
 * The output directory is required. Only a local dev server can supply the TS imports.
 */
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { launchBrowser, positional, verifyRenderer } from "./timing-browser.mjs";

const [base, dir, ...filter] = positional;
if (!dir || !["127.0.0.1", "localhost"].includes(new URL(base).hostname))
  throw Error("Use a local server and output directory");
const wanted = (name) => !filter.length || filter.includes(name);
await mkdir(dir, { recursive: true });
const browser = await launchBrowser();
try {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 1.5,
    reducedMotion: "reduce",
  });
  page.setDefaultTimeout(90000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("response", (r) => {
    if (r.status() >= 400 && r.url().includes("/people/")) errors.push(r.url());
  });
  await page.goto(base + "/robots.txt");
  const { renderer, presets, cast } = await page.evaluate(async () => {
    const { Preview } = await import("/src/features/likeness/preview.ts");
    const { CAST } = await import("/src/features/skirmish/skirmishCast.ts");
    const { CHARACTERS } = await import("/src/engine/skirmish/index.ts");
    const { reviewDweller, reviewWardrobe } = await import("/src/features/likeness/examples.ts");
    const { inMirror } = await import("/src/features/likeness/style.ts");
    const canvas = document.createElement("canvas");
    const preview = new Preview(canvas);
    const gl = canvas.getContext("webgl2");
    const dbg = gl.getExtension("WEBGL_debug_renderer_info");
    const sample = (spec) => {
      if (CAST[spec]) return CAST[spec].look;
      const q = new URLSearchParams(spec);
      const profile = reviewDweller(q);
      const choice = reviewWardrobe(q);
      if (!profile) throw Error(spec);
      return choice ? inMirror(profile.outfits, choice) : profile.appearance;
    };
    window.board = async (specs, cols, w, h, close, angle, light) => {
      canvas.width = w;
      canvas.height = h;
      const sheet = document.createElement("canvas");
      sheet.width = w * cols;
      sheet.height = h * Math.ceil(specs.length / cols);
      const c = sheet.getContext("2d");
      for (const [i, spec] of specs.entries()) {
        const x = (i % cols) * w,
          y = Math.floor(i / cols) * h;
        c.fillStyle = i % 2 === 0 ? "#252c38" : "#1d2330";
        c.fillRect(x, y, w, h);
        const [key, turn = angle, source = light, pose = "still"] = Array.isArray(spec)
          ? spec
          : [spec];
        const look = sample(key);
        preview.view(turn, close, source, true);
        await preview.dress(look, pose);
        c.drawImage(canvas, x, y);
        if (gl.getError() !== gl.NO_ERROR) throw Error("WebGL failed at " + key);
        c.fillStyle = "#b5c5d0";
        c.font = "12px monospace";
        c.fillText(key.split("&")[0].replace("model=", "").toUpperCase(), x + 10, y + h - 9);
      }
      return sheet.toDataURL("image/png").split(",")[1];
    };
    return {
      renderer: gl.getParameter(dbg ? dbg.UNMASKED_RENDERER_WEBGL : gl.RENDERER),
      presets: CHARACTERS,
      cast: Object.keys(CAST),
    };
  });
  verifyRenderer(renderer);
  console.log(renderer);
  const sheet = async (name, specs, cols, w, h, close = false, angle = 24, light = "day") => {
    if (!wanted(name)) return;
    const png = await page.evaluate(
      (args) => window.board(...args),
      [specs, cols, w, h, close, angle, light],
    );
    await writeFile(join(dir, name + ".png"), Buffer.from(png, "base64"));
    console.log(name, specs.length);
  };
  const people = [
    "model=ember&body=heavy_armorjack&chrome=cyberarm,cybereye,wolvers,techhair&sp=6",
    "model=rook&cut=duster&dye=ice&wear=street&chrome=cyberarm",
    "model=echo&cut=racer&dye=cinder&wear=street&chrome=cyberarm,cybereye",
    "model=rook&cut=vest&guns=heavy_pistol&chrome=cyberarm",
    "model=echo&wear=home",
    "model=ember&cut=tailored&dye=bone&chrome=cyberleg,cybereye",
  ];
  const npc = cast.filter((id) => !presets.includes(id));
  await sheet("roles", presets, 5, 234, 464);
  await sheet("heads", presets, 5, 250, 267, true);
  await sheet(
    "penny",
    [
      ["fixer", 0],
      ["fixer", 51],
      ["fixer", 139],
      ["fixer", -36, "neon"],
    ],
    4,
    305,
    598,
  );
  await sheet("players", people, 3, 273, 496);
  await sheet("faces", people, 3, 360, 358, true);
  await sheet("npc", npc, 7, 159, 317);
  await sheet(
    "action",
    people.map((id, i) => [id, -35 + i * 18, i % 2 ? "day" : "neon", "ready"]),
    3,
    326,
    514,
  );
  if (wanted("home")) {
    await page.addInitScript(() => localStorage.setItem("skirmish-who", "fixer"));
    await page.goto(base + "/test-home", { waitUntil: "domcontentloaded" });
    await page.waitForFunction(
      () => window.homeStage?.painter?.finished && window.homeStage?.seen?.ready,
    );
    await page.evaluate(() => {
      window.homeStage.alone = () => {};
    });
    await page.waitForFunction(() => !window.homeStage.person.walking);
    await page.evaluate(() => {
      const s = window.homeStage;
      // Place both feet before taking the same three-quarter photograph on each revision.
      const body = s.person.body;
      body.face = body.heading = Math.atan2(s.view.to[1], s.view.to[0]) + 0.29;
      body.settle();
      if (!s.seen.following) s.follow();
      s.set({ hint: null });
    });
    await page.waitForTimeout(900);
    await page.screenshot({ path: join(dir, "home.png") });
  }
  if (errors.length) throw Error(errors.join("\n"));
} finally {
  await browser.close();
}
