import { expect, test } from "@playwright/test";
import { brief, browse, button, openLife, state } from "./fixtures/shoppingBrowser";

test("The Swap: cancel a find sale, recover a lost receipt, and see it on the shelf", async ({
  page,
}) => {
  const done = await openLife(page, "place=k3&week=8&sale");
  await browse(page);
  await button(page, "Sell").click();
  const desk = page.locator(".sale-desk");
  const offer = button(desk, /^Sell · .*Hush Wrap/i);
  const before = await brief(page);
  await expect(button(desk, /^Sell · .*Heavy Pistol/i)).toHaveCount(0);
  await offer.click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("goes back on the shelf");
  await button(dialog, "Keep it").click();
  expect(await brief(page)).toEqual(before);

  await offer.click();
  await page.evaluate(() => {
    window.localCounter.fail = "lost";
  });
  await button(dialog, "Confirm sale").click();
  await expect(dialog).toContainText(/Sold · .*Hush Wrap/i);
  const after = await state(page);
  const sold = after.events.filter((event) => event.type === "sold");
  expect(sold).toHaveLength(1);
  expect(sold[0]!.data).toMatchObject({ vendorId: "street@k3", quantity: 1 });
  const data = sold[0]!.data as { itemId: string; paid: number };
  expect(after.inventory.find((row) => row.item_id === data.itemId)?.quantity).toBe(0);
  expect(after.vitals.eurobucks).toBe(before.money + data.paid);
  expect(after.campaign.minute).toBe(before.minute);

  await button(dialog, "Keep shopping").click();
  await button(page, "Orders").click();
  await expect(page.locator(".swap-orders")).toContainText(/Sold .*Hush Wrap/i);
  await button(page, "Browse").click();
  await button(page, "Finds").click();
  await expect(page.locator(".swap-shelf")).toContainText("Previously sold");

  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(page.locator("#life-intent")).toBeVisible({ timeout: 60000 });
  await browse(page);
  await button(page, "Orders").click();
  await expect(page.locator(".swap-orders")).toContainText(/Sold .*Hush Wrap/i);
  expect((await state(page)).events.filter((event) => event.type === "sold")).toHaveLength(1);
  expect((await brief(page)).money).toBe(after.vitals.eurobucks);
  await done();
});

test("Dragon’s Tooth Pawn: equipment warning and offline retry pay only once", async ({ page }) => {
  const done = await openLife(page, "place=e7&sale");
  await browse(page);
  await expect(page.locator('.swap[data-store="pawn"]')).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Dragon’s Tooth Pawn", exact: true }),
  ).toBeVisible();
  await expect(button(page, "Talk to Mr. Leung")).toBeVisible();
  await expect(button(page, "Wind up Rabbit")).toHaveCount(0);
  await button(page, "For home").click();
  const showroom = page.getByRole("region", { name: "Home showroom" });
  await button(showroom, "Rare stock").click();
  await expect(showroom.getByRole("heading", { name: "Leung’s Station Clock" })).toBeVisible();
  await button(page, "Sell").click();
  const desk = page.locator(".sale-desk");
  await expect(desk).toContainText("Across the glass");
  await expect(button(desk, /^Sell · .*Kevlar/i)).toBeVisible();
  await expect(button(desk, /^Sell · .*Basic Ammunition/i)).toHaveCount(0);
  await button(page, "Back to browsing").click();
  await expect(button(showroom, "Rare stock")).toHaveAttribute("aria-pressed", "true");
  await button(page, "Sell").click();
  const before = await brief(page);
  await button(desk, /^Sell · .*Heavy Pistol/i).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("takes it out of your loadout");
  await page.evaluate(() => {
    window.localCounter.fail = "offline";
  });
  await button(dialog, "Confirm sale").click();
  await expect(button(page, "Check and retry same sale")).toBeVisible();
  expect(await brief(page)).toEqual(before);
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(page.locator("#life-intent")).toBeVisible({ timeout: 60000 });
  await browse(page);
  const retry = button(page, "Check and retry same sale");
  await expect(retry).toBeEnabled();
  await retry.click();
  await expect(dialog).toContainText("Sold · Heavy Pistol");
  await expect(dialog).toContainText("Paid out");
  await expect(dialog).toContainText("Cash received");
  const after = await state(page);
  const sales = after.events.filter((event) => event.type === "sold");
  expect(sales).toHaveLength(1);
  expect(sales[0]!.data).toMatchObject({ vendorId: "gun_shop@e7", quantity: 1 });
  expect(after.vitals.eurobucks).toBe(before.money + (sales[0]!.data as { paid: number }).paid);
  expect(after.inventory.find((row) => row.item_id === "heavy_pistol")).toMatchObject({
    equipped: false,
    quantity: 0,
  });
  await button(dialog, "Keep shopping").click();
  await button(page, "Sell").click();
  await page.locator(".sale-history summary").click();
  await expect(page.locator(".sale-history")).toContainText("Sold Heavy Pistol");
  await done();
});
