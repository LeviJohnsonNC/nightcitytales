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
  page.on("requestfailed", (r) => {
    if (r.url().includes("/people/"))
      console.error("Character asset failed", r.url(), r.failure()?.errorText);
  });
  page.on("response", (r) => {
    if (r.status() >= 400 && r.url().includes("/people/")) errors.push(r.url());
  });
  await page.goto(base + "/robots.txt");
  const { renderer, presets, cast, parts, cuts } = await page.evaluate(async () => {
    const { Preview } = await import("/src/features/likeness/preview.ts");
    const { CAST } = await import("/src/features/skirmish/skirmishCast.ts");
    const { FIGURE_PARTS } = await import("/src/features/play/people/figureParts.ts");
    const { CUTS } = await import("/src/engine/likeness.ts");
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
      if (q.has("part")) {
        const [group, id, build] = q.get("part").split("-");
        const row = CAST[q.get("base") ?? (build === "m" ? "solo" : "fixer")].look;
        const person = { ...row, build };
        if (group === "head") {
          person.head = id;
          person.wear = "street";
          person.hat = { extra: "#38455a", trim: "#fed265", glow: "#5cf9ed" };
        } else person.wear = id;
        return person;
      }
      const profile = reviewDweller(q);
      const choice = reviewWardrobe(q);
      if (!profile) throw Error(spec);
      const out = choice ? inMirror(profile.outfits, choice) : profile.appearance;
      if (q.has("hair")) {
        const likeness = { ...out.likeness };
        for (const k of [
          "hair",
          "face",
          "age",
          "eyes",
          "nose",
          "brow",
          "beard",
          "optics",
          "length",
          "makeup",
          "build",
        ])
          if (q.has(k)) likeness[k] = q.get(k);
        if (q.has("color")) likeness.color = "#" + q.get("color");
        if (q.has("monotone")) likeness.accent = null;
        return { ...out, likeness };
      }
      return out;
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
        const params = new URLSearchParams(key);
        const label = params.get("part") ?? params.get("hair") ?? params.get("model") ?? key;
        c.fillText(label.toUpperCase(), x + 10, y + h - 9);
      }
      return sheet.toDataURL("image/png").split(",")[1];
    };
    return {
      renderer: gl.getParameter(dbg ? dbg.UNMASKED_RENDERER_WEBGL : gl.RENDERER),
      presets: CHARACTERS,
      cast: Object.keys(CAST),
      parts: FIGURE_PARTS,
      cuts: CUTS,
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
  const frame = (name, person, build) =>
    person
      .filter((i) => i.startsWith(name + "-") && i.endsWith("-" + build))
      .map((id, i) => ["part=" + id, 17 + (i % 4) * 12]);
  for (const build of ["w", "m"]) {
    await sheet("heads-" + build, frame("head", parts, build), 7, 186, 195, true);
    await sheet("bodies-" + build, frame("body", parts, build), 8, 145, 283);
    const model = build === "w" ? "echo" : "rook";
    await sheet(
      "cuts-" + build,
      cuts.map(
        (hair) =>
          "model=" +
          model +
          "&hair=" +
          hair +
          "&color=" +
          (build === "w" ? "bc5a38" : "262129") +
          "&monotone&beard=none",
      ),
      7,
      221,
      230,
      true,
    );
  }
  await sheet(
    "model-turn",
    ["echo", "rook", "ember"].flatMap((k) => [0, 44, 91, 142].map((t) => ["model=" + k, t])),
    4,
    276,
    272,
    true,
  );
  await sheet(
    "role-turn",
    ["fixer", "solo", "nomad"].flatMap((k) => [0, 44, 91, 142].map((t) => [k, t])),
    4,
    276,
    272,
    true,
  );
  await sheet(
    "portraits",
    [
      "model=rook&hair=fade&monotone&beard=stubble&eyes=hooded&optics=mirrorshades",
      "fixer",
      "model=ember&hair=curls&color=232334&monotone",
      "model=echo&hair=long&color=2a2125&monotone",
      "model=rook&hair=crop&monotone&beard=stubble&age=mature",
      "model=echo&hair=bun&color=7c2812&age=mature&monotone",
    ],
    3,
    393,
    397,
    true,
    23,
    "neon",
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
