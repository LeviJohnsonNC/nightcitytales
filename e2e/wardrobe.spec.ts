import { test, expect } from "@playwright/test";

test("the apartment mirror previews movement and keeps only the outfit the player chooses", async ({
  page,
  isMobile,
}) => {
  test.setTimeout(120_000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const dialog = page.getByRole("dialog");
  const open = async () => {
    await button("Wardrobe").click({ timeout: 30_000 });
    await expect(dialog).toHaveAccessibleName(/Ember.*Wardrobe/);
    await expect(dialog.locator("canvas")).toBeVisible();
    await expect(dialog.getByRole("status")).toHaveCount(0, { timeout: 20_000 });
    await expect(button("Play animation")).toBeVisible();
    expect(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
    await expect(button("Wear this")).toBeInViewport();
  };
  await page.goto(
    "/test-home?model=ember&who=netrunner&body=heavy_armorjack&sp=4&guns=heavy_pistol,assault_rifle,heavy_melee&chrome=cyberarm,cybereye",
  );
  await expect(page.getByRole("link", { name: "Leave" })).toBeInViewport({ ratio: 0.98 });
  await open();
  if (isMobile) {
    const upright = page.viewportSize()!;
    await page.setViewportSize({ width: 568, height: 320 });
    await button("Frost").click();
    for (const name of ["Walk", "Frost", "Wear this"])
      await expect(button(name)).toBeInViewport({ ratio: 0.98 });
    await expect(dialog.locator("canvas")).toBeInViewport({ ratio: 0.98 });
    await page.setViewportSize(upright);
  }
  await expect(button("Home")).toHaveAttribute("aria-pressed", "true");
  await button("Gear").click();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await open();
  await expect(button("Home")).toHaveAttribute("aria-pressed", "true");
  const coat = page.waitForResponse((r) => r.url().endsWith("/models/duster.webp") && r.ok());
  const cut = page.waitForResponse(
    (r) => new URL(r.url()).pathname.endsWith("/models/duster.bin") && r.ok(),
  );
  await dialog.getByLabel("Street cut").selectOption("duster");
  await Promise.all([coat, cut]);
  await dialog.getByLabel("Attitude").selectOption("loose");
  for (const name of [
    "Redline",
    "Eclipse",
    "Amber",
    "Walk",
    "Flip",
    "Play animation",
    "Pause animation",
    "Combat",
  ]) {
    await button(name).click();
  }
  await expect(button("Street")).toHaveAttribute("aria-pressed", "true");
  await expect(dialog.getByText(/Previewing combat gear/)).toBeVisible();
  const weapons = dialog.getByLabel("Preview weapon");
  await expect(weapons.locator("option")).toHaveCount(4);
  await weapons.selectOption("rifle");
  await expect(weapons).toHaveValue("rifle");
  await weapons.selectOption("sword");
  await button("Play animation").click();
  await weapons.selectOption("heavyPistol");
  await expect(weapons).toHaveValue("heavyPistol");
  await button("Wear this").click();
  await expect(dialog).toHaveCount(0);
  // The public home writes its play-money room on a short debounce.
  await expect
    .poll(async () =>
      page.evaluate(() => Object.values(localStorage).some((s) => s.includes('"cut":"duster"'))),
    )
    .toBe(true);
  await page.reload();
  await open();
  for (const name of ["Street", "Eclipse", "Redline", "Idle"])
    await expect(button(name)).toHaveAttribute("aria-pressed", "true");
  await expect(dialog.getByLabel("Attitude")).toHaveValue("loose");
  await expect(dialog.getByLabel("Street cut")).toHaveValue("duster");
  await button("Home").click();
  await button("Reset").click();
  await expect(button("Street")).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  expect(errors).toEqual([]);
});
