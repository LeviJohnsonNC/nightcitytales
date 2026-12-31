/** The style guide mounts the same Life check, real engine and shared dice. */
import { expect, test, type Page } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  test.setTimeout(120_000);
  await page.route("https://fonts.googleapis.com/**", (r) => r.abort());
  await page.addInitScript(() => {
    const clips: number[] = [];
    const starts: number[] = [];
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.buffer) {
        clips.push(this.buffer.duration);
        // A late decode can start partway into the clip. Compare the
        // intended contacts on the Web Audio clock, independent of frames.
        starts.push((args[0] || this.context.currentTime) - (args[1] ?? 0));
      }
      return start.apply(this, args);
    };
    Object.assign(window, { clips, starts });
  });
});

const clips = (page: Page) => page.evaluate(() => (window as unknown as { clips: number[] }).clips);

async function open(page: Page) {
  await page.goto("/style#glass-rolls", { waitUntil: "domcontentloaded" });
  const card = page.locator("#glass-rolls");
  await expect(card.locator('.glass-face[data-face="0"]')).toBeVisible({ timeout: 75_000 });
  await card.scrollIntoViewIfNeeded();
  await page.evaluate(() => document.fonts.ready);
  return card;
}

test("inspect the glass, roll once and show the engine result in place", async ({ page }) => {
  const card = await open(page);
  await expect(card.locator(".gc-number")).toHaveText("90%");
  await expect(card.locator(".gc-equation")).toHaveText("1 Luck → 91%");
  // An image may already be loaded while its decoded pixels are still blank.
  const pixel = () =>
    card
      .locator(".glass-face")
      .evaluate((el: HTMLCanvasElement) =>
        Array.from(el.getContext("2d")!.getImageData(el.width / 2, el.height / 2, 1, 1).data),
      );
  await expect.poll(async () => (await pixel()).every((n) => n > 180)).toBe(true);
  const inspect = card.getByRole("button", { name: "Inspect glass die" });
  await inspect.click();
  const gallery = page.getByRole("dialog", { name: "Glass d10" });
  await expect(gallery).toBeVisible();
  await expect(gallery).toContainText("Face 9");
  await page.keyboard.press("ArrowRight");
  await expect(gallery).toContainText("Face 7");
  await page.keyboard.press("Escape");
  await expect(gallery).toBeHidden();
  await expect(inspect).toBeFocused();
  expect(await clips(page)).toEqual([]);
  const details = card.getByRole("button", { name: "Roll details" });
  await details.click();
  await expect(card.locator(".gc-formula")).toContainText("TECH 7 + Basic Tech 6 = +13");
  const roll = card.getByRole("button", { name: "Roll d10", exact: true });
  await roll.focus();
  await page.keyboard.press("Enter");
  await expect(card.locator(".gc-roll")).toHaveAttribute("aria-disabled", "true");
  await expect(card.locator(".gc-stepper button").last()).toBeDisabled();
  await page.keyboard.press("Enter");
  await expect(card.locator(".gc-stamp")).toHaveText("Success by 9");
  await expect(card.locator(".gc-stamp")).toBeFocused();
  await expect(details).toHaveAttribute("aria-expanded", "true");
  await expect(card.locator(".gc-terms")).toContainText("d10 9 + TECH 7 + Basic Tech 6 = 22");
  await expect(card.locator(".glass-face")).toHaveAttribute("data-face", "9");
  await expect(card.locator(".gc-equation")).toHaveText("9 + 13 = 22");
  await expect(card.locator(".gc-scene")).toContainText("The reader’s still live.");
  const played = await clips(page);
  expect(played).toHaveLength(1);
  expect(played[0]).toBeCloseTo(1.11, 1);
});

test("the bonus die follows the primary, Luck locks and the second face opens its own view", async ({
  page,
}) => {
  const card = await open(page);
  await card.locator("select").selectOption("10,6");
  await card.getByRole("button", { name: "Dedicate one more Luck Point" }).click();
  await expect(card.locator(".gc-number")).toHaveText("91%");
  await expect(card.locator(".gc-meta")).toContainText("+14");
  const run = await card.evaluate(
    (element) =>
      new Promise<{ second: number; total: number; frames: number }>((resolve) => {
        const button = element.querySelector<HTMLButtonElement>(".gc-roll")!;
        const start = performance.now();
        let second = 0;
        const transforms = new Set<string>();
        const watch = () => {
          const elapsed = performance.now() - start;
          const canvas = element.querySelector<HTMLCanvasElement>(".glass-face");
          if (canvas) transforms.add(canvas.style.transform);
          if (!second && element.querySelector(".glass-extra:not([hidden])")) second = elapsed;
          if (element.querySelector(".gc-stamp"))
            resolve({ second, total: elapsed, frames: transforms.size });
          else requestAnimationFrame(watch);
        };
        button.click();
        button.click();
        requestAnimationFrame(watch);
      }),
  );
  expect(run.second).toBeGreaterThanOrEqual(680);
  expect(run.total).toBeGreaterThanOrEqual(1060);
  expect(run.frames).toBeGreaterThan(3);
  await expect(card.locator(".gc-equation")).toHaveText("10 + 6 + 14 = 30");
  await expect(card.locator(".gc-cost")).toHaveText("−1 Luck · 6 left");
  expect(await clips(page)).toHaveLength(2);
  const [first, second] = await page.evaluate(() =>
    (window as unknown as { starts: number[] }).starts.sort((a, b) => a - b),
  );
  expect(second! - first!).toBeCloseTo(0.7, 3);
  const bonus = card.getByRole("button", { name: "Inspect second die showing 6" });
  await bonus.click();
  await expect(page.getByRole("dialog")).toContainText("Face 6");
  await page.getByRole("button", { name: "Close", exact: true }).click();
  await expect(bonus).toBeFocused();
  await card.locator("select").selectOption("1,1");
  await card.locator(".gc-roll").click();
  await expect(card.locator(".gc-stamp")).toHaveText("Failed · Matched DV");
  await expect(card.locator(".gc-equation")).toHaveText("1 − 1 + 13 = 13");
});

test("reduced motion and muted dice keep both sides of an opposed check, even at 320px", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 690 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(() => localStorage.setItem("nct.dice.sound", "off"));
  const files: string[] = [];
  page.on("request", (req) => {
    const path = new URL(req.url()).pathname;
    if (path.startsWith("/dice/") || path.startsWith("/audio/")) files.push(path);
  });
  const card = await open(page);
  const number = card.locator(".gc-number").first();
  const oneLine = () =>
    number.evaluate(
      (n) => n.getBoundingClientRect().height < parseFloat(getComputedStyle(n).lineHeight) + 1,
    );
  expect(await oneLine()).toBe(true);
  await card.locator("select").selectOption("opposed");
  await card.locator(".gc-roll").click();
  await expect(card.locator(".gc-roll")).toHaveText("Roll Security’s d10", { timeout: 600 });
  await expect(card.locator(".gc-stamp")).toHaveCount(0);
  await card.locator(".gc-roll").click();
  await expect(card.locator(".gc-stamp")).toHaveText("Tie · Defender holds", { timeout: 600 });
  await expect(card.locator(".gc-number")).toHaveText(["22", "22"]);
  expect(await oneLine()).toBe(true);
  await expect(card.locator(".glass-face")).toHaveCount(2);
  expect(await card.locator(".gc-plate").evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(
    true,
  );
  expect(files.filter((path) => /quick|roll-|\/audio\/|orbit/.test(path))).toEqual([]);
  expect(await clips(page)).toEqual([]);
});

test("a single skip settles the entire d6 batch exactly once", async ({ page }) => {
  await open(page);
  await page.getByRole("button", { name: "Roll with two sixes" }).click();
  const rolling = page.getByRole("button", { name: "Skip the roll" });
  await expect(rolling).toHaveCount(4);
  await rolling.first().click();
  await expect(rolling).toHaveCount(0);
  await expect(page.getByText("Critical injury", { exact: true })).toBeVisible();
  await expect(page.locator(".damage-link line")).toHaveCount(1);
});

test("Trading spends the attempt on your die and keeps the seller hidden until asked", async ({
  page,
}) => {
  await page.goto("/shop-review?shop=o3", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: /Talk the price down/ }).click({ timeout: 60_000 });
  const dialog = page.getByRole("dialog");
  await dialog
    .getByRole("button", { name: /Free preview · Roll separately/ })
    .first()
    .click();
  const yours = dialog.getByRole("button", { name: "Roll your 1d10 for Trading" });
  const theirs = dialog.getByRole("button", { name: /Roll .+'s 1d10/ });
  const settled = dialog.locator('.glass-face:not([data-face="0"])[data-face]');
  await expect(theirs).toBeDisabled();
  await yours.click();
  await expect(theirs).toBeEnabled();
  await expect(yours).toBeDisabled();
  await expect(settled).toHaveCount(1);
  await expect(dialog).toContainText("You have");
  await theirs.click();
  await expect(settled).toHaveCount(2);
  await expect(yours).toBeDisabled();
  await expect(theirs).toBeDisabled();
  await expect(dialog.locator(".tone-win")).toHaveCount(1);
  await expect(dialog.locator(".tone-lose")).toHaveCount(1);
});
