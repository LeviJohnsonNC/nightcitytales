import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test.use({ launchOptions: { args: ["--enable-unsafe-swiftshader"] } });

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });

async function mockCampaign(page: Page) {
  // Use the actual Life screen, including the travel adapter's two
  // lower-level imports. Only the campaign backend is substituted.
  const routes = {
    index:
      "getCampaign,getCharacter,updateCampaign,updateCampaignVitals,setCampaignClock,upsertMissionProgress,settleJob,closeAftermath,listCurrentJobEvents,setCampaignPhase,setInventoryQuantity,setInventoryAmmo,listCampaignFlags,setCampaignFlag,listCampaignNpcs,findCampaignNpc,saveCampaignNpc,setNpcDisposition,setNpcStatus,findSavedLifeCheck,recordLifeCheck,appendCampaignEvent,listCampaignEvents,lastCampaignEventOfType,listCampaignEventsOfTypes,listLatestCampaignEventsOfTypes,listCampaignEventsAfter,listSituations,upsertSituation,upsertSituations,markSituationShown,setSituationStatus,resolveTimedHook,listClocks,upsertClock,listCampaignFactions,upsertFactionStanding,listCampaignPlaces,upsertCampaignPlace,listCampaignTruths,recordTruthDiscovery,readCampaignScene",
    life: "setCampaignClock",
    campaigns: "appendCampaignEvent,updateCampaign",
  };
  for (const [mod, methods] of Object.entries(routes)) {
    const path = "/src/lib/backend/" + mod + ".ts";
    await page.route("**" + path + "*", (r) =>
      r.request().url().includes("originalForHome")
        ? r.continue()
        : r.fulfill({
            contentType: "application/javascript",
            body: `export * from "${path}?originalForHome";import {api} from "/e2e/fixtures/mapHome.ts";export const {${methods}}=api;`,
          }),
    );
  }
}

async function apartment(page: Page, paper = false) {
  const failures: string[] = [],
    network: string[] = [];
  page.on("pageerror", (e) => failures.push(e.message));
  await page.emulateMedia({ reducedMotion: "reduce" });
  let loads = 0;
  await page.route("**/*", (r) => {
    const url = new URL(r.request().url());
    if (url.hostname !== "127.0.0.1" || r.request().method() !== "GET") {
      if (url.hostname !== "fonts.googleapis.com") network.push(url.pathname);
      return r.abort();
    }
    if (url.pathname.endsWith("/relief-v1.bin")) {
      loads++;
      if (paper) return r.fulfill({ status: 503 });
    }
    return r.continue();
  });
  await mockCampaign(page);
  await page.route("**/src/features/dev/SceneReview.tsx*", (r) =>
    r.fulfill({
      contentType: "application/javascript",
      body: 'import React from "/node_modules/.vite/deps/react.js";import {LifeScreen} from "/src/features/life/LifeScreen.tsx";export function SceneReview(){return React.createElement(LifeScreen,{campaignId:"camp-1"});}',
    }),
  );
  await page.goto("/scene-review?home-map", { waitUntil: "domcontentloaded" });
  await button(page, "Your place").click({ timeout: 50000 });
  const launch = button(page, "Project Night City");
  await expect(launch).toBeEnabled({ timeout: 30000 });
  await expect(launch).toBeInViewport({ ratio: 0.96 });
  expect(loads).toBe(0);
  await launch.click();
  const projection = page.getByRole("dialog", { name: "Night City hologram" });
  await expect(projection.locator(paper ? ".hm-flat-city" : "canvas[data-ready=true]")).toBeVisible(
    { timeout: 30000 },
  );
  await expect(projection.locator(".hm-holo-title")).toContainText("2 saved");
  expect(loads).toBe(1);
  const clear = () => {
    expect(failures).toEqual([]);
    expect(network).toEqual([]);
  };
  const select = projection.getByLabel("Highlight a place");
  return { projection, launch, select, clear };
}

test("a home hologram is lazy, keyboard controlled and shares its saved pins and trip with Life", async ({
  page,
}) => {
  test.setTimeout(120000);
  const { projection, launch, select, clear } = await apartment(page);
  const model = projection.getByRole("region");
  const lit = projection.locator(".hm-beacon");
  await expect(lit).toHaveText("Home");
  await expect(button(page, "Animate hologram")).toBeVisible();
  await expect(button(page, "Open city map")).toBeInViewport({ ratio: 0.98 });
  await model.focus();
  const start = await lit.getAttribute("style");
  await model.press("ArrowRight");
  await expect.poll(() => lit.getAttribute("style")).not.toEqual(start);
  // A long callout near the northern edge should stay entirely readable
  // between the title, exit button and controls throughout a small-screen orbit.
  const viewport = page.viewportSize()!;
  await page.setViewportSize({ width: 320, height: 568 });
  await select.selectOption("norcal_military_base");
  const label = lit.locator("b");
  await expect(label).toContainText(/Military Base/i);
  async function checkClearance() {
    await expect(label).toBeInViewport({ ratio: 0.99 });
    await expect
      .poll(() =>
        label.evaluate((el) => {
          const r = el.getBoundingClientRect();
          return Array.from(document.querySelectorAll(".hm-holo-title, .hm-unplug, .hm-holo-panel"))
            .filter((c) => {
              const box = c.getBoundingClientRect();
              return (
                box.left < r.right && box.top < r.bottom && box.right > r.left && box.bottom > r.top
              );
            })
            .map((c) => c.className);
        }),
      )
      .toEqual([]);
  }
  async function checkOrbit() {
    for (let i = 0; i < 12; ++i) {
      const previous = await lit.getAttribute("style");
      await button(page, "Rotate right").click();
      await expect.poll(() => lit.getAttribute("style")).not.toEqual(previous);
      await checkClearance();
    }
  }
  await checkOrbit();
  // Late font metrics can change either box without moving the paused
  // camera or changing the viewport. Both changes must clear the title.
  const wrap = await page.addStyleTag({ content: ".hm-beacon b { line-height: 24px }" });
  await checkClearance();
  await wrap.evaluate((el) => {
    el.parentNode?.removeChild(el);
  });
  await expect(lit).not.toHaveAttribute("data-below", "");
  const taller = await page.addStyleTag({
    content: ".hm-holo-title strong { margin-bottom: 32px }",
  });
  await checkClearance();
  await taller.evaluate((el) => {
    el.parentNode?.removeChild(el);
  });
  // A long saved address swings underneath the close control in landscape.
  await page.setViewportSize({ width: 568, height: 320 });
  await select.selectOption("w6");
  await expect(label).toHaveText("Pleasant Valley Apartments");
  await checkOrbit();
  await page.setViewportSize(viewport);
  await select.selectOption("g6");
  await expect(lit).toHaveText("Club Atlantis");
  await expect(button(page, "Preview trip")).toBeInViewport({ ratio: 0.99 });
  await page.keyboard.press("Escape");
  await expect(launch).toBeFocused();
  await expect(projection).toHaveCount(0);
  await page.setViewportSize({ width: 568, height: 320 });
  await expect(launch).toBeInViewport({ ratio: 0.99 });
  await expect(page.locator(".hm-foot")).toBeInViewport({ ratio: 0.99 });
  await page.setViewportSize(viewport);
  await launch.click();
  await expect(projection.locator("canvas[data-ready=true]")).toBeVisible({ timeout: 30000 });
  await select.selectOption("g6");
  await button(page, "Preview trip").click();
  const atlas = page.getByRole("dialog", { name: "Map of Night City" });
  await expect(projection).toHaveCount(0);
  await expect(atlas.locator(".nc-go")).toContainText("Travel to Club Atlantis");
  await expect(button(page, "Favorite Club Atlantis")).toHaveAttribute("aria-pressed", "true");
  await button(page, "Stop on the way").click();
  await page.getByRole("searchbox").fill("Xanadu");
  await atlas.locator(".nc-results .nc-address").first().click();
  await expect(atlas.locator(".nc-stop")).toHaveCount(2);
  await button(page, "Favorite Xanadu").click();
  await expect(button(page, "Favorite Xanadu")).toHaveAttribute("aria-pressed", "true");
  await button(page, "Close").click();
  await expect(launch).toBeFocused();
  await launch.click();
  await expect(projection.locator(".hm-holo-title")).toContainText("3 saved");
  await expect(select.locator('option[value="t10"]')).toHaveText("Xanadu");
  await button(page, "Open city map").click();
  await expect(atlas.locator(".nc-stop")).toHaveCount(2);
  await expect(atlas.locator(".nc-go")).toContainText("Travel to Xanadu");
  // This starter Solo takes a cab from Evergreen, leaving at 18:00.
  await expect(atlas.getByRole("button", { name: /^Cab, \d+ min$/, pressed: true })).toBeVisible();
  await expect(atlas.locator(".nc-stop").first()).toContainText("18:23");
  await expect(atlas.locator(".nc-go")).toContainText("23 min");
  await atlas.locator(".nc-go").click();
  await expect(atlas).toHaveCount(0);
  await expect(launch).toHaveCount(0);
  await button(page, "Open the map of Night City").click();
  await expect(atlas.locator(".nc-stop")).toHaveCount(1);
  await expect(atlas.locator(".nc-go")).toContainText("Travel to Club Atlantis");
  await expect(atlas.locator(".nc-clock")).toContainText("18:23");
  clear();
});

test("a missing relief model keeps the flat apartment print and district planner available", async ({
  page,
}) => {
  test.setTimeout(90000);
  const { projection, select, clear } = await apartment(page, true);
  await expect(projection.getByRole("status")).toHaveText("2D projection");
  await expect
    .poll(() =>
      projection.locator(".hm-flat-city").evaluate((el: HTMLImageElement) => el.naturalWidth),
    )
    .toBeGreaterThan(0);
  await expect(button(page, "Rotate left")).toHaveCount(0);
  await select.selectOption("the_glen");
  await expect(projection.locator(".hm-beacon")).toHaveText("The Glen");
  const audit = await new AxeBuilder({ page })
    .include(".hm-projection")
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(audit.violations.map((v) => [v.id, v.nodes.slice(0, 3).map((n) => n.target)])).toEqual([]);
  await button(page, "Preview trip").click();
  await expect(page.locator(".nc-paper")).toBeVisible();
  await expect(page.locator(".nc-sidebar h2").first()).toContainText("The Glen");
  await expect(page.locator(".nc-go")).toContainText("Travel to The Glen");
  clear();
});

test("a projector flight reaches Life through one map and honors the remembered print", async ({
  page,
}) => {
  test.setTimeout(110_000);
  const { projection, launch, select, clear } = await apartment(page);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await select.selectOption("g6");
  await button(page, "Rotate right").click();
  await button(page, "Preview trip").click();
  const atlas = page.locator(".nc-atlas");
  await expect(atlas).toHaveAttribute("data-entrance", "home");
  await expect(atlas).toHaveAttribute("data-motion", "on");
  await expect(atlas.locator("canvas[data-ready=true]")).toBeVisible({ timeout: 30000 });
  await expect(projection).toHaveCount(0);
  await button(page, "2D").click();
  await button(page, "Close").click();
  await expect(launch).toBeFocused();
  await launch.click();
  await expect(projection.locator(".hm-flat-city")).toBeVisible();
  await expect(projection.locator("canvas")).toHaveCount(0);
  await select.selectOption("g6");
  await button(page, "Preview trip").click();
  await expect(atlas.locator(".nc-paper")).toBeVisible();
  await expect(atlas.locator(".nc-go")).toContainText("Travel to Club Atlantis");
  await atlas.locator(".nc-go").click();
  await expect(atlas.locator(".nc-film h3")).toHaveText("Club Atlantis");
  await expect(launch).toHaveCount(0);
  await button(page, "Skip travel animation").click();
  const street = button(page, "Open the map of Night City");
  await expect(street).toBeFocused();
  await street.click();
  await expect(atlas).toHaveAttribute("data-entrance", "city");
  await expect(atlas.locator(".nc-location")).toHaveText("Club Atlantis");
  await expect(atlas.locator(".nc-paper")).toBeVisible();
  await expect(atlas.locator(".nc-film,.nc-go")).toHaveCount(0);
  clear();
});

for (const board of ["skirmish", "legacy"]) {
  test(board + " · the map leaves combat, tools and keyboard focus intact", async ({ page }) => {
    test.setTimeout(130_000);
    await page.addInitScript(() => {
      localStorage.setItem("combat-muted", "true");
      localStorage.setItem("skirmish-known", "yes");
    });
    const errors: string[] = [],
      writes: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.route("**/*", (r) => {
      const req = r.request();
      if (req.method() !== "GET") writes.push(req.method());
      if (
        req.method() !== "GET" ||
        new URL(req.url()).hostname !== "127.0.0.1" ||
        req.url().endsWith(".mp3")
      )
        return r.abort();
      return r.continue();
    });
    await mockCampaign(page);
    await page.route("**/src/features/campaign/encounterState.ts*", (r) =>
      r.request().url().includes("baseFight")
        ? r.continue()
        : r.fulfill({
            contentType: "application/javascript",
            body: 'export * from "/src/features/campaign/encounterState.ts?baseFight"; export async function loadLiveEncounter(){return (await import("/e2e/fixtures/mapEncounter.ts")).loadLiveEncounter();}',
          }),
    );
    await page.route("**/src/features/dev/SceneReview.tsx*", (r) =>
      r.fulfill({
        contentType: "application/javascript",
        body: 'export {SceneReview} from "/e2e/fixtures/mapFight.tsx";',
      }),
    );
    await page.goto("/scene-review?fight-map&" + board, { waitUntil: "domcontentloaded" });
    const modern = board === "skirmish";
    const turn = page.locator(modern ? ".sk-round" : ".combat-turn-strip");
    const tools = button(page, "Field tools and locations");
    await expect(page.locator(modern ? ".sk-hud[data-shown]" : ".combat-screen")).toBeVisible({
      timeout: 60_000,
    });
    if (await tools.isVisible()) await tools.click();
    const opener = button(page, "Open the map of Night City");
    await expect(opener).toBeInViewport();
    const prior = await turn.innerText();
    const counter = page.locator(".sk-ap > span");
    const actions = modern ? await counter.innerText() : null;
    // Close during the first dynamic import, then reopen normally. A late
    // load must neither pull focus back nor leave the board covered.
    let resume!: () => void;
    const held = new Promise<void>((resolve) => {
      resume = resolve;
    });
    await page.route("**/src/features/atlas/MapModal.tsx*", async (route) => {
      await held;
      await route.continue();
    });
    await opener.click();
    await expect(page.getByText("Loading Night City…")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(opener).toBeFocused();
    resume();
    await opener.click();
    const atlas = page.getByRole("dialog", { name: "Map of Night City" });
    await expect(atlas).toBeVisible({ timeout: 30000 });
    await button(page, "2D").click();
    const search = atlas.getByRole("searchbox");
    await search.pressSequentially("xanadu");
    await expect(search).toHaveValue("xanadu");
    await search.press("ArrowLeft");
    await atlas.locator(".nc-sidebar").getByText("Xanadu", { exact: true }).first().click();
    await expect(atlas.locator(".nc-depart")).toContainText("Combat · Route preview only");
    await expect(atlas.locator(".nc-go,.nc-save")).toHaveCount(0);
    await page.keyboard.press("Escape");
    await expect(atlas).not.toBeVisible();
    await expect(opener).toBeFocused();
    await expect(turn).toHaveText(prior, { useInnerText: true });
    if (modern) {
      expect(actions).toMatch(/^\d+ actions?( left)?$/);
      await expect(counter).toHaveText(actions!, { useInnerText: true });
    }
    await opener.click();
    await expect(atlas.locator(".nc-depart")).toContainText("Combat");
    await expect(atlas.locator(".nc-paper")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(opener).toBeFocused();
    expect(errors).toEqual([]);
    expect(writes).toEqual([]);
  });
}
