import { test, expect } from "@playwright/test";

const kit =
  "model=ember&body=heavy_armorjack&head=light_armorjack&sp=5&guns=assault_rifle,heavy_pistol,heavy_melee&carry=medtech_bag";

test("the apartment inspector separates worn armor, its condition and the weapons stored on the player", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/test-home?" + kit);
  await page.getByRole("button", { name: "Inspect equipment" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toHaveAccessibleName(/Ember.*Equipment/);
  await expect(dialog.getByText(/Heavy Armorjack/)).toBeVisible();
  await expect(dialog.getByText("5 / 13 SP", { exact: true })).toBeVisible();
  await expect(dialog.getByText("11 / 11 SP", { exact: true })).toBeVisible();
  await expect(dialog.getByText("Medtech bag")).toBeVisible();
  await expect(dialog.getByText("Holster")).toBeVisible();
  await expect(dialog.getByText("Back sling")).toBeVisible();
  await expect(dialog.locator("canvas")).toBeVisible();
  await expect(dialog.getByRole("status")).toHaveCount(0, { timeout: 20000 });
  for (const name of ["Flip", "Neon", "Close-up", "Rotate right"])
    await dialog.getByRole("button", { name, exact: true }).click();
  expect(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("a rifle to pistol to blade swap can play back and return to the rifle", async ({ page }) => {
  const errors: string[] = [];
  const models: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("response", (r) => {
    if (r.ok() && /\/images\/people\/(?:models|figures)\//.test(r.url()))
      models.push(r.url().split("/").at(-1)!);
  });
  await page.goto(
    "/test-fight?at=g2&seed=5&fight=Door%20guard:pistol,Lookout:fists&crowd=few&who=solo&" + kit,
  );
  const weapon = page.locator("button.sk-gun");
  await expect(weapon).toHaveAccessibleName(/^Assault rifle/i, { timeout: 30000 });
  for (const name of [/^Heavy pistol/i, /^Sword/i, /^Assault rifle/i]) {
    await weapon.click();
    await expect(weapon).toHaveAccessibleName(name);
    await expect(weapon).toBeEnabled();
  }
  expect(models).toEqual(
    expect.arrayContaining([
      "board.bin?rig=3",
      "detail.bin?rig=3",
      "kaia.webp",
      "field.webp",
      "aegis.webp",
      "ballistic.webp",
      "held-scabbard.fig",
      "held-sword.fig",
      "held-rifle.fig",
      "held-heavyPistol.fig",
    ]),
  );
  // Only the rebaked bodies and shoes need new cache keys. Keep the
  // existing fitted faces, hair, weapons and garments on their own revision.
  for (const file of models.filter((name) => /\.bin\b/.test(name) && !name.startsWith("thing-"))) {
    const rebaked = /^(?:board|detail|footwear)\.bin\b/.test(file);
    expect(file).toMatch(rebaked ? /\.bin\?rig=3$/ : /\.bin\?rig=2$/);
  }
  expect(models.filter((name) => /^(body|head)-.+\.fig$/.test(name))).toEqual([]);
  expect(errors).toEqual([]);
});
