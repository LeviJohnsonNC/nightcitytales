import { test, expect } from "@playwright/test";
import {
  browse,
  brief,
  buyFromSearch,
  button,
  follow,
  openLife,
  state,
} from "./fixtures/shoppingBrowser";

test("repeat a compatible refill in two taps from Life and recover a lost payment reply", async ({
  page,
}) => {
  const done = await openLife(page, "place=d3&refill");
  await browse(page);
  const before = await brief(page);
  const refill = button(page, /Refill.*20 rounds/);
  await expect(refill).toBeInViewport();
  await page.evaluate(() => {
    window.localCounter.fail = "lost";
  });
  await refill.click();
  const confirm = button(page, "Confirm refill · 20eb");
  await expect(confirm).toBeEnabled();
  await confirm.click();
  await expect(page.getByRole("dialog")).toBeHidden();
  const bought = await brief(page);
  expect(bought.money).toBe(before.money - 20);
  expect(bought.purchases).toHaveLength(2);
  expect(bought.items).toEqual(
    expect.arrayContaining([expect.objectContaining({ item_id: "basic_ammo", quantity: 20 })]),
  );
  expect(bought.minute).toBeGreaterThan(before.minute);
  await refill.click();
  await confirm.click();
  await expect(page.getByRole("dialog")).toBeHidden();
  const again = await brief(page);
  expect(again.money).toBe(bought.money - 20);
  expect(again.minute).toBe(bought.minute);
  expect(again.items.find((i) => i.item_id === "basic_ammo")?.quantity).toBe(40);
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(page.locator("#life-intent")).toBeVisible({ timeout: 45000 });
  expect(await brief(page)).toEqual(again);
  await done();
});

test("one Escape leaves the refill, the next leaves the shop with reduced motion", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const done = await openLife(page, "place=d3&refill");
  await browse(page);
  const before = await brief(page);
  const refill = button(page, /Refill.*20 rounds/);
  await refill.click();
  await expect(button(page, "Confirm refill · 20eb")).toBeEnabled();
  await page.keyboard.press("Escape");
  await expect(refill).toBeFocused();
  await expect(page.getByRole("dialog")).toBeHidden();
  await page.keyboard.press("Escape");
  await expect(button(page, "Browse the counter")).toBeVisible();
  expect(await brief(page)).toEqual(before);
  await done();
});

test("follow a genuine Swap lead, ask what helps a friend, play Rabbit and leave with it", async ({
  page,
}) => {
  const done = await openLife(page, "place=g6&week=8&wallet=50");
  await follow(page, /Visit The Swap/, /Still here · See Rabbit/);
  const before = await brief(page);
  const lookup = await buyFromSearch(page, "Fifty eddies. What if a gunner pins my friend?");
  await expect(lookup.locator("li")).toHaveCount(2);
  const modal = page.getByRole("dialog");
  await button(modal, "Run it").click();
  await expect(modal).toContainText(/pin/i);
  await button(modal, /Review price/).click();
  expect(await brief(page)).toEqual(before);
  await button(modal, "Buy · 50eb").click();
  await expect(modal).toContainText("Added to your inventory");
  await expect(modal).toContainText("50 eb");
  await button(modal, /Keep shopping/i).click();
  await expect(modal).toBeHidden();
  await expect(lookup.getByRole("searchbox")).toHaveValue(/gunner/);
  await expect(lookup.locator("li")).toHaveCount(1);
  expect((await state(page)).vitals.eurobucks).toBe(0);
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(page.locator("#life-intent")).toBeVisible({ timeout: 60000 });
  await browse(page);
  expect((await state(page)).inventory.filter((i) => i.item_id === "rabbit")).toHaveLength(1);
  await expect(page.locator(".counter-feature")).not.toContainText("Rabbit");
  await button(page, "Orders").click();
  await expect(page.locator(".swap-orders article")).toContainText("Rabbit");
  await done();
});

test("the Swap still trades after Marrow dies without putting him back behind the counter", async ({
  page,
}) => {
  const done = await openLife(page, "place=g6&week=8&wallet=50&successor");
  const tip = page.getByRole("complementary", { name: "Word around town" });
  await expect(tip).toContainText("Rabbit");
  await expect(tip).not.toContainText("Marrow");
  await follow(page, /Visit The Swap/, /Still here · See Rabbit/);
  await expect(page.locator(".swap")).toBeVisible();
  await expect(page.locator(".swap-stage")).not.toContainText("Marrow");
  await expect(page.locator(".swap-line")).not.toContainText("Marrow");
  await expect(button(page, /Ask Marrow/)).toHaveCount(0);
  await button(page, "Run it").click();
  const bench = page.getByRole("dialog");
  await button(bench, "Mind the coffee").click();
  await expect(bench).toContainText(/coffee mug/);
  await expect(bench).not.toContainText("Marrow");
  await button(bench, /Review price/).click();
  await expect(bench).not.toContainText("Marrow");
  await expect(button(bench, "Buy · 50eb")).toBeEnabled();
  await done();
});

for (const balance of [399, 400, 425])
  test(
    "a 500eb rifle, 100eb deposit and " + balance + "eb for collection after reload",
    async ({ page }) => {
      const done = await openLife(page, "place=d3&regular&wallet=" + (balance + 100));
      await browse(page);
      const before = await brief(page);
      const lookup = await buyFromSearch(page, "assault rifle");
      const modal = page.getByRole("dialog");
      await expect(button(modal, "Buy · 500eb")).toBeVisible();
      if (balance === 425) {
        await button(modal, "Try on range").click();
        await expect(modal).toContainText("Heavy Pistol");
        const odds = modal.locator(".counter-reading strong").first();
        const screened = await odds.innerText();
        await button(modal, "Open lane").click();
        await expect(odds).not.toHaveText(screened);
        await button(modal, "30 m").click();
        await page.keyboard.press("Escape");
        await expect(lookup.locator("li button").first()).toBeFocused();
        await expect(lookup.getByRole("searchbox")).toHaveValue("assault rifle");
        expect(await brief(page)).toEqual(before);
        await lookup.locator("li button").first().click();
        await expect(button(modal, "Buy · 500eb")).toBeVisible();
      }
      await modal.getByRole("radio", { name: /Hold for me/ }).check();
      await button(modal, "Pay deposit · 100eb").click();
      await expect(modal).toBeHidden();
      const held = await brief(page);
      expect(held.money).toBe(balance);
      expect(held.minute).toBe(before.minute);
      expect(held.holds).toHaveLength(1);
      expect(held.items).toEqual(before.items);
      await page.reload({ waitUntil: "domcontentloaded" });
      await expect(page.locator("#life-intent")).toBeVisible({ timeout: 90000 });
      await browse(page);
      const pickup = page.locator(".swap-pickup");
      await expect(pickup).toContainText("Assault Rifle");
      await expect(pickup).toContainText("500 eb");
      await expect(pickup).toContainText("−100 eb");
      const collect = button(pickup, /Pay 400 eb & collect/);
      if (balance === 399) {
        await expect(collect).toBeDisabled();
        expect(await brief(page)).toEqual(held);
      } else {
        await collect.click();
        await button(modal, /Keep shopping/).click();
        await expect(modal).toBeHidden();
        const after = await brief(page);
        expect(after.money).toBe(balance - 400);
        expect(after.items.filter((i) => i.item_id === "assault_rifle")).toHaveLength(1);
        expect(after.purchases).toHaveLength(1);
        expect(after.minute).toBeGreaterThan(held.minute);
      }
      await done();
    },
  );

test("a changed balance forces a second confirmation and only a deliberate swap replaces worn armor", async ({
  page,
}) => {
  const done = await openLife(page, "place=a13&armor&wallet=500");
  await browse(page);
  await buyFromSearch(page, "light armorjack");
  const modal = page.getByRole("dialog");
  const wear = modal.getByRole("checkbox", { name: /Wear now and pack Leathers/i });
  await expect(wear).not.toBeChecked();
  await page.evaluate(() => {
    window.localCounter.fail = "changed";
  });
  await button(modal, "Buy · 100eb").click();
  await expect(modal).toContainText("The deal changed.");
  const afterRace = await brief(page);
  expect(afterRace.money).toBe(499);
  expect(afterRace.purchases).toHaveLength(0);
  await expect(modal).toContainText("399eb after");
  await button(modal, "Buy · 100eb").click();
  await expect(modal).toBeHidden();
  expect((await brief(page)).items.filter((i) => i.equipped).map((i) => i.item_id)).toEqual([
    "leathers",
  ]);
  await buyFromSearch(page, "kevlar");
  await wear.check();
  await button(modal, "Buy · 50eb").click();
  await expect(modal).toBeHidden();
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(page.locator("#life-intent")).toBeVisible({ timeout: 30000 });
  const bought = await brief(page);
  expect(bought.items.filter((i) => i.equipped).map((i) => i.item_id)).toEqual(["kevlar"]);
  expect(bought.money).toBe(349);
  await done();
});

test("follow the sun, try it in the current apartment and reload a single paid delivery", async ({
  page,
}) => {
  const phone = page.viewportSize()!.width < 650;
  await page.setViewportSize(phone ? { width: 390, height: 844 } : { width: 1366, height: 768 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(() => localStorage.setItem("scene-graphics", "performance"));
  const done = await openLife(page, "place=g6&week=3");
  test.setTimeout(360_000);
  page.setDefaultTimeout(40_000);
  await follow(page, /Visit Steve.s Shed/, /Still here · See Borrowed Sun/);
  const before = await brief(page);
  const modal = page.getByRole("dialog");
  await button(page, "See at home").first().click();
  await expect(modal.locator(".counter-canvas canvas")).toBeVisible();
  await button(modal, "Lights off").click({ timeout: 100_000 });
  await button(modal, "Whole room").click();
  await button(modal, "Show without piece").click();
  await expect(modal.getByRole("img", { name: /Current room/ })).toBeVisible();
  await button(modal, "Show with piece").click();
  await button(modal, "Back to counter").click();
  await expect(modal).toBeHidden();
  expect(await brief(page)).toEqual(before);
  await button(page.locator(".swap-checkout"), /Review Borrowed Sun/).click();
  await button(modal, "Buy · 100eb").click();
  await expect(button(modal, /Go home · \d+ min/)).toBeVisible();
  const delivered = await brief(page);
  expect(delivered.room).toMatchObject({ bill: null });
  const boxes = (delivered.room as { room: { boxes: { good: string }[] } }).room.boxes;
  expect(boxes.filter((box) => box.good === "borrowed_sun")).toMatchObject([
    { origin: { vendorId: "home@h3", seller: "Steve's Shed", day: before.day, price: 100 } },
  ]);
  expect(delivered.money).toBe(before.money - 100);
  expect(delivered.items).toEqual(before.items);
  await button(page, /Go home · \d+ min/).click();
  await button(page, "Decorate").click({ timeout: 80000 });
  await button(page, /Boxes \(/).click({ timeout: 80000 });
  await button(page, /Borrowed Sun/)
    .first()
    .click({ timeout: 80000 });
  // A clear patch of floor in the fixture's studio, below the bed.
  if (phone) await page.touchscreen.tap(144, 337);
  else await page.mouse.click(623, 276);
  const placed = async () => {
    const room = (await brief(page)).room as {
      room: { items: { id: number; good: string; on: boolean; x: number; y: number }[] };
    };
    return room.room.items.find((i) => i.good === "borrowed_sun");
  };
  await expect.poll(placed, { timeout: 20000 }).toMatchObject({
    on: true,
    origin: { seller: "Steve's Shed", day: before.day, price: 100 },
  });
  const lamp = await placed();
  await button(page, "Done").click();
  await page.reload({ waitUntil: "domcontentloaded" });
  await button(page, "Your place").click({ timeout: 40000 });
  await expect(button(page, "Decorate")).toBeVisible({ timeout: 50000 });
  expect(await placed()).toEqual(lamp);
  expect((await brief(page)).money).toBe(delivered.money);
  await done();
});

test("an offline ticket waits for a deliberate retry, using one request across reloads", async ({
  page,
}) => {
  const done = await openLife(page, "place=d3&refill");
  await browse(page);
  const before = await brief(page);
  await page.evaluate(() => {
    window.localCounter.fail = "offline";
  });
  await button(page, /Refill.*20 rounds/).click();
  await button(page, "Confirm refill · 20eb").click();
  const retry = button(page, "Check and retry same payment");
  await expect(retry).toBeVisible();
  const expected = await page.evaluate(() => window.localCounter.deals[0]!.request);
  expect(await brief(page)).toEqual(before);
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(page.locator("#life-intent")).toBeVisible({ timeout: 60000 });
  await browse(page);
  await expect(retry).toBeEnabled();
  expect(await brief(page)).toEqual(before);
  await retry.click();
  await expect(retry).toBeHidden();
  const after = await brief(page);
  expect(after.purchases.at(-1)?.id).toBe(expected);
  expect(after.purchases).toHaveLength(before.purchases.length + 1);
  expect(after.money).toBe(before.money - 20);
  // This is a new visit; the recovered receipt was for the previous visit.
  await button(page, /Refill.*20 rounds/).click();
  await expect(page.getByRole("dialog").locator(".swap-spend")).toContainText(/\+\d+ min/);
  await button(page, "Confirm refill · 20eb").click();
  await expect(page.getByRole("dialog")).toBeHidden();
  const again = await brief(page);
  expect(again.money).toBe(before.money - 40);
  expect(again.minute).toBeGreaterThan(after.minute);
  await done();
});

// The fight needs two full WebGL starts. On headless Linux use Mesa through
// EGL so Chromium can draw steady frames between clicks. Keep this launch
// policy local to the two journeys that actually enter a fight.
const headlessLinux =
  process.platform === "linux" && !process.env["DISPLAY"] && !process.env["WAYLAND_DISPLAY"];
const fight = test.extend({
  launchOptions: {
    args: [
      "--disable-accelerated-2d-canvas",
      "--enable-unsafe-swiftshader",
      ...(headlessLinux ? ["--enable-gpu", "--ignore-gpu-blocklist", "--use-angle=gl-egl"] : []),
    ],
  },
  trace: { mode: "retain-on-failure", screenshots: false },
});

for (const item of ["panel", "rabbit"] as const)
  fight("carry the purchase into a saved fight and spend it once · " + item, async ({ page }) => {
    const panel = item === "panel";
    const screen = page.viewportSize()!;
    const phone = screen.width < 650;
    if (phone) await page.setViewportSize({ width: 390, height: 844 });
    const query = panel ? "place=d3&week=5" : "place=k3&week=8";
    await page.addInitScript(() => {
      localStorage.setItem("combat-muted", "true");
      localStorage.setItem("scene-graphics", "performance");
    });
    const done = await openLife(page, query);
    fight.slow();
    await browse(page);
    await buyFromSearch(page, panel ? "last stop" : "rabbit");
    const modal = page.getByRole("dialog");
    await button(modal, panel ? "Buy · 100eb" : "Buy · 50eb").click();
    await button(modal, /Keep shopping/i).click();
    await expect(modal).toBeHidden();
    const owned = await brief(page);
    const id = panel ? "last_stop" : "rabbit";
    expect(owned.items.find((r) => r.item_id === id)?.quantity).toBe(1);
    // Only entry into the Totentanz encounter is staged. The player starts
    // with the very same inventory and gets the jump on a single hurt guard.
    await page.emulateMedia({ reducedMotion: "reduce" });
    if (!phone) await page.setViewportSize({ width: 700, height: 460 });
    // The turn banner appears before the renderer is ready. Wait for the
    // controls after each load, keeping the normal deadline for each click.
    const items = button(page, /^Items/);
    const waitForFight = () => expect(items).toBeVisible({ timeout: 180_000 });
    await page.goto("/scene-review?" + query + "&fight", { waitUntil: "domcontentloaded" });
    await waitForFight();
    await items.click();
    const snapshot = () =>
      page.evaluate(() => {
        const rows = JSON.parse(
          sessionStorage.getItem("counter-fight")!,
        ) as import("../src/lib/backend").FullEncounter;
        const player = rows.combatants.find((c) => c.is_player)!;
        const saved = (
          player.data as unknown as {
            skirmish: import("../src/features/skirmish/fightState").SavedFight;
          }
        ).skirmish;
        const { state, built, salvage } = saved;
        const { tile, pinnedBy } = state.fighters["you"]!;
        return {
          id: rows.encounter.id,
          actions: state.actions,
          tile,
          pinnedBy,
          counts: state.items,
          built,
          salvage,
        };
      });
    const initial = await snapshot();
    expect(initial.counts?.[item]).toBe(1);
    if (panel) {
      const brace = button(page, /^Brace it/);
      await expect(brace).toBeDisabled();
      if (phone) {
        // Wait for the camera to frame the four outlined squares on touch.
        await expect(page.getByText("Choose an open square beside you.")).toBeVisible();
        const plate = page.locator(".sk-plate.sk-you").first();
        await expect
          .poll(() => plate.evaluate((el) => el.getBoundingClientRect().top))
          .toBeLessThan(180);
        await page.touchscreen.tap(334, 257);
        await expect(brace).toBeEnabled();
        await brace.tap();
      } else {
        await page.keyboard.press("ArrowRight");
        await expect(brace).toBeEnabled();
        await brace.press("Enter");
      }
    } else {
      expect(initial.pinnedBy).toBeTruthy();
      await button(page, /^Release Rabbit/).click();
    }
    await expect.poll(async () => (await snapshot()).counts?.[item]).toBe(0);
    const used = await snapshot();
    expect(used).toMatchObject({
      actions: initial.actions - 1,
      tile: initial.tile,
      pinnedBy: null,
    });
    expect(used.built).toHaveLength(panel ? 1 : 0);
    await page.reload({ waitUntil: "domcontentloaded" });
    await waitForFight();
    expect(await snapshot()).toEqual(used);
    await expect(items).toBeDisabled();
    // Use actual Luck so the same peaceful win is possible on every roll.
    await button(page, /^Talk down/).click();
    for (let i = 0; i < 5; i++) await button(page, "More Luck").click();
    await expect(page.getByText("Why 100%?")).toBeVisible();
    await button(page, "Say it").click();
    const recover = button(page, /^Recover panel/);
    const leave = panel ? recover : button(page, "Continue");
    await expect(leave).toBeEnabled({ timeout: 30000 });
    expect((await brief(page)).items.find((r) => r.item_id === id)?.quantity).toBe(0);
    const mark = {
      encounterId: initial.id,
      day: owned.day,
      place: "Totentanz",
      id: "last_stop_0",
      damage: 0,
    };
    if (panel) expect((await snapshot()).salvage).toEqual([mark]);
    else await expect(recover).toHaveCount(0);
    await leave.click();
    if (!phone) await page.setViewportSize(screen);
    await expect(page.locator("#life-intent")).toBeVisible({ timeout: 40000 });
    const receipts = (await state(page)).events.filter((e) => e.type === "panel_recovered");
    expect(receipts).toHaveLength(panel ? 1 : 0);
    if (panel) {
      expect(receipts[0]).toMatchObject({ id: initial.id, data: { panels: [mark] } });
      await follow(page, /Visit Steve.s Shed/, /Still here · See Last Stop table/i);
      await button(page.locator(".swap-checkout"), /Review Last Stop table/i)
        .first()
        .click();
      await expect(modal).toContainText("Came through without a scratch.");
      await page.evaluate(() => {
        window.localCounter.fail = "lost";
      });
      await button(modal, "Buy · 50eb").click();
      await expect(button(modal, /Keep shopping/)).toBeVisible();
      await page.reload({ waitUntil: "domcontentloaded" });
      await expect(page.locator("#life-intent")).toBeVisible({ timeout: 60000 });
      await browse(page);
      await expect(page.locator(".counter-feature")).not.toContainText("Last Stop");
      const after = await brief(page);
      expect(after.money).toBe(owned.money - 50);
      expect(after.room).toMatchObject({ bill: null });
      // The starter bag and bottles share this box list with deliveries.
      const { boxes } = (after.room as { room: { boxes: { good: string }[] } }).room;
      expect(boxes.filter((box) => box.good === "last_stop_table")).toMatchObject([
        { mark: { panel: mark } },
      ]);
      expect(after.purchases).toHaveLength(2);
    }
    await done();
  });

test("a 20eb furniture lead opens on the requested light even in a week with a 100eb special", async ({
  page,
}) => {
  const done = await openLife(page, "place=g6&week=3&regular&furniture&wallet=20");
  await follow(page, /Visit Steve.s Shed/, /Still here · See Off-duty cab light/);
  const feature = page.locator(".swap-checkout .swap-primary");
  await expect(feature).toHaveAccessibleName(/Off-duty cab light · 20 eb/);
  await feature.click();
  await button(page.getByRole("dialog"), "Buy · 20eb").click();
  await button(page.getByRole("dialog"), /Keep shopping/).click();
  await expect(feature).toHaveAccessibleName(/Borrowed Sun · 100 eb/);
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(page.locator("#life-intent")).toBeVisible({ timeout: 80000 });
  await browse(page);
  await expect(page.locator(".counter-screen")).not.toContainText("Off-duty cab light");
  expect((await brief(page)).money).toBe(0);
  await done();
});

test("street housing can look at the sign but cannot pay for delivery or leave a deposit", async ({
  page,
}) => {
  const done = await openLife(page, "place=h3&regular&street");
  await browse(page);
  const before = await brief(page);
  await buyFromSearch(page, "cab light");
  const modal = page.getByRole("dialog");
  await expect(modal).toContainText("need a place of your own");
  await expect(button(modal, "See at home")).toHaveCount(0);
  await expect(button(modal, "Buy · 20eb")).toBeDisabled();
  await modal.getByRole("radio", { name: /Hold for me/ }).check();
  await expect(button(modal, /^Pay deposit/)).toBeDisabled();
  await page.keyboard.press("Escape");
  await expect(modal).toBeHidden();
  expect(await brief(page)).toEqual(before);
  await done();
});

test("Steve remembers a purchased dog on a return visit", async ({ page }) => {
  const done = await openLife(page, "place=h3&wallet=1100");
  await browse(page);
  const counter = page.locator(".counter-screen");
  await expect(counter).not.toContainText("How’s the dog?");
  await buyFromSearch(page, "Robot dog");
  const modal = page.getByRole("dialog");
  await button(modal, "Buy · 1000eb").click();
  await button(modal, /Keep shopping/).click();
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(page.locator("#life-intent")).toBeVisible({ timeout: 80000 });
  await browse(page);
  await expect(counter).toContainText("How’s the dog?");
  expect((await brief(page)).money).toBe(100);
  await done();
});
