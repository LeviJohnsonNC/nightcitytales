import { expect, test, type Page } from "@playwright/test";
import { apartment } from "./fixtures/night-city-broadcast/local";

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const capture = (page: Page, name: string) =>
  page.screenshot({ path: test.info().outputPath(name + ".png") });
const start = (page: Page, slot: string) =>
  apartment(page, "day&screens=none&paper=quiet&doorstep&together&resident=" + slot);
const read = (page: Page) =>
  page.evaluate(() => ({
    clock: window.broadcastSource.clock(),
    writes: window.broadcastSource.writes.filter(
      (w) => w.startsWith("setCampaignFlag/home_") || w === "setNpcDisposition",
    ),
    calls: window.broadcastSource.asked,
    guest: window.broadcastSource.guests().people["yuri_pastrana"],
    key: window.broadcastSource.guests().spare,
  }));
const openRoom = async (page: Page) => {
  await button(page, "Your place").click();
  await expect(button(page, "Yuri")).toBeVisible({ timeout: 90000 });
};
const pose = (page: Page, role: string) =>
  page.waitForFunction((r) => window.homeStage.person?.using?.part?.role === r, role, {
    timeout: 90000,
  });

test("type a reply in Life and watch Yuri pass the mug, once, across a change of hour", async ({
  page,
}) => {
  test.setTimeout(360_000);
  const errors = await start(page, "late&once");
  const moment = page.locator(".life-housemate");
  await expect(moment).toContainText("Yuri is making coffee.");
  const words = await moment.locator("q").innerText();
  const input = page.locator(".life-entry textarea");
  await expect(button(page, "Take a mug")).toBeVisible();
  await capture(page, "before-reply");
  await button(page, "Take a mug").click();
  await expect(input).toHaveValue("I join Yuri Pastrana.");
  expect((await read(page)).calls).toHaveLength(0);
  await input.fill("I'll join him on the couch.");
  await capture(page, "life-invitation");
  await input.press("Enter");
  await expect(page.locator(".life-passage")).toContainText("I saved you the good one.", {
    timeout: 40_000,
  });
  await expect(button(page, "Your place")).toHaveAttribute("data-watch", "true");
  const replied = await read(page);
  expect(replied.calls).toHaveLength(1);
  expect(replied.calls[0]?.home).toContain(words);
  expect(replied.clock).toEqual([8, 605]);
  expect(replied.guest?.memories?.coffee).toEqual({ first: 6, last: 8 });
  expect(replied.writes).toEqual(["setCampaignFlag/home_guests"]);
  await openRoom(page);
  await pose(page, "take");
  await capture(page, "yuri-pours");
  await pose(page, "share");
  await expect(page.locator(".hm-bubble[data-guest]")).toContainText("I saved you the good one.");
  await capture(page, "coffee-together");
  expect(
    await page.evaluate(() => {
      const s = window.homeStage,
        p = s.person!.using!;
      return {
        good: s.home.items.find((it) => it.id === p.item)?.good,
        activity: p.part?.meal,
        title: s.read().playing?.title,
      };
    }),
  ).toEqual({ good: "sofa", activity: "coffee", title: "Coffee together" });
  expect(await read(page)).toEqual(replied);
  await button(page, "Scene").click();
  await expect(button(page, "Your place")).not.toHaveAttribute("data-watch", "true");
  await expect(page.locator(".life-housemate")).toContainText("is reading a paperback");
  await openRoom(page);
  await expect.poll(() => page.evaluate(() => window.homeStage.guests.routine?.kind)).toBe("read");
  await capture(page, "paperback");
  expect(await page.evaluate(() => window.homeStage.read().playing)).toBeNull();
  expect(await read(page)).toEqual(replied);
  expect(errors).toEqual([]);
});

test("a housemate cooks, you sit down, the next Life turn knows and the key takes their things with them", async ({
  page,
}) => {
  test.setTimeout(360_000);
  const errors = await start(page, "dinner&usual");
  const offer = page.locator(".life-housemate");
  await expect(offer).toContainText("Yuri is making dinner.");
  const question = await offer.locator("q").innerText();
  await openRoom(page);
  await expect(page.locator(".hm-bubble[data-guest]")).toContainText(question, { timeout: 45000 });
  const before = await read(page);
  await capture(page, "cooking");
  await button(page, "Yuri").click();
  await expect(page.locator(".hm-offer")).toContainText(question);
  await capture(page, "invite-to-dinner");
  await button(page, "Life together").click();
  const ours = page.locator(".hm-ours");
  for (const name of ["Jacket", "Paperbacks", "Photo strip", "Coffee for two"])
    await expect(ours).toContainText(name);
  await expect(ours.locator("div")).toHaveCount(4);
  await capture(page, "life-together");
  await page.locator(".hm-card").getByRole("button", { name: "Back", exact: true }).click();
  await button(page, "Eat together").click();
  await pose(page, "take");
  await capture(page, "serving");
  await pose(page, "share");
  await capture(page, "dinner");
  await expect
    .poll(async () => (await read(page)).guest?.memories?.dinner)
    .toEqual({ first: 8, last: 8 });
  const after = await read(page);
  expect(after.clock).toEqual(before.clock);
  expect(after.calls).toHaveLength(0);
  expect(after.writes.slice(before.writes.length)).toEqual(["setCampaignFlag/home_guests"]);
  await page.locator(".hm-foot textarea").fill("How was your day?");
  await button(page, "Say").click();
  await expect.poll(async () => (await read(page)).calls.at(-1)?.home).toContain("shared a meal");
  expect((await read(page)).calls.at(-1)?.home).not.toContain("is making dinner");
  await page.waitForFunction(() => !window.homeStage.read().locked);
  await button(page, "Yuri").click();
  await button(page, "Life together").click();
  await button(page, "Ask to move out").click();
  await button(page, "Take key back").click();
  await expect(button(page, "Yuri")).toHaveCount(0, { timeout: 60000 });
  await expect.poll(async () => (await read(page)).key).toBeUndefined();
  expect(await page.evaluate(() => window.homeStage.guests.personalItems)).toEqual([]);
  await button(page, "Scene").click();
  await expect(offer).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("a private morning shower occupies the fixture without costing time or offering company", async ({
  page,
}) => {
  test.setTimeout(240_000);
  const errors = await start(page, "shower");
  await expect(page.locator(".life-housemate")).toHaveText("Yuri is in the shower.");
  await openRoom(page);
  await button(page, "Yuri").click();
  await expect(page.locator(".hm-offer")).toContainText("is in the shower");
  await expect(button(page, "Spend time together")).toHaveCount(0);
  await expect(page.locator(".hm-offer button")).toHaveCount(0);
  expect(
    await page.evaluate(() => {
      const s = window.homeStage;
      return s.use(s.home.items.find((it) => it.good === "shower")!.id, "shower");
    }),
  ).toBe(false);
  await capture(page, "occupied");
  const after = await read(page);
  expect(after.clock).toEqual([8, 345]);
  expect(after.calls).toHaveLength(0);
  expect(after.guest?.memories).toBeUndefined();
  expect(errors).toEqual([]);
});

test("typing a polite pass in the room leaves the invitation closed and the tradition intact", async ({
  page,
}) => {
  test.setTimeout(270_000);
  const errors = await start(page, "morning&usual");
  await expect(page.locator(".life-housemate q")).toContainText("Your usual?");
  await openRoom(page);
  const foot = page.locator(".hm-foot textarea");
  await expect(page.locator(".hm-bubble[data-guest]")).toContainText("Your usual?", {
    timeout: 45000,
  });
  await capture(page, "the-usual");
  await foot.fill("No thanks.");
  await button(page, "Say").click();
  await expect.poll(async () => (await read(page)).calls.length).toBe(1);
  await page.waitForFunction(
    () => !window.homeStage.read().locked && !window.homeStage.guests.routine,
  );
  await capture(page, "finishing-without-you");
  const answer = await read(page);
  expect(answer.guest?.memories?.coffee).toEqual({ first: 6, last: 7 });
  expect(answer.writes).toEqual(["setCampaignFlag/home_guests"]);
  expect(answer.key?.finished).toMatchObject({ day: 8 });
  expect(await page.evaluate(() => window.homeStage.read().playing)).toBeNull();
  await button(page, "Scene").click();
  await expect(page.locator(".life-housemate")).toHaveCount(0);
  await openRoom(page);
  expect(await page.evaluate(() => window.homeStage.guests.routine)).toBeUndefined();
  expect(await read(page)).toEqual(answer);
  expect(errors).toEqual([]);
});

test("join the show in progress using the TV, without switching the saved set on", async ({
  page,
}) => {
  test.setTimeout(300_000);
  const errors = await start(page, "tv");
  await expect(page.locator(".life-housemate")).toContainText("Yuri has the TV on.");
  await openRoom(page);
  const set = await page.evaluate(() => {
    const s = window.homeStage,
      screen = s.home.items.find((it) => it.good === "wallscreen")!;
    return {
      id: screen.id,
      on: screen.on,
      power: s.guests.power,
      where: s.guests.top("yuri_pastrana"),
    };
  });
  expect(set.power).toBe(set.id);
  expect(set.on).toBe(false);
  await capture(page, "movie");
  await page.evaluate((id) => window.homeStage.pick(id), set.id);
  await page
    .locator(".hm-card")
    .getByRole("button", { name: /^Watch/ })
    .click({ timeout: 30_000 });
  await expect.poll(() => page.evaluate(() => window.homeStage.read().playing?.power)).toBe(set.id);
  await expect
    .poll(async () => (await read(page)).guest?.memories?.watch, { timeout: 80_000 })
    .toEqual({ first: 8, last: 8 });
  const joined = await page.evaluate((id) => {
    const s = window.homeStage;
    return {
      on: s.home.items.find((it) => it.id === id)?.on,
      where: s.guests.top("yuri_pastrana"),
    };
  }, set.id);
  expect(joined.on).toBe(false);
  expect(joined.where?.slice(0, 2)).toEqual(set.where?.slice(0, 2));
  await capture(page, "movie-together");
  expect((await read(page)).writes).toEqual(["setCampaignFlag/home_guests"]);
  expect(errors).toEqual([]);
});

test("type the answer in the apartment, then return to Life with the same memory", async ({
  page,
}) => {
  test.setTimeout(310_000);
  const errors = await start(page, "morning&once");
  await openRoom(page);
  await expect(page.locator(".hm-bubble[data-guest]")).toBeVisible({ timeout: 45000 });
  const draft = page.locator(".hm-foot textarea");
  await draft.fill("I join Yuri on the couch.");
  // An arrival must not speak for the player or cover the invitation.
  await page.waitForFunction(() => window.homeStage.read().stray !== null, null, {
    timeout: 65_000,
  });
  await expect(button(page, "A cat at your door")).toBeVisible();
  expect(await page.evaluate(() => window.homeStage.read().bubble)).toBeNull();
  await expect(page.locator(".hm-said")).toHaveCount(0);
  await expect(draft).toHaveValue("I join Yuri on the couch.");
  await button(page, "Say").click();
  await pose(page, "take");
  await pose(page, "share");
  const after = await read(page);
  expect(after.calls).toHaveLength(1);
  expect(after.writes).toEqual(["setCampaignFlag/home_guests"]);
  expect(after.guest?.memories?.coffee).toEqual({ first: 6, last: 8 });
  await button(page, "Yuri").click();
  await button(page, "Life together").click();
  await expect(page.locator(".hm-ours")).toContainText("Coffee for two");
  if (page.viewportSize()!.width >= 1000) {
    await expect
      .poll(() =>
        page.evaluate(() => {
          const s = window.homeStage;
          const box = document.querySelector(".hm-card")!.getBoundingClientRect();
          return [s.person!.aboveHead, s.guests.top("yuri_pastrana")!].every((head) => {
            const { x } = s.onPage(head);
            return x < box.left - 20 || x > box.right + 20;
          });
        }),
      )
      .toBe(true);
  }
  await capture(page, "our-coffee");
  await button(page, "Scene").click();
  await expect(page.locator(".life-passage")).toContainText("I saved you the good one.");
  await expect(page.locator(".life-housemate")).toHaveCount(0);
  expect(await read(page)).toEqual(after);
  expect(errors).toEqual([]);
});
