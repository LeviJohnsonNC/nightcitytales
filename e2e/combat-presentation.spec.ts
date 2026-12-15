import { expect, test, type Page } from "@playwright/test";

test.use({
  contextOptions: { reducedMotion: "reduce" },
  launchOptions: { args: ["--enable-unsafe-swiftshader", "--disable-accelerated-2d-canvas"] },
});

// Supply the full campaign controls to the shipping board without a session or any saves.
async function mountShift(page: Page, recipe: "warehouse" | "garage", hash = "") {
  await page.route("**/src/features/dev/SceneReview.tsx*", (route) =>
    route.fulfill({
      contentType: "application/javascript",
      body: 'export {SceneReview} from "/e2e/fixtures/combatShift.tsx";',
    }),
  );
  await page.goto("/scene-review?" + recipe + hash, { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("region", { name: "Last Call evacuation" })).toBeVisible({
    timeout: 40000,
  });
}

async function loadShift(page: Page, recipe: "warehouse" | "garage") {
  await mountShift(page, recipe);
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
    for (const role of ["enforcer", "lookout"]) {
      const badge = `[data-shift="${role}"]`;
      await expect(page.locator(".combat-initiative " + badge)).toBeVisible();
      await expect(page.locator(".combat-target-list " + badge)).toBeVisible();
    }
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

test("a slow art download leaves the diagram playable and keeps the preview on first render", async ({
  page,
}, info) => {
  test.setTimeout(150000);
  const phone = info.project.name === "phone";
  await page.setViewportSize(phone ? { width: 390, height: 844 } : { width: 1382, height: 721 });
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/mercenary-animation.webp", async (route) => {
    await gate;
    await route.continue();
  });
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const svg = page.locator("svg.combat-arena");
  const view = () => svg.getAttribute("viewBox");
  let chosen;
  try {
    await mountShift(page, "warehouse");
    await expect(page.getByText("Loading art…")).toBeVisible();
    await expect(svg).toBeVisible();
    await expect(page.locator(".combat-scenic")).toHaveCount(0);
    // Waiting for art must not hide the identities or change who is targetable.
    const units = svg.locator(".combat-unit");
    for (const role of ["runner", "enforcer", "lookout", "ren", "kit", "val"]) {
      const badge = `[data-shift="${role}"]`;
      await expect(units.locator(badge)).toBeVisible();
      const actor = units.filter({ has: page.locator(badge) });
      const crew = ["ren", "kit", "val"].includes(role);
      await expect(actor).toHaveAttribute("role", crew ? "img" : "button");
      if (!phone) await expect(page.locator(".combat-initiative " + badge)).toBeVisible();
    }
    if (phone) await button("Your Move").click();
    else await page.getByRole("button", { name: /Tactical readout/ }).click();
    await button("Preview route to Receiving").click();
    await expect(button("Confirm move")).toBeEnabled();
    const start = await view();
    await button("Zoom in").click();
    await expect.poll(view).not.toBe(start);
    chosen = await view();
    await expect(page.locator(".combat-scenic")).toHaveCount(0);
  } finally {
    release();
  }
  const canvas = page.locator(".courtyard-canvas canvas");
  await expect(canvas).toBeVisible({ timeout: 90000 });
  await expect(svg.locator(".combat-unit [data-shift]:visible")).toHaveCount(0);
  await expect(button("Confirm move")).toBeEnabled();
  await expect(svg).toHaveAttribute("viewBox", chosen!);
  const first = await canvas.elementHandle();
  await button("Diagram view").click();
  await expect(canvas).toBeHidden();
  await button("Scenic view").click();
  await expect(canvas).toBeVisible();
  expect(await canvas.evaluate((node, previous) => node === previous, first)).toBe(true);
  await expect(svg).toHaveAttribute("viewBox", chosen!);
  await expect(button("Confirm move")).toBeEnabled();
  await expect
    .poll(() =>
      page.evaluate(() => performance.getEntriesByName("courtyard-start-to-display").length),
    )
    .toBe(1);
  expect(await page.evaluate(() => performance.getEntriesByName("courtyard-start").length)).toBe(1);
  expect(await page.evaluate(() => performance.getEntriesByName("courtyard-ready").length)).toBe(1);
  expect(errors).toEqual([]);
});

test("a failed art load leaves controls available and retries without a page reload", async ({
  page,
}, info) => {
  test.setTimeout(120000);
  await page.route("**/mercenary-animation.webp", (route) => route.abort(), { times: 1 });
  await mountShift(page, "garage");
  const retry = page.getByRole("button", { name: "Scenic view" });
  await expect(retry).toBeVisible({ timeout: 40000 });
  if (info.project.name === "phone") await page.getByRole("button", { name: "Your Move" }).click();
  else await page.getByRole("button", { name: /Tactical readout/ }).click();
  await page.getByRole("button", { name: "Preview route to Shop bench" }).click();
  const confirm = page.getByRole("button", { name: "Confirm move" });
  await expect(confirm).toBeEnabled();
  await retry.click();
  await expect(page.locator(".combat-scenic")).toBeVisible({ timeout: 60000 });
  await expect(confirm).toBeEnabled();
});

test("three arrivals keep their safe labels and offer a single clear walk out", async ({
  page,
}, info) => {
  await page.setViewportSize(
    info.project.name === "phone" ? { width: 844, height: 390 } : { width: 1382, height: 721 },
  );
  await mountShift(page, "warehouse", "#clear");
  const rescue = page.getByRole("region", { name: "Last Call evacuation" });
  await expect(rescue).toContainText("3 / 3 safe");
  // Three people share a pickup. Their individual last-position labels
  // belong to the units and the roster, not three overlapping map labels.
  await expect(page.locator('.combat-unit[aria-label*="Safe · R1"]')).toHaveCount(3);
  await expect(
    rescue.locator(".evac-crew > div").filter({ hasText: "Safe · R1 · Receiving" }),
  ).toHaveCount(3);
  await expect(page.locator(".evac-pin").filter({ hasText: "Receiving · 3 safe" })).toHaveCount(1);
  await expect(
    page.locator(".combat-markers .combat-marker-label.is-status").filter({ hasText: "Safe" }),
  ).toHaveCount(0);
  await expect(page.locator('[data-route="walk-out"]')).toHaveCount(1);
  await rescue.getByRole("button", { name: /Read crew replies/ }).click();
  const radio = page.getByRole("dialog", { name: /Crew replies/ });
  await expect(radio).toContainText("Keeping the channel open");
  await expect(radio).toContainText("right behind me");
  await expect(radio).toContainText("Still got you on the radio");
  await expect(radio.getByText(/Round 1 · Receiving/)).toHaveCount(3);
  await page.keyboard.press("Escape");
  await expect(page).toHaveURL(/#clear$/);
  const leave = rescue.getByRole("button", { name: /Walk out via/ });
  await expect(leave).toBeInViewport({ ratio: 1 });
  await page.screenshot({ path: info.outputPath("rescue.png") });
  await leave.click();
  await expect(page).toHaveURL(/#walk-out$/);
});

test("a guarded floor keeps Walk out unavailable after refresh", async ({ page }) => {
  await mountShift(page, "garage", "#guarded");
  const rescue = page.getByRole("region", { name: "Last Call evacuation" });
  for (const refresh of [false, true]) {
    if (refresh) await page.reload({ waitUntil: "domcontentloaded" });
    await expect(rescue).toContainText("3 / 3 safe");
    await expect(rescue.getByRole("button", { name: /Walk out via/ })).toHaveCount(0);
    await expect(rescue.getByRole("button", { name: /Preview route to/ })).toHaveCount(2);
    await expect(page.locator('[data-route="walk-out"]')).toHaveCount(0);
  }
});

test("a shared amber stop previews a Move even over the enforcer", async ({ page }, info) => {
  const touch = info.project.name === "phone";
  await page.setViewportSize(touch ? { width: 390, height: 844 } : { width: 1382, height: 721 });
  await mountShift(page, "garage", "#overlap");
  await expect(page.locator(".combat-scenic")).toBeVisible({ timeout: 90000 });
  if (!touch) await page.getByRole("button", { name: /Tactical readout/ }).click();
  const svg = page.locator("svg.combat-arena");
  const unit = svg.locator('.combat-unit[aria-label^="Street enforcer"]');
  const stop = svg.locator('[data-route="blocked"] circle').first();
  const confirm = page.getByRole("button", { name: "Confirm move", exact: true });
  const pressStop = async () => {
    await expect(stop).toBeInViewport();
    const rect = (await stop.boundingBox())!;
    const x = rect.x + rect.width / 2,
      y = rect.y + rect.height / 2;
    if (touch) await page.touchscreen.tap(x, y);
    else await page.mouse.click(x, y);
    await expect(unit).toHaveAttribute("aria-pressed", "false");
    await expect(confirm).toBeEnabled();
    await expect(page).toHaveURL(/#overlap$/);
  };
  await pressStop();
  await page.keyboard.press("Escape");
  // Deliberate selection is still possible through the accessible unit.
  await unit.focus();
  await page.keyboard.press("Enter");
  await expect(unit).toHaveAttribute("aria-pressed", "true");
  await pressStop();
  await expect(svg.locator('[data-route="blocked"] circle')).toHaveCount(1);
  await page.keyboard.press("Escape");
  await expect(confirm).not.toBeVisible();
  await page.getByRole("button", { name: "Diagram view" }).click();
  await page.getByRole("button", { name: "Zoom in" }).click();
  await pressStop();
  await page.screenshot({ path: info.outputPath("shared-stop.png") });
  await page.keyboard.press("Escape");
  const shortcut = svg.getByRole("button", { name: /Preview move.*blocked/i });
  await shortcut.focus();
  await page.keyboard.press("Enter");
  await expect(confirm).toBeEnabled();
  await expect(page).toHaveURL(/#overlap$/);
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#overlap-move-17-21$/);
});

test("Escape at Tactical readout disarms the stop across views and touch can cancel", async ({
  page,
}, info) => {
  const phone = info.project.name === "phone";
  await page.setViewportSize(phone ? { width: 844, height: 390 } : { width: 1382, height: 721 });
  await mountShift(page, "garage", "#overlap");
  await expect(page.locator(".combat-scenic")).toBeVisible({ timeout: 60000 });
  const readout = page.getByRole("button", { name: /Tactical readout/ });
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const stop = page.locator('[data-route="blocked"] circle').first();
  const choose = async () => {
    const rect = (await stop.boundingBox())!;
    const x = rect.x + rect.width / 2,
      y = rect.y + rect.height / 2;
    if (phone) await page.touchscreen.tap(x, y);
    else await page.mouse.click(x, y);
    await expect(page).toHaveURL(/#overlap$/);
  };
  const cancel = button("Cancel move");
  const confirm = button("Confirm move");
  await choose();
  await readout.click();
  await readout.focus();
  await expect(confirm).toBeEnabled();
  await page.keyboard.press("Escape");
  await expect(confirm).not.toBeVisible();
  await button("Diagram view").click();
  await choose();
  await expect(cancel).toBeInViewport({ ratio: 1 });
  if (phone) await expect(page.locator(".combat-map-hint")).toBeHidden();
  const replies = page.getByRole("button", { name: /Read crew replies/ });
  await replies.click();
  await expect(page.getByRole("dialog", { name: /Crew replies/ })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: /Crew replies/ })).toBeHidden();
  await expect(confirm).toBeEnabled();
  await button("Scenic view").click();
  // Keeping the preview to compare views must not silently confirm it.
  await choose();
  await expect(confirm).toBeEnabled();
  if (phone) await cancel.tap();
  else await cancel.click();
  await expect(confirm).not.toBeVisible();
  await choose();
  await expect(confirm).toBeEnabled();
  await confirm.click();
  await expect(page).toHaveURL(/#overlap-move-17-21$/);
});

test("a return after an Action previews the remaining squares and needs confirmation", async ({
  page,
}, info) => {
  await mountShift(page, "garage", "#split");
  const back = page.getByRole("button", { name: "Move back · costs 2 squares · 4 squares left" });
  await back.click();
  await expect(page.locator(".combat-destination-readout")).toContainText(
    "2 squares left. Enough to move back.",
  );
  await page.getByRole("button", { name: "Cancel move", exact: true }).click();
  await expect(page).toHaveURL(/#split$/);
  await back.click();
  await expect(page).toHaveURL(/#split$/);
  if (info.project.name === "phone") {
    await page.getByRole("button", { name: "Confirm move", exact: true }).tap();
  } else {
    await expect(page.locator("svg.combat-arena")).toBeFocused();
    await page.keyboard.press("Enter");
  }
  await expect(page).toHaveURL(/#split-move-17-21$/);
});

test("a declared watch names the first crossing and offers a shorter preview in either view", async ({
  page,
}, info) => {
  await mountShift(page, "garage", "#watch");
  await expect(page.locator(".combat-scenic")).toBeVisible({ timeout: 90000 });
  const strip = page.locator(".watch-row .watch-strip");
  await expect(strip).toContainText("Watching Shop bench");
  await strip.click();
  await expect(page.getByRole("dialog")).toContainText("first striped square");
  await page.keyboard.press("Escape");
  const board = page.locator("svg.combat-arena");
  await board.focus();
  for (let i = 0; i < 5; i++) await page.keyboard.press("ArrowRight");
  await expect(strip).toContainText("Reacts on step 4");
  await expect(strip).toContainText(/\d+% to hit you/);
  const ring = page.locator(".combat-reaction-point");
  await expect(ring).toBeVisible();
  await page.getByRole("button", { name: "Diagram view" }).click();
  await expect(ring).toBeVisible();
  await expect(strip).toContainText("Reacts on step 4");
  if (info.project.name === "phone") await page.setViewportSize({ width: 844, height: 390 });
  const stop = page.getByRole("button", { name: "Stop short" });
  await expect(stop).toBeInViewport({ ratio: 0.99 });
  await expect(strip).toBeInViewport({ ratio: 0.99 });
  const overlaps = await stop.evaluate((el) => {
    const a = el.getBoundingClientRect(),
      b = document.querySelector(".watch-row .watch-strip")!.getBoundingClientRect();
    return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
  });
  expect(overlaps).toBe(false);
  if (info.project.name === "phone") {
    const confirm = page
      .getByRole("button", { name: "Confirm move", exact: true })
      .filter({ visible: true })
      .first();
    await expect(confirm).toBeInViewport({ ratio: 0.99 });
    await expect
      .poll(() =>
        confirm.evaluate((el) => {
          const a = el.getBoundingClientRect(),
            b = document.querySelector(".watch-row")!.getBoundingClientRect();
          return (
            a.bottom <= b.top + 0.5 &&
            [a.top + 3, a.bottom - 3].every((y) =>
              el.contains(document.elementFromPoint(a.x + a.width / 2, y)),
            )
          );
        }),
      )
      .toBe(true);
  }
  if (info.project.name === "phone") await stop.tap();
  else await stop.click();
  await expect(strip).toContainText("Route avoids watch");
  await expect(ring).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Cancel move" })).toBeEnabled();
  await expect(page).toHaveURL(/#watch$/);
});

test("holding requires an explicit target and trigger confirmation and respects initiative", async ({
  page,
}, info) => {
  await mountShift(page, "garage", "#watch");
  const hold = page.getByRole("button", { name: "Hold Action", exact: true });
  await expect(hold).toBeInViewport({ ratio: 1 });
  await hold.click();
  const modal = page.getByRole("dialog");
  await expect(modal).toContainText("Street enforcer");
  await expect(modal).not.toContainText("Night lookout");
  await modal.getByRole("button", { name: /Closes in/ }).click();
  await page.keyboard.press("Escape");
  await expect(page).toHaveURL(/#watch$/);
  await hold.click();
  if (info.project.name === "phone") await page.setViewportSize({ width: 844, height: 390 });
  await modal.getByRole("button", { name: /Closes in/ }).click();
  await modal.getByRole("button", { name: /Hold for Street enforcer/ }).click();
  await expect(page).toHaveURL(/#watch-hold-raider_one-closer$/);
});

test("Close Contact requires a free square and explicit confirmation on both screens", async ({
  page,
}, info) => {
  await mountShift(page, "garage", "#contact");
  const open = page.getByRole("button", { name: "Close Contact", exact: true });
  await open.click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("button", { name: "Roll · Grab" })).toBeEnabled();
  await dialog.getByRole("button", { name: "Restrain", exact: true }).click();
  await expect(dialog.getByRole("button", { name: "Roll · Restrain" })).toBeDisabled();
  await dialog.getByRole("button", { name: "Shove", exact: true }).click();
  const land = dialog.getByRole("button", { name: "Land at 15, 13" });
  await expect(dialog.getByRole("button", { name: "Land at 11, 13" })).toHaveCount(0);
  const confirm = dialog.getByRole("button", { name: "Confirm · Shove" });
  await expect(confirm).toBeDisabled();
  await land.click();
  await expect(confirm).toBeEnabled();
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(page).toHaveURL(/#contact$/);
  await open.click();
  await dialog.getByRole("button", { name: "Shove", exact: true }).click();
  await land.click();
  if (info.project.name === "phone") await page.setViewportSize({ width: 844, height: 390 });
  await expect(dialog).toBeVisible();
  expect(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
  if (info.project.name === "phone") await confirm.tap();
  else await confirm.click();
  await expect(page).toHaveURL(/#contact-shove-raider_one-15-13$/);
});

test("Protect someone previews position separately and rolls only for the reviewed pair", async ({
  page,
}, info) => {
  if (info.project.name === "phone") await page.setViewportSize({ width: 390, height: 844 });
  await mountShift(page, "garage", "#protect");
  await page.getByRole("button", { name: /Try something/i }).click();
  await page.getByRole("button", { name: /Protect someone/ }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Your protective idea").fill("I challenge the enforcer to protect Val");
  await dialog.getByRole("button", { name: "Review", exact: true }).click();
  await expect(dialog.getByRole("button", { name: "Val Reed", pressed: true })).toBeVisible();
  const roll = dialog.getByRole("button", { name: /Roll · Challenge · Street enforcer/i });
  await expect(roll).toBeEnabled();
  await expect(dialog.getByRole("button", { name: "On a win", pressed: true })).toBeVisible();
  await dialog.getByRole("button", { name: "Now", exact: true }).click();
  await expect(dialog.getByRole("img", { name: /Top view · Val/ })).toBeVisible();
  await dialog.getByRole("button", { name: "On a win" }).click();
  await dialog.locator(".protect-stops button").first().click();
  await expect(page.locator("[data-projected-person=shift_val]")).toHaveCount(1);
  await expect(page.getByRole("button", { name: "Confirm move" })).toBeEnabled();
  await expect(page.getByRole("button", { name: "Cancel move" })).toBeEnabled();
  await expect(page).toHaveURL(/#protect$/);
  await page.getByRole("button", { name: /Your plan/i }).click();
  await page.getByRole("button", { name: /Return to plan · Val/ }).click();
  if (info.project.name === "phone") await page.setViewportSize({ width: 844, height: 390 });
  await expect(roll).toBeEnabled();
  await dialog.getByLabel("Your protective idea").fill("I protect Kit instead");
  await expect(roll).toBeDisabled();
  await dialog.getByLabel("Your protective idea").fill("I challenge the enforcer to protect Val");
  if (info.project.name === "phone") await roll.tap();
  else await roll.click();
  await expect(page).toHaveURL(/#shift_val-raider_one-persuasion$/);
});

test("Moving with a grip warns before spending anything", async ({ page }) => {
  await mountShift(page, "garage", "#grip");
  const board = page.locator("svg.combat-arena");
  await board.focus();
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByText(/Moving releases Street enforcer/i).first()).toBeVisible();
  await expect(page).toHaveURL(/#grip$/);
});

test("rejected corrections keep the last reviewed pair locked until restored", async ({ page }) => {
  await page.route("**/src/features/gm/protectionIdea.server.ts*", (route) =>
    route.fulfill({
      contentType: "application/javascript",
      body: `export async function protectionIdeaFn(){return {failure:"timeout"}}
      export async function sceneIdeaFn(){throw Error("unexpected reader")}`,
    }),
  );
  await mountShift(page, "garage", "#protect");
  await page.getByRole("button", { name: /Try something/i }).click();
  await page.getByRole("button", { name: /Protect someone/ }).click();
  const dialog = page.getByRole("dialog");
  const box = dialog.getByLabel("Your protective idea");
  const submit = dialog.getByRole("button", { name: "Review", exact: true });
  const roll = dialog.getByRole("button", { name: /Roll · Challenge · Street enforcer/i });
  const original = "I challenge the enforcer to protect Val";
  await box.fill(original);
  await submit.click();
  await expect(roll).toBeEnabled();
  for (const line of ["A little falsetto on the last note", "An operatic flourish at the end"]) {
    await box.fill(line);
    await submit.click();
    await expect(dialog).toContainText("AI review timed out");
    await expect(dialog.getByRole("button", { name: "Val Reed", pressed: true })).toBeVisible();
    await expect(roll).toBeDisabled();
  }
  await dialog.getByRole("button", { name: "Restore previous review" }).click();
  await expect(box).toHaveValue(original);
  await expect(roll).toBeEnabled();
  await expect(page).toHaveURL(/#protect$/);
});

test("a rescue revision changes only the named worker or listener", async ({ page }, info) => {
  if (info.project.name === "phone") await page.setViewportSize({ width: 390, height: 844 });
  await mountShift(page, "garage", "#protect");
  await page.getByRole("button", { name: /Try something/i }).click();
  await page.getByRole("button", { name: /Protect someone/ }).click();
  const dialog = page.getByRole("dialog");
  const review = async (text: string, person: string, listener: string) => {
    await dialog.getByLabel("Your protective idea").fill(text);
    await dialog.getByRole("button", { name: "Review", exact: true }).click();
    for (const name of [person, listener])
      await expect(dialog.getByRole("button", { name, pressed: true })).toBeVisible();
    await expect(page).toHaveURL(/#protect$/);
  };
  await review(
    "I want to protect Val Reed from the Street enforcer instead.",
    "Val Reed",
    "Street enforcer",
  );
  await review("I challenge the enforcer to protect Val", "Val Reed", "Street enforcer");
  await review("Kit instead.", "Kit Flores", "Street enforcer");
  await expect(
    dialog.getByRole("button", { name: /Roll · Challenge · Street enforcer/i }),
  ).toBeEnabled();
  if (info.project.name === "phone") await page.setViewportSize({ width: 844, height: 390 });
  await review("Aim it at the Night lookout instead.", "Kit Flores", "Night lookout");
  await expect(
    dialog.getByRole("button", { name: /Roll · Challenge · Night lookout/i }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page).toHaveURL(/#protect$/);
});

test("a performed distraction stays intact through detailed corrections", async ({
  page,
}, info) => {
  await mountShift(page, "garage", "#protect");
  await page.getByRole("button", { name: /Try something/i }).click();
  await page.getByRole("button", { name: /Protect someone/ }).click();
  const dialog = page.getByRole("dialog");
  async function review(text: string, person: string, opponent: string) {
    await dialog.getByLabel("Your protective idea").fill(text);
    await dialog.getByRole("button", { name: "Review", exact: true }).click();
    for (const name of [person, opponent, /Make a scene/])
      await expect(dialog.getByRole("button", { name, pressed: true })).toBeVisible();
  }
  const first =
    "I imitate a reversing truck alarm so the Night lookout turns to me and Ren Seo can slip past.";
  await review(first, "Ren Seo", "Night lookout");
  await review(
    "Keep the truck impression but give Kit that opening instead.",
    "Kit Flores",
    "Night lookout",
  );
  if (info.project.name === "phone") await page.setViewportSize({ width: 844, height: 390 });
  await review(
    "I’m acting hurt for the Street enforcer instead, same person needs cover.",
    "Kit Flores",
    "Street enforcer",
  );
  await dialog.getByText(/Earlier wording/).click();
  await expect(dialog.getByText(first, { exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page).toHaveURL(/#protect$/);
});
