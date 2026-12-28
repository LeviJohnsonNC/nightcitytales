/** Inspect both the older combat board and the portraits used between encounters.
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
  const info = await page.evaluate(
    async ({ fallback }) => {
      if (fallback) Object.defineProperty(window, "WebGL2RenderingContext", { value: undefined });
      const [
        { paintPeople, paintFigure, frameName },
        { bustOf },
        { reviewDweller },
        { sceneReviewEncounter },
        { placeScene },
        { posesFor },
        { personAppearance },
      ] = await Promise.all([
        import("/src/features/play/people/peopleAtlas.ts"),
        import("/src/features/play/people/faces.ts"),
        import("/src/features/likeness/examples.ts"),
        import("/src/features/dev/sceneReviewModel.ts"),
        import("/src/engine/placeLayout.ts"),
        import("/src/features/play/people/peoplePose.ts"),
        import("/src/features/play/people/appearance.ts"),
      ]);
      const live = sceneReviewEncounter(placeScene("d4"));
      const { role, appearance, rows, implants } = reviewDweller(
        new URLSearchParams("model=ember&chrome=cyberarm,cybereye&body=light_armorjack"),
      );
      const gear = {
        character: {
          character: { name: "Pilot", role },
          gear: [],
          lifepath: { general: { likeness: { traits: appearance.likeness } } },
        },
        inventory: rows,
        cyberware: implants,
      };
      const before = JSON.stringify([gear, live]);
      const start = performance.now();
      const group = await paintPeople(live, "rifle", undefined, gear);
      const firstMs = Math.round(performance.now() - start);
      const actor = group.get("player");
      if (
        actor.look.kit?.body?.id !== "light_armorjack" ||
        actor.look.likeness?.hair !== appearance.likeness.hair ||
        !actor.look.chrome?.sites.length
      )
        throw Error("Missing player equipment");
      const pistol = await paintFigure(actor.look, "heavyPistol", true);
      if (pistol.look !== actor.look || pistol.weapon !== "heavyPistol")
        throw Error("Rearm did not preserve the player");
      if (JSON.stringify([gear, live]) !== before) throw Error("Rendering modified fixture");
      group.set("pistol", pistol);
      const look = personAppearance({
        key: "shop-person",
        name: "Kia",
        look: { wear: "punk", gender: "female", head: "mohawk" },
      });
      const shop = await paintFigure(look, null, ["idle"]);
      group.set("shop", shop);
      if (!fallback) {
        const { card } = await import("/src/features/likeness/models/cards.ts");
        if ((await card(look)) !== shop.portrait) throw Error("Life card differs from board card");
      }
      const sheet = document.createElement("canvas");
      const w = 192,
        h = 208;
      sheet.width = w * 6;
      sheet.height = h * group.size;
      const ctx = sheet.getContext("2d");
      const checks = [];
      let row = 0;
      for (const [id, item] of group) {
        const neutral = live.state.combatants[id]?.side === "neutral";
        const poses = id === "shop" ? ["idle"] : posesFor(item.weapon, !neutral);
        if (!!item.portrait === fallback || !bustOf(item) || item.cuts.length !== poses.length * 2)
          throw Error("Missing pose(s) for " + id);
        for (const pose of poses)
          for (const back of [false, true]) {
            const cut = item.cuts.find((c) => c.name === frameName(pose, back));
            if (!cut || cut.width < 10 || cut.height < 10)
              throw Error("Bad cut for " + id + " " + pose);
          }
        const made = new Image();
        made.src = bustOf(item);
        await made.decode();
        const y = h * row;
        const grad = ctx.createLinearGradient(0, y, 0, y + h);
        grad.addColorStop(0, "#1b1b2c");
        grad.addColorStop(1, "#432935");
        ctx.fillStyle = grad;
        ctx.fillRect(0, y, sheet.width, h);
        ctx.drawImage(made, 12, y, 168, 192);
        const pick = ["idle/f", "idle/b", frameName(poses[3] ?? "idle", false), "run2/b", "fall/f"];
        let x = 0;
        for (const n of pick) {
          const c = item.cuts.find((c) => c.name === n);
          x += w;
          if (!c) continue;
          ctx.drawImage(
            item.sheets[0],
            c.x,
            c.y,
            c.width,
            c.height,
            x + c.left,
            y + c.top,
            c.width,
            c.height,
          );
          ctx.font = "12px monospace";
          ctx.fillStyle = "#f8debd";
          ctx.fillText(n, x + 12, y + h - 8);
        }
        checks.push([id, item.weapon, item.cuts.length, item.look.wear]);
        row++;
      }
      document.body.style = "margin:0";
      document.body.append(sheet);
      return { checks, firstMs, fallback };
    },
    { fallback: args.includes("fallback") },
  );
  console.log(JSON.stringify(info));
  const image = await page.evaluate(
    () => document.querySelector("canvas").toDataURL().split(",")[1],
  );
  await writeFile(join(dir, "Sheet.png"), Buffer.from(image, "base64"));
  await writeFile(join(dir, "Check.json"), JSON.stringify(info, null, 2));
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
