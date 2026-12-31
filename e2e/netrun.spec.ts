import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

async function press(page: Page, ...labels: string[]) {
  for (const label of labels) await page.getByRole("button", { name: label, exact: true }).click();
}
async function moves(page: Page, ...labels: string[]) {
  for (const label of labels) {
    await page
      .locator(".nr-commands")
      .getByRole("button", { name: new RegExp("^(?:[0-9]+% )?" + label + "\\b", "i") })
      .click();
  }
}
async function scan(page: Page) {
  await press(page, "Scan for access", "Jack in");
}
async function door(page: Page) {
  await moves(page, "Backdoor", "Control", "Unlock door");
}

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/test-netrun", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: "After Hours" })).toBeVisible();
});

test("netrun · a quiet exit, then the same dice through the Hunter and back into the shop", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("request", (r) => {
    if (r.method() !== "GET" || /supabase|\/_server\/|\/api\//.test(r.url()))
      errors.push(r.method() + " " + r.url().split("?")[0]);
  });
  await scan(page);
  await expect(page.getByRole("button", { name: /70% Backdoor/ })).toBeVisible();
  await door(page);
  await expect(page.locator(".nr-feed")).toContainText("Door open");
  await press(page, "Run settings", "Save here", "Close");
  await moves(page, "Jack out");
  await expect(page.locator(".nr-receipt")).toContainText("Guards on duty");
  await press(page, "Run settings", "Restore");
  await moves(page, "Go deeper");
  await expect(page.getByRole("progressbar", { name: "Hunter REZ" })).toHaveAttribute(
    "aria-valuenow",
    "10",
  );
  await expect(page.locator(".nr-vitals")).toContainText("10 HP");
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
  expect(violations.map((v) => [v.id, v.nodes[0]?.target])).toEqual([]);
  await moves(page, "Sword", "Zap", "Eye-Dee", "Jack out");
  await press(page, "Slip past guards");
  await expect(page.locator(".nr-receipt")).toContainText("Guards bypassed");
  await expect(page.locator(".nr-receipt")).toContainText("Crate still on site");
  await press(page, "Run log");
  await expect(page.getByRole("dialog")).toContainText("1d10");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("netrun · the breaker warns before costing a live Hunter bite, even after Slide", async ({
  page,
}) => {
  await scan(page);
  await moves(page, "Worm", "Pathfinder", "Armor");
  await door(page);
  await moves(page, "Go deeper", "Slide");
  await expect(page.locator(".nr-caption")).toContainText("Last action");
  await moves(page, "Eye-Dee");
  await expect(page.locator(".nr-outcome")).toContainText("Power cut");
  await expect(page.locator(".nr-receipt")).toContainText("13 HP");
  await expect(page.locator(".nr-receipt")).toContainText("Door open");
  await expect(page.getByRole("button", { name: "Slip past guards" })).toHaveCount(0);
  await press(page, "Replay seed 42");
  await scan(page);
  await expect(page.locator(".nr-vitals")).toContainText("16 HP");
  await expect(page.locator(".nr-feed")).toContainText("Door locked");
});

test("netrun · pressure, seed, audio and rank controls, safe cancel and deliberate disconnect", async ({
  page,
}) => {
  await press(page, "Run settings", "Rank 7 · 4 actions");
  await page.getByLabel("Power cuts after 3 turns").uncheck();
  await page.getByLabel("Dice seed").fill("11");
  await press(page, "Apply settings");
  const effect = page.waitForResponse((r) => r.url().endsWith("/netrun/link.mp3"));
  await press(page, "Sound");
  expect((await effect).ok()).toBe(true);
  await expect(page.getByRole("button", { name: "Sound" })).toHaveAttribute("aria-pressed", "true");
  await press(page, "Sound");
  await scan(page);
  await expect(page.locator(".nr-vitals")).toContainText("No cut");
  await expect(page.locator(".nr-pips .nr-lit")).toHaveCount(3);
  await press(page, "Pull cable");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await press(page, "Pull cable", "Pull cable now");
  await expect(page.locator(".nr-receipt")).toContainText("Guards alerted");
  await press(page, "Replay seed 11", "Run settings");
  await expect(page.getByLabel("Dice seed")).toHaveValue("11");
});

test("netrun · narrow screens keep the odds distinct from the action, motion follows preference", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await scan(page);
  await door(page);
  const deeper = page.getByRole("button", { name: /Go deeper/ });
  await expect(deeper).toContainText("Free");
  await expect(deeper).toContainText("39%");
  await moves(page, "Go deeper");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  await expect(page.locator(".nr-mask")).toHaveCSS("animation-name", "none");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect(page.locator(".nr-mask")).toHaveCSS("animation-name", /nr-float/);
  await expect(page.locator(".nr-mask img")).toHaveJSProperty("complete", true);
});

test("netrun · motion leaves no extra page below a scan or beside a slash", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  async function checkBounds() {
    await page.locator(".nr-impact").evaluate(async (overlay) => {
      await Promise.all(overlay.getAnimations({ subtree: true }).map((effect) => effect.finished));
    });
    expect(
      await page.locator("main").evaluate((main) => {
        const root = document.documentElement;
        return (
          root.scrollWidth <= root.clientWidth &&
          root.scrollHeight <= Math.ceil(main.getBoundingClientRect().height)
        );
      }),
    ).toBe(true);
  }
  await scan(page);
  await checkBounds();
  await door(page);
  await moves(page, "Go deeper", "Sword");
  await checkBounds();
});

test("netrun · reveal lands on the real roll, skip spends only one action, shutters follow the lock", async ({
  page,
}) => {
  const effects = new Set<string>();
  page.on("response", (response) => {
    if (response.ok() && /\/audio\/(netrun|dice)\//.test(response.url()))
      effects.add(new URL(response.url()).pathname.split("/").pop()!);
  });
  await press(page, "Sound");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await scan(page);
  await moves(page, "Backdoor");
  const roll = page.getByRole("dialog", { name: "NET roll" });
  await expect(roll).toBeVisible();
  await expect(roll.locator(".glass-face")).toHaveCSS("width", "122px");
  await expect(roll.locator(".nr-equation strong")).toHaveText("11");
  await expect(roll.locator(".nr-verdict")).toHaveText("Success");
  await moves(page, "Control");
  await page.getByRole("button", { name: /Skip reveal/ }).click();
  await expect(page.locator(".nr-pips .nr-lit")).toHaveCount(3);
  await expect(page.locator(".nr-camera")).toHaveAttribute("data-open", "false");
  await moves(page, "Unlock door");
  await page.getByRole("button", { name: /Expand shop feed/ }).click();
  await expect(page.locator("dialog .nr-camera")).toHaveAttribute("data-open", "true");
  await press(page, "Close");
  await moves(page, "Go deeper");
  await expect(roll.locator(".glass-face")).toHaveCount(2);
  await page.keyboard.press("Escape");
  await expect(page.locator(".nr-vitals")).toContainText("10 HP");
  await moves(page, "Sword");
  await expect(roll).toContainText("Fumble");
  await expect(page.getByRole("button", { name: /Sword Recharges/ })).toBeDisabled();
  await expect(page.locator(".nr-segments [data-lit=true]")).toHaveCount(1);
  await moves(page, "Zap");
  await expect(page.locator(".nr-fracture")).toBeAttached();
  await expect
    .poll(() => Array.from(effects))
    .toEqual(
      expect.arrayContaining([
        "glass-roll.mp3",
        "lock.mp3",
        "latch.mp3",
        "bite.mp3",
        "shatter.mp3",
      ]),
    );
});
