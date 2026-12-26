import { readFile } from "node:fs/promises";
import { test, expect } from "@playwright/test";
import type { HomeStage } from "../src/features/home/stage/stage";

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

test("the back window casts light on the apartment floor", async ({ page }) => {
  test.setTimeout(120_000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/test-home");
  await page.getByRole("button", { name: "Make it day" }).click({ timeout: 60_000 });
  // Read what was actually drawn. Comparing the colours of two small
  // patches of the same floor lets different GPUs shade the room differently.
  const patches = () =>
    page.locator(".hm-room canvas").evaluate(async (canvas) => {
      const s = (window as Window & { homeStage?: HomeStage }).homeStage;
      if (!s) throw Error("Expected a running dev apartment");
      const blob = await new Promise<Blob | null>((resolve) => s.photo(resolve));
      if (!blob) throw Error("No picture from the apartment");
      const image = await createImageBitmap(blob);
      const { width, height } = canvas.getBoundingClientRect();
      const context = new OffscreenCanvas(12, 12).getContext("2d")!;
      const { onPage } = s;
      function green(x: number) {
        const spot = onPage([x, 3.16, 0]);
        const k = image.width / width,
          size = Math.max(4, 0.14 * spot.metre * k);
        context.drawImage(
          image,
          spot.x * k - size / 2,
          (spot.y * image.height) / height - size / 2,
          size,
          size,
          0,
          0,
          12,
          12,
        );
        const bytes = context.getImageData(0, 0, 12, 12).data;
        let sum = 0;
        for (let i = 1; i < bytes.length; i += 4) sum += bytes[i]!;
        return sum / 144;
      }
      // Under the left pane of the container's window, and beyond its frame.
      const difference = green(6.18) - green(8.16);
      image.close();
      return difference;
    });
  await expect.poll(patches, { timeout: 35_000 }).toBeGreaterThan(50);
});

test("a late skyline replaces the painted view without holding up the room", async ({ page }) => {
  test.setTimeout(120_000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  let release!: () => void;
  const gate = new Promise<void>((done) => {
    release = done;
  });
  let requests = 0;
  await page.route("**/images/after-dark/*.webp", async (route) => {
    requests++;
    await gate;
    await route.continue();
  });
  try {
    await page.goto("/test-home", { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("button", { name: "Decorate", exact: true })).toBeEnabled({
      timeout: 60_000,
    });
    // The corners are outside the walls. With motion reduced their
    // colours should change only when the district arrives.
    const sky = () =>
      page.locator(".hm-room canvas").evaluate((canvas: HTMLCanvasElement) => {
        const ctx = new OffscreenCanvas(32, 16).getContext("2d")!;
        const w = canvas.width * 0.1,
          h = canvas.height * 0.18;
        ctx.drawImage(canvas, 0, 0, w, h, 0, 0, 16, 16);
        ctx.drawImage(canvas, canvas.width - w, 0, w, h, 16, 0, 16, 16);
        return Array.from(ctx.getImageData(0, 0, 32, 16).data).filter((_, i) => i % 4 !== 3);
      });
    await expect
      .poll(async () => Math.max(...(await sky())), { timeout: 30_000 })
      .toBeGreaterThan(8);
    expect(requests).toBe(1);
    const before = await sky();
    release();
    await expect
      .poll(
        async () => {
          const after = await sky();
          return after.reduce((sum, x, i) => sum + Math.abs(x - before[i]!), 0) / after.length;
        },
        { timeout: 20_000 },
      )
      .toBeGreaterThan(3);
    expect(requests).toBe(1);
    expect(errors).toEqual([]);
  } finally {
    release();
  }
});
