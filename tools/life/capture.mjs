// Run from the game checkout after a production build. No route is added to the game.
import { readFile, readdir, mkdir, stat } from "node:fs/promises";
import { createServer } from "node:http";
import { join, resolve, extname, sep } from "node:path";
import { tmpdir } from "node:os";
import { build } from "esbuild";
import { chromium } from "@playwright/test";
import assert from "node:assert/strict";

const root = process.cwd();
const rollMode = process.argv.includes("--roll");
const out = resolve(process.argv[2] ?? join(tmpdir(), "night-city-life"));
await mkdir(out, { recursive: true });
const seed = await readFile(new URL("./capture-state.ts", import.meta.url), "utf8");
const entry = `
import React from "react";
import {createRoot} from "react-dom/client";
import {RouterProvider,createRootRoute,createRoute,createRouter} from "@tanstack/react-router";
import {QueryClientProvider,QueryClient} from "@tanstack/react-query";
import {LifeScreen} from "@/features/life/LifeScreen";
const root=createRootRoute();
const route=createRoute({getParentRoute:()=>root,path:"/",component:()=> <LifeScreen campaignId="camp-1"/>});
const router=createRouter({routeTree:root.addChildren([route])});
const query = new QueryClient({ defaultOptions: { queries: { retry: false } } });
window.fixtureRefresh = () => query.invalidateQueries({ queryKey: ["life", "camp-1"] });
createRoot(document.getElementById("root")).render(<QueryClientProvider client={query}><RouterProvider router={router}/></QueryClientProvider>);`;
const bundle = await build({
  stdin: { contents: entry, loader: "tsx", resolveDir: root },
  tsconfig: join(root, "tsconfig.json"),
  bundle: true,
  write: false,
  jsx: "automatic",
  outfile: "fixture.js",
  loader: { ".css": "empty", ".png": "empty", ".webp": "empty", ".svg": "empty", ".mp3": "empty" },
  define: {
    "import.meta.glob": "emptyCatalog",
    "import.meta.env.VITE_GAME_REVISION": '"fixture"',
    "process.env.NODE_ENV": '"development"',
    "import.meta.env.VITE_SUPABASE_URL": '"https://fixture.invalid"',
    "import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY": '"fixture"',
  },
  banner: { js: "const emptyCatalog = () => ({});" },
  plugins: [
    {
      name: "local-campaign",
      setup(builder) {
        builder.onResolve({ filter: /^(?:\.\/lifeOps|life-capture-state)$/ }, (args) =>
          args.path === "life-capture-state" || args.importer.endsWith("/life/useLife.ts")
            ? { path: "campaign", namespace: "fixture" }
            : null,
        );
        builder.onResolve({ filter: /^@\/lib\/backend$/ }, (args) =>
          rollMode && args.importer.endsWith("/life/useLife.ts")
            ? { path: "roll-backend", namespace: "fixture" }
            : null,
        );
        builder.onResolve({ filter: /^@\/features\/play\/rollCheck$/ }, (args) =>
          rollMode && args.importer.endsWith("/life/LifeScreen.tsx")
            ? { path: "roll-engine", namespace: "fixture" }
            : null,
        );
        builder.onResolve({ filter: /^@\/features\/campaign\/shopping$/ }, (args) =>
          args.importer.endsWith("/life/useShop.ts")
            ? { path: "shop", namespace: "fixture" }
            : null,
        );
        builder.onResolve({ filter: /\/usePortraitUrl$/ }, () => ({
          path: "portrait",
          namespace: "fixture",
        }));
        builder.onResolve({ filter: /^@tanstack\/react-start(?:\/server)?$/ }, () => ({
          path: "server",
          namespace: "fixture",
        }));
        builder.onLoad({ filter: /.*/, namespace: "fixture" }, ({ path }) => {
          if (path === "campaign")
            return {
              resolveDir: root,
              loader: "ts",
              contents:
                seed +
                '\nconst unsupported=()=>{throw Error("Outside the capture fixture")}; export {unsupported as acceptHook,unsupported as declineHook,unsupported as pushHook,unsupported as setPinnedGoals,unsupported as settleLifeIp,unsupported as goToTheJob,unsupported as settleOpenJob,unsupported as takeTheJob};',
            };
          if (path === "roll-backend") {
            return {
              resolveDir: root,
              loader: "ts",
              contents:
                'export { findSavedLifeCheck } from "life-capture-state"; export { getCampaign } from "@/lib/backend";',
            };
          }
          if (path === "roll-engine") {
            return {
              resolveDir: root,
              loader: "ts",
              contents: `
import { rollPendingCheck as roll } from "@/features/play/rollCheck";
export { previewPendingCheck } from "@/features/play/rollCheck";
export function rollPendingCheck(input) {
  const faces = (new URLSearchParams(location.search).get("faces") ?? "2").split(",").map(Number);
  const random = Math.random;
  Math.random = () => ((faces.shift() ?? 2) - 0.5) / 10;
  try { return roll(input); } finally { Math.random = random; }
}
`,
            };
          }
          if (path === "shop")
            return {
              resolveDir: root,
              loader: "ts",
              contents:
                'export * from "@/features/campaign/shopping"; export const loadShopContext = async () => ({events: [], flags: [], history: []}); export const recordShopSeen = async () => {};',
            };
          if (path === "portrait")
            return {
              contents:
                'export const usePortraitUrl = path => path ? "/images/flavor/auto-mechanic-male-young-face.webp" : null;',
            };
          return {
            contents:
              'const f=()=>new Proxy(()=>{throw Error("No server in the fixture")},{get:()=>f});export const createMiddleware=f,createServerFn=f,createServerOnlyFn=f,getRequest=f,getRequestHeader=f,setResponseStatus=f,setResponseHeader=f;',
          };
        });
      },
    },
  ],
});
const assets = process.env.CAPTURE_ASSETS ?? join(root, ".output/public/assets");
const styles = (await readdir(assets))
  .filter((name) => /^(styles|NCAmp|play|HoloDie|SpendIpCard)-.*\.css$/.test(name))
  .sort((a, b) => Number(b.startsWith("styles-")) - Number(a.startsWith("styles-")));
if (!styles.some((name) => name.startsWith("styles-"))) throw Error("Build the checkout first.");
const css = (await Promise.all(styles.map((name) => readFile(join(assets, name), "utf8")))).join(
  "\n",
);
const publicDir = join(root, "public");
const server = createServer(async (req, res) => {
  const path = new URL(req.url, "http://localhost").pathname;
  if (path === "/")
    return res.end(
      '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="stylesheet" href="/style.css"><div id="root"></div><script src="/app.js"></script></html>',
    );
  if (path === "/style.css") {
    res.setHeader("Content-Type", "text/css");
    return res.end(css);
  }
  if (path === "/app.js") {
    res.setHeader("Content-Type", "text/javascript; charset=utf-8");
    return res.end(bundle.outputFiles[0].contents);
  }
  const file = resolve(publicDir, "." + path);
  if (file.startsWith(publicDir + sep) && (await stat(file).catch(() => null))?.isFile()) {
    if (extname(file) === ".mp3") res.setHeader("Content-Type", "audio/mpeg");
    if (extname(file) === ".webp") res.setHeader("Content-Type", "image/webp");
    return res.end(await readFile(file));
  }
  res.writeHead(404).end();
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const url = "http://127.0.0.1:" + server.address().port;
let browser;
try {
  browser = await chromium.launch(
    process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {},
  );
  if (process.argv.includes("--life-sound")) {
    const { captureSound } = await import("./capture-sound.mjs");
    await captureSound(browser, url, out);
  } else if (rollMode) {
    const { captureRoll } = await import("./capture-roll.mjs");
    await captureRoll(browser, url, out);
  } else if (process.argv.includes("--call")) {
    const { captureCall } = await import("./capture-call.mjs");
    await captureCall(browser, url, out);
  } else if (
    process.argv.includes("--wave-six") ||
    process.argv.includes("--outdoor-art") ||
    process.argv.includes("--art-refresh")
  ) {
    const refresh = process.argv.includes("--art-refresh");
    const outdoorArt = process.argv.includes("--outdoor-art");
    const cases = refresh
      ? [
          ...["flat", "bedsit", "landing", "diner", "bar", "shop", "workshop", "den"].map(
            (kind) => [kind, `The ${kind}`, new RegExp(`life-refresh-v1/${kind}-lamps-worn`)],
          ),
          ["little-europe-street-day", "Camden Court", /life-refresh-v1\/little-europe-street-day/],
          ["mainland-cab-day-2", "Evergreen Apartments", /life-refresh-v1\/mainland-cab-day-2/],
          ["southside-cab-day-1", "Eagle Rock Stadium", /life-refresh-v1\/southside-cab-day-1/],
          ["southside-cab-day-3", "Eagle Rock Stadium", /life-refresh-v1\/southside-cab-day-3/],
        ]
      : outdoorArt
        ? [
            ["lobby", "Camden Court", /life-wave-six-v1\/a1-camden-court-day/],
            ["roof-day", "Camden Court", /life-outdoor-v1\/rooftop-day/],
            ["roof-night", "Camden Court", /life-outdoor-v1\/rooftop-night/],
            ["palms-day", "Palms courtyard", /life-outdoor-v1\/palms-courtyard-day/],
            ["palms-night", "Palms courtyard", /life-outdoor-v1\/palms-courtyard-night/],
          ]
        : [
            ["day", "Camden Court", /life-wave-six-v1\/a1-camden-court-day/],
            ["night", "Camden Court", /life-wave-six-v1\/a1-camden-court-night/],
            ["street", "Camden Court", /life-refresh-v1\/little-europe-street-day/],
            ["travel", "Camden Court", /life-wave-six-v1\/island-cab-night-[123]/],
            ["moment", "Job abandoned", /life-wave-six-v1\/job-quit-1/],
          ];
    const query = refresh ? "refreshArt" : outdoorArt ? "outdoorArt" : "wave6";
    const series = refresh ? "art-refresh" : outdoorArt ? "outdoor-art" : "wave-six";
    for (const [fixture, heading, asset] of cases) {
      for (const [width, height] of [
        [1366, 768],
        [390, 844],
      ]) {
        const page = await browser.newPage({
          viewport: { width, height },
          reducedMotion: "reduce",
        });
        await page.route("**/*", (route) =>
          new URL(route.request().url()).origin === url ? route.continue() : route.abort(),
        );
        await page.goto(url + "/?" + query + "=" + fixture);
        const hero = page.locator(".life-hero");
        await hero.getByRole("heading", { name: heading, exact: true }).waitFor();
        const image = hero.locator("img");
        const currentSrc = await image.evaluate(async (img) => {
          await img.decode();
          return img.currentSrc;
        });
        assert.match(await image.getAttribute("src"), asset);
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
        const act = await page.getByRole("button", { name: "Act", exact: true }).boundingBox();
        assert.ok(act && act.y < height);
        if (refresh) {
          assert.match(currentSrc, asset);
          assert.equal(currentSrc.endsWith("-512.webp"), width === 390);
          await hero.screenshot({
            path: join(out, series + "-panel-" + fixture + "-" + width + ".png"),
          });
        }
        await page.screenshot({ path: join(out, series + "-" + fixture + "-" + width + ".png") });
        await page.close();
      }
    }
  } else {
    for (const [place, slug, draft] of [
      ["o3", "market", "I ask Mama Ishii what came in today."],
      ["p4", "apartment", "I check the tools on my bench."],
      ["g6", "pilot-atlantis", "Ask Gio how the night is going."],
      ["b1", "wave-two-afterlife", "I move to the snug."],
      ["f11", "wave-three-coop", "I move to the workroom."],
      ["p5", "wave-four-network54", "I move onto the studio floor."],
      ["j1", "wave-four-dock", "I ask Willy Maze about stock."],
      ["a11", "wave-five-short-circuit", "I head into the back room."],
      ["wave-five-market", "wave-five-market", "I ask Kai how he is doing."],
    ]) {
      for (const [width, height] of [
        [1366, 768],
        [390, 844],
      ]) {
        const page = await browser.newPage({
          viewport: { width, height },
          reducedMotion: "reduce",
        });
        await page.route("**/*", (route) =>
          new URL(route.request().url()).origin === url ? route.continue() : route.abort(),
        );
        await page.goto(url + "/?place=" + place);
        await page
          .getByRole("heading", {
            name:
              place === "o3" || place === "wave-five-market"
                ? "Ganymede Street Market"
                : place === "g6"
                  ? "Dance floor"
                  : place === "b1"
                    ? "The Afterlife"
                    : place === "f11"
                      ? "The Co-Op"
                      : place === "p5"
                        ? "Network 54 Offices"
                        : place === "j1"
                          ? "Dock 13"
                          : place === "a11"
                            ? "Short Circuit"
                            : "Evergreen Apartments",
            exact: true,
          })
          .waitFor();
        const input = page.locator("textarea:visible").first();
        await input.fill(draft);
        await input.blur();
        await page.evaluate(() => window.scrollTo(0, 0));
        await page.evaluate(async () => {
          await Promise.all([...document.images].map((image) => image.decode().catch(() => {})));
        });
        await page.screenshot({ path: join(out, slug + "-" + width + ".png") });
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
        assert.ok(
          (await page.getByRole("button", { name: "Act", exact: true }).boundingBox()).y < height,
        );
        if (place === "a11" || place === "wave-five-market") {
          const scenes =
            place === "a11"
              ? [[draft, "The back room", "wave-five-back-room", /life-wave-five-v1\/a11-service/]]
              : [
                  [
                    draft,
                    "Kai",
                    "wave-five-kai",
                    /life-wave-five-v1\/walkon-noodle-bar-cook-male-older-2/,
                  ],
                  [
                    "I repay the loan.",
                    "Debt settled",
                    "wave-five-debt",
                    /life-wave-six-v1\/debt-settled-4/,
                  ],
                ];
          for (const [action, heading, filename, asset] of scenes) {
            await input.fill(action);
            await input.press("Enter");
            await page.getByRole("heading", { name: heading, exact: true }).waitFor();
            await page.locator(".life-hero img").evaluate((img) => img.decode());
            assert.match(await page.locator(".life-hero img").getAttribute("src"), asset);
            await page.evaluate(() => window.scrollTo(0, 0));
            await page.screenshot({ path: join(out, filename + "-" + width + ".png") });
          }
        }
        if (["p5", "j1", "p4"].includes(place)) {
          const [action, heading, filename, asset] =
            place === "p5"
              ? [draft, "The studio floor", "wave-four-studio", /life-wave-four-v1\/p5-studio/]
              : place === "j1"
                ? [draft, "Willy Maze", "wave-four-willy", /life-wave-four-v1\/keeper-street-j1-2/]
                : [
                    "I turn off the lamps in my tidy flat.",
                    "My flat",
                    "wave-four-flat",
                    /life-wave-four-v1\/flat-dark-kept/,
                  ];
          await input.fill(action);
          await input.press("Enter");
          await page.getByRole("heading", { name: heading, exact: true }).waitFor();
          await page.locator(".life-hero img").evaluate((img) => img.decode());
          assert.match(await page.locator(".life-hero img").getAttribute("src"), asset);
          await page.evaluate(() => window.scrollTo(0, 0));
          await page.screenshot({ path: join(out, filename + "-" + width + ".png") });
        }
        if (place === "f11") {
          for (const [action, heading, filename, asset] of [
            [draft, "The workroom", "wave-three-workroom", /life-wave-three-v1\/f11-workshop/],
            [
              "I ask Theo about parts.",
              "Theo Vance",
              "wave-three-theo",
              /life-wave-three-v1\/keeper-street-f11-2/,
            ],
          ]) {
            await input.fill(action);
            await input.press("Enter");
            await page.getByRole("heading", { name: heading, exact: true }).waitFor();
            await page.locator(".life-hero img").evaluate((img) => img.decode());
            assert.match(await page.locator(".life-hero img").getAttribute("src"), asset);
            await page.evaluate(() => window.scrollTo(0, 0));
            await page.screenshot({ path: join(out, filename + "-" + width + ".png") });
          }
        }
        if (place === "b1") {
          await input.press("Enter");
          await page.getByRole("heading", { name: "The snug", exact: true }).waitFor();
          await page.locator(".life-hero img").evaluate((img) => img.decode());
          assert.match(
            await page.locator(".life-hero img").getAttribute("src"),
            /life-wave-two-v1\/b1-snug/,
          );
          await page.evaluate(() => window.scrollTo(0, 0));
          await page.screenshot({ path: join(out, "wave-two-snug-" + width + ".png") });
        }
        if (place === "g6") {
          assert.match(
            await page.locator(".life-hero img").getAttribute("src"),
            /atlantis-dance-floor/,
          );
          await input.press("Enter");
          await page.getByRole("heading", { name: "Downstairs bar", exact: true }).waitFor();
          assert.match(
            await page.locator(".life-hero img").getAttribute("src"),
            /atlantis-downstairs-bar/,
          );
          await input.fill("Ask Gio about the next set.");
          await input.press("Enter");
          await page.getByRole("heading", { name: "Gio Katz", exact: true }).waitFor();
          await page.locator(".life-hero img").evaluate((img) => img.decode());
          assert.match(await page.locator(".life-hero img").getAttribute("src"), /gio-katz/);
          await page.evaluate(() => window.scrollTo(0, 0));
          await page.screenshot({ path: join(out, "pilot-gio-" + width + ".png") });
          await input.fill("I walk into the velvet alcove.");
          await input.press("Enter");
          await page.getByRole("heading", { name: "Velvet alcove", exact: true }).waitFor();
          await page.locator(".life-hero img").evaluate((img) => img.decode());
          assert.match(
            await page.locator(".life-hero img").getAttribute("src"),
            /atlantis-velvet-alcove/,
          );
          await page.evaluate(() => window.scrollTo(0, 0));
          await page.screenshot({ path: join(out, "alcove-regression-" + width + ".png") });
          await input.fill("I ask Lenora about the paper fish.");
          await input.press("Enter");
          await page.getByRole("heading", { name: "Lenora Winn", exact: true }).waitFor();
          await page.locator(".life-hero img").evaluate((img) => img.decode());
          assert.match(
            await page.locator(".life-hero img").getAttribute("src"),
            /venue-g6-lenora-primary/,
          );
          await page.evaluate(() => window.scrollTo(0, 0));
          await page.screenshot({ path: join(out, "wave-two-lenora-" + width + ".png") });
          await input.fill("I look out the window.");
          await input.press("Enter");
          await page.getByText(/Seafoam flickers across the street/).waitFor();
          await page.getByRole("heading", { name: "Velvet alcove", exact: true }).waitFor();
          await page.locator(".life-hero img").evaluate((img) => img.decode());
          assert.match(
            await page.locator(".life-hero img").getAttribute("src"),
            /atlantis-velvet-alcove/,
          );
          await page.evaluate(() => window.fixtureRefresh());
          await page.getByRole("heading", { name: "Velvet alcove", exact: true }).waitFor();
          assert.match(
            await page.locator(".life-hero img").getAttribute("src"),
            /atlantis-velvet-alcove/,
          );
          await page.evaluate(() => window.scrollTo(0, 0));
          await page.screenshot({ path: join(out, "alcove-look-around-" + width + ".png") });
          await input.fill("I step out onto the street.");
          await input.press("Enter");
          await page.getByText("You step out beneath the streetlights.", { exact: true }).waitFor();
          await page.getByRole("heading", { name: "Club Atlantis", exact: true }).waitFor();
          await page.locator(".life-hero img").evaluate((img) => img.decode());
          assert.match(
            await page.locator(".life-hero img").getAttribute("src"),
            /the-glen-street-night/,
          );
        }
        if (place === "o3") {
          await input.press("Enter");
          await page.locator(".life-player-line").getByText(draft, { exact: true }).waitFor();
          await page.getByRole("heading", { name: "Mama Ishii", exact: true }).waitFor();
          await page.locator(".life-hero img").evaluate((img) => img.decode());
          await input.fill("That depends on what you charge your friends.");
          await input.blur();
          await page.evaluate(() => window.scrollTo(0, 0));
          await page.screenshot({ path: join(out, "conversation-" + width + ".png") });
          assert.ok(
            (await page.getByRole("button", { name: "Act", exact: true }).boundingBox()).y < height,
          );
          const prior = page.getByText("Earlier this scene", { exact: true });
          await prior.click();
          await page
            .getByText("Mama Ishii sets down a greasy rag. Her eyes find yours.", { exact: false })
            .waitFor();
          await prior.click();
          await page.getByRole("button", { name: "Expand image of Mama Ishii" }).click();
          await page.getByRole("dialog").getByRole("img", { name: "Mama Ishii" }).waitFor();
          await page.keyboard.press("Escape");
          await page.getByRole("dialog").waitFor({ state: "hidden" });
          await page.getByRole("button", { name: /open full status/ }).click();
          await page.getByRole("complementary", { name: "Character status" }).waitFor();
          for (const label of ["Character", "Contacts", "Journal", "Screamsheet"])
            assert.ok(
              await page
                .getByRole("complementary", { name: "Character status" })
                .getByRole("button", { name: label, exact: true })
                .isVisible(),
            );
          await page
            .getByRole("dialog")
            .getByRole("button", { name: "Close", exact: true })
            .click();
          await page.getByRole("dialog").waitFor({ state: "hidden" });
          assert.equal(await input.inputValue(), "That depends on what you charge your friends.");
          await page.getByRole("button", { name: "Browse the counter", exact: true }).click();
          await page.getByText("Check stock · Free", { exact: true }).waitFor();
          await page
            .getByRole("button", { name: /Back to scene|Talk to them/ })
            .first()
            .click();
          await input.waitFor();
          assert.equal(await input.inputValue(), "That depends on what you charge your friends.");
          await input.press("Enter");
          await page
            .getByRole("alert")
            .getByText("The capture fixture has no reply for this turn.")
            .waitFor();
          assert.equal(await input.inputValue(), "That depends on what you charge your friends.");
          for (const [action, heading, filename] of [
            ["What is your best price?", "Mama Ishii", "speaker-followup"],
            ["I take the viewer.", "Braindance Viewer", "item-moment"],
            ["I look at Mama’s stall.", "Mama’s stall", "pilot-stall"],
            ["I enter the tidy workshop.", "Workshop", "pilot-workshop"],
            ["She repays me.", "Debt repaid", "pilot-repayment"],
            ["I step into the clean clinic.", "Clinic", "wave-two-clinic"],
            ["I enter the neon-lit workshop.", "Neon-lit workshop", "wave-three-neon"],
            ["I step into the back room.", "Back room", "room-fallback"],
          ]) {
            await input.fill(action);
            await input.press("Enter");
            await page.locator(".life-player-line").getByText(action, { exact: true }).waitFor();
            await page.getByRole("heading", { name: heading, exact: true }).waitFor();
            await page.locator(".life-hero img").evaluate((img) => img.decode());
            if (filename === "wave-three-neon")
              assert.match(
                await page.locator(".life-hero img").getAttribute("src"),
                /life-wave-three-v1\/workshop-neon-worn/,
              );
            assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
            await page.evaluate(() => window.scrollTo(0, 0));
            await page.screenshot({ path: join(out, filename + "-" + width + ".png") });
          }
          assert.ok(await page.getByText(/View of Kabuki/).isVisible());
          assert.match(
            await page.locator(".life-hero img").getAttribute("src"),
            /places\/kabuki\.webp/,
          );
        }
        const suggest = page.getByRole("button", { name: "Suggest actions", exact: true });
        if (place === "o3" && width === 390 && (await suggest.count())) {
          await input.fill("I ask who brought in the parts.");
          await suggest.click();
          const option = page.getByRole("button", { name: /Inspect the parts/ });
          await option.waitFor();
          await page.getByRole("button", { name: "Act", exact: true }).scrollIntoViewIfNeeded();
          await page.screenshot({ path: join(out, "suggestions.png") });
          await option.click();
          assert.ok(!(await page.locator(".life-player-line").innerText()).includes("(ENGINE:"));
          await page
            .getByRole("button", { name: /^Roll (d10$|1d10 for)/ })
            .scrollIntoViewIfNeeded();
          await page.screenshot({ path: join(out, "check.png") });
        }
        await page.close();
      }
    }
    for (const [width, height] of [
      [320, 640],
      [390, 480],
      [1024, 768],
      [768, 1024],
    ]) {
      const page = await browser.newPage({ viewport: { width, height }, reducedMotion: "reduce" });
      await page.route("**/*", (route) =>
        new URL(route.request().url()).origin === url ? route.continue() : route.abort(),
      );
      await page.goto(url + "/?place=o3");
      const input = page.getByRole("textbox", { name: "What do you do?" });
      await input.fill("I ask Mama Ishii what came in today.");
      await input.scrollIntoViewIfNeeded();
      const act = page.getByRole("button", { name: "Act", exact: true });
      await act.scrollIntoViewIfNeeded();
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
      const bounds = await act.boundingBox();
      assert.ok(bounds.y + bounds.height <= height + 1);
      await page.close();
    }
    console.log("Life scene, navigation, counter and layout assertions passed.");
  }
} finally {
  await browser?.close();
  server.close();
}
