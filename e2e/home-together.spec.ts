import { expect, test, type Page } from "@playwright/test";
import { apartment, isolate } from "./fixtures/night-city-broadcast/local";

declare global {
  interface Window {
    bedtimeDraws?: number;
  }
}
const shout = "slitherin' on in!";
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const shot = (page: Page, name: string) =>
  page.screenshot({ path: test.info().outputPath(name + ".png") });
async function waitForPose(page: Page, role: string) {
  await page.waitForFunction((role) => window.homeStage?.person?.using?.part?.role === role, role, {
    timeout: 80_000,
  });
}
const state = (page: Page) =>
  page.evaluate(() => ({
    clock: window.broadcastSource.clock(),
    changes: window.broadcastSource.writes.filter(
      (w) => w.startsWith("setCampaignFlag/home_") || w === "setNpcDisposition",
    ),
    turns: window.broadcastSource.asked.length,
  }));

test("type coffee in Life, pass the mug to Yuri and sit on the same couch without replaying a turn", async ({
  page,
}) => {
  test.setTimeout(330_000);
  const errors = await apartment(page, "day&screens=none&paper=quiet&doorstep&together");
  const input = page.locator(".life-entry textarea");
  const words = "I make us both coffee and sit down with Yuri.";
  await input.fill(words);
  const home = button(page, "Your place");
  await expect(home).not.toHaveAttribute("data-watch", "true");
  await input.press("Enter");
  await expect(page.locator(".life-passage")).toContainText("You remembered", { timeout: 40_000 });
  await expect(home).toHaveAttribute("data-watch", "true");
  expect(await page.evaluate(() => window.broadcastSource.asked.at(-1)?.player)).toBe(words);
  const after = await state(page);
  await shot(page, "life");
  await home.click();
  await expect(button(page, "Yuri")).toBeVisible({ timeout: 90_000 });
  await expect(button(page, "Sal")).toHaveCount(0);
  await waitForPose(page, "brew");
  expect(
    await page.evaluate(() => {
      const s = window.homeStage;
      return s.home.items.find((it) => it.id === s.person?.using?.item)?.good;
    }),
  ).toBe("coffee_maker");
  await shot(page, "brewing");
  await waitForPose(page, "pass");
  await expect(button(page, "Follow my character (F)")).toHaveAttribute("aria-pressed", "true");
  await shot(page, "handoff");
  await waitForPose(page, "share");
  await expect(page.locator(".hm-bubble[data-guest]")).toContainText(
    "You remembered how I take it.",
  );
  const pair = await page.evaluate(() => {
    const s = window.homeStage,
      you = s.person!.using!,
      guest = s.guests.top("yuri_pastrana")!;
    return {
      furniture: s.home.items.find((it) => it.id === you.item)?.good,
      gap: Math.hypot(guest[0] - you.at.x, guest[1] - you.at.y),
      meal: you.part?.meal,
      title: s.read().playing?.title,
      tooWide: document.documentElement.scrollWidth > innerWidth,
    };
  });
  expect(pair).toMatchObject({
    furniture: "sofa",
    meal: "coffee",
    title: "Coffee together",
    tooWide: false,
  });
  expect(pair.gap).toBeGreaterThan(0.55);
  expect(pair.gap).toBeLessThan(1.2);
  await shot(page, "together");
  expect(await state(page)).toEqual(after);
  await button(page, "Scene").click();
  await expect(home).not.toHaveAttribute("data-watch", "true");
  await home.click();
  await expect(button(page, "Yuri")).toBeVisible({ timeout: 90_000 });
  expect(await page.evaluate(() => window.homeStage.read().playing)).toBeNull();
  expect(await state(page)).toEqual(after);
  // Another turn, this time from the room's composer, needs no tab switch.
  const foot = page.locator(".hm-foot textarea");
  await foot.fill("I cook dinner for Yuri and sit on the floor.");
  await foot.press("Enter");
  await expect(page.locator(".hm-foot")).toContainText("Save me some");
  await waitForPose(page, "share");
  expect(await page.evaluate(() => window.homeStage.person?.using?.at.z)).toBe(0);
  await expect(page.locator(".hm-bubble[data-guest]")).toContainText("Save me some");
  await shot(page, "dinner");
  const spot = await page.evaluate(() => window.homeStage.onPage([5.55, 2.8, 0]));
  await page.mouse.click(spot.x, spot.y);
  await expect.poll(() => page.evaluate(() => window.homeStage.read().playing)).toBeNull();
  await expect(button(page, "Follow my character (F)")).toHaveAttribute("aria-pressed", "false");
  expect((await state(page)).turns).toBe(after.turns + 1);
  expect(errors).toEqual([]);
});

test("a guest stays for breakfast and the next Life turn knows about the meal", async ({
  page,
}) => {
  test.setTimeout(290_000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  const errors = await apartment(page, "company&screens=none&paper=quiet&together&shout");
  const tap = (s: string) => button(page, s).click({ timeout: 55_000 });
  await tap("Your place");
  await tap("Ask somebody over");
  await page.getByRole("button", { name: /Ask Fern over/ }).click();
  await expect(button(page, "Fern")).toBeVisible({ timeout: 90_000 });
  await tap("Fern");
  await tap("Spend time together");
  await shot(page, "activities");
  await tap("Cook dinner for two");
  await waitForPose(page, "share");
  await tap("Fern");
  expect(await page.evaluate(() => window.homeStage.read().following)).toBe(false);
  await page.getByRole("button", { name: /^Stay over/ }).click();
  await tap("Offer to stay over");
  await tap("Fern");
  await expect(page.locator(".hm-at-home")).toContainText("Staying for breakfast");
  await shot(page, "stay");
  await tap("Fern");
  await page.locator(".hm-foot textarea").fill("How was it?");
  await tap("Say");
  await expect
    .poll(() => page.evaluate(() => window.broadcastSource.asked.at(-1)?.home))
    .toContain("shared a meal");
  expect(await page.evaluate(() => window.broadcastSource.asked.at(-1)?.home)).toContain(
    "stay through breakfast",
  );
  await page.waitForFunction(() => !window.homeStage.read().locked);
  await page.evaluate(() => {
    const s = window.homeStage;
    s.pick(s.home.items.find((it) => s.usesOf(it.id).includes("sleep"))!.id);
  });
  await page.locator(".hm-card").getByRole("button", { name: "Sleep" }).click();
  await expect(page.locator(".hm-bubble[data-shout]")).toHaveText(shout, { timeout: 85_000 });
  await expect
    .poll(() => page.evaluate(() => window.broadcastSource.clock()[0]), { timeout: 95_000 })
    .toBe(9);
  await page.waitForFunction(
    () => !window.homeStage.read().dark && !window.homeStage.read().locked,
  );
  await expect(button(page, "Fern")).toBeVisible();
  expect(await page.evaluate(() => window.bedtimeDraws)).toBe(1);
  await shot(page, "morning");
  await tap("Fern");
  await tap("Say goodbye");
  await expect(button(page, "Fern")).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("bedtime in Life gets one draw and one night even when you watch it in the apartment", async ({
  page,
}) => {
  test.setTimeout(250_000);
  const errors = await apartment(page, "screens=none&paper=quiet&together&shout");
  const input = page.locator(".life-entry textarea");
  await input.fill("I go to bed.");
  await input.press("Enter");
  await expect(page.locator(".life-passage")).toContainText("smell of rain", { timeout: 45_000 });
  await expect(page.locator(".life-player-line")).toContainText(shout);
  const slept = await state(page);
  expect(slept.clock).toEqual([9, 360]);
  expect(slept.turns).toBe(1);
  const home = button(page, "Your place");
  await expect(home).toHaveAttribute("data-watch", "true");
  await home.click();
  await expect(page.locator(".hm-bubble[data-shout]")).toHaveText(shout, { timeout: 100_000 });
  expect(await page.evaluate(() => window.homeStage.person?.using?.use)).toBe("sleep");
  await shot(page, "bedtime");
  await page.waitForFunction(() => !window.homeStage.read().playing);
  expect(await page.evaluate(() => window.bedtimeDraws)).toBe(1);
  expect(await state(page)).toEqual(slept);
  await button(page, "Scene").click();
  await expect(home).not.toHaveAttribute("data-watch", "true");
  expect(errors).toEqual([]);
});

test("sitting with someone from the story carries into the next reply without inviting them", async ({
  page,
}) => {
  test.setTimeout(225_000);
  const errors = await apartment(page, "day&screens=none&paper=quiet&doorstep&together");
  await button(page, "Your place").click();
  await button(page, "Sal").click({ timeout: 90_000 });
  await expect(button(page, "Spend time together")).toHaveCount(0);
  await button(page, "Yuri").click();
  await button(page, "Spend time together").click();
  await button(page, "Sit together").click();
  await waitForPose(page, "share");
  await page.waitForFunction(
    () =>
      window.broadcastSource.writes.includes("appendCampaignEvent") &&
      !window.homeStage.read().locked,
  );
  await button(page, "Yuri").click();
  await button(page, "Talk").click();
  const input = page.locator(".hm-foot textarea");
  await input.fill("Long day?");
  await input.press("Enter");
  await expect(page.locator(".hm-bubble[data-guest]")).toContainText("You can say that again.");
  expect(await page.evaluate(() => window.broadcastSource.asked.at(-1)?.then)).toContain(
    "You and Yuri Pastrana sat together at home.",
  );
  expect(await page.evaluate(() => window.homeStage.person?.using?.part?.role)).toBe("share");
  // Part 3 keeps the seat in the evening record. This is still a
  // story companion, with no invitation, relationship change or visit.
  const kept = await page.evaluate(() => window.broadcastSource.guests());
  expect(kept.here).toEqual([]);
  expect(kept.people).toEqual({});
  expect(kept.evening?.table).toMatchObject({ kind: "sit", people: [{ key: "yuri_pastrana" }] });
  expect(kept.evening!.table!.people[0]?.visitor).toBeUndefined();
  expect((await state(page)).changes).toEqual(["setCampaignFlag/home_guests"]);
  expect(errors).toEqual([]);
});

test("a trusted friend can return with a key, move in, give space and move out", async ({
  page,
}) => {
  test.setTimeout(310_000);
  const errors = await isolate(page);
  await page.addInitScript(() => {
    if (!localStorage.getItem("test-home-pets"))
      localStorage.setItem("test-home-pets", JSON.stringify({ day: 2, seed: "together" }));
  });
  const tap = (s: string) => button(page, s).click({ timeout: 60_000 });
  await page.goto("/test-home", { waitUntil: "domcontentloaded" });
  await tap("Ask somebody over");
  await page.getByRole("button", { name: /Ask Teodora/ }).click();
  await tap("Teo");
  await tap("Stay over or give key");
  await expect(button(page, "Invite to move in")).toHaveCount(0);
  await tap("Give spare key");
  await tap("Teo");
  await expect(page.locator(".hm-at-home")).toContainText("Has a spare key.");
  await tap("Teo");
  await page.evaluate(() => {
    const s = window.homeStage;
    s.pick(s.home.items.find((it) => s.usesOf(it.id).includes("sleep"))!.id);
  });
  await page.locator(".hm-card").getByRole("button", { name: "Sleep" }).click();
  await expect(button(page, "Make it night")).toBeVisible({ timeout: 90_000 });
  await page.waitForFunction(() => !window.homeStage.read().dark);
  await expect(button(page, "Teo")).toHaveCount(0);
  await tap("Make it night");
  await tap("Teo");
  await tap("Move in");
  await shot(page, "move-in");
  await tap("Invite to move in");
  await page.reload({ waitUntil: "domcontentloaded" });
  await tap("Teo");
  await expect(page.locator(".hm-at-home")).toContainText("Lives here.");
  await tap("Ask for space");
  await expect(button(page, "Teo")).toHaveCount(0, { timeout: 60_000 });
  await tap("Ask somebody over");
  await tap("Ask to move out");
  await tap("Cancel");
  await expect(page.locator(".hm-spare")).toContainText("Teo lives here");
  await tap("Ask to move out");
  await tap("Take key back");
  await expect(page.locator(".hm-spare")).toHaveCount(0);
  expect(
    await page.evaluate(() => JSON.parse(localStorage.getItem("test-home-guests")!).spare),
  ).toBeUndefined();
  expect(errors).toEqual([]);
});
