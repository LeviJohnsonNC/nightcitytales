import { expect, test } from "@playwright/test";

test("compare pickup approaches on the warehouse board", async ({ page }) => {
  test.setTimeout(150_000);
  await page.goto("/scene-review?job=manifest&seed=1", { waitUntil: "domcontentloaded" });
  const contrast = page.getByRole("button", { name: /Screened pickup.*8 sq · later Move/ });
  const closest = page.getByRole("button", { name: /Closest pickup.*6 sq · this Move/ });
  const preview = page.locator(".combat-callout-act");
  await closest.click({ timeout: 90_000 });
  await expect(preview).toContainText("In sight of Depot guard");
  await expect(preview).toContainText("take manifest for 1 Action");
  await contrast.click();
  // Both approaches pass the exposed rack square at MOVE 6. Only the final pickup is screened.
  await expect(preview).toContainText("In sight of Depot guard");
  await expect(preview).toContainText("take manifest for 1 Action");
  await page.getByLabel("Variation").selectOption("3");
  await expect(
    page
      .getByRole("region", { name: "Warehouse objective" })
      .getByRole("button", { name: /Manifest rack.*11 sq · later Move/ }),
  ).toBeVisible();
  await expect(contrast).toHaveCount(0);
  await expect(page).toHaveURL(/seed=3/);
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(page.getByRole("combobox", { name: "Place", exact: true })).toHaveValue("manifest");
  await expect(page.getByRole("combobox", { name: "Variation", exact: true })).toHaveValue("3");
});
