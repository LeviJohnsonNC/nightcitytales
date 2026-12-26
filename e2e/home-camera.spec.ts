import { readFile } from "node:fs/promises";
import { test, expect } from "@playwright/test";

test("a close camera, local picture and return to decorating at home", async ({
  page,
  isMobile,
}) => {
  test.setTimeout(150_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  if (isMobile) await page.emulateMedia({ reducedMotion: "reduce" });
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const follow = button("Follow my character (F)");
  await page.goto("/test-home?model=ember&who=solo&chrome=cybereye,cyberarm");
  await expect(follow).toBeEnabled({ timeout: 60_000 });
  await expect(follow).toBeInViewport({ ratio: 0.99 });
  await expect(button("Decorate")).toBeInViewport({ ratio: 0.99 });
  await follow.click();
  await expect(follow).toHaveAttribute("aria-pressed", "true");
  if (isMobile) {
    const portrait = page.viewportSize()!;
    await page.setViewportSize({ width: 568, height: 320 });
    await expect(follow).toBeInViewport({ ratio: 0.99 });
    await expect(page.getByRole("link", { name: "Leave" })).toBeInViewport({ ratio: 0.99 });
    const money = await page
      .getByRole("region", { name: "Your home and your money" })
      .boundingBox();
    expect(money!.width).toBeLessThan(240);
    expect(money!.y).toBeGreaterThanOrEqual(0);
    await page.setViewportSize(portrait);
  }
  await page.keyboard.press("e");
  await button("Hide everything but the room").click();
  await expect(button("Bring everything back")).toBeFocused();
  await expect(button("Decorate")).toHaveCount(0);
  await expect(follow).toHaveAttribute("aria-pressed", "true");
  const [shot] = await Promise.all([
    page.waitForEvent("download"),
    button("Save a picture of the room").click(),
  ]);
  expect(shot.suggestedFilename()).toBe("night-city-home.png");
  const png = await readFile(await shot.path());
  expect(png.subarray(1, 4).toString()).toBe("PNG");
  const dimensions = await page
    .locator(".hm-room canvas")
    .evaluate((c: HTMLCanvasElement) => [c.width, c.height]);
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual(dimensions);
  expect(png.length).toBeGreaterThan(32_768);
  await page.keyboard.press("Escape");
  await expect(button("Decorate")).toBeVisible();
  await expect(button("Hide everything but the room")).toBeFocused();
  await expect(follow).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("f");
  await expect(follow).toHaveAttribute("aria-pressed", "false");
  await page.keyboard.press("f");
  await expect(follow).toHaveAttribute("aria-pressed", "true");
  await button("Decorate").click();
  await expect(follow).toHaveCount(0);
  await button("Done").click();
  await expect(follow).toHaveAttribute("aria-pressed", "false");
  expect(errors).toEqual([]);
});
