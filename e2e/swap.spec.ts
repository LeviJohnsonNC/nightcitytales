import { expect, test } from "@playwright/test";
import { brief, browse, button, openLife } from "./fixtures/shoppingBrowser";

test("The Swap · the name and claim number follow Rabbit home across a reload", async ({
  page,
}) => {
  const done = await openLife(page, "place=k3&week=8&regular&wallet=50");
  await browse(page);
  const before = await brief(page);
  const key = button(page, "Wind up Rabbit");
  await key.click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText(/crawler bolts straight into his mug/);
  await page.keyboard.press("Escape");
  await expect(key).toBeFocused();
  expect(await brief(page)).toEqual(before);
  await button(page, /Review purchase/i).click();
  await dialog.getByRole("radio", { name: /Hold for me/ }).check();
  await expect(dialog).toContainText("40 eb");
  await expect(dialog).toContainText("Day 16");
  await expect(dialog).toContainText("No time spent");
  await button(dialog, "Pay deposit · 10eb").click();
  await expect(dialog).toBeHidden();
  const ticket = page.locator(".swap-collection .swap-paper");
  await expect(ticket).toBeVisible();
  const billed = await brief(page);
  expect(billed.money).toBe(40);
  expect(billed.minute).toBe(before.minute);
  expect(billed.holds).toHaveLength(1);
  expect(billed.items).toEqual(before.items);
  const name = await ticket.locator(".swap-name strong").innerText();
  expect(name.length).toBeGreaterThan(0);
  const ink = page.locator(".swap-ink text");
  const tag = await ink.allTextContents();
  expect(tag[0]).toBe(name.toUpperCase());
  expect(tag[1]).toMatch(/^\d{3}$/);
  await expect(ticket).toContainText("No. " + tag[1]);
  await button(page, "Cancel hold").click();
  await expect(page.locator(".swap-cancel")).toContainText("10 eb");
  await button(page, "Keep hold").click();
  await button(page, "Keep browsing").click();
  await button(page, /^Saved/).click();
  await page.locator(".swap-open").filter({ hasText: "Rabbit" }).click();
  await expect(ticket).toBeVisible();
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(page.locator("#life-intent")).toBeVisible({ timeout: 60000 });
  await button(page, "Browse the counter").click();
  await expect(ticket).toContainText(name);
  await expect(ink).toHaveText(tag);
  await page.evaluate(() => {
    window.localCounter.fail = "lost";
  });
  await button(page, /Pay 40 eb & collect/i).click();
  await expect(ticket).toBeHidden();
  const collected = await brief(page);
  expect(collected.money).toBe(0);
  expect(collected.purchases).toHaveLength(1);
  expect(collected.items.filter((i) => i.item_id === "rabbit")).toHaveLength(1);
  expect(collected.minute).toBeGreaterThan(before.minute);
  await done();
});

test("The Swap · bookmarks cost nothing and a compatible refill charges once", async ({ page }) => {
  const done = await openLife(page, "place=k3&week=8&refill&wallet=100");
  await browse(page);
  const before = await brief(page);
  await button(page, "Save Rabbit").click();
  await button(page, "Saved").click();
  await expect(page.locator(".swap-open")).toContainText("Rabbit");
  await button(page, "Leave the shop").click();
  await browse(page);
  await expect(button(page, "Save Rabbit")).toHaveAttribute("aria-pressed", "true");
  expect(await brief(page)).toEqual(before);
  await button(page, /^Refill.*20 rounds/).click();
  const modal = page.getByRole("dialog");
  await expect(modal).toContainText("Heavy Pistol");
  await button(modal, "One fewer").click();
  await expect(button(modal, "Confirm refill · 10eb")).toBeEnabled();
  await button(modal, "One more").click();
  await button(modal, "Confirm refill · 20eb").click();
  await expect(modal).toBeHidden();
  const after = await brief(page);
  expect(after.money).toBe(80);
  expect(after.purchases).toHaveLength(before.purchases.length + 1);
  expect(after.items.find((i) => i.item_id === "basic_ammo")?.quantity).toBe(20);
  await done();
});

test("The Swap · on a quiet week a stranger can browse, but cannot reserve or enter the back room", async ({
  page,
}) => {
  await page.goto("/shop-review?shop=k3&day=16&known=0", { waitUntil: "domcontentloaded" });
  await expect(page.locator(".swap-stage")).toBeVisible({ timeout: 45000 });
  await expect(page.locator(".swap-stage>img")).toHaveAttribute("src", "/images/swap/marrow.webp");
  await expect(button(page, "Wind up Rabbit")).toHaveCount(0);
  await page.keyboard.press("/");
  await expect(page.getByRole("searchbox")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("searchbox")).toBeHidden();
  await button(page, /Haggle for/).click();
  await expect(page.getByRole("dialog")).toContainText("Talk Marrow down");
  await page.keyboard.press("Escape");
  await button(page, "Sell").click();
  await button(page, /^Sell ·/)
    .first()
    .click();
  await expect(button(page, "Confirm sale")).toBeVisible();
  await button(page, "Keep it").click();
  await expect(button(page, "Confirm sale")).toBeHidden();
  await button(page, "Buy").click();
  await button(page, "Back room").click();
  await expect(page.locator(".swap-shelf")).toContainText("opens to regulars");
  await button(page, "Ammo").click();
  await page.locator(".swap-open").first().click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(page.getByRole("radio", { name: /Hold for me/ })).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(page.locator(".swap-open").first()).toBeFocused();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
