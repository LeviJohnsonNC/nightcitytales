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

async function officeFixture(page: import("@playwright/test").Page, hash = "") {
  await page.route("**/src/features/dev/SceneReview.tsx*", (route) =>
    route.fulfill({
      contentType: "application/javascript",
      body: 'export {SceneReview} from "/e2e/fixtures/combatActing.tsx";',
    }),
  );
  await page.goto("/scene-review?dispatch" + hash, { waitUntil: "domcontentloaded" });
}
test("an ambiguous pass stays free while refining and rotating", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await officeFixture(page, "#preview");
  const dialog = page.getByRole("dialog");
  const roll = dialog.getByRole("button", { name: "Roll · 1 Action" });
  await expect(roll).toBeDisabled({ timeout: 30000 });
  const choices = dialog.getByRole("group", { name: "Alternative previews" });
  await expect(choices.getByRole("button")).toHaveCount(2);
  await choices.getByRole("button", { name: /Staff entrance/ }).click();
  await expect(dialog.getByRole("button", { name: "Staff entrance", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await dialog.getByRole("button", { name: "Refine idea" }).click();
  const input = dialog.getByRole("textbox");
  await expect(input).toHaveValue(/Reception or staff/);
  await input.fill("I whistle as loud as I can.");
  await dialog.getByRole("button", { name: "Preview changes" }).click();
  await expect(roll).toBeEnabled();
  await page.setViewportSize({ width: 844, height: 390 });
  const luck = dialog.getByRole("button", { name: /one more Luck/ });
  await luck.click();
  await expect(dialog).toContainText("4 of 5 left");
  for (const element of [
    luck,
    roll,
    dialog.locator("blockquote"),
    dialog.getByRole("button", { name: "Refine idea" }),
  ])
    await expect(element).toBeInViewport({ ratio: 1 });
  await dialog.getByRole("button", { name: "Refine idea" }).click();
  await expect(input).toHaveValue("I whistle as loud as I can.");
  await input.fill("I meet both guards’ eyes and watch their reactions.");
  await dialog.getByRole("button", { name: "Preview changes" }).click();
  await expect(dialog).toContainText("5 of 5 left");
  expect(errors).toEqual([]);
});
test("Instant keeps no scheduled beats after a saved exchange", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("nightcity.combat.pace", "Instant"));
  await officeFixture(page);
  const show = page.getByRole("button", { name: "Show response" });
  await expect(show).toBeEnabled({ timeout: 30000 });
  await show.click();
  await expect
    .poll(() => page.evaluate(() => performance.getEntriesByName("nct-combat-ready").length))
    .toBe(1);
  await expect(page.locator(".reaction-strip,.combat-playback-report")).toHaveCount(0);
  const duration = await page.evaluate(
    () => performance.getEntriesByName("nct-combat-save-to-ready")[0]!.duration,
  );
  console.log("Instant fixture save-to-ready ms", duration);
  expect(duration).toBeLessThan(300);
});
