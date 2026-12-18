import { test, expect } from "@playwright/test";

// Rehearse the actual control labels and callback boundary. This route
// substitutes an echo for the ordinary Life turn, never a live campaign.
test("the shelf lookup is free and Say sends a separate ordinary turn", async ({ page }) => {
  const writes: string[] = [];
  await page.route("**/*", (route) => {
    if (route.request().method() === "POST") {
      writes.push(new URL(route.request().url()).pathname);
      return route.abort();
    }
    return route.fallback();
  });
  await page.goto("/shop-review?shop=c2", { waitUntil: "domcontentloaded" });
  await expect(page.getByText("Marisol Vega", { exact: true }).first()).toBeVisible({
    timeout: 30000,
  });
  await page.getByText("Check stock · Free", { exact: true }).click();
  await page.getByLabel("Item or category").fill("Basic Ammunition");
  await expect(page.getByText(/On this shelf · Basic Ammunition/)).toBeVisible();
  const input = page.getByLabel("Say something across the counter");
  const send = page.getByRole("button", { name: "Say", exact: true });
  await expect(send).toBeDisabled();
  for (const words of ["Hi Marisol.", "I'm staying here."]) {
    await input.fill(words);
    await expect(
      page.getByText("You said: " + words + " (review only: nothing was saved)", { exact: true }),
    ).toHaveCount(0);
    await send.click();
    await expect(
      page.getByText("You said: " + words + " (review only: nothing was saved)", { exact: true }),
    ).toBeVisible();
    await expect(input).toHaveValue("");
  }
  expect(writes).toEqual([]);
});
