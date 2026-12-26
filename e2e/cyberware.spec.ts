import { test, expect } from "@playwright/test";

test.use({
  launchOptions: { args: ["--enable-unsafe-swiftshader", "--disable-accelerated-2d-canvas"] },
});
test("fitted chrome follows the chosen side and can be previewed without a save", async ({
  page,
}) => {
  test.setTimeout(120000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  await page.goto(
    "/test-home?model=echo&chrome=cyberarm,superchrome_covering,popup_ranged,cybereye,cyberaudio_suite,light_tattoo,techhair&guns=",
  );
  const dialog = page.getByRole("dialog");
  await button("Inspect equipment").click();
  await expect(dialog.getByText("Installed cyberware")).toBeVisible();
  const arm = dialog.locator("dd").filter({ hasText: "Cyberarm" });
  await expect(arm).toContainText("Left");
  await expect(dialog.locator("dd").filter({ hasText: "Cybereye" })).toContainText("Right");
  await expect(dialog.getByRole("status")).toHaveCount(0, { timeout: 25000 });
  await button("Deploy Popup Ranged Weapon").click();
  await button("Retract").click();
  await expect(button("Deploy Popup Ranged Weapon")).toBeVisible();
  await page.keyboard.press("Escape");
  await button("Appearance").click();
  await button("Details").click();
  await dialog.getByLabel("First cyberarm").selectOption("right");
  await button("Try at home").click();
  await expect(dialog).toHaveCount(0);
  await button("Inspect equipment").click();
  await expect(arm).toContainText("Right");
  await expect(dialog.locator("dd").filter({ hasText: "Popup Ranged Weapon" })).toContainText(
    "Right",
  );
  await expect(dialog.getByRole("status")).toHaveCount(0, { timeout: 25000 });
  expect(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  expect(errors).toEqual([]);
});

test("a player with chrome can switch into a concealed blade and back", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(
    "/test-fight?at=g2&seed=5&fight=Door%20guard:pistol,Lookout:fists&crowd=few&who=solo&model=ember&body=heavy_armorjack&head=kevlar&guns=heavy_pistol&chrome=cyberarm,popup_melee,cyberleg,cybereye,techhair,light_tattoo",
  );
  const weapon = page.locator("button.sk-gun");
  await expect(weapon).toHaveAccessibleName(/^Heavy pistol/i, { timeout: 30000 });
  await weapon.click();
  await expect(weapon).toHaveAccessibleName(/^Knife/i);
  await expect(weapon).toBeEnabled();
  await weapon.click();
  await expect(weapon).toHaveAccessibleName(/^Heavy pistol/i);
  await expect(weapon).toBeEnabled();
  expect(errors).toEqual([]);
});
