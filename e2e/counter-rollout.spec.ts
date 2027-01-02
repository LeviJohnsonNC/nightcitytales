import { expect, test } from "@playwright/test";
import { brief, browse, button, buyFromSearch, openLife } from "./fixtures/shoppingBrowser";

test("Suzuki’s bodega opens from Life and records a staple purchase", async ({ page }) => {
  const done = await openLife(page, "place=h4");
  const entry = button(page, "Browse the counter");
  await expect(entry).toContainText("Mrs. Suzuki's Bodega");
  await browse(page);
  await expect(page.locator('.swap[data-store="bodega"]')).toBeVisible();
  await expect(button(page, "Talk to Mrs. Suzuki")).toBeVisible();
  const before = await brief(page);
  await buyFromSearch(page, "Basic Ammunition");
  const dialog = page.getByRole("dialog");
  await expect(
    dialog.getByRole("heading", { name: "Basic Ammunition", exact: true }),
  ).toBeVisible();
  await button(dialog, /^Buy · \d+eb$/).click();
  await expect(dialog).toContainText("Basic Ammunition");
  await expect(button(dialog, /Keep shopping/)).toBeVisible();
  const after = await brief(page);
  expect(after.money).toBeLessThan(before.money);
  expect(after.purchases).toHaveLength(before.purchases.length + 1);
  expect(after.items.some((item) => item.item_id === "basic_ammo" && item.quantity > 0)).toBe(true);
  await done();
});

test("Gentry & Blake previews armor and equips it only when the buyer chooses", async ({
  page,
}) => {
  const done = await openLife(page, "place=g15&armor&wallet=1800");
  await browse(page);
  await expect(page.locator('.swap[data-store="armor"]')).toBeVisible();
  await expect(button(page, "Armor")).toBeVisible();
  await expect(button(page, "Talk to Mr. Blake")).toBeVisible();
  await buyFromSearch(page, "Heavy Armorjack");
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("13 SP");
  const wear = dialog.getByRole("checkbox", { name: /Wear now and pack Leathers/i });
  await expect(wear).not.toBeChecked();
  const before = await brief(page);
  await wear.check();
  await button(dialog, /^Buy · \d+eb$/).click();
  await expect(button(dialog, /Keep shopping/)).toBeVisible();
  const after = await brief(page);
  expect(after.purchases).toHaveLength(before.purchases.length + 1);
  expect(after.items.find((item) => item.item_id === "heavy_armorjack")?.equipped).toBe(true);
  expect(after.items.find((item) => item.item_id === "leathers")?.equipped).toBe(false);
  await done();
});

test("the counter shows a whole short reply and expands a long one", async ({ page }) => {
  await page.goto("/shop-review?shop=h4", { waitUntil: "domcontentloaded" });
  await button(page, "Talk to Mrs. Suzuki").click();
  const input = page.getByRole("textbox", { name: /say something/i });
  await input.fill("What do you have for a short trip?");
  await button(page, "Say").click();
  await expect(page.locator(".swap-say")).toContainText("What do you have for a short trip?");
  await expect(button(page, "Read full reply")).toHaveCount(0);
  const long = "I need a kit for the evening. ".repeat(16) + "See you on the way back.";
  await input.fill(long);
  await button(page, "Say").click();
  const expand = button(page, "Read full reply");
  await expect(expand).toBeVisible();
  await expect(page.locator(".swap-say")).not.toContainText("See you on the way back.");
  await expand.click();
  await expect(page.locator(".swap-say")).toContainText("See you on the way back.");
  await button(page, "Collapse reply").click();
  await expect(expand).toHaveAttribute("aria-expanded", "false");
});
