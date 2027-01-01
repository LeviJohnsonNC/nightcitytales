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
