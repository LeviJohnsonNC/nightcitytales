import { test, expect, type Page } from "@playwright/test";
import { apartment } from "./fixtures/night-city-broadcast/local";

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const capture = (page: Page, name: string) =>
  page.screenshot({ path: test.info().outputPath(name + ".png") });
const enter = async (page: Page, text: string, reply: string) => {
  const input = page.locator(".life-entry textarea");
  await input.fill(text);
  await input.press("Enter");
  await expect(page.locator(".life-passage")).toContainText(reply, { timeout: 45_000 });
};
const home = (page: Page) => button(page, "Your place");
const open = async (page: Page) => {
  await home(page).click();
  await expect(button(page, "Yuri")).toBeVisible({ timeout: 90_000 });
};
const state = (page: Page) =>
  page.evaluate(() => ({
    calls: window.broadcastSource.asked.length,
    clock: window.broadcastSource.clock(),
    writes: window.broadcastSource.writes.filter((w) => w.startsWith("setCampaignFlag/home_")),
    people: window.broadcastSource.guests().here.map((p) => p.key),
    left: window.broadcastSource.guests().evening?.left,
    lamp: window.broadcastSource.apartment().items.find((it) => it.good === "sign_cat")?.on,
  }));
const room = "day&screens=none&paper=quiet&doorstep&together&evening";
const invite =
  "Sal, come inside. Yuri, can you stretch dinner to three? I switch off the neon cat.";
test("Sal comes inside, Yuri cooks, the real neon cat switches off and dinner survives a question", async ({
  page,
}) => {
  test.setTimeout(500_000);
  const errors = await apartment(page, room);
  await enter(page, invite, "divides the noodles");
  await expect(home(page)).toHaveAttribute("data-watch", "true");
  const after = await state(page);
  expect(after).toMatchObject({ calls: 1, people: [], left: { bowls: 3 }, lamp: false });
  await capture(page, "life");
  await open(page);
  await expect(button(page, "Sal")).toBeVisible({ timeout: 60_000 });
  await page.waitForFunction(
    () => window.homeStage.guests.groupShot?.kind === "welcome",
    undefined,
    { timeout: 50_000 },
  );
  await capture(page, "arriving");
  await page.waitForFunction(
    () => window.homeStage.read().playing?.title === "At the stove",
    undefined,
    { timeout: 80_000 },
  );
  expect(
    await page.evaluate(
      () =>
        window.homeStage.guests
          .lit(window.homeStage.home)
          .items.find((it) => it.good === "sign_cat")?.on,
    ),
  ).toBe(true);
  await capture(page, "cooking");
  await page.waitForFunction(
    () => window.homeStage.person?.using?.part?.role === "reach",
    undefined,
    { timeout: 110_000 },
  );
  await capture(page, "switch");
  await page.waitForFunction(
    () => window.homeStage.person?.using?.part?.meal === "dinner",
    undefined,
    { timeout: 150_000 },
  );
  await expect
    .poll(() => page.evaluate(() => window.homeStage.guests.companyInView.length))
    .toBe(2);
  await capture(page, "dinner");
  expect(await state(page)).toEqual(after);
  await button(page, "Scene").click();
  await expect(home(page)).not.toHaveAttribute("data-watch", "true");
  await enter(page, "Whose deal is it?", "trusting me");
  expect(await page.evaluate(() => window.broadcastSource.asked.at(-1)?.home)).toMatch(
    /Dinner with (Yuri and Sal|Sal and Yuri)/,
  );
  await open(page);
  await expect(button(page, "Sal")).toBeVisible({ timeout: 60_000 });
  await page.waitForFunction(
    () => window.homeStage.person?.using?.part?.meal === "dinner",
    undefined,
    { timeout: 80_000 },
  );
  expect(await page.evaluate(() => window.homeStage.read().playing)).toBeNull();
  await capture(page, "still-seated");
  expect((await state(page)).writes).toEqual(after.writes);
  expect(errors).toEqual([]);
});

test("use the room controls for cards, photograph the three players, frame it and have Life remember", async ({
  page,
}) => {
  test.setTimeout(540_000);
  const errors = await apartment(page, room + "&keep");
  await enter(page, invite, "divides the noodles");
  await open(page);
  await expect(button(page, "Sal")).toBeVisible({ timeout: 60_000 });
  await page.waitForFunction(
    () => window.homeStage.guests.groupShot?.kind === "dinner",
    undefined,
    { timeout: 80_000 },
  );
  await button(page, "Together").click();
  await capture(page, "together");
  await button(page, "Deal cards").click();
  await page.waitForFunction(() => window.homeStage.person?.using?.part?.cards === 0, undefined, {
    timeout: 120_000,
  });
  await capture(page, "cards");
  await button(page, "Together").click();
  // Even if we open the menu before the last person sits down, a
  // photo must wait for the hand to begin.
  await button(page, "Take a photo").click({ timeout: 120_000 });
  // The table changes when everyone sits. The shared campaign flag
  // coalesces writes, so it can still show just the bowls at this point.
  const left = { bowls: 3, cards: true };
  expect(await page.evaluate(() => window.homeStage.guests.leftOut)).toMatchObject(left);
  await expect.poll(async () => (await state(page)).left).toMatchObject(left);
  await expect(button(page, "Photo album")).toBeVisible({ timeout: 100_000 });
  await button(page, "Photo album").click();
  const album = page.getByRole("region", { name: "Photo album" });
  await expect(album.locator("img")).toHaveAttribute("src", /^data:image\/jpeg;base64,/);
  await expect
    .poll(() => album.locator("img").evaluate((i) => (i as HTMLImageElement).naturalWidth))
    .toBe(432);
  await button(page, "Brass").click();
  await button(page, "Left wall").click();
  await expect(button(page, "Left wall")).toHaveAttribute("aria-pressed", "true");
  await expect(album.getByRole("button", { name: "Close" })).toBeInViewport({ ratio: 1 });
  await capture(page, "album");
  await album.getByRole("button", { name: "Close" }).click();
  await expect
    .poll(() => page.evaluate(() => window.broadcastSource.apartment().album?.[0]?.wall), {
      timeout: 35_000,
    })
    .toBe("left");
  await capture(page, "framed");
  await button(page, "Scene").click();
  await enter(page, "Whose deal is it?", "trusting me");
  const facts = await page.evaluate(() => window.broadcastSource.asked.at(-1)?.home);
  expect(facts).toContain("photo on the left wall");
  expect(facts).toContain("Cards with");
  expect(facts).not.toContain("base64");
  await open(page);
  await expect(button(page, "Photo album")).toBeVisible({ timeout: 60_000 });
  await page.waitForFunction(() => window.homeStage.person?.using?.part?.cards === 0, undefined, {
    timeout: 120_000,
  });
  expect(await page.evaluate(() => window.homeStage.home.album?.length)).toBe(1);
  await capture(page, "remembered");
  await button(page, "Together").click();
  await button(page, "Tidy up").click();
  await expect.poll(async () => (await state(page)).left, { timeout: 100_000 }).toBeUndefined();
  expect((await state(page)).calls).toBe(2);
  expect(errors).toEqual([]);
});

test("pause a show in Life, comfort a friend, then resume it from the couch", async ({ page }) => {
  test.setTimeout(540_000);
  const errors = await apartment(page, room + "&screen-at-home");
  await enter(page, "I watch TV with Yuri.", "watch the show");
  await expect(home(page)).toHaveAttribute("data-watch", "true");
  await enter(page, "I pause the show and ask him what’s been bothering him.", "Long week");
  await expect(home(page)).toHaveAttribute("data-watch", "true");
  await open(page);
  await page.waitForFunction(
    () => window.homeStage.guests.paused && window.homeStage.person?.using?.part?.watching,
    undefined,
    { timeout: 110_000 },
  );
  await page.waitForFunction(() => (window.homeStage.broadcast?.seconds ?? 0) > 0, undefined, {
    timeout: 45000,
  });
  const still = await page.evaluate(() => window.homeStage.broadcast!.seconds);
  await capture(page, "paused");
  expect(await page.evaluate(() => window.homeStage.broadcast!.seconds)).toBe(still);
  await button(page, "Scene").click();
  await enter(page, "I put my arm around him and wait.", "leans into your arm");
  await open(page);
  await page.waitForFunction(
    () =>
      window.homeStage.person?.using?.part?.touch === "comfort" &&
      (window.homeStage.person?.using?.part?.elapsed ?? 0) > 0.85,
    undefined,
    { timeout: 140_000 },
  );
  await capture(page, "beside");
  await button(page, "Together").click();
  await button(page, "Resume show").click();
  await expect
    .poll(() => page.evaluate(() => window.homeStage.guests.paused), { timeout: 45_000 })
    .toBe(false);
  await expect
    .poll(() => page.evaluate(() => window.broadcastSource.guests().evening?.table?.paused), {
      timeout: 45_000,
    })
    .toBeUndefined();
  expect((await state(page)).calls).toBe(3);
  expect(errors).toEqual([]);
});

test("invite two friends to join Yuri, raise a glass together and type a four-person photo in the room", async ({
  page,
}) => {
  test.setTimeout(540_000);
  const errors = await apartment(page, room + "&screen-at-home&company&party");
  await enter(page, "I watch TV with Yuri.", "watch the show");
  await open(page);
  await expect(button(page, "Sal")).toHaveCount(0);
  await button(page, "Together").click();
  await button(page, "Celebrate").click();
  const panel = page.getByRole("region", { name: "Together" });
  await panel.getByRole("button", { name: /Fern.*Invite/ }).click();
  await panel.getByRole("button", { name: /Lou.*Invite/ }).click();
  await panel.getByRole("button", { name: "Good company" }).click();
  await capture(page, "party");
  await button(page, "Invite and toast").click();
  await expect(button(page, "Fern")).toBeVisible({ timeout: 125_000 });
  await expect(button(page, "Lou")).toBeVisible({ timeout: 125_000 });
  await page.waitForFunction(
    () => window.homeStage.person?.using?.part?.raise && !window.homeStage.guests.gathering,
    undefined,
    { timeout: 145_000 },
  );
  expect(await page.evaluate(() => window.homeStage.guests.leftOut?.cups)).toBe(4);
  await capture(page, "toast");
  await expect.poll(async () => (await state(page)).left?.cups).toBe(4);
  const after = await state(page);
  expect(after.calls).toBe(1);
  expect(after.people.length).toBe(2);
  expect(await page.evaluate(() => window.homeStage.guests.companyInView.length)).toBe(3);
  const input = page.locator(".hm-foot textarea");
  await input.fill("I take a photo of the four of us.");
  await input.press("Enter");
  await expect(page.locator(".hm-foot")).toContainText("All four of you", { timeout: 60_000 });
  await expect(button(page, "Photo album")).toBeVisible({ timeout: 125_000 });
  await button(page, "Photo album").click();
  await capture(page, "four");
  const photo = await page.evaluate(() => {
    const shot = window.homeStage.home.album?.[0];
    return {
      people: shot?.people.map((p) => p.name).sort(),
      occasion: shot?.occasion,
      source: shot?.source,
    };
  });
  expect(photo.people).toEqual(["Fern", "Lou", "Yuri Pastrana"]);
  expect(photo.occasion).toBe("friends");
  expect(photo.source).toBeGreaterThan(0);
  await button(page, "Scene").click();
  await open(page);
  await expect(button(page, "Photo album")).toBeVisible({ timeout: 65_000 });
  expect(await page.evaluate(() => window.homeStage.home.album?.length)).toBe(1);
  expect((await state(page)).people).toEqual(after.people);
  expect((await state(page)).calls).toBe(2);
  expect(errors).toEqual([]);
});
