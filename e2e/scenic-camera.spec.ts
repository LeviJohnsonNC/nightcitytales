import { expect, test } from "@playwright/test";

test.use({
  contextOptions: { reducedMotion: "reduce" },
  launchOptions: {
    args: ["--enable-unsafe-swiftshader", "--disable-accelerated-2d-canvas"],
  },
});

test("focus, overview and reset keep the tactical overlay registered", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/scene-review?place=garage&seed=4&actors=1&reveal=0", {
    waitUntil: "domcontentloaded",
  });
  const stage = page.locator(".combat-stage");
  const board = stage.locator("svg.combat-arena");
  const control = (name: string) => stage.getByRole("button", { name, exact: true });
  await page.waitForFunction(() => performance.getEntriesByName("courtyard-ready").length > 0);
  await stage.scrollIntoViewIfNeeded();
  const width = () => board.evaluate((el) => (el as SVGSVGElement).viewBox.baseVal.width);
  const initial = await board.getAttribute("viewBox");
  const play = await width();
  const registration = async () => {
    const actual = await stage.evaluate((el) => {
      const canvas = el.querySelector("canvas")!;
      const svg = el.querySelector("svg.combat-arena")!.getBoundingClientRect();
      const box = canvas.getBoundingClientRect();
      return {
        error: Math.max(
          ...(["x", "y", "width", "height"] as const).map((k) => Math.abs(box[k] - svg[k])),
        ),
        density: canvas.width / box.width,
        dpr: devicePixelRatio,
        overflow: document.documentElement.scrollWidth - innerWidth,
      };
    });
    expect(actual.error).toBeLessThan(1);
    expect(actual.density).toBeCloseTo(Math.min(actual.dpr, 2), 1);
    expect(actual.overflow).toBeLessThanOrEqual(1);
  };
  await registration();
  await control("Focus on your character").click();
  await expect.poll(width).toBeLessThan(play);
  await registration();
  const close = await board.getAttribute("viewBox");
  const lights = page.getByRole("checkbox", { name: "Lights", exact: true });
  await lights.uncheck();
  await expect(board).toHaveAttribute("viewBox", close!);
  await lights.check();
  await control("Overview").click();
  await expect.poll(width).toBeGreaterThan(play);
  await control("Reset camera").click();
  await expect(board).toHaveAttribute("viewBox", initial!);
  await registration();
  expect(errors).toEqual([]);
});
