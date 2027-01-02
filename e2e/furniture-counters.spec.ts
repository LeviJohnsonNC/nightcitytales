import { expect, test } from "@playwright/test";
import { brief, browse, button, buyFromSearch, openLife, state } from "./fixtures/shoppingBrowser";

const showrooms = [
  ["s1", "Greenbox Unclaimed", "Unclaimed freight"],
  ["w5", "The Playland Boneyard", "After closing"],
  ["h3", "Steve's Shed", "After the last ride"],
  ["b5", "GraffitiX: the Loading Dock", "The loading dock"],
  ["t7", "Nana Meow's Nursery", "Room to grow"],
  ["r2", "Oasis Home Gallery", "A night indoors"],
] as const;

for (const [place, name, collection] of showrooms) {
  test(`${name} opens its own full showroom from Life`, async ({ page }) => {
    const done = await openLife(page, `place=${place}`);
    await button(page, place === "r2" ? name : "Browse the counter").click();
    await expect(page.getByRole("heading", { name, exact: true })).toBeVisible();
    await expect(page.locator('.swap[data-store="furniture"]')).toBeVisible();
    const showroom = page.getByRole("region", { name: "Home showroom" });
    await expect(showroom.getByRole("heading", { name: collection })).toBeVisible();
    await expect(button(page, "For home")).toHaveAttribute("aria-pressed", "true");
    await button(showroom, "Collection").click();
    await expect(showroom.locator("article").first()).toBeVisible();
    await button(page, "Sell").click();
    await expect(page.locator(".sale-desk")).toContainText("Nothing in your bag matches");
    await button(page, "Back to browsing").click();
    await expect(button(showroom, "Collection")).toHaveAttribute("aria-pressed", "true");
    await done();
  });
}

test("a shop exit restores the street and leaves the paid receipt in Orders", async ({ page }) => {
  const done = await openLife(page, "place=h4");
  await browse(page);
  await buyFromSearch(page, "Food Stick");
  const dialog = page.getByRole("dialog");
  await button(dialog, /^Buy · \d+eb$/).click();
  await button(dialog, /Keep shopping/).click();
  const before = await state(page);
  await button(page, "Back to Life").click();
  await expect(page.getByText("You leave Mrs. Suzuki's Bodega.")).toBeVisible();
  await expect(page.locator(".life-hero")).toHaveAttribute("data-item", "false");
  await page.getByText("Before you left", { exact: true }).click();
  await expect(
    page.getByText("The lift opens on a wet street. The evening is yours."),
  ).toBeVisible();
  expect(await state(page)).toEqual(before);
  await browse(page);
  await button(page, "Orders").click();
  await expect(page.locator(".swap-orders")).toContainText(/Bought .*Food Stick/i);
  await done();
});

test("Suzuki’s shelf lists the purchased lamp as already at home after delivery and reload", async ({
  page,
}) => {
  const done = await openLife(page, "place=h4");
  await browse(page);
  await button(page, "Browse the home collection").click();
  const showroom = page.getByRole("region", { name: "Home showroom" });
  const lamp = showroom.locator("article").filter({ hasText: "Suzuki’s Counter Lamp" });
  await expect(lamp).toContainText("In stock");
  await button(lamp, /Review Suzuki’s Counter Lamp/).click();
  const dialog = page.getByRole("dialog");
  const before = await brief(page);
  await button(dialog, /^Buy · \d+eb$/).click();
  await expect(dialog).toContainText("Suzuki’s Counter Lamp");
  await button(dialog, /Keep shopping/).click();
  await button(showroom, "Collection").click();
  await expect(lamp).toContainText("Already at home");
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(page.locator("#life-intent")).toBeVisible({ timeout: 60000 });
  await browse(page);
  await button(page, "For home").click();
  await button(showroom, "Collection").click();
  await expect(lamp).toContainText("Already at home");
  const after = await brief(page);
  expect(after.money).toBe(before.money - 20);
  expect(after.room).toMatchObject({
    room: {
      boxes: expect.arrayContaining([
        expect.objectContaining({
          good: "bodega_counter_lamp",
          origin: {
            vendorId: "street@h4",
            seller: "Mrs. Suzuki's Bodega",
            day: before.day,
            price: 20,
          },
        }),
      ]),
    },
  });
  await done();
});
