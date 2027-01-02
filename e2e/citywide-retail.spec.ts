import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import type shopData from "../src/data/atlas/place-shops.json";
import { button, openLife } from "./fixtures/shoppingBrowser";

const shops = JSON.parse(
  readFileSync(new URL("../src/data/atlas/place-shops.json", import.meta.url), "utf8"),
) as typeof shopData;

test("every named retail counter opens from Life with its own seller and storefront", async ({
  page,
}) => {
  const done = await openLife(page, "place=o3&tour");
  test.setTimeout(480_000);
  const places = new Map<string, (typeof shops.shops)[number][]>();
  for (const shop of shops.shops) {
    if (!places.has(shop.place)) places.set(shop.place, []);
    places.get(shop.place)!.push(shop);
  }

  for (const [place, sellers] of places) {
    await page.evaluate(async (location) => window.localCounter.at!(location), place);
    for (const [index, seller] of sellers.entries()) {
      await button(page, index === 0 ? "Browse the counter" : seller.label).click();
      const counter = page.locator(".swap");
      await expect(counter.getByRole("heading", { name: seller.label, exact: true })).toBeVisible();
      await expect(button(counter, `Talk to ${seller.keeper.name}`)).toBeVisible();
      await expect(counter.locator(".swap-stage > img")).toBeVisible();
      await expect(button(counter, "Orders")).toBeVisible();
      await expect(button(counter, "Sell")).toHaveCount(seller.vendor === "home" ? 0 : 1);
      if (sellers.length > 1) {
        const choices = counter.getByRole("navigation", { name: "Counters at this location" });
        await expect(button(choices, seller.label)).toHaveAttribute("aria-pressed", "true");
        const other = sellers.find((choice) => choice !== seller)!;
        await button(choices, other.label).click();
        await expect(
          counter.getByRole("heading", { name: other.label, exact: true }),
        ).toBeVisible();
        await expect(button(counter, `Talk to ${other.keeper.name}`)).toBeVisible();
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      );
      await button(counter, "Back to Life").click();
    }
  }
  await done();
});
