import { readFile } from "node:fs/promises";
import AxeBuilder from "@axe-core/playwright";
import { test, expect, type Page } from "@playwright/test";
import { savedCharacter, savedRows } from "./savedCharacter";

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
  await page.getByRole("button", { name: "Start Adventure" }).click();
  await expect(page.locator(".cs").getByRole("alert")).toContainText("Offline");
  expect(requests).toEqual(["GET /rest/v1/campaigns"]);
  expect(errors).toEqual([]);
});
