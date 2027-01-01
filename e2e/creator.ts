/** What the two walks through character creation share: finding the button, and throwing dice. */
import AxeBuilder from "@axe-core/playwright";
import { expect, type Page } from "@playwright/test";

export const go = (page: Page) => page.locator(".go");

/** On this scene, and past the moment in which a second tap is taken for a slip. */
export async function at(page: Page, scene: string) {
  await expect(page.locator(".chair")).toHaveAttribute("data-page", scene);
  await page.waitForTimeout(400);
}

/** Lets the dice answer the scene, then moves on. The figure is not waited for. */
export async function throwAndGo(page: Page) {
  await page.getByRole("button", { name: "Let the dice decide this scene" }).click();
  // Measure visibility and the faces in the same frame. Reading them in
  // separate browser trips can race the tray leaving on a slow renderer.
  const landing = await page.waitForFunction(
    () => {
      const tray = document.querySelector(".tray[data-landed]");
      if (
        !tray?.checkVisibility({ visibilityProperty: true }) ||
        !tray.getBoundingClientRect().height
      )
        return null;
      return [...tray.querySelectorAll<HTMLCanvasElement>("canvas.glass-face")].map((die) => ({
        face: Number(die.dataset["face"]),
        alpha: die.getContext("2d")!.getImageData(die.width / 2, die.height / 2, 1, 1).data[3],
      }));
    },
    undefined,
    { timeout: 10_000 },
  );
  const dice = (await landing.jsonValue()) ?? [];
  await landing.dispose();
  expect(dice.length).toBeGreaterThan(0);
  for (const die of dice) {
    expect(die.face).toBeGreaterThan(0);
    expect(die.alpha).toBe(255);
  }
  await expect(go(page)).toHaveAttribute("aria-disabled", "false");
  await go(page).click();
}

/** Takes the picture the button is offering, and keeps it. */
export async function sitForIt(page: Page) {
  // A throw can swallow the first tap. Retry the shutter only while it is
  // offered. A slow portrait must never turn a second tap into "Keep it".
  const shutter = go(page).filter({ hasText: /^Take the picture$/ });
  const keep = go(page).filter({ hasText: /^Keep it$/ });
  await expect(async () => {
    if (await shutter.isVisible()) await shutter.click({ timeout: 1500 });
    await expect(keep).toBeVisible({ timeout: 1500 });
  }).toPass({ timeout: 15_000 });
  await page.waitForTimeout(400);
  await keep.click();
}

/** Scenes 1 to 5 by dice, as far as the first question of act two. */
export async function throughActOne(page: Page) {
  for (const scene of ["meet", "who", "role", "way"]) {
    await at(page, scene);
    await throwAndGo(page);
  }
  await at(page, "look");
  await sitForIt(page);
  await at(page, "from");
}

/** Scenes 6 to 11 by dice, and all of it read back, as far as the ripperdoc's chair. */
export async function throughTheNight(page: Page) {
  for (const scene of ["from", "people", "want", "numbers", "skills"]) {
    await at(page, scene);
    await throwAndGo(page);
  }
  await at(page, "night");
  await page.getByRole("button", { name: "Let the dice decide this scene" }).click();
  await expect(go(page)).toHaveText("Take the picture", { timeout: 15_000 });
  await sitForIt(page);
  for (let card = 1; card <= 5; card += 1) {
    await at(page, "end");
    await go(page).click();
  }
  await expect(page.locator(".you-are")).toBeVisible();
  await page.waitForTimeout(400);
  await go(page).click();
  await at(page, "chrome");
}

export async function noFaults(page: Page, where: string) {
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
  expect(
    violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`),
    where,
  ).toEqual([]);
}
