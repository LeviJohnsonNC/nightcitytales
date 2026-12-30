import { expect, test, type Page } from "@playwright/test";
import { isolate } from "./fixtures/night-city-broadcast/local";

test.use({
  launchOptions:
    process.platform === "darwin"
      ? {
          channel: "chromium",
          ignoreDefaultArgs: ["--enable-unsafe-swiftshader"],
          args: ["--enable-gpu", "--use-angle=metal"],
        }
      : { args: ["--enable-unsafe-swiftshader"] },
});

const graphics = (page: Page) => page.getByRole("button", { name: /^Graphics quality/ });

async function select(page: Page, choice: string) {
  await graphics(page).click();
  const dialog = page.getByRole("dialog", { name: "Graphics quality" });
  const radio = dialog.getByRole("radio", { name: new RegExp("^" + choice) });
  await radio.click();
  await expect(radio).toBeChecked();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(graphics(page)).toBeFocused();
  await expect(graphics(page)).toHaveAccessibleName("Graphics quality, " + choice);
}

test("a phone turn reuses a smaller room and restores detail without changing the game", async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, "Phone lighting budget");
  test.setTimeout(120_000);
  const errors = await isolate(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    localStorage.setItem(
      "test-home-pets",
      JSON.stringify({ kept: {}, day: 2, seed: "nct-perf-77" }),
    );
  });
  const models: string[] = [];
  page.on("worker", (w) => models.push(w.url()));
  await page.goto("/test-home", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: /^Follow my character/ }).click({ timeout: 60_000 });
  await page.waitForFunction(() => window.homeStage.read().stray !== null, null, {
    timeout: 30_000,
  });
  expect(models.filter((url) => url.includes("cat.worker"))).toHaveLength(1);
  await expect(graphics(page)).toHaveAccessibleName("Graphics quality, Auto");

  // Inspect the existing development fixture. There are no timing assertions
  // against the speed of the test machine or extra hooks in production.
  const report = await page.evaluate(async () => {
    const stage = window.homeStage;
    const painter = Reflect.get(stage, "painter") as {
      turning: boolean;
      finished: boolean;
      front: { px: number; py: number; rounds: number; done: object };
    };
    const frame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    while (!painter.finished || stage.person!.walking) await frame();
    const original = stage.home;
    const area = () => painter.front.px * painter.front.py;
    const before = area();
    const turns = new Set<object>();
    const sizes: number[] = [];
    stage.look(1);
    do {
      await frame();
      if (painter.turning) {
        turns.add(painter.front.done);
        sizes.push(area());
      }
    } while (painter.turning || !painter.finished);
    return {
      before,
      during: Math.max(...sizes),
      targets: turns.size,
      after: area(),
      rounds: painter.front.rounds,
      same: stage.home === original,
      error: stage.gl!.getError(),
    };
  });
  expect(report.targets).toBe(1);
  expect(report.during).toBeLessThanOrEqual(1_202_000);
  expect(report.after).toBe(report.before);
  expect(report.rounds).toBe(28);
  expect(report.same).toBe(true);
  expect(report.error).toBe(0);
  const canvas = page.locator(".hm-room canvas");
  await select(page, "Performance");
  await expect(canvas).toHaveAttribute("width", "585");
  await select(page, "Quality");
  await expect(canvas).toHaveAttribute("width", "780");
  expect(errors).toEqual([]);
});
