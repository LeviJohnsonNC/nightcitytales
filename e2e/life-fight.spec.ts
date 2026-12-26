import { expect, test } from "@playwright/test";

test.use({
  launchOptions: { args: ["--enable-unsafe-swiftshader", "--disable-accelerated-2d-canvas"] },
});

// The shipping board and the real composer, with nobody signed in and nothing saved.
for (const [name, query, title] of [
  [
    "in a bar",
    "at=g2&where=the lounge&fight=The bouncer:guard,A ganger with green hair:blade&also=The bartender@the bar&crowd=few",
    "Air",
  ],
  [
    "in an alley",
    "at=g2&outside=alley&things=cabinet&where=the alley, three blocks from Air&fight=A woman in coveralls:fists@the cabinet,A guard:pistol&crowd=few",
    "The alley, three blocks from Air",
  ],
] as const) {
  test(`a fight ${name} draws everybody and lets them act`, async ({ page }) => {
    test.setTimeout(120000);
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    const missing: string[] = [];
    page.on("response", (r) => {
      if (r.status() >= 400 && r.url().includes("/images/")) missing.push(r.url());
    });
    await page.route("**/src/features/dev/SceneReview.tsx*", (route) =>
      route.fulfill({
        contentType: "application/javascript",
        body: 'export {SceneReview} from "/e2e/fixtures/lifeFightShow.tsx";',
      }),
    );
    await page.goto(`/scene-review?${query}`, { waitUntil: "domcontentloaded" });
    await expect(page.locator(".combat-scenic")).toBeVisible({ timeout: 90000 });
    await expect(page.locator(".combat-stage")).toContainText(title);
    // Everybody in the turn order has the face they have on the board. The rest are counted.
    const order = page.locator(".combat-initiative");
    await expect(order.locator("img[data-face]")).toHaveCount(name === "in a bar" ? 4 : 3);
    await expect(order).toContainText("others here");
    // Tracing a click on software WebGL can outlast an entire swing.
    // Step the real queue through the opening frames, then let it settle.
    const epoch = Date.now();
    await page.clock.install({ time: epoch });
    await page.clock.pauseAt(epoch + 3000);
    const skip = page.getByRole("button", { name: "Skip playback" });
    for (const what of ["They shoot", "They swing", "They run", "You shoot"]) {
      await page.getByRole("button", { name: what }).click();
      await page.clock.runFor(32);
      await expect(skip).toBeVisible();
      await page.clock.fastForward(2600);
      await expect(skip).toBeHidden({ timeout: 20000 });
    }
    await page.clock.resume();
    expect(errors).toEqual([]);
    expect(missing).toEqual([]);
  });
}
