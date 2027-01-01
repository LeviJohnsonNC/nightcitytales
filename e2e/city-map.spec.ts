import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import manifest from "../src/data/art/manifest.json" with { type: "json" };

test.use({ launchOptions: { args: ["--enable-unsafe-swiftshader"] } });

async function openMap(page: Page, query = "", threeD = false) {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  let loads = 0;
  await page.route("**/src/lib/backend/index.ts*", async (route) => {
    if (route.request().url().includes("atlasBase")) return route.continue();
    return route.fulfill({
      contentType: "application/javascript",
      body: 'export * from "/src/lib/backend/index.ts?atlasBase"; export {setCampaignFlag,listLatestCampaignEventsOfTypes} from "/e2e/fixtures/mapRecords.ts";',
    });
  });
  await page.route("**/src/features/dev/SceneReview.tsx*", (route) =>
    route.fulfill({
      contentType: "application/javascript",
      body: 'export {SceneReview} from "/e2e/fixtures/cityMap.tsx";',
    }),
  );
  await page.route("**/models/atlas/relief-v1.bin*", (route) => {
    loads++;
    return threeD ? route.continue() : route.fulfill({ status: 503, body: "unavailable" });
  });
  await page.goto("/scene-review?atlas&" + query, { waitUntil: "domcontentloaded" });
  const trigger = page.getByRole("button", { name: "Open the map of Night City" });
  await expect(trigger).toBeVisible({ timeout: 45000 });
  expect(loads).toBe(0);
  await trigger.click();
  const dialog = page.getByRole("dialog", { name: "Map of Night City" });
  await expect(dialog).toBeVisible();
  if (threeD)
    await expect(dialog.locator("canvas[data-ready=true]")).toBeVisible({ timeout: 30000 });
  else await expect(dialog.locator(".nc-paper")).toBeVisible();
  expect(loads).toBe(1);
  return { dialog, trigger, errors };
}

function button(page: Page, name: string) {
  return page.getByRole("button", { name, exact: true });
}

async function fits(page: Page) {
  const frame = page.viewportSize()!;
  const box = await page.locator(".nc-atlas").boundingBox();
  expect(box).toEqual({ x: 0, y: 0, ...frame });
  const overflow = await page
    .locator(".nc-atlas, .nc-scroll, .nc-sidebar")
    .evaluateAll((nodes) =>
      nodes.flatMap((e) => (e.scrollWidth > e.clientWidth + 1 ? [e.className] : [])),
    );
  expect(overflow).toEqual([]);
  await expect(button(page, "Close")).toBeInViewport({ ratio: 0.95 });
}

test("3D skyline, cinematic stops, routes, orbit, flat fallback and focus", async ({
  page,
}, info) => {
  test.setTimeout(120000);
  const { dialog, errors, trigger } = await openMap(page, "", true);
  await fits(page);
  await expect(dialog).toHaveAttribute("data-motion", "off");
  await expect(dialog.locator(".nc-results .nc-address")).toHaveCount(203);
  await button(page, "Expand map").click();
  await expect(dialog.locator(".nc-sidebar")).toBeHidden();
  await button(page, "Show directory").click();
  await page.getByRole("region", { name: "Night City map" }).focus();
  await page.keyboard.press("Shift+ArrowRight");
  await page.keyboard.press("+");
  await button(page, "Orbit and tilt").click();
  await button(page, "Tilt down").click();
  await button(page, "Orbit and tilt").click();
  for (const name of ["Club Atlantis", "Xanadu", "Totentanz"]) {
    const featured = page.locator(".nc-featured").getByRole("button", { name });
    if (info.project.name === "phone") await featured.tap();
    else await featured.click();
    await expect(dialog.getByRole("heading", { name, exact: true })).toBeVisible();
    await expect(dialog.locator(".nc-photo img")).toHaveJSProperty("complete", true);
    await expect(dialog.locator(".nc-go")).toBeInViewport({ ratio: 0.95 });
    await fits(page);
    if (name !== "Totentanz") await button(page, "Explore").click();
  }
  await button(page, "Route").click();
  await expect(dialog.locator(".nc-route-light")).toHaveAttribute("d", /L/);
  await expect(dialog.locator(".nc-leg")).toContainText("San Morro Bridge");
  if (info.project.name === "phone") {
    // A mobile GPU may reclaim a context at any point during a route preview.
    const quote = await dialog.locator(".nc-go").textContent();
    await dialog.locator("canvas").evaluate((el) => {
      if (!(el instanceof HTMLCanvasElement)) throw new Error("Map canvas missing");
      el.getContext("webgl2")!.getExtension("WEBGL_lose_context")!.loseContext();
    });
    await expect(dialog.locator(".nc-fallback")).toBeVisible();
    await expect(dialog.locator(".nc-go")).toHaveText(quote!);
    await button(page, "3D").click();
    await expect(dialog.locator("canvas[data-ready=true]")).toBeVisible({ timeout: 30000 });
    await expect(dialog.locator(".nc-go")).toHaveText(quote!);
  }
  await button(page, "2D").click();
  await expect(dialog.locator("canvas")).toHaveCount(0);
  await expect(dialog.locator(".nc-paper")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(trigger).toBeFocused();
  await expect(page.locator("output")).toHaveText("[]");
  expect(errors).toEqual([]);
});

test("a Nomad can fit a stop before a meeting and travel only the confirmed leg", async ({
  page,
}) => {
  const { dialog, trigger, errors } = await openMap(page, "minute=1430&nomad");
  await fits(page);
  await expect(button(page, "compact groundcar")).toHaveAttribute("aria-pressed", "true");
  await button(page, "Cab").click();
  await page.locator(".nc-featured").getByText("Totentanz").click();
  await expect(page.locator(".nc-total")).toContainText("D4 00:08");
  await button(page, "Stop on the way").click();
  await page.getByLabel("Time at new stop").selectOption("15");
  await button(page, "Arrive by").click();
  const time = page.getByLabel("Arrive by", { exact: true });
  await expect(time).toBeInViewport({ ratio: 0.95 });
  await time.fill("00:10");
  await button(page, "Done").click();
  const search = page.getByRole("searchbox");
  await search.fill("Xanadu");
  await expect(page.locator(".nc-empty")).toBeVisible();
  await button(page, "By D4 00:10").click();
  await button(page, "60m").click();
  await page.locator(".nc-results .nc-address").first().click();
  await expect(dialog.locator(".nc-stop")).toHaveCount(2);
  await expect(dialog.locator(".nc-total")).toContainText("to spare");
  await expect(page.getByLabel("Time at Xanadu")).toHaveValue("15");
  await page.getByLabel("Time at Xanadu").selectOption("90");
  await expect(dialog.locator(".nc-total")).toContainText("late");
  await page.getByLabel("Time at Xanadu").selectOption("15");
  await expect(dialog.locator(".nc-go")).toContainText("Travel to Xanadu");
  await expect(dialog.locator(".nc-go")).toContainText("9 min");
  await dialog.locator(".nc-go").click();
  await expect(dialog).toBeHidden();
  const receipt = JSON.parse((await page.locator("output").textContent())!);
  expect(receipt).toHaveLength(1);
  expect(receipt[0]).toMatchObject({ from: "heywood_docks", to: "t10", minutes: 9, ride: "cab" });
  await trigger.click();
  await expect(page.locator(".nc-clock")).toContainText("23:59");
  await expect(page.locator(".nc-go")).toContainText("Travel to Totentanz");
  await expect(page.locator(".nc-stop")).toHaveCount(1);
  await fits(page);
  expect(errors).toEqual([]);
});

test("job atlas keeps signals, clinic, directory and dossiers with a failed model load", async ({
  page,
}) => {
  const { dialog, errors } = await openMap(page, "clinic&news&job");
  await expect(dialog.locator(".nc-fallback")).toBeVisible();
  await expect(dialog.locator(".nc-broadcast")).toContainText("Meet on the roof");
  const search = page.getByRole("searchbox");
  await search.fill("Stackside Clinic");
  await dialog.locator(".nc-results .nc-address").first().click();
  await expect(dialog.locator(".nc-venue")).toContainText("Stackside Clinic");
  await expect(dialog.locator(".nc-depart")).toContainText("Travel resumes in Life");
  await expect(dialog.locator(".nc-go")).toHaveCount(0);
  await button(page, "Full dossier").click();
  await expect(button(page, "Show on map")).toBeVisible();
  await button(page, "Show on map").click();
  await button(page, "Explore").click();
  await button(page, "Reset").click();
  await page.locator(".nc-tabs").getByText("Districts").click();
  await expect(page.locator(".nc-results .nc-address")).toHaveCount(24);
  await page.locator(".nc-results .nc-address").filter({ hasText: "The Hot Zone" }).click();
  await page.locator(".nc-address").filter({ hasText: "Totentanz" }).first().click();
  await expect(page.locator(".nc-venue")).toContainText("Stay for the music");
  await expect(page.locator("output")).toHaveText("[]");
  expect(errors).toEqual([]);
});

test("blocked and stale trips keep the plan and never create a receipt", async ({ page }) => {
  const { dialog, errors } = await openMap(page, "busy");
  await button(page, "Ammo").click();
  await button(page, "Surprise me").click();
  await expect(dialog.locator(".nc-go")).toHaveCount(0);
  await dialog.getByRole("button", { name: /Preview trip/ }).click();
  await expect(dialog.locator(".nc-go")).toBeDisabled();
  await expect(page.locator("output")).toHaveText("[]");
  await page.goto("/scene-review?atlas&stale");
  await button(page, "Open the map of Night City").click();
  await moving(page);
  await page.locator(".nc-featured").getByText("Xanadu").click();
  await dialog.locator(".nc-go").click();
  await expect(dialog.getByRole("alert")).toContainText("The trip changed");
  await expect(dialog.locator(".nc-film")).toHaveCount(0);
  await expect(dialog.locator(".nc-go")).toBeEnabled();
  await expect(page.locator("output")).toHaveText("[]");
  expect(errors).toEqual([]);
});

test("directory and trip planner are keyboard reachable without clipping", async ({ page }) => {
  const { dialog } = await openMap(page, "from=t10");
  await fits(page);
  const tab = page.getByRole("searchbox");
  await tab.focus();
  await page.keyboard.type("armor repair");
  await expect(dialog.locator(".nc-results .nc-address")).toHaveCount(1);
  await dialog.locator(".nc-results .nc-address").first().press("Enter");
  await expect(dialog.locator("h2").last()).toContainText("Torrell");
  await fits(page);
  const audit = await new AxeBuilder({ page })
    .include(".nc-atlas")
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(audit.violations.map((v) => [v.id, v.nodes.slice(0, 3).map((n) => n.target)])).toEqual([]);
});

test("service pins show travel time and a lone distant search result comes into view", async ({
  page,
}) => {
  const { dialog, errors } = await openMap(page);
  await button(page, "Ammo").click();
  await button(page, "Fit search results").click();
  await expect(dialog.locator(".nc-pin span b").first()).toBeVisible();
  await button(page, "Reset").click();
  await page.getByRole("searchbox").fill("Playland by the Sea");
  const pin = dialog.locator(".nc-pin").filter({ hasText: "Playland by the Sea" });
  await expect(pin.locator("span")).toBeInViewport({ ratio: 0.99 });
  await expect(pin.locator("b")).toHaveText("24m");
  await button(page, "Walk").click();
  const quote = await dialog.locator(".nc-results time").innerText();
  await expect(pin.locator("b")).toHaveText(quote.replace(" min", "m"));
  await pin.locator("span").click();
  await expect(dialog.locator(".nc-go")).toContainText("Travel to Playland by the Sea");
  await expect(page.locator("output")).toHaveText("[]");
  expect(errors).toEqual([]);
});

test("pan, zoom and a return trip work in the flat view", async ({ page }, info) => {
  const { dialog, errors } = await openMap(page, "nomad&from=s4");
  const phone = info.project.name === "phone";
  await page.setViewportSize(phone ? { width: 320, height: 610 } : { width: 1080, height: 695 });
  await fits(page);
  const map = dialog.locator(".nc-surface"),
    picture = dialog.locator(".nc-paper");
  const bounds = (await map.boundingBox())!;
  const x = bounds.x + bounds.width * 0.35,
    y = bounds.y + bounds.height * 0.44;
  const old = (await picture.boundingBox())!;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 46, y + 16, { steps: 7 });
  await page.mouse.up();
  await expect.poll(async () => Math.round((await picture.boundingBox())!.x - old.x)).toBe(46);
  await page.mouse.wheel(0, -148);
  await expect.poll(async () => (await picture.boundingBox())!.width).toBeGreaterThan(old.width);
  await expect(dialog.locator(".nc-go")).toHaveCount(0);
  await page.getByRole("searchbox").fill("Torrell");
  await page.getByRole("searchbox").press("Enter");
  await expect(dialog.locator(".nc-photo h2")).toContainText("Chiang");
  await button(page, "Add stop").click();
  await page.getByRole("searchbox").fill("Skiv");
  await page.locator(".nc-results .nc-address").first().click();
  await expect(dialog.locator(".nc-stop")).toHaveCount(2);
  await expect(dialog.locator(".nc-go")).toContainText("Torrell");
  await fits(page);
  if (phone) {
    await page.setViewportSize({ width: 844, height: 390 });
    await fits(page);
  }
  await button(page, "Remove Torrell and Chiang’s").click();
  await expect(dialog.locator(".nc-go")).toHaveCount(0);
  await expect(page.locator("output")).toHaveText("[]");
  expect(errors).toEqual([]);
});

test("layers combine at a single venue, keep private details scoped, and return to the route", async ({
  page,
}) => {
  const { dialog, errors } = await openMap(page, "layers&news");
  const bar = dialog.getByRole("group", { name: "Map layers" });
  await expect(bar.locator("button")).toHaveCount(6);
  const search = page.getByRole("searchbox");
  await search.fill("Nova");
  // The ordinary directory matches the substring in 'Innovation Hub'.
  // Neither known haunt belongs to these public results.
  await expect(dialog.locator(".nc-results")).toContainText("Innovation Hub");
  await expect(dialog.locator(".nc-results")).not.toContainText("Club Atlantis");
  await expect(dialog.locator(".nc-results .nc-address")).toHaveCount(1);
  await button(page, "Contacts").press("Space");
  const rows = dialog.locator(".nc-results .nc-address");
  await expect(rows).toHaveCount(2);
  const club = rows.filter({ hasText: "Club Atlantis" });
  await expect(club).toContainText("Regular haunt");
  await expect(club).not.toContainText("concert recording");
  await button(page, "Personal").click();
  await expect(club).toHaveCount(1);
  await expect(club).toContainText("concert recording");
  await expect(club).toContainText("Discussed here · Due day 4");
  await expect(dialog).not.toContainText("unrevealed");
  await club.click();
  await expect(dialog.locator(".nc-readout[data-layer=contacts]")).toContainText("Nova");
  await expect(dialog.locator(".nc-readout[data-layer=personal]").first()).toContainText("concert");
  await expect(dialog.locator(".nc-stop")).toHaveCount(1);
  await button(page, "Explore").click();
  await expect(search).toHaveValue("Nova");
  await button(page, "Contacts").click();
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).not.toContainText("Regular haunt");
  await button(page, "Clear search").click();
  await expect(rows.filter({ hasText: "Evergreen Apartments" })).toContainText("Home");
  await button(page, "Reset").click();
  await expect(bar.locator("[aria-pressed=true]")).toHaveCount(0);
  await button(page, "Trip to Club Atlantis").click();
  await expect(dialog.locator(".nc-go")).toContainText("Travel to Club Atlantis");
  await expect(page.locator("output")).toHaveText("[]");
  await fits(page);
  expect(errors).toEqual([]);
});

test("security follows the 3D view and the flat print, including keyboard and earned turf", async ({
  page,
}) => {
  test.setTimeout(120000);
  const { dialog, errors } = await openMap(page, "layers", true);
  const toggle = button(page, "Security");
  await toggle.press("Enter");
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  const field = dialog.locator(".nc-security-surface");
  await expect(field).toBeVisible();
  await expect(dialog.locator(".nc-coverage")).toContainText("Combat zone");
  await expect(dialog.locator(".nc-address")).toHaveCount(24);
  const ink = () =>
    field.evaluate((canvas: HTMLCanvasElement) => {
      const { data } = canvas.getContext("2d")!.getImageData(0, 0, canvas.width, canvas.height);
      let visible = 0;
      for (let i = 3; i < data.length; i += 4) if (data[i]) visible++;
      return visible;
    });
  await expect.poll(ink).toBeGreaterThan(0);
  const city = await ink();
  await expect(dialog.locator(".nc-pin[data-layer=security]").first()).toBeVisible();
  const search = page.getByRole("searchbox");
  await search.fill("Skiv Family");
  const matches = dialog.locator(".nc-results .nc-address");
  await expect(matches).toHaveCount(1);
  await expect(matches.first()).toContainText("Heywood Docks");
  await expect(matches.first()).toContainText("SK Security");
  await expect.poll(ink).toBeLessThan(city);
  expect(await ink()).toBeGreaterThan(0);
  await search.fill("No such district");
  await expect.poll(ink).toBe(0);
  await search.fill("Gold Dragons");
  await expect(matches.first()).toContainText("Little China");
  await expect(matches.first()).not.toContainText("Turf");
  await button(page, "2D").click();
  await expect(dialog.locator(".nc-paper")).toBeVisible();
  await expect(field).toBeVisible();
  await expect(search).toHaveValue("Gold Dragons");
  await search.press("Enter");
  await expect(dialog.locator(".nc-readout")).toContainText("Combat zone");
  await button(page, "Explore").click();
  await toggle.click();
  await expect(field).toHaveCount(0);
  await expect(page.locator("output")).toHaveText("[]");
  expect(errors).toEqual([]);
});

test("business finds public supplies and keeps the deadline on a stop before a reported event", async ({
  page,
}) => {
  const { dialog, errors } = await openMap(page, "news");
  await button(page, "Street life").click();
  await dialog.locator(".nc-address").filter({ hasText: "Meet on the roof" }).click();
  await expect(dialog.locator(".nc-readout")).toContainText("Meet on the roof");
  await button(page, "Stop on the way").click();
  await button(page, "Arrive by").click();
  await button(page, "60m").click();
  await button(page, "Business").click();
  const search = page.getByRole("searchbox");
  await search.fill("Basic Ammunition");
  const seller = dialog.locator(".nc-address").filter({ hasText: "Skiv's Counter" });
  await expect(seller).toContainText("Basic Ammunition");
  await seller.click();
  const stock = dialog.locator(".nc-readout").filter({ hasText: "Regular stock" });
  await expect(stock).toContainText("Basic Ammunition");
  await stock.locator("summary").click();
  await expect(stock.locator("mark").first()).toHaveText("Basic Ammunition");
  await expect(dialog.locator(".nc-stop")).toHaveCount(2);
  await expect(dialog.locator(".nc-total")).toContainText("to spare");
  await expect(dialog.locator(".nc-go")).toContainText("Travel to Skiv's Counter");
  await fits(page);
  await expect(page.locator("output")).toHaveText("[]");
  await dialog.locator(".nc-go").click();
  await expect(dialog).toBeHidden();
  const receipts = JSON.parse((await page.locator("output").textContent())!);
  expect(receipts).toHaveLength(1);
  expect(receipts[0]).toMatchObject({ to: "s4", ride: "cab" });
  expect(errors).toEqual([]);
});

test("Jobs routes to the disclosed objective on a read-only map and never authorizes travel", async ({
  page,
}) => {
  const { dialog, errors } = await openMap(page, "contract&job&layers");
  await button(page, "Contacts").click();
  await dialog.locator(".nc-address").filter({ hasText: "Club Atlantis" }).click();
  await expect(button(page, "Cab, 18 min")).toBeVisible();
  await button(page, "Contacts").click();
  await button(page, "Jobs").click();
  await expect(button(page, "Trip to Club Atlantis")).toBeVisible();
  await expect(button(page, "Cab")).toBeVisible();
  const site = dialog.locator(".nc-results .nc-address");
  await expect(site).toHaveCount(1);
  await expect(site).toContainText("Cortex Complex");
  await expect(site).toContainText("Bring the sealed data shard to Sable");
  await expect(dialog.locator(".nc-pin[data-layer=jobs]")).toHaveCount(1);
  const quote = await site.locator("time").innerText();
  await site.click();
  await expect(button(page, "Cab, " + quote)).toBeVisible();
  await expect(dialog.locator(".nc-readout")).toContainText("Pickup by Sunday night");
  await expect(dialog.locator(".nc-depart")).toContainText("Travel resumes in Life");
  await expect(dialog.locator(".nc-go")).toHaveCount(0);
  await expect(page.locator("output")).toHaveText("[]");
  expect(errors).toEqual([]);
});

test("quiet layers, mixed search and colors are accessible even with the model unavailable", async ({
  page,
}) => {
  const { dialog, errors } = await openMap(page, "news");
  await button(page, "Jobs").click();
  await expect(dialog.locator(".nc-layer-count")).toHaveText("No active job.");
  await expect(dialog.locator(".nc-pin[data-layer]")).toHaveCount(0);
  await button(page, "Jobs").click();
  await button(page, "Contacts").click();
  await expect(dialog.locator(".nc-layer-count")).toContainText("No reported sightings");
  await button(page, "Street life").click();
  await button(page, "Security").click();
  await expect(dialog.locator(".nc-security-surface")).toBeVisible();
  await expect(dialog.locator(".nc-results")).toContainText("Meet on the roof");
  await fits(page);
  const audit = await new AxeBuilder({ page })
    .include(".nc-atlas")
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(audit.violations.map((v) => [v.id, v.nodes.slice(0, 3).map((n) => n.target)])).toEqual([]);
  expect(errors).toEqual([]);
});

test("security filters supply runs without moving or hiding a job behind shop pins", async ({
  page,
}) => {
  const { dialog, errors } = await openMap(page, "nomad&from=g14&layers&news&contract");
  for (const layer of ["Street life", "Contacts", "Jobs", "Business", "Personal", "Security"])
    await button(page, layer).click();
  await expect(dialog.locator(".nc-pin[data-layer=jobs]")).toBeVisible();
  await button(page, "Ammo").click();
  await button(page, "Combat zone").click();
  const rows = dialog.locator(".nc-results .nc-address");
  await expect(rows).toHaveCount(5);
  // The atlas uses curly apostrophes and the seller uses straight ones.
  await expect(rows.filter({ hasText: "Suzuki" }).locator(".nc-reason")).not.toContainText(
    "Suzuki",
  );
  await expect(dialog.locator(".nc-results")).toContainText("Dragon’s Tooth Pawn");
  await expect(dialog.locator(".nc-results")).not.toContainText("Skiv's Counter");
  await button(page, "NCPD").click();
  await expect(rows).toHaveCount(3);
  await expect(dialog.locator(".nc-results")).toContainText("Hachiman Arms");
  await expect(button(page, "Combat zone")).toHaveAttribute("aria-pressed", "false");
  await button(page, "Security").click();
  await expect(rows).toHaveCount(20);
  await expect(dialog.locator(".nc-security-surface")).toHaveCount(0);
  await expect(page.locator("output")).toHaveText("[]");
  expect(errors).toEqual([]);
});

test("save a favorite across reload, remove it, and keep a second campaign separate", async ({
  page,
}) => {
  const { trigger, errors } = await openMap(page, "layers");
  const star = button(page, "Favorite Club Atlantis");
  const favorites = async () => {
    await button(page, "Personal").click();
    await button(page, "Favorites").click();
  };
  await page.locator(".nc-featured").getByText("Club Atlantis").click();
  await expect(star).toHaveAttribute("aria-pressed", "false");
  await page.evaluate(() => sessionStorage.setItem("test-offline", "yes"));
  await star.click();
  await expect(page.getByRole("alert")).toContainText("didn’t save");
  await expect(star).toHaveAttribute("aria-pressed", "false");
  await page.evaluate(() => sessionStorage.removeItem("test-offline"));
  await star.click();
  await expect(star).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("alert")).toHaveCount(0);
  await expect(page.locator("output")).toHaveText("[]");
  await page.reload();
  await trigger.click();
  await favorites();
  const saved = page.locator(".nc-results .nc-address");
  await expect(saved).toHaveCount(1);
  await expect(saved).toContainText("Club Atlantis");
  await fits(page);
  await page.goto("/scene-review?atlas&layers&second");
  await trigger.click();
  await favorites();
  await expect(page.locator(".nc-layer-count")).toContainText("Save an address");
  await page.goto("/scene-review?atlas&layers");
  await trigger.click();
  await favorites();
  await saved.click();
  await expect(star).toHaveAttribute("aria-pressed", "true");
  await star.click();
  await expect(star).toHaveAttribute("aria-pressed", "false");
  await page.reload();
  await trigger.click();
  await favorites();
  await expect(page.locator(".nc-layer-count")).toContainText("Save an address");
  expect(errors).toEqual([]);
});

test("personal history filters fights, people and outcomes without undo or GM details", async ({
  page,
}) => {
  const { dialog, errors } = await openMap(page, "layers&news");
  await page.getByRole("button", { name: /Your Night City/ }).click();
  await button(page, "History").click();
  const filter = page.getByLabel("Filter history");
  const rows = dialog.locator(".nc-results .nc-address");
  await filter.selectOption("fight");
  await expect(rows).toHaveCount(1);
  await expect(rows).toContainText("Totentanz");
  await rows.click();
  const record = dialog.locator(".nc-memories");
  await expect(record).toBeVisible();
  await expect(record).toContainText("a wall of smoke");
  await expect(record).not.toContainText("Abandoned");
  await button(page, "Explore").click();
  await filter.selectOption("");
  await page.getByRole("searchbox").fill("Silk");
  await expect(rows).toHaveCount(1);
  await expect(rows).toContainText("her brother");
  await expect(rows).not.toContainText("stood down");
  await filter.selectOption("people");
  await rows.click();
  await expect(record).toContainText("her brother");
  await expect(record).not.toContainText("stood down");
  await button(page, "Explore").click();
  await page.getByRole("searchbox").fill("");
  await filter.selectOption("decision");
  await rows.filter({ hasText: "Skiv" }).click();
  await expect(record).toContainText("You leaked the evidence.");
  await expect(dialog).not.toContainText("private opposition");
  await fits(page);
  expect(errors).toEqual([]);
});

test("earlier memories load on demand and can recover from a failed page", async ({ page }) => {
  const { errors } = await openMap(page, "layers&archive");
  await button(page, "Personal").click();
  await button(page, "History").click();
  const earlier = button(page, "Load earlier");
  await expect(earlier).toBeVisible();
  await expect(page.locator(".nc-results")).not.toContainText("Totentanz");
  await page.evaluate(() => sessionStorage.setItem("test-history-offline", "yes"));
  await earlier.click();
  await expect(page.getByRole("alert")).toContainText("unavailable");
  await page.evaluate(() => sessionStorage.removeItem("test-history-offline"));
  await button(page, "Retry history").click();
  await expect(page.locator(".nc-results")).toContainText("Totentanz");
  await expect(earlier).toHaveCount(0);
  await expect(page.locator(".nc-results")).not.toContainText("Discarded");
  expect(errors).toEqual([]);
});

test("intel is searchable by an earned detail and reads like a visit record", async ({ page }) => {
  const { dialog, errors } = await openMap(page, "layers&job");
  await page.getByRole("button", { name: /Your Night City/ }).click();
  await button(page, "Intel").click();
  await expect(dialog.locator(".nc-results")).toContainText("9 visits");
  await page.getByRole("searchbox").fill("music, a door");
  await dialog.locator(".nc-results .nc-address").filter({ hasText: "Club Atlantis" }).click();
  await expect(dialog.locator(".nc-intel p").first()).toBeVisible();
  await expect(dialog.locator(".nc-intel")).toContainText("9 visits");
  await expect(dialog.locator(".nc-intel")).toContainText("music, a door");
  await expect(dialog.locator(".nc-go")).toHaveCount(0);
  await fits(page);
  const audit = await new AxeBuilder({ page })
    .include(".nc-atlas")
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(audit.violations.map((v) => [v.id, v.nodes.slice(0, 3).map((n) => n.target)])).toEqual([]);
  expect(errors).toEqual([]);
});

test("surprise me rotates new places and previews a trip without departing", async ({ page }) => {
  const { dialog, errors } = await openMap(page, "layers&minute=1435");
  await button(page, "Nightlife").click();
  await button(page, "Surprise me").click();
  const idea = dialog.getByRole("region", { name: "Suggested destination" });
  const title = idea.locator("h3");
  await expect(idea).toContainText("New to you");
  const initial = await title.innerText();
  const line = dialog.locator(".nc-route-line");
  await expect(line).toHaveAttribute("data-suggestion", /.+/);
  await expect(line.locator(".nc-route-light")).toHaveCSS("stroke-dasharray", /12px/);
  const drawn = await line.getAttribute("data-suggestion");
  await expect(dialog.locator(".nc-go")).toHaveCount(0);
  await button(page, "Another pick").click();
  await expect(line).not.toHaveAttribute("data-suggestion", drawn!);
  await expect(title).not.toHaveText(initial);
  const next = await title.innerText();
  await expect(idea).toContainText("D4");
  await fits(page);
  await idea.getByRole("button", { name: /Preview trip/ }).click();
  await expect(dialog.locator(".nc-go")).toContainText(next);
  await expect(line).not.toHaveAttribute("data-suggestion");
  await expect(page.locator("output")).toHaveText("[]");
  await button(page, "Explore").click();
  await button(page, "Surprise me").click();
  await expect(line).toHaveAttribute("data-suggestion", /.+/);
  await button(page, "Dismiss suggestion").click();
  await expect(idea).toHaveCount(0);
  await expect(line).not.toHaveAttribute("data-suggestion");
  await expect(line.locator(".nc-route-light")).toHaveCSS("stroke-dasharray", "none");
  await expect(dialog.locator(".nc-resume")).toContainText(next);
  await expect(page.locator("output")).toHaveText("[]");
  expect(errors).toEqual([]);
});

test("surprise me fits a stay and the onward trip before a deadline", async ({ page }) => {
  const { dialog, errors } = await openMap(page, "layers&minute=1430");
  await page.locator(".nc-featured").getByText("Totentanz").click();
  await button(page, "Stop on the way").click();
  await page.getByLabel("Time at new stop").selectOption("15");
  await button(page, "Arrive by").click();
  await page.getByLabel("Arrive by", { exact: true }).fill("00:10");
  await button(page, "Done").click();
  await expect(button(page, "Surprise me")).toBeDisabled();
  await button(page, "By D4 00:10").click();
  await button(page, "60m").click();
  await page.getByRole("searchbox").fill("Xanadu");
  await button(page, "Surprise me").click();
  const idea = dialog.locator(".nc-idea");
  await expect(idea).toContainText("Xanadu");
  await expect(idea).toContainText("Whole trip");
  const initialSize = page.viewportSize()!;
  for (const size of [
    { width: 320, height: 568 },
    { width: 568, height: 320 },
  ]) {
    await page.setViewportSize(size);
    await expect(idea.getByRole("button", { name: /Add stop/ })).toBeInViewport({ ratio: 0.99 });
    await expect(idea.getByRole("button", { name: "Dismiss suggestion" })).toBeInViewport({
      ratio: 0.99,
    });
  }
  await page.setViewportSize(initialSize);
  await expect(page.getByLabel("Time at new stop")).toHaveValue("15");
  await expect(dialog.locator(".nc-route-line")).toHaveAttribute("data-suggestion", "t10");
  await button(page, "Route").click();
  await expect(dialog.locator(".nc-route-light")).toHaveAttribute("d", /L/);
  await expect(button(page, "Another pick")).toBeDisabled();
  await idea.getByRole("button", { name: /Add stop/ }).click();
  await expect(dialog.locator(".nc-stop")).toHaveCount(2);
  await expect(dialog.locator(".nc-total")).toContainText("to spare");
  await expect(page.locator("output")).toHaveText("[]");
  await expect(dialog.locator(".nc-go")).toContainText("Travel to Xanadu");
  await fits(page);
  expect(errors).toEqual([]);
});

async function moving(page: Page) {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect(page.locator(".nc-atlas")).toHaveAttribute("data-motion", "on");
}

test("a trip across sunrise frames the daytime destination at its painted focal point", async ({
  page,
}) => {
  const { dialog, errors } = await openMap(page, "minute=359");
  await moving(page);
  await button(page, "Cab").click();
  await dialog.getByRole("searchbox").fill("Chopper");
  await dialog
    .locator(".nc-results .nc-address")
    .filter({ hasText: /^Chopper/ })
    .first()
    .click();
  await dialog.locator(".nc-go").click();
  const arrival = dialog.locator(".nc-film-art");
  const { src, focalPoint } = manifest.sceneArt["life.venue.a2.day"];
  await expect(arrival).toHaveAttribute("src", src);
  await expect(arrival).toHaveCSS(
    "object-position",
    focalPoint.map((v) => v * 100 + "%").join(" "),
  );
  await button(page, "Skip travel animation").click();
  expect(errors).toEqual([]);
});

test("cinematic travel waits for the receipt, follows the first leg and keeps the next one", async ({
  page,
}) => {
  const { dialog, trigger, errors } = await openMap(page, "minute=1430&hold");
  await moving(page);
  await button(page, "Cab").click();
  await dialog.locator(".nc-featured").getByText("Totentanz").click();
  await button(page, "Stop on the way").click();
  await page.getByRole("searchbox").fill("Xanadu");
  await dialog.locator(".nc-results .nc-address").first().click();
  await dialog.locator(".nc-go").click();
  await expect(dialog.locator(".nc-go")).toHaveText("Travelling…");
  await expect(dialog.locator(".nc-film")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(dialog).toBeVisible();
  await page.evaluate(() => window.dispatchEvent(new Event("fixture-arrived")));
  const film = dialog.locator(".nc-film");
  await expect(film).toHaveAttribute("data-ride", "cab");
  await expect(film.locator("h3")).toHaveText("Xanadu");
  await expect(dialog.locator(".nc-results")).toHaveCount(0);
  await expect(film.locator(".nc-film-times")).toContainText("23:59");
  const skip = button(page, "Skip travel animation");
  await expect(skip).toBeFocused();
  await expect(skip).toBeInViewport();
  await skip.click();
  await expect(trigger).toBeFocused();
  const receipt = JSON.parse((await page.locator("main > output").textContent())!);
  expect(receipt).toHaveLength(1);
  expect(receipt[0]).toMatchObject({ from: "heywood_docks", ride: "cab", to: "t10", minutes: 9 });
  await trigger.click();
  await expect(dialog.locator(".nc-go")).toContainText("Travel to Totentanz");
  await expect(dialog.locator(".nc-film")).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("cinematic sound is opt-in, crosses midnight and closes itself on arrival", async ({
  page,
}) => {
  const audio: string[] = [];
  page.on("request", (req) => {
    if (req.url().includes("/audio/")) audio.push(req.url().split("/").at(-1)!);
  });
  const { dialog, trigger, errors } = await openMap(page, "minute=1430");
  await moving(page);
  await button(page, "Map settings").click();
  const sound = page.getByRole("switch", { name: "Map sound" });
  await expect(sound).not.toBeChecked();
  const preferences = await new AxeBuilder({ page })
    .include(".nc-preferences")
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(preferences.violations.map((v) => [v.id, v.nodes.map((n) => n.target)])).toEqual([]);
  expect(audio).toEqual([]);
  await sound.check();
  await expect.poll(() => audio).toContain("harbor.mp3");
  await expect(page.getByRole("slider", { name: "Map volume" })).toHaveValue("32");
  await button(page, "Close map settings").click();
  await button(page, "Cab").click();
  await dialog.locator(".nc-featured").getByText("Totentanz").click();
  await expect.poll(() => audio).toContain("afterhours.mp3");
  await dialog.locator(".nc-go").click();
  const film = dialog.locator(".nc-film");
  await expect(film).toHaveAttribute("data-stage", "moving");
  await expect(film).toContainText("Day 4 · 00:08");
  await expect(film).toHaveAttribute("data-stage", "arrived");
  await expect(trigger).toBeFocused();
  expect(audio).toEqual(expect.arrayContaining(["tap.mp3", "cab.mp3", "arrive.mp3"]));
  await trigger.click();
  await expect(dialog.locator(".nc-clock")).toContainText("00:08");
  await button(page, "Map settings").click();
  await sound.uncheck();
  await button(page, "Close map settings").click();
  await button(page, "Close").click();
  await expect(trigger).toBeFocused();
  const count = audio.length;
  await trigger.click();
  await dialog.locator(".nc-featured").getByText("Club Atlantis").click();
  await expect(dialog.locator(".nc-photo")).toBeVisible();
  expect(audio).toHaveLength(count);
  expect(errors).toEqual([]);
});

test("explicit flat, instant travel and quality persist, automatic fallback is temporary", async ({
  page,
}) => {
  const loads: string[] = [];
  page.on("request", (r) => {
    if (/relief-v1.bin|\/scene\/renderer.ts|\/scene\/rooftops.ts/.test(r.url()))
      loads.push(r.url());
  });
  const { dialog, trigger, errors } = await openMap(page);
  await button(page, "Close").click();
  await trigger.click();
  await expect(dialog.locator(".nc-fallback")).toBeVisible();
  await page.reload({ waitUntil: "domcontentloaded" });
  await trigger.click();
  await expect(dialog.locator(".nc-fallback")).toBeVisible();
  await button(page, "2D").click();
  await expect(dialog.locator(".nc-fallback")).toHaveCount(0);
  await button(page, "Map settings").click();
  await page.getByRole("switch", { name: "Cinematic travel" }).uncheck();
  await page.getByLabel("3D detail").selectOption("saver");
  await button(page, "Close map settings").click();
  const count = loads.length;
  await page.reload({ waitUntil: "domcontentloaded" });
  await trigger.click();
  await expect(dialog.locator(".nc-paper")).toBeVisible();
  expect(loads).toHaveLength(count);
  await moving(page);
  await button(page, "Map settings").click();
  await expect(page.getByLabel("3D detail")).toHaveValue("saver");
  await expect(page.getByRole("switch", { name: "Cinematic travel" })).not.toBeChecked();
  await button(page, "Close map settings").click();
  await dialog.locator(".nc-featured").getByText("Xanadu").click();
  await dialog.locator(".nc-go").click();
  await expect(trigger).toBeFocused({ timeout: 2500 });
  expect(JSON.parse((await page.locator("main > output").textContent())!)).toHaveLength(1);
  expect(errors).toEqual([]);
});

test("detail is local to close-ups, context loss and Escape do not replay the receipt", async ({
  page,
}) => {
  test.setTimeout(105000);
  const imports: string[] = [];
  page.on("request", (r) => {
    if (r.url().includes("/scene/rooftops.ts")) imports.push(r.url());
  });
  const { dialog, errors, trigger } = await openMap(page, "nomad", true);
  const scene = dialog.locator(".nc-relief");
  await button(page, "Map settings").click();
  await page.getByLabel("3D detail").selectOption("saver");
  await button(page, "Close map settings").click();
  await expect(scene).toHaveAttribute("data-detail", "saver");
  await dialog.locator(".nc-featured").getByText("Totentanz").click();
  await expect(dialog.locator(".nc-go")).toBeVisible();
  expect(imports).toHaveLength(0);
  await button(page, "Map settings").click();
  await page.getByLabel("3D detail").selectOption("high");
  await expect(scene).toHaveAttribute("data-detail", "high");
  await expect.poll(() => imports.length).toBe(1);
  await button(page, "Close map settings").click();
  await moving(page);
  await dialog.locator(".nc-go").click();
  await expect(dialog.locator(".nc-film")).toHaveAttribute("data-ride", "vehicle");
  await scene.evaluate((el) =>
    (el as HTMLCanvasElement)
      .getContext("webgl2")!
      .getExtension("WEBGL_lose_context")!
      .loseContext(),
  );
  await expect(dialog.locator(".nc-paper")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(trigger).toBeFocused();
  expect(JSON.parse((await page.locator("main > output").textContent())!)).toHaveLength(1);
  expect(errors).toEqual([]);
});

test("instant travel follows motion settings and a hidden tab never replays a journey", async ({
  page,
}) => {
  const { dialog, trigger, errors } = await openMap(page);
  await button(page, "Walk").click();
  await dialog.locator(".nc-featured").getByText("Totentanz").click();
  await dialog.locator(".nc-go").click();
  await expect(trigger).toBeFocused({ timeout: 2200 });
  await trigger.click();
  await moving(page);
  await dialog.locator(".nc-featured").getByText("Club Atlantis").click();
  await dialog.locator(".nc-go").click();
  await expect(dialog.locator(".nc-film")).toHaveAttribute("data-ride", "foot");
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", { configurable: true, value: true });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await expect(trigger).toBeFocused({ timeout: 2200 });
  await page.evaluate(() => {
    Reflect.deleteProperty(document, "hidden");
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await trigger.click();
  await expect(dialog.locator(".nc-film")).toHaveCount(0);
  expect(JSON.parse((await page.locator("main > output").textContent())!)).toHaveLength(2);
  expect(errors).toEqual([]);
});

test("bare ground zooms at the tap and never selects an address", async ({ page }, info) => {
  const { dialog, errors } = await openMap(page);
  const phone = info.project.name === "phone";
  await button(page, "2D").click();
  const map = dialog.locator(".nc-surface");
  const picture = dialog.locator(".nc-paper");
  // Chromium directs taps near a button to that button even when the exact
  // pixel is empty. Pick ground with a thumb's clearance on all sides.
  await button(page, "Hide labels").click();
  const bounds = (await map.boundingBox())!;
  const x = Math.round(bounds.x + bounds.width * 0.38);
  const y = Math.round(bounds.y + bounds.height * 0.28);
  const before = (await picture.boundingBox())!;
  if (phone) {
    await page.touchscreen.tap(x, y);
    await page.touchscreen.tap(x, y);
  } else await page.mouse.dblclick(x, y);
  await expect
    .poll(async () => (await picture.boundingBox())!.width)
    .toBeGreaterThan(before.width * 1.5);
  const after = (await picture.boundingBox())!;
  expect((x - after.x) / after.width).toBeCloseTo((x - before.x) / before.width, 3);
  expect((y - after.y) / after.height).toBeCloseTo((y - before.y) / before.height, 3);
  await expect(dialog.locator(".nc-go")).toHaveCount(0);
  if (phone) {
    const touch = await page.context().newCDPSession(page);
    await page.touchscreen.tap(x, y);
    const point = { x, y };
    await touch.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [point] });
    await touch.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ x, y: y + 62 }],
    });
    await touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await touch.detach();
    await expect
      .poll(async () => (await picture.boundingBox())!.width)
      .toBeGreaterThan(after.width * 1.5);
    await expect(dialog.locator(".nc-go")).toHaveCount(0);
    await button(page, "Map settings").tap();
    await expect(page.getByText(/with one thumb/)).toBeVisible();
    await button(page, "Close map settings").tap();
    await button(page, "Whole city").tap();
    await button(page, "Your location").tap();
    await expect(dialog.locator(".nc-sidebar h2").first()).toHaveText("Heywood Docks");
  }
  expect(errors).toEqual([]);
});

test("a long address leaves the route and Skip visible through a mid-trip rotation", async ({
  page,
}, info) => {
  const small = info.project.name === "phone";
  const sizes: [number, number][] = small
    ? [
        [320, 568],
        [568, 320],
        [390, 844],
      ]
    : [
        [1280, 720],
        [768, 1024],
      ];
  const { dialog, errors, trigger } = await openMap(page, "minute=1428&nomad");
  await button(page, "2D").click();
  await dialog.getByRole("searchbox").fill("Petrochem & SovOil");
  await dialog.locator(".nc-results .nc-address").first().click();
  await moving(page);
  await dialog.locator(".nc-go").click();
  const film = dialog.locator(".nc-film");
  await expect(film.locator("h3")).toHaveText(
    "Petrochem & SovOil Joint Temporary Housing Solution",
  );
  const skip = button(page, "Skip travel animation");
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height });
    await expect(skip).toBeInViewport({ ratio: 0.98 });
    await expect(film.locator(".nc-film-caption")).toBeInViewport({ ratio: 0.98 });
    await expect
      .poll(() =>
        film.evaluate((el) => {
          const cap = el.querySelector(".nc-film-caption")!.getBoundingClientRect();
          const screen = el.getBoundingClientRect();
          return (
            cap.top > screen.top + screen.height * 0.53 &&
            cap.bottom <= document.documentElement.clientHeight &&
            el.scrollWidth <= el.clientWidth + 1 &&
            (window.visualViewport?.scale ?? 1) === 1
          );
        }),
      )
      .toBe(true);
  }
  await skip.click();
  await expect(trigger).toBeFocused();
  expect(JSON.parse((await page.locator("main > output").textContent())!)).toHaveLength(1);
  expect(errors).toEqual([]);
});
