import { test, expect } from "@playwright/test";

test.use({
  launchOptions: { args: ["--enable-unsafe-swiftshader", "--disable-accelerated-2d-canvas"] },
});

test("guard response, recovery and skip stay local to playback", async ({ page }, info) => {
  test.setTimeout(125000);
  const phone = info.project.name === "phone";
  await page.setViewportSize(phone ? { width: 390, height: 844 } : { width: 1382, height: 721 });
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.route("**/src/features/dev/SceneReview.tsx*", (route) =>
    route.fulfill({
      contentType: "application/javascript",
      body: 'export {SceneReview} from "/e2e/fixtures/combatActing.tsx";',
    }),
  );
  // Software WebGL screenshots may take longer than the entire response.
  // Drive the real queue one beat at a time, regardless of GPU speed.
  await page.goto("/scene-review?dispatch", { waitUntil: "domcontentloaded" });
  await expect(page.locator(".combat-scenic")).toBeVisible({ timeout: 90000 });
  const board = page.locator("svg.combat-arena");
  const epoch = Date.now();
  await page.clock.install({ time: epoch });
  await page.clock.pauseAt(epoch + 3000);
  const before = await board.getAttribute("viewBox");
  const start = page.getByRole("button", { name: "Show response" });
  const skip = page.getByRole("button", { name: "Skip playback" });
  const shot = page.locator(".reaction-strip");
  await page.screenshot({ path: info.outputPath("cast.png") });
  await start.click();
  await expect(shot).toContainText("The folder!");
  await page.clock.fastForward(270);
  await page.clock.runFor(55);
  await expect(page.locator(".combat-speaker")).toHaveCount(1);
  await expect(page.locator('[data-response-route="divert"]')).toHaveCount(1);
  await expect(board).not.toHaveAttribute("viewBox", before!);
  await expect(shot).toBeInViewport({ ratio: 1 });
  await expect(skip).toBeInViewport();
  await page.screenshot({ path: info.outputPath("diversion.png") });
  await page.clock.fastForward(2600);
  await expect(shot).toContainText("Breaking away");
  await page.clock.fastForward(1100);
  await page.clock.runFor(70);
  await expect(shot).toContainText("recovered it inside");
  await expect(page.getByRole("region", { name: "Evidence objective" })).toHaveText(
    "File recoveredInside the office",
  );
  await expect(shot.locator(".combat-portrait")).toHaveCount(2);
  await page.screenshot({ path: info.outputPath("recovery.png") });
  await page.clock.fastForward(2100);
  await expect(start).toBeEnabled();
  await expect(board).toHaveAttribute("viewBox", before!);
  await page.getByRole("button", { name: "Diagram view" }).click();
  await expect(page.getByRole("button", { name: "Scenic view" })).toBeVisible();
  const diagram = await board.getAttribute("viewBox");
  await start.click();
  await expect(page.locator('[data-gesture="divert"]')).toBeVisible();
  await skip.click();
  await expect(shot).toHaveCount(0);
  await expect(board).toHaveAttribute("viewBox", diagram!);
  await page.clock.resume();
  await page.reload();
  await expect(start).toBeEnabled();
  await expect(shot).toHaveCount(0);
  expect(errors).toEqual([]);
});
