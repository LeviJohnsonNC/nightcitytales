import { readFile } from "node:fs/promises";
import AxeBuilder from "@axe-core/playwright";
import { test, expect, type Page } from "@playwright/test";
import { adventureRows, savedCharacter, savedRows } from "./savedCharacter";

test.describe.configure({ timeout: 120_000 });

async function openSheet(page: Page, data = savedRows()) {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (msg) => {
    if (msg.type() === "error" && !msg.text().includes("Failed to load resource"))
      errors.push(msg.text());
  });
  const requests = await savedCharacter(page, data);
  await page.goto("/character/zero");
  await expect(page.getByRole("tab", { name: "Overview" })).toHaveAttribute(
    "aria-selected",
    "true",
    { timeout: 60_000 },
  );
  return { errors, requests };
}

async function checkPanel(page: Page) {
  await expect(page.getByRole("tabpanel")).toHaveCount(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
  const { violations } = await new AxeBuilder({ page })
    .include(".cs")
    .withTags(["wcag2a", "wcag2aa"])
    .analyze();
  expect(violations.map((v) => [v.id, v.nodes.map((n) => [n.target, n.failureSummary])])).toEqual(
    [],
  );
}

test("the filed sheet links each shortcut to its details and keeps the player's pins", async ({
  page,
}) => {
  const { errors, requests } = await openSheet(page);
  const tab = (name: string) => page.getByRole("tab", { name });
  const panel = page.getByRole("tabpanel");
  await expect(page.getByRole("tablist", { name: "Character sheet" }).getByRole("tab")).toHaveCount(
    6,
  );
  await expect(panel).toContainText("370 eb");
  await expect(page.locator(".cs-day")).toContainText(/Day 01.*0 jobs/);
  const firstNight = panel.getByRole("button", { name: /First night in Night City/ });
  await expect(firstNight.locator("img")).toHaveAttribute("src", "/images/sheet/first-key.webp");
  await expect(firstNight).toContainText("Your first month of rent is covered.");
  await firstNight.click();
  const history = page.getByRole("dialog", { name: /History/ });
  await expect(history).toContainText("Overcrowded Suburbs");
  await expect(history.locator("ol")).toHaveCount(0);
  await history.getByRole("button", { name: "Close history" }).click();
  await expect(panel.getByRole("heading", { name: "Humanity 46 / 60" })).toBeVisible();
  await checkPanel(page);
  await page.getByRole("button", { name: "Open Zero portrait full size" }).click();
  await expect(page.getByRole("dialog", { name: "Zero portrait" })).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Appearance" }).click();
  await expect(page.getByRole("dialog", { name: /Zero.*Appearance/ })).toBeVisible();
  await page.keyboard.press("Escape");
  await panel.getByRole("button", { name: /^INT\s*6/i }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await panel.getByRole("button", { name: /^Stealth/ }).click();
  await expect(tab("Skills")).toBeFocused();
  await expect(panel.getByRole("button", { name: /^Stealth/ })).toHaveAttribute(
    "aria-expanded",
    "true",
  );
  const search = page.getByRole("searchbox");
  await search.fill("handgun");
  await expect(panel.getByRole("button", { name: /^Handgun/ })).toContainText("8");
  await panel.getByRole("button", { name: "Pin Handgun" }).click();
  await search.clear();
  await page.getByRole("combobox", { name: "Sort skills" }).selectOption("Base");
  await checkPanel(page);
  await tab("Overview").click();
  await expect(panel.getByRole("button", { name: /^Handgun/ })).toBeVisible();
  await panel.getByRole("button", { name: /Light Armorjack/ }).click();
  await expect(tab("Gear")).toHaveAttribute("aria-selected", "true");
  await expect(panel.getByText("Stopping power")).toBeInViewport();
  await panel.getByRole("button", { name: /Very Heavy Pistol/ }).click();
  await expect(panel.getByText("4d6")).toBeVisible();
  await checkPanel(page);
  await tab("Lifepath").click();
  await expect(panel.getByText(/pink hair/)).toBeVisible();
  await checkPanel(page);
  await tab("Lifepath").press("ArrowRight");
  await expect(tab("Rap sheet")).toHaveAttribute("aria-selected", "true");
  const card = page.getByTestId("rapsheet-preview");
  await expect(card).toHaveJSProperty("naturalHeight", 1350);
  await page.getByRole("button", { name: /Story/ }).click();
  await expect(card).toHaveJSProperty("naturalHeight", 1920);
  await checkPanel(page);
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Save image" }).click();
  expect((await download).suggestedFilename()).toMatch(/\.png$/);
  await page.reload();
  await expect(panel.getByRole("button", { name: /^Handgun/ })).toBeVisible({ timeout: 45_000 });
  await page.getByRole("button", { name: "More actions for Zero" }).click();
  for (const name of ["Duplicate", "Make them over", "Print"])
    await expect(page.getByRole("menuitem", { name })).toBeVisible();
  const json = page.waitForEvent("download");
  await page.getByRole("menuitem", { name: "Export JSON" }).click();
  const file = await json;
  expect(file.suggestedFilename()).toBe("zero.json");
  expect(JSON.parse(await readFile(await file.path(), "utf8"))).toMatchObject({
    build: { name: "Zero" },
    sheet: { empCurrent: 4, finance: { eurobucks: 370 } },
  });
  await page.emulateMedia({ media: "print" });
  await expect(page.getByRole("tablist")).toHaveCount(0);
  await expect(page.locator(".cs-print")).toContainText("Sandevistan");
  expect(errors).toEqual([]);
  expect(requests).toEqual([]);
});

test("the anatomy scan opens on demand, rotates, focuses the installed option and returns to its foundation", async ({
  page,
  isMobile,
}) => {
  let scans = 0;
  page.on("request", (r) => {
    if (r.url().endsWith("/models/scan.bin")) scans++;
  });
  await page.emulateMedia({ reducedMotion: "reduce" });
  const { errors, requests } = await openSheet(page);
  expect(scans).toBe(0);
  await page.getByRole("tab", { name: "Cyberware" }).click();
  const scan = page.getByRole("region", { name: "Anatomical scan" });
  await expect(scan.locator("canvas")).toBeVisible();
  await expect(scan.getByRole("status")).toHaveCount(0);
  expect(scans).toBe(1);
  await expect(page.getByRole("heading", { name: "Neural Link" })).toBeVisible();
  await expect(scan.locator(".cs-sweep")).toHaveCSS("animation-name", "none");
  await checkPanel(page);
  const speed = scan.getByRole("button", { name: "Sandevistan", exact: true });
  const pin = scan.getByRole("button", { name: "Locate Sandevistan" });
  const x = () => pin.evaluate((el) => el.getBoundingClientRect().x);
  const start = await x();
  await scan.getByRole("button", { name: "Rotate left" }).click();
  await expect.poll(x).not.toBe(start);
  if (!isMobile) {
    const rect = (await scan.locator("canvas").boundingBox())!;
    const left = rect.x + rect.width * 0.24;
    const y = rect.y + rect.height * 0.56;
    const before = await x();
    await page.mouse.move(left, y);
    await page.mouse.down();
    await page.mouse.move(left + rect.width / 6, y, { steps: 5 });
    await page.mouse.up();
    await expect.poll(x).not.toBe(before);
  }
  await scan.getByRole("button", { name: "Reset scan" }).click();
  if (isMobile) await speed.tap();
  else await page.getByRole("button", { name: /Slot 1 · Sandevistan/ }).click();
  await expect(page.getByRole("heading", { name: "Sandevistan" })).toBeVisible();
  await expect(speed).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".cs-implant .cs-inspect-art img")).toHaveCount(1);
  await expect(scan.getByRole("button", { name: "Skinwatch", exact: true })).toHaveCount(0);
  await page.getByText("Tabletop rules").click();
  await expect(page.locator(".cs-implant details")).toContainText("Initiative");
  await scan.getByRole("button", { name: "Zoom in" }).click();
  await scan.getByRole("button", { name: "Zoom out" }).click();
  await scan.getByRole("button", { name: "Expand scan" }).click();
  await expect(scan.getByRole("button", { name: "Collapse scan" })).toBeInViewport({ ratio: 0.95 });
  await page.keyboard.press("Escape");
  await expect(scan.getByRole("button", { name: "Expand scan" })).toBeVisible();
  await page.getByRole("button", { name: /Neural Link.*slots/i }).click();
  await expect(page.getByRole("heading", { name: "Neural Link" })).toBeVisible();
  await scan.getByRole("button", { name: "Reset scan" }).click();
  await scan.getByRole("button", { name: "Locate Skinwatch" }).click();
  await expect(page.getByRole("heading", { name: "Skinwatch" })).toBeVisible();
  await scan.getByRole("button", { name: /Installed cyberware/ }).click();
  await expect(page.getByRole("menuitem")).toHaveCount(4);
  await page.getByRole("menuitem", { name: "Techhair" }).click();
  await expect(page.getByRole("heading", { name: "Techhair" })).toBeVisible();
  await checkPanel(page);
  expect(errors).toEqual([]);
  expect(requests).toEqual([]);
});

test("a sparse file keeps its role art and actions when the scan or campaign is offline", async ({
  page,
}) => {
  const rows = savedRows();
  Object.assign(rows.characters[0]!, {
    portrait_path: null,
    name: "Leonardo de los Santos X",
    handle: "Twenty-Seven",
  });
  rows.character_cyberware = [];
  rows.character_gear = [];
  rows.character_skills = [];
  Object.assign(rows.character_stats[0]!, { humanity_current: 60, emp: 6 });
  await page.route("**/models/scan.bin", (route) => route.fulfill({ status: 503 }), { times: 1 });
  const { errors, requests } = await openSheet(page, rows);
  const active = page.getByRole("tabpanel");
  await expect(page.locator(".cs-photo img")).toBeVisible();
  await expect(page.getByText("No weapon or worn armor on file.")).toBeVisible();
  await checkPanel(page);
  await page.getByRole("button", { name: /Choose skills to pin/ }).click();
  await expect(page.getByText("No skills recorded yet.")).toBeVisible();
  await page.getByRole("tab", { name: "Gear" }).click();
  await expect(active.getByText("No gear on file.")).toBeVisible();
  await page.getByRole("tab", { name: "Cyberware" }).click();
  await expect(active.getByText("No cyberware installed.")).toBeVisible();
  await page.getByRole("button", { name: "Retry scan" }).click();
  await expect(page.locator(".cs-canvas canvas")).toBeVisible();
  await expect(page.locator(".cs-pin")).toHaveCount(0);
  await page.route("**/rest/v1/campaigns?*", (route) => {
    requests.push("GET /rest/v1/campaigns");
    return route.fulfill({ status: 400, json: { message: "Offline" } });
  });
  await page.getByRole("button", { name: "Start Adventure" }).click();
  await expect(page.locator(".cs").getByRole("alert")).toContainText("Offline");
  expect(requests).toEqual(["GET /rest/v1/campaigns"]);
  expect(errors).toEqual([]);
});

test("adventure receipts, current injuries and the first key stay separate from the saved character", async ({
  page,
}) => {
  const { errors, requests } = await openSheet(page, adventureRows());
  const tab = (name: string) => page.getByRole("tab", { name });
  const panel = page.getByRole("tabpanel");
  await expect(page.locator(".cs-day")).toContainText(/Day 63.*20 jobs/);
  await expect(page.getByRole("button", { name: "Continue", exact: true })).toBeVisible();
  await expect(panel.getByRole("heading", { name: "Hit points 24 / 40" })).toBeVisible();
  await expect(panel.getByRole("heading", { name: "Humanity 36 / 60" })).toBeVisible();
  await expect(panel.getByRole("button", { name: /^luck/i })).toContainText("5 / 7");
  await expect(panel.getByRole("button", { name: /Very Heavy Pistol/ })).toContainText("3/8");
  await expect(panel.getByRole("button", { name: /Light Armorjack/ })).toContainText("body 7 SP");
  await expect(panel.getByRole("button", { name: /Stealth/ })).toContainText("15");
  await expect(panel).toContainText("3,840 eb");
  await expect(panel).toContainText("Dock 14 Studio Apartments");
  await expect(panel).toContainText("Rep 5");
  await expect(panel).toContainText("IP 40");
  const key = panel.getByRole("button", { name: /The jacket held/ });
  await expect(key).toContainText("−16 HP");
  await expect(key).toContainText("−4 SP");
  await expect(key).toContainText("+1,500 eb");
  await expect(key.locator("img")).toHaveAttribute("src", "/images/sheet/after-a-fight.webp");
  // A positioned illustration previously covered every word even though
  // the accessibility tree still contained the headline.
  expect(
    await key.evaluate((button) => {
      const art = button.querySelector("img")!.getBoundingClientRect();
      const title = button.querySelector("strong")!.getBoundingClientRect();
      return art.right <= title.left && art.width > 0 && title.width > 0;
    }),
  ).toBe(true);
  await checkPanel(page);
  await key.click();
  const dialog = page.getByRole("dialog", { name: /History/ });
  await expect(dialog.getByAltText(/204 keyring/)).toBeVisible();
  await expect(dialog.getByRole("heading", { name: "The last ferry" })).toBeVisible();
  await expect(dialog.locator("ol > li")).toHaveCount(20);
  await dialog.locator("summary").click();
  await expect(dialog).toContainText("Targeting Scope installed");
  await expect(dialog).toContainText("Interface Rank 4 → 10");
  await expect(dialog).toContainText("Stealth 6 → 8");
  await expect(dialog).toContainText("Dock 14 Studio Apartments");
  await expect(dialog).not.toContainText("Light Armorjack, gone");
  await page.keyboard.press("Escape");
  await expect(key).toBeFocused();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await panel.getByRole("button", { name: /Ruined arm/ }).click();
  await expect(panel.getByRole("heading", { name: "Ruined arm" })).toBeVisible();
  await expect(panel).toContainText("500 eb");
  await expect(panel.locator(".cs-marker[data-injury=true]")).toHaveCount(1);
  await panel.getByRole("button", { name: "Injury and cyberware, 7 items" }).click();
  await page.getByRole("menuitem", { name: /Targeting Scope/ }).click();
  await expect(panel.getByRole("heading", { name: "Targeting Scope" })).toBeVisible();
  await expect(panel).toContainText("Day 58");
  await tab("Gear").click();
  await expect(panel.getByText(/Flashbang/)).toHaveCount(0);
  await expect(panel.getByText("×9")).toBeVisible();
  await tab("Lifepath").click();
  await expect(panel.getByText("Studio Apartment", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "View saved character" }).click();
  await expect(panel).toContainText("370 eb");
  await expect(panel.getByRole("heading", { name: "Humanity 46 / 60" })).toBeVisible();
  await expect(panel).toContainText("First night in Night City");
  await expect(panel).not.toContainText("Ruined arm");
  await page.getByRole("button", { name: "View current adventure" }).click();
  await expect(key).toBeVisible();
  await page.emulateMedia({ media: "print" });
  await expect(page.locator(".cs-print")).toContainText("Ruined arm");
  await expect(page.locator(".cs-print")).toContainText("Targeting Scope");
  expect(errors).toEqual([]);
  expect(requests).toEqual([]);
});

test("In person compares the starting kit and current injury on the 3D figure", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const { errors, requests } = await openSheet(page, adventureRows());
  const open = page.getByRole("button", { name: "In person" });
  await open.click();
  const figure = page.getByRole("dialog", { name: /In person/ });
  await expect(figure.locator("canvas")).toBeVisible();
  // The first WebGL draw can block a software renderer. Wait for the loader
  // within the test's budget, then check it wasn't replaced by an error.
  await figure.getByText("Loading figure…").waitFor({ state: "hidden" });
  await expect(figure.locator(".pc-stage [role=status]")).toHaveCount(0);
  await expect(figure.getByRole("button", { name: "Play animation" })).toBeVisible();
  await expect(figure).toContainText("6 installed");
  await expect(figure).toContainText("Ruined arm");
  const original = figure.getByRole("button", { name: "Starting kit" });
  const today = figure.getByRole("button", { name: "Day 63" });
  await original.click();
  await expect(original).toHaveAttribute("aria-pressed", "true");
  await expect(figure).toContainText("4 installed");
  await expect(figure).not.toContainText("Ruined arm");
  await today.click();
  await expect(today).toHaveAttribute("aria-pressed", "true");
  await expect(figure).toContainText("24 / 40 HP");
  await expect(figure).toContainText("Ruined arm");
  await page.keyboard.press("Escape");
  await expect(open).toBeFocused();
  expect(errors).toEqual([]);
  expect(requests).toEqual([]);
});

test("Life opens the sheet over an existing scene and returns focus without writing a turn", async ({
  page,
  isMobile,
}) => {
  const rows = adventureRows();
  const flags = [
    ...rows.campaign_flags,
    { flag: "opening_choice", value: "take_work" },
    { flag: "cast_seed", value: 42 },
    { flag: "world_tick_day", value: 63 },
    { flag: "oracle_wire", value: { day: 63, key: "nothing", chased: false } },
  ];
  Object.assign(rows.campaigns[0]!, {
    location_key: "g2",
    current_mission_id: null,
    campaign_flags: flags,
    encounters: [],
    mission_progress: [],
  });
  const scene = {
    id: "night-63",
    type: "life_narration",
    seq: 210,
    summary: "The street is quiet.",
    data: {},
  };
  const data = {
    ...rows,
    campaign_flags: flags,
    campaign_events: [scene, ...rows.campaign_events],
    campaign_scene_items: [],
    campaign_places: [],
    campaign_situations: [],
    campaign_clocks: [],
    campaign_truths: [],
  };
  const requests = await savedCharacter(page, data);
  // Life can seed the next job and current situations when a scene loads.
  // Once the player opens their status, only reads may go through.
  const setup = "**/rest/v1/{campaign_flags,campaign_situations}?*";
  await page.route(setup, (route) =>
    route.request().method() === "POST"
      ? route.fulfill({ json: route.request().postDataJSON() })
      : route.fallback(),
  );
  await page.route("**/rest/v1/rpc/life_income_day", (route) => route.fulfill({ json: [] }));
  await page.goto("/play/campaign-1");
  const status = page.getByRole("button", { name: "Zero — open full status" });
  await expect(status).toBeVisible({ timeout: 60_000 });
  await page.unroute(setup);
  await status.click();
  const open = page.getByRole("button", { name: "Character", exact: true });
  await open.click();
  const sheet = page.getByRole("dialog", { name: /Zero.*Character sheet/ });
  await expect(sheet.getByRole("heading", { name: "Hit points 24 / 40" })).toBeVisible();
  await expect(sheet.getByRole("button", { name: /The jacket held/ })).toContainText("Job 20");
  await sheet.getByRole("tab", { name: "Skills" }).click();
  if (isMobile) {
    await sheet.getByText("First Aid", { exact: true }).scrollIntoViewIfNeeded();
    await expect(sheet.getByRole("button", { name: "Close character sheet" })).toBeInViewport();
  }
  await sheet
    .getByRole("button", { name: isMobile ? "Close character sheet" : "Return to game" })
    .click();
  await expect(sheet).toBeHidden();
  await expect(open).toBeFocused();
  await expect(page).toHaveURL(/\/play\/campaign-1$/);
  expect(requests).toEqual([]);
});

test("the same sheet in Aftermath closes one layer at a time without leaving the game", async ({
  page,
}) => {
  const rows = adventureRows();
  Object.assign(rows.campaigns[0]!, {
    phase: "aftermath",
    current_mission_id: null,
    campaign_flags: [],
    encounters: [],
    mission_progress: [],
  });
  const requests = await savedCharacter(page, {
    ...rows,
    ...{ campaign_places: [], campaign_situations: [], campaign_clocks: [] },
  });
  await page.goto("/play/campaign-1");
  const open = page.getByRole("button", { name: "Character sheet", exact: true });
  await expect(open).toBeVisible({ timeout: 60_000 });
  await open.click();
  const sheet = page.getByRole("dialog", { name: /Zero.*Character sheet/ });
  await expect(sheet.getByRole("heading", { name: "Hit points 24 / 40" })).toBeVisible();
  const memory = sheet.getByRole("button", { name: /The jacket held/ });
  await memory.click();
  const history = page.getByRole("dialog", { name: /History/ });
  await expect(history).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(history).toBeHidden();
  await expect(memory).toBeFocused();
  await sheet.getByRole("button", { name: /Ruined arm/ }).click();
  await sheet.getByRole("button", { name: "Expand scan" }).click();
  await expect(sheet.getByRole("button", { name: "Collapse scan" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(sheet.getByRole("button", { name: "Expand scan" })).toBeVisible();
  await sheet.getByRole("tab", { name: "Skills" }).click();
  await expect(sheet.getByText("40 IP", { exact: true })).toBeVisible();
  await expect(sheet.getByRole("button", { name: /Spend IP/ })).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(sheet).toBeHidden();
  await expect(open).toBeFocused();
  await expect(page).toHaveURL(/\/play\/campaign-1$/);
  expect(requests).toEqual([]);
});

test("a failed lookup can be retried, then a quiet job shows its actual pay and the intact jacket", async ({
  page,
}) => {
  const rows = adventureRows();
  rows.campaign_events = rows.campaign_events.filter((e) => e.id !== "job-0");
  rows.campaign_flags = [
    { flag: "campaign_tally", value: { jobsFinished: 19, jobsTaken: 19, bodies: 1 } },
  ];
  for (const item of rows.campaign_inventory) if (item.slot === "body") item.current_sp = 11;
  const requests = await savedCharacter(page, rows);
  await page.route(
    "**/rest/v1/campaigns?*",
    (route) => route.fulfill({ status: 400, json: { message: "Unavailable" } }),
    { times: 1 },
  );
  await page.goto("/character/zero");
  await expect(page.getByRole("alert").filter({ hasText: "Adventure unavailable" })).toBeVisible({
    timeout: 60_000,
  });
  await expect(page.getByRole("tabpanel")).toContainText("370 eb");
  await page.getByRole("button", { name: "Retry", exact: true }).click();
  const key = page.getByRole("button", { name: /A clean job/ });
  await expect(key).toContainText("Job 19");
  await expect(key).toContainText("+500 eb");
  await expect(key).not.toContainText("1,000");
  await expect(key.locator("img")).toHaveAttribute("src", "/images/sheet/job-file.webp");
  await expect(
    page.getByRole("button", { name: /Light Armorjack/ }).locator("img"),
  ).not.toHaveAttribute("src", /worn-armorjack/);
  await expect(page.getByRole("tabpanel")).not.toContainText("Ruined arm");
  await expect(page.getByRole("tabpanel")).toContainText("3,840 eb");
  expect(requests).toEqual([]);
});
