import { expect, test, type Page } from "@playwright/test";
import { throughActOne, throughTheNight, at, noFaults } from "./creator";
import { adventureRows } from "./savedCharacter";
import { checkPanel, openSheet } from "./sheetBrowser";

test.describe.configure({ timeout: 120_000 });
const button = (page: Page, name: string | RegExp) =>
  page.getByRole("button", { name, exact: typeof name === "string" });

test("Zero can try the next slot, inspect the odds and pin an estimate without a campaign write", async ({
  page,
}) => {
  const { errors, requests } = await openSheet(page, adventureRows());
  await page.getByRole("tab", { name: "Cyberware" }).click();
  await button(page, /Preview slot 2 · Neural Link/).click();
  const studio = page.locator(".cw-studio");
  await expect(studio.locator("h2")).toHaveText("Chipware Socket");
  await expect(studio.locator(".cw-vitals")).toContainText("24–34");
  await expect(studio.locator(".cw-vitals")).toContainText("3,340");
  await expect(studio.locator(".cw-lit")).toHaveCount(1);
  await checkPanel(page);
  const compare = button(page, /Hold to compare/);
  await compare.focus();
  await page.keyboard.down("Space");
  await expect(studio.locator(".cw-scan-state")).toHaveText("Current");
  await expect(studio.locator(".cw-vitals")).not.toContainText("24–34");
  await page.keyboard.up("Space");
  await button(page, /58% chance/).click();
  const slider = page.getByRole("slider", { name: "Example Humanity loss" });
  await expect(slider).toHaveValue("7");
  await expect(studio.locator(".cw-example")).toContainText("29");
  await slider.press("Home");
  await expect(studio.locator(".cw-example")).toContainText("34");
  await button(page, "Pin for clinic").click();
  const receipt = page.getByRole("dialog");
  await expect(receipt).toContainText("Not paid");
  await expect(receipt).toContainText("24–34");
  await button(page, "Turn over").click();
  await expect(receipt).toContainText("wake up at 29");
  await page.keyboard.press("Escape");
  await button(page, /Preview Kerenzikov/).click();
  await expect(studio).toContainText("Only one speedware");
  await expect(studio).toContainText("Sandevistan");
  await expect(button(page, "Pin for clinic")).toHaveCount(0);
  await page.reload();
  await page.getByRole("tab", { name: "Cyberware" }).click();
  await button(page, /Pinned · Chipware Socket/).click();
  await button(page, "View estimate").click();
  await button(page, "Unpin").click();
  await button(page, "All chrome").click();
  const rows = page.locator(".cw-catalog .cw-line");
  await expect(rows.first().locator("img")).toBeVisible();
  await expect(rows.last().locator("img")).toHaveCount(0);
  await rows.last().scrollIntoViewIfNeeded();
  await expect(rows.last().locator("img")).toBeVisible();
  await page.getByRole("searchbox").fill("virtuality");
  await page.locator(".cw-catalog .cw-line").click();
  await expect(studio).toContainText("300 eb");
  await expect(studio).toContainText("Targeting Scope");
  await expect(studio.locator(".cw-about")).toContainText("Needs a second eye");
  const jump = button(page, "Details");
  if (test.info().project.name === "phone") {
    await expect(jump).toBeVisible();
    await jump.click();
    await expect(studio.locator(".cw-reading")).toBeFocused();
    await expect(studio.locator(".cw-heading")).toBeInViewport();
  } else await expect(jump).toBeHidden();
  const iris = studio.locator(".cw-iris").first();
  await expect(iris).toBeVisible();
  expect(await iris.evaluate((el) => el.getBoundingClientRect().width)).toBeGreaterThan(210);
  await button(page, /See through/).click();
  await page.getByRole("slider").press("End");
  await expect(page.getByRole("slider")).toHaveValue("100");
  await page.keyboard.press("Escape");
  await button(page, "Left · Missing").click();
  await expect(studio.locator(".cw-heading")).toHaveText("Cybereye");
  await expect(studio.locator(".cw-about")).toContainText("1 fitted");
  await expect(studio.locator(".cw-usage")).toContainText("slots provided");
  await button(page, "All chrome").click();
  await page.getByRole("searchbox").fill("Plastic Covering");
  await page.locator(".cw-catalog .cw-line").click();
  const foundations = page.getByRole("group", { name: "Choose a foundation" });
  await expect(foundations.getByRole("button", { name: "Cyberarm" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await foundations.getByRole("button", { name: "Cyberleg" }).click();
  await expect(studio.locator(".cw-plate")).toHaveAttribute("data-region", "legs");
  await button(page, "Pin for clinic").click();
  await expect(page.locator(".cw-estimate")).toContainText("Cyberleg");
  await page.keyboard.press("Escape");
  await button(page, "Installed cyberware").click();
  await expect(button(page, /Preview slot 2 · Neural Link/)).toBeVisible();
  expect(requests).toEqual([]);
  expect(errors).toEqual([]);
});

test("the chair prices both eyes, uses flat Humanity, and previews everything a removal affects", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  // The portrait renderer is covered separately. Keep this walk through the
  // actual creator independent of the availability of a GPU.
  await page.route(/\/images\/people\/(models|figures)\//, (route) => route.abort());
  await page.goto("/test-create");
  await page.locator(".go").waitFor({ timeout: 60000 });
  await throughActOne(page);
  await throughTheNight(page);
  await at(page, "chrome");
  await button(page, /^Eyes/).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.locator("h2.cw-heading")).toHaveText("Virtuality");
  await expect(dialog.locator(".cw-total")).toContainText("400 eb");
  await expect(dialog.locator(".cw-total")).toContainText("−18 Humanity");
  await expect(dialog.getByText("2 × Cybereye", { exact: false }).first()).toBeVisible();
  await noFaults(page, "first chrome");
  await button(page, /Add set · 400 eb/).click();
  await expect(dialog.locator(".cw-fitted")).toContainText("Added to your build");
  await expect(button(page, /Add set/)).toHaveCount(0);
  await button(page, "Your build").click();
  await button(page, "Remove Cybereye").click();
  await expect(page.locator(".cw-build")).toContainText("Virtuality");
  await button(page, "Remove 3 pieces").click();
  await button(page, "Back to preview").click();
  await expect(dialog.locator(".cw-total")).toContainText("300 eb");
  await button(page, "Close cyberware").click();
  await expect(button(page, /^Eyes: 1 in/)).toBeVisible();
  expect(errors).toEqual([]);
});
