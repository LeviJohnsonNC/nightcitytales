import { expect, test } from "@playwright/test";

test("compare pickup approaches on the warehouse board", async ({ page }) => {
  test.setTimeout(150_000);
  await page.goto("/scene-review?job=manifest&seed=1", { waitUntil: "domcontentloaded" });
  const contrast = page.getByRole("button", { name: /Pickup out of sight.*8 sq · later Move/ });
  const closest = page.getByRole("button", { name: /Closest pickup.*6 sq · this Move/ });
  const preview = page.locator(".combat-callout-act");
  await expect(contrast).toContainText("First stop exposed", { timeout: 90_000 });
  await expect(contrast).toContainText("Pickup available");
  await expect(closest).toContainText("On arrival · exposed");
  await expect(page.getByText("Depot guard is guarding the rack")).toBeVisible();
  if (page.viewportSize()!.width >= 600) {
    const board = page.getByRole("group", { name: /Angled battlefield/ });
    await expect(board.getByText("Manifest rack", { exact: true })).toBeInViewport();
    await expect(board.getByText("Loading exit", { exact: true })).toBeInViewport();
  }
  await closest.click();
  await expect(closest).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".combat-later-path")).toHaveCount(0);
  await expect(page.getByText("Inspect another square or approach")).toBeVisible();
  await expect(preview).toContainText("In sight of Depot guard");
  await expect(preview).toContainText("take manifest for 1 Action");
  // At the outer edge an auto-width absolute callout can shrink and wrap.
  // Feeding that changed measurement back into placement can oscillate.
  const widths = await page.locator(".combat-callout").evaluate((card) => {
    const style = (card as HTMLElement).style;
    const previous = style.left;
    style.left = "50%";
    const center = card.getBoundingClientRect().width;
    style.left = "99%";
    const edge = card.getBoundingClientRect().width;
    style.left = previous;
    return { center, edge };
  });
  expect(widths.edge).toBe(widths.center);

  await contrast.click();
  await expect(contrast).toHaveAttribute("aria-pressed", "true");
  await expect(closest).toHaveAttribute("aria-pressed", "false");
  await expect(page.locator(".combat-later-path")).toBeVisible();
  await expect(page.locator(".combat-approach-overlay text")).toHaveText("Pickup out of sight");
  await expect
    .poll(async () => {
      const [card, route] = await Promise.all([
        preview.boundingBox(),
        page.locator(".combat-approach-overlay").boundingBox(),
      ]);
      return (
        !!card &&
        !!route &&
        (card.y + card.height <= route.y ||
          route.y + route.height <= card.y ||
          card.x + card.width <= route.x ||
          route.x + route.width <= card.x)
      );
    })
    .toBe(true);
  await expect(preview).toContainText("Stop this Move");
  await expect(preview).toContainText("Pickup out of sight · 2 more squares");
  // Both approaches pass the exposed rack square at MOVE 6. Only the final pickup is screened.
  await expect(preview).toContainText("In sight of Depot guard");
  await expect(preview).toContainText("take manifest for 1 Action");
  await closest.click();
  await expect(page.locator(".combat-later-path")).toHaveCount(0);
  await expect(preview).not.toContainText("2 more squares");
  await page.getByLabel("Variation").selectOption("3");
  await expect(
    page
      .getByRole("region", { name: "Warehouse objective" })
      .getByRole("button", { name: /Manifest rack.*11 sq · later Move/ }),
  ).toBeVisible();
  await expect(contrast).toHaveCount(0);
  await expect(page.locator(".combat-shutter-slab")).toBeVisible();
  await expect(page).toHaveURL(/seed=3/);
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(page.getByRole("combobox", { name: "Place", exact: true })).toHaveValue("manifest");
  await expect(page.getByRole("combobox", { name: "Variation", exact: true })).toHaveValue("3");
});

test("the preview for the second turn still offers a screened pickup", async ({ page }) => {
  test.setTimeout(150_000);
  await page.goto("/scene-review?job=manifest&seed=1", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "Save review", exact: true }).click();
  await expect(page.getByText("Review snapshot saved in this browser.")).toBeVisible();
  await page.evaluate(() => {
    const key = "nct-scene-review-v1";
    const saved = JSON.parse(localStorage.getItem(key)!);
    // Variation 1 after the player walks to the exposed pickup and the guard takes its turn.
    saved.positions = [
      { x: 13, y: 5 },
      { x: 13, y: 9 },
    ];
    localStorage.setItem(key, JSON.stringify(saved));
  });
  await page.getByRole("button", { name: "Load review", exact: true }).click();
  await expect(page.getByText("Restored saved geometry, positions and damage.")).toBeVisible();
  const screened = page.getByRole("button", { name: /Pickup out of sight.*2 sq · this Move/ });
  await expect(screened).toContainText("On arrival · out of sight");
  await screened.click();
  await expect(screened).toHaveAttribute("aria-pressed", "true");
  const callout = page.locator(".combat-callout-act");
  await expect(callout).toContainText("2 squares");
  await expect(callout).toContainText("Out of enemy sight");
  await expect(callout).toContainText("take manifest for 1 Action");
});

test("the western escape preview reports the Move cost in squares", async ({ page }) => {
  test.setTimeout(150_000);
  await page.goto("/scene-review?job=manifest&seed=3", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "Save review", exact: true }).click();
  await expect(page.getByText("Review snapshot saved in this browser.")).toBeVisible();
  await page.evaluate(() => {
    const key = "nct-scene-review-v1";
    const saved = JSON.parse(localStorage.getItem(key)!);
    // Cross-aisle rack and guard positions from the closed-shutter escape.
    saved.positions = [
      { x: 9, y: 9 },
      { x: 5, y: 19 },
    ];
    localStorage.setItem(key, JSON.stringify(saved));
  });
  await page.getByRole("button", { name: "Load review", exact: true }).click();
  await expect(page.getByText("Restored saved geometry, positions and damage.")).toBeVisible();

  await expect(page.getByRole("button", { name: "Move 6 squares", exact: true })).toBeVisible();
  await page.getByRole("button", { name: /Tactical readout/ }).click();
  await page.getByRole("button", { name: "Loading exit", exact: true }).click();
  const preview = page.locator(".combat-callout-act");
  await expect(preview.getByText("5.5 squares · 0 left", { exact: true })).toBeVisible();
  const readout = page.getByRole("complementary", { name: "Tactical readout" });
  await expect(readout.locator(".combat-big-number")).toHaveText(/^[\s]*5\.5\s*squares\s*$/);
});

test("the move preview leaves other squares selectable", async ({ page }) => {
  test.setTimeout(150_000);
  await page.goto("/scene-review?job=manifest&seed=1", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "Diagram view" }).click();
  const closest = page.getByRole("button", { name: /Closest pickup/ });
  await closest.click();
  await expect(closest).toHaveAttribute("aria-pressed", "true");

  const card = page.locator(".combat-callout");
  await expect(card).toBeVisible();
  await expect(page.locator(".combat-square.is-chosen")).toHaveCount(1);
  // On phones the review controls can leave the map below the viewport.
  // elementFromPoint only sees squares that are actually on screen.
  await page.locator("svg.combat-arena").scrollIntoViewIfNeeded();
  const docked = page.viewportSize()!.width <= 900;
  const destination = await card.evaluate((preview, docked) => {
    const host = (preview as HTMLElement).offsetParent!;
    const { left, top } = host.getBoundingClientRect();
    const squares = host.querySelectorAll<SVGPolygonElement>(".combat-square:not(.is-chosen)");
    for (const square of squares) {
      const { x, y, width, height } = square.getBoundingClientRect();
      const center = { x: x + width / 2, y: y + height / 2 };
      const hit = document.elementFromPoint(center.x, center.y);
      if (!hit?.closest(".combat-arena") || hit.closest(".combat-unit, [role='button']")) continue;
      // Place the card directly over the destination so the hit test is
      // deterministic even when the camera and callout placement change.
      if (!docked)
        Object.assign((preview as HTMLElement).style, {
          left: `${center.x - left}px`,
          top: `${center.y - top}px`,
          transform: "translate(-50%, -50%)",
        });
      return { ...center, polygon: square.getAttribute("points")! };
    }
    throw new Error("No reachable ground square visible");
  }, docked);
  const box = (await card.boundingBox())!;
  if (docked) {
    const arena = (await page.locator("svg.combat-arena").boundingBox())!;
    expect(box.y).toBeGreaterThanOrEqual(arena.y + arena.height - 0.5);
  } else {
    expect(destination.x).toBeGreaterThan(box.x);
    expect(destination.x).toBeLessThan(box.x + box.width);
    expect(destination.y).toBeGreaterThan(box.y);
    expect(destination.y).toBeLessThan(box.y + box.height);
  }
  await page.mouse.click(destination.x, destination.y);
  await expect(page.locator(".combat-square.is-chosen")).toHaveAttribute(
    "points",
    destination.polygon,
  );
  await expect(closest).toHaveAttribute("aria-pressed", "false");
});
