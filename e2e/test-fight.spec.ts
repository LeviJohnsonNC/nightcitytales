/** The test fight, played the way anybody would: by pressing things. */
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

test.use({
  launchOptions: { args: ["--enable-unsafe-swiftshader", "--disable-accelerated-2d-canvas"] },
});

async function begin(page: Page, who = "Solo", where = "Totentanz") {
  const wrong: string[] = [];
  await page.addInitScript(() => localStorage.setItem("combat-muted", "true"));
  page.on("pageerror", (e) => wrong.push(e.message));
  page.on("response", (r) => {
    if (r.status() >= 400 && !r.url().includes("/__l5e/"))
      wrong.push(`${r.status()} ${new URL(r.url()).pathname}`);
  });
  await page.goto("/test-fight?seed=5", { waitUntil: "domcontentloaded" });
  await page.getByText(who, { exact: true }).last().click({ timeout: 60_000 });
  await expect(page.getByRole("radio", { name: who })).toBeChecked();
  await page.getByText(where, { exact: true }).click();
  await expect(page.getByRole("radio", { name: new RegExp(where) })).toBeChecked();
  await page.getByRole("button", { name: /One team/ }).click();
  await expect(page.getByText("Your turn")).toBeVisible({ timeout: 60_000 });
  return wrong;
}

/** Observe every cut, including ones shorter than an assertion's polling interval. */
async function cuts(page: Page) {
  return page.locator(".sk-over").evaluateHandle((layer) => {
    const seen = { count: 0, flashed: false };
    const changes = new MutationObserver((records) => {
      for (const record of records) {
        for (const node of record.addedNodes) {
          if (node instanceof HTMLCanvasElement && node.matches(".sk-close-up")) seen.count++;
        }
        if (record.attributeName === "data-flash") seen.flashed = true;
      }
    });
    changes.observe(layer, { childList: true, subtree: true, attributeFilter: ["data-flash"] });
    return seen;
  });
}

test("shows the chance and what it is made of, then fires", async ({ page }) => {
  test.setTimeout(120_000);
  const wrong = await begin(page);
  await expect(page.getByText("2 actions")).toBeVisible();
  await page.getByRole("button", { name: /^Shoot/ }).click();
  const chance = page.getByText(/^Why \d+%\?/);
  await expect(chance).toBeVisible();
  await chance.click();
  await expect(page.getByText("Your aim")).toBeVisible();
  // Going for the head is a longer shot, and says so.
  const before = parseInt((await chance.textContent())!.replace(/\D/g, ""));
  await page.getByRole("button", { name: /^Head/ }).click();
  await expect
    .poll(async () => parseInt((await chance.textContent())!.replace(/\D/g, "")))
    .toBeLessThan(before);
  // Back to the body, which cannot kill outright: a kill gives an action back.
  await page.getByRole("button", { name: /^Body/ }).click();
  const seen = await cuts(page);
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(" ")}`)).toEqual([]);
  await page.getByRole("button", { name: /^Fire/ }).click();
  await expect(page.getByText("1 action left")).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole("button", { name: /End turn/ })).toBeEnabled({ timeout: 30_000 });
  expect(await seen.jsonValue()).toEqual({ count: 1, flashed: true });
  await expect(page.locator(".sk-close-up, .sk-optics")).toHaveCount(0);
  expect(wrong).toEqual([]);
});

test("keeps damage visible above the bar with motion reduced", async ({ page, isMobile }) => {
  test.setTimeout(120_000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  const portrait = page.viewportSize()!;
  await page.setViewportSize(isMobile ? { width: 844, height: 390 } : { width: 568, height: 320 });
  const wrong = await begin(page);
  const shoot = page.getByRole("button", { name: /^Shoot/ });
  await shoot.click();
  await expect(page.getByRole("group", { name: "Luck" })).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole("button", { name: /^Head/ })).toBeInViewport({ ratio: 1 });
  const why = page.getByText(/^Why \d+%\?/);
  await why.click();
  await expect(page.getByText("Your aim")).toBeVisible();
  await why.click();
  await expect
    .poll(() =>
      page.locator(".sk-plate[data-aimed] .sk-bar").evaluate((el) => {
        const bar = el.getBoundingClientRect();
        const panel = document.querySelector(".sk-target")!.getBoundingClientRect();
        if (bar.top < 26 || bar.bottom + 44 >= panel.top) return false;
        const bars = Array.from(document.querySelectorAll(".sk-plate .sk-bar"), (b) =>
          b.getBoundingClientRect(),
        );
        return Array.from(document.querySelectorAll(".sk-intent")).every((intent) => {
          const r = intent.getBoundingClientRect();
          return bars.every(
            (b) => b.right <= r.left || b.left >= r.right || b.top >= r.bottom || b.bottom <= r.top,
          );
        });
      }),
    )
    .toBe(true);
  await page.getByRole("button", { name: "Back to actions" }).click();
  await expect(page.getByText("2 actions")).toBeVisible();
  if (isMobile) await page.setViewportSize(portrait);
  await shoot.click();
  const seen = await cuts(page);
  // Check actual pixels during playback. A zero-duration fade used to
  // leave the number in the document but invisible for its entire life.
  const [atImpact] = await Promise.all([
    page.waitForFunction(
      () => {
        const roll = document.querySelector(".sk-die-face[data-grade]")?.parentElement;
        const label = document.querySelector(".sk-pop > span");
        const health = document.querySelector('.sk-plate[data-id="foe_1"] .sk-bar');
        if (!label || !roll || !health || label.textContent !== "6") return false;
        const bar = health.getBoundingClientRect();
        const hit = label.getBoundingClientRect();
        const die = roll.getBoundingClientRect();
        return {
          visible: getComputedStyle(label).opacity === "1",
          above: hit.top > 0 && hit.bottom < bar.top,
          inFrame:
            die.left >= 0 && die.right <= innerWidth && die.top >= 0 && die.bottom <= innerHeight,
          beside: die.right < bar.x + bar.width / 2 || die.left > bar.x + bar.width / 2,
        };
      },
      undefined,
      { timeout: 30_000 },
    ),
    page.getByRole("button", { name: /^Fire/ }).click(),
  ]);
  expect(await atImpact.jsonValue()).toEqual({
    visible: true,
    above: true,
    inFrame: true,
    beside: true,
  });
  expect(await seen.jsonValue()).toEqual({ count: 0, flashed: false });
  await expect(page.getByText("1 action left")).toBeVisible({ timeout: 30_000 });
  expect(wrong).toEqual([]);
});

test("hurries out of the shoulder angle and keeps the next shot on the board", async ({ page }) => {
  test.setTimeout(120_000);
  const wrong = await begin(page);
  const seen = await cuts(page);
  const shoot = page.getByRole("button", { name: /^Shoot/ });
  const fire = page.getByRole("button", { name: /^Fire/ });
  await shoot.click();
  await Promise.all([
    page.waitForFunction(() => {
      const cut = document.querySelector(".sk-close-up");
      const die = document.querySelector(".sk-die-chance");
      if (!cut || !die || die.textContent !== "100%") return false;
      const rect = cut.getBoundingClientRect();
      return rect.width === innerWidth && rect.height === innerHeight;
    }),
    fire.click(),
  ]);
  await page.keyboard.down(" ");
  await expect(page.locator(".sk-close-up, .sk-optics")).toHaveCount(0);
  await expect(page.getByText("1 action left")).toBeVisible({ timeout: 30_000 });
  await page.keyboard.up(" ");
  await shoot.click();
  await fire.click();
  await expect(page.locator(".sk-die-face[data-grade]")).toBeAttached({ timeout: 30_000 });
  expect((await seen.jsonValue()).count).toBe(1);
  expect(wrong).toEqual([]);
});

test("gives somebody else their own chrome and their own move", async ({ page }) => {
  test.setTimeout(120_000);
  const wrong = await begin(page, "Lawman");
  await expect(page.getByRole("button", { name: /Sandevistan/ })).toBeEnabled();
  await page.getByRole("button", { name: /Backup/ }).click();
  await expect(page.getByText("1 action left")).toBeVisible({ timeout: 60_000 });
  await expect(page.getByRole("button", { name: /Backup/ })).toBeDisabled({ timeout: 60_000 });
  expect(wrong).toEqual([]);
});

for (const [where, warning] of [
  ["Continental Brands", "Empties your gun"],
  ["Heywood Docks", "Lines you up"],
] as const)
  test(`says what the people at ${where} are about to do, and they do it`, async ({ page }) => {
    test.setTimeout(180_000);
    const wrong = await begin(page, "Nomad", where);
    await expect(page.getByText(warning)).toBeVisible({ timeout: 30_000 });
    await page.getByRole("button", { name: /End turn/ }).click();
    await page.keyboard.down(" ");
    // The live region repeats the round in a longer turn announcement.
    await expect(page.getByText("Round 2", { exact: true })).toBeVisible({ timeout: 120_000 });
    await expect(page.getByText("2 actions")).toBeVisible({ timeout: 60_000 });
    expect(wrong).toEqual([]);
  });

test("can be played to its end with the keyboard", async ({ page, isMobile }) => {
  test.skip(isMobile, "a phone has no keyboard");
  test.setTimeout(420_000);
  // A small picture and a short fight, because a runner draws it without a graphics card.
  await page.setViewportSize({ width: 700, height: 460 });
  const wrong = await begin(page, "Exec");
  const report = page.getByText("Incident report 77-1140");
  const end = page.getByRole("button", { name: /End turn/ });
  // Held, Space hurries whatever is being shown.
  await page.keyboard.down(" ");
  const until = Date.now() + 300_000;
  while (Date.now() < until && !(await report.isVisible())) {
    // The last shot can replace this button with the report between
    // polls. Return to the loop to check the result if that happens.
    if (!(await end.isEnabled({ timeout: 500 }).catch(() => false))) {
      await page.waitForTimeout(150);
      continue;
    }
    await page.keyboard.press("1");
    const fire = page.getByRole("button", { name: /^Fire/ });
    if (await fire.isEnabled({ timeout: 400 }).catch(() => false))
      await page.keyboard.press("Enter");
    else await page.keyboard.press("Backspace");
    await page.waitForTimeout(150);
  }
  await expect(report).toBeVisible({ timeout: 30_000 });
  await page.getByRole("button", { name: /^Again/ }).click();
  await expect(page.getByText("2 actions")).toBeVisible({ timeout: 60_000 });
  expect(wrong).toEqual([]);
});
