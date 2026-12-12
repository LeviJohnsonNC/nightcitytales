import { expect, test, type Page } from "@playwright/test";

test.use({
  contextOptions: { reducedMotion: "reduce" },
  launchOptions: { args: ["--enable-unsafe-swiftshader", "--disable-accelerated-2d-canvas"] },
});

// Supply the full campaign controls to the shipping board without a session or any saves.
async function loadShift(page: Page, recipe: "warehouse" | "garage") {
  await page.route("**/src/features/dev/SceneReview.tsx*", (route) =>
    route.fulfill({
      contentType: "application/javascript",
      body: 'export {SceneReview} from "/e2e/fixtures/combatShift.tsx";',
    }),
  );
  await page.goto("/scene-review?" + recipe, { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("region", { name: "Last Call evacuation" })).toBeVisible({
    timeout: 40000,
  });
  await expect(page.locator(".combat-scenic")).toBeVisible({ timeout: 90000 });
  await page.getByRole("button", { name: /Tactical readout/ }).click();
}

async function verifyBoard(page: Page, minHeight: number) {
  await expect
    .poll(() =>
      page.locator(".combat-stage").evaluate((stage) => {
        const box = stage.getBoundingClientRect();
        const card = document.querySelector(".combat-callout")?.getBoundingClientRect();
        if (
          !card?.width ||
          !stage.querySelector(".combat-unit[data-player] ellipse") ||
          !stage.querySelector(".evac-pin")
        )
          return 0;
        const overlaps = (b: DOMRect) =>
          Math.min(b.right, card.right) - Math.max(b.left, card.left) > 0.5 &&
          Math.min(b.bottom, card.bottom) - Math.max(b.top, card.top) > 0.5;
        const registered = ["canvas", "svg.combat-arena"].every((sel) => {
          const rect = stage.querySelector(sel)?.getBoundingClientRect();
          return (
            rect && Math.abs(rect.height - box.height) < 1 && Math.abs(rect.width - box.width) < 1
          );
        });
        const clear = [
          ...stage.querySelectorAll(
            ".combat-unit[data-player] ellipse, .evac-pin,.combat-map-hint,.combat-camera",
          ),
        ].every((el) => !overlaps(el.getBoundingClientRect()));
        return registered && clear && document.documentElement.scrollWidth <= innerWidth + 1
          ? box.height
          : 0;
      }),
    )
    .toBeGreaterThanOrEqual(minHeight);
}

test("Last Call keeps the route preview clear through rotation and radio changes", async ({
  page,
}, info) => {
  test.setTimeout(150000);
  const phone = info.project.name === "phone";
  await page.setViewportSize(phone ? { width: 390, height: 844 } : { width: 1382, height: 721 });
  await loadShift(page, phone ? "warehouse" : "garage");
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  if (!phone) {
    await button("Split routes").click();
    await button("Preview route to Shop bench").click();
    await verifyBoard(page, 340);
    await page.locator(".combat-feedback summary").click();
    await verifyBoard(page, 340);
    await button("Focus on your character").click();
    const svg = page.locator("svg.combat-arena");
    const width = () => svg.evaluate((el) => (el as SVGSVGElement).viewBox.baseVal.width);
    const focus = await width();
    await button("Zoom in").click();
    await expect.poll(width).toBeLessThan(focus);
    await button("Reset camera").click();
    await verifyBoard(page, 340);
    return;
  }
  await button("Your Move").click();
  await button("Preview route to Receiving").click();
  await verifyBoard(page, 320);
  await page.setViewportSize({ width: 844, height: 390 });
  await verifyBoard(page, 200);
  await button("Preview route to Loading dock").click();
  await button("Crew radio").click();
  await verifyBoard(page, 200);
  await button("Crew").click();
  await expect(page.locator(".evac-crew")).toBeVisible();
  await button("Crew").click();
  await page.getByRole("button", { name: /Tactical readout/ }).click();
  await verifyBoard(page, 200);
  await expect(button("Confirm move")).toBeVisible();
  await page.setViewportSize({ width: 568, height: 320 });
  await verifyBoard(page, 130);
  await page.getByRole("button", { name: /Tactical readout/ }).click();
  await verifyBoard(page, 130);
  await expect(button("Confirm move")).toBeVisible();
  await page.getByRole("button", { name: /Tactical readout/ }).click();
  await page.setViewportSize({ width: 320, height: 568 });
  await verifyBoard(page, 150);
  await page.setViewportSize({ width: 390, height: 844 });
  await button("Field tools and locations").click();
  await expect(page.getByRole("region", { name: "Scene landmarks" })).toBeVisible();
  await button("Field tools and locations").click();
  await verifyBoard(page, 350);
});
