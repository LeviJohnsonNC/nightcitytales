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
    await page.addInitScript(() => localStorage.setItem("combat-muted", "true"));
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
    const board = page.locator("svg.combat-arena");
    // The HUD can resize the board by a fraction after switching views.
    // Require exactly the same zoom and a return within one screen pixel.
    const view = () =>
      board.evaluate((el: SVGSVGElement) => {
        const { x, y, width, height } = el.viewBox.baseVal;
        const scale = Math.min(el.clientWidth / width, el.clientHeight / height);
        return { x, y, width, height, scale };
      });
    const expectReturn = async (previous: Awaited<ReturnType<typeof view>>) => {
      const now = await view();
      expect(now.width).toBe(previous.width);
      expect(now.height).toBe(previous.height);
      expect(Math.hypot(now.x - previous.x, now.y - previous.y) * now.scale).toBeLessThan(1);
    };
    await page.clock.runFor(64);
    const before = await view();
    for (const what of ["They shoot", "They swing", "They run", "You shoot"]) {
      await page.getByRole("button", { name: what }).click();
      await page.clock.runFor(32);
      await expect(skip).toBeVisible();
      if (what !== "They run") {
        expect((await view()).width).not.toBe(before.width);
        await page.clock.fastForward(165);
        await page.clock.runFor(48);
        await expect(page.locator(".combat-impact")).toContainText("8 through");
        await expect(page.locator(".combat-tracer")).toHaveCount(0);
      }
      await page.clock.fastForward(2600);
      await expect(skip).toBeHidden({ timeout: 20000 });
    }
    await expectReturn(before);
    await page.getByRole("button", { name: "Diagram view" }).click();
    await page.clock.runFor(64);
    const diagram = await view();
    for (const [button, path, hit] of [
      ["They miss", "L", false],
      ["They swing", "Q", true],
    ] as const) {
      await page.getByRole("button", { name: button }).click();
      await page.clock.runFor(32);
      await expect(page.locator(".combat-tracer")).toHaveAttribute("d", new RegExp(path));
      await expect(page.locator(".combat-contact")).toHaveCount(hit ? 1 : 0);
      await skip.click();
      await expect(skip).toBeHidden();
      await expect(page.locator(".combat-shot-playback")).toHaveCount(0);
      await expectReturn(diagram);
    }
    await page.clock.resume();
    expect(errors).toEqual([]);
    expect(missing).toEqual([]);
  });
}
