import { expect, test, type Page } from "@playwright/test";
import { nightBrowser } from "./fixtures/nightBrowser";

test.setTimeout(120_000);

async function enter(page: Page, draft = "relay", motion = false) {
  const errors = await nightBrowser(page);
  if (!motion) await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/create?draft=" + draft, { waitUntil: "domcontentloaded" });
  const enter = page.getByRole("button", { name: "Enter Night City", exact: true });
  await enter.waitFor({ timeout: 85_000 });
  // The creator ignores taps during the first 350 ms of any page.
  await page.waitForTimeout(380);
  await enter.click();
  return errors;
}

async function choices(page: Page) {
  const doors = page.locator(".night-choice");
  await expect(doors).toHaveCount(4, { timeout: 25_000 });
  await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
  for (const button of await doors.all()) {
    await expect(button).toBeEnabled();
    await expect(button).toBeInViewport({ ratio: 1 });
  }
  await fits(page);
  return doors;
}

async function fits(page: Page) {
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
  ).toBeLessThanOrEqual(0);
}

async function saved(page: Page) {
  return page.evaluate(() => ({
    ...window.nightAudit,
    phase: window.nightDb.campaign.phase,
    mission: window.nightDb.campaign.current_mission_id,
    receipts: window.nightDb.events.filter(
      (e) => e.data && typeof e.data === "object" && "firstNight" in e.data,
    ).length,
    selections: window.nightDb.events.filter((e) => e.type === "opening_selected").length,
  }));
}
const once = {
  filed: 1,
  started: 1,
  generated: 1,
  chosen: 1,
  gm: 0,
  receipts: 1,
  selections: 1,
  mission: null,
};

test("the saved address leads to the chosen room, then a real action and free text", async ({
  page,
}) => {
  const errors = await enter(page, "relay&campaign=2400&choice=650", true);
  // Ordinary screenshots miss a single blank frame when /play takes over
  // mid-shot. Check the first paint of each new canvas before its next RAF.
  const flashes = await page.evaluateHandle(() => {
    const empty: string[] = [];
    let previous = document.querySelector(".dsc-city");
    const watch = new MutationObserver(() => {
      const canvas = document.querySelector<HTMLCanvasElement>(".dsc-city");
      if (!canvas || previous === canvas) return;
      previous = canvas;
      const stage = canvas.closest("main")?.dataset["beat"];
      if (stage !== "pin" && stage !== "roof") return;
      const strip = canvas
        .getContext("2d")!
        .getImageData(0, Math.floor(canvas.height / 2), canvas.width, 1);
      if (!strip.data.some((v, i) => i % 4 !== 3 && v > 40)) empty.push(stage);
    });
    watch.observe(document.body, { childList: true, subtree: true });
    return { watch, empty };
  });
  await expect(page.getByRole("button", { name: /Skip intro/i })).toBeVisible();
  await expect(page.locator(".descent[data-beat=pin] h1")).toHaveText("Relay");
  await expect(page.locator(".descent[data-beat=roof][data-painted] h1")).toHaveText(
    "Old Ironworks Building",
  );
  await expect(page.locator(".dsc-line")).toHaveText("The tape ends on a breath.");
  await expect(page.locator(".night-photo")).toHaveCount(0);
  // A new element with the same URL can paint blank for two frames.
  const room = await page.locator(".night-room img").elementHandle();
  const doors = await choices(page);
  expect(
    await flashes.evaluate(({ watch, empty }) => {
      watch.disconnect();
      return empty;
    }),
  ).toEqual([]);
  await expect(page.locator(".night-room img")).toHaveAttribute("src", /container/);
  expect(await room?.isVisible()).toBe(true);
  await expect(doors.nth(3)).toContainText("Record the yard");
  const recorder = await doors.nth(3).locator("img").elementHandle();
  await page.keyboard.press("4");
  await page.keyboard.press("2");
  await expect(page.locator(".night-choice[data-taken]")).toContainText("Record the yard");
  await expect(page.locator(".night-choice:enabled")).toHaveCount(0);
  await expect(page.locator("#night-answer")).toContainText("Is that thing on?");
  expect(await room?.isVisible()).toBe(true);
  expect(await recorder?.isVisible()).toBe(true);
  expect(await saved(page)).toMatchObject({ ...once, phase: "life" });
  await fits(page);
  const input = page.locator("#life-intent");
  await expect(input).toHaveAttribute("placeholder", "Say or do anything…");
  await input.fill("I wave at the window.");
  await input.press("Enter");
  await expect(page.locator(".night-reply")).toHaveCount(0);
  await expect(
    page.getByText("She leans out a little farther.", { exact: false }).first(),
  ).toBeVisible();
  expect((await saved(page)).gm).toBe(1);
  expect(errors).toEqual([]);
});

test("missing pictures keep the room and Role action playable", async ({ page }) => {
  await page.route(/\/(door-container|audio_recorder[^/]*)\.webp/, (route) =>
    route.request().resourceType() === "image" ? route.abort() : route.fallback(),
  );
  const errors = await enter(page);
  const doors = await choices(page);
  await expect(page.locator(".night-room canvas")).toBeVisible();
  await expect(doors.last().locator(".night-icon svg")).toBeVisible();
  await doors.last().click();
  await expect(page.locator("#night-answer")).toContainText("Is that thing on?");
  await expect(page.locator("#night-answer .night-icon svg")).toBeVisible();
  await expect(page.locator(".night-room canvas")).toBeVisible();
  expect(await saved(page)).toMatchObject(once);
  expect(errors).toEqual([]);
});

test("one skip during the save survives navigation and a held key cannot pick a door", async ({
  page,
}) => {
  const errors = await enter(page, "relay&file=hold", true);
  const status = page.getByText("Saving your character…");
  await expect(status).toBeVisible();
  const initial = page.viewportSize()!;
  await page.setViewportSize({ width: 320, height: 568 });
  await page.evaluate(() => (document.documentElement.style.fontSize = "200%"));
  const skip = page.getByRole("button", { name: /Skip intro/i });
  await expect(skip).toBeInViewport({ ratio: 1 });
  expect(await status.evaluate((node) => node.scrollWidth <= node.clientWidth)).toBe(true);
  const message = (await status.boundingBox())!;
  expect(message.y + message.height).toBeLessThanOrEqual((await skip.boundingBox())!.y);
  await page.evaluate(() => (document.documentElement.style.fontSize = ""));
  await page.setViewportSize(initial);
  await page.keyboard.down("Enter");
  await page.keyboard.down("Enter");
  await expect(page.locator(".dsc-skip")).toHaveCount(0);
  await page.evaluate(() => window.dispatchEvent(new Event("resume-file")));
  const doors = await choices(page);
  await page.keyboard.down("Enter");
  await page.keyboard.up("Enter");
  expect((await saved(page)).chosen).toBe(0);
  const wren = doors.nth(1);
  await expect(wren).toContainText("Talk to Wren");
  const face = await wren.locator("img").getAttribute("src");
  await wren.click();
  const answer = page.locator("#night-answer");
  await expect(answer).toContainText("Wren Kovalenko");
  await expect(answer.locator("img")).toHaveAttribute("src", face!);
  await expect(page.locator("#life-intent")).toHaveAttribute("placeholder", "What do you say?");
  await expect(page.getByRole("button", { name: "Hang up" })).toBeVisible();
  await fits(page);
  expect(await saved(page)).toMatchObject(once);
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(answer).toContainText("Wren Kovalenko", { timeout: 40_000 });
  expect(await saved(page)).toMatchObject({
    generated: 0,
    gm: 0,
    chosen: 0,
    receipts: 1,
    selections: 1,
  });
  const reply = page.locator("#life-intent");
  // A software keyboard can leave a portrait page wider than it is high.
  await reply.focus();
  await page.setViewportSize({ width: 390, height: 360 });
  await reply.fill(
    "Hear that? The cat fell off the shelf. Hang on. I’ll move closer to the window.",
  );
  await expect(reply).toBeInViewport({ ratio: 1 });
  expect((await reply.boundingBox())!.width).toBeGreaterThan(250);
  await page.setViewportSize({ width: 320, height: 568 });
  await page.evaluate(() => (document.documentElement.style.fontSize = "200%"));
  await reply.fill("I can hear you clearly. Can you hear me?");
  await fits(page);
  expect((await reply.boundingBox())!.width).toBeGreaterThan(150);
  await reply.fill("");
  await page.getByRole("button", { name: "Hang up" }).click();
  await expect
    .poll(() =>
      page.evaluate(
        () => window.nightDb.events.filter((e) => e.type === "agent_call_ended").length,
      ),
    )
    .toBe(1);
  expect((await saved(page)).gm).toBe(0);
  expect(errors).toEqual([]);
});

test("work is an offer from the named fixer and can be declined", async ({ page }) => {
  const errors = await enter(page);
  const work = (await choices(page)).first();
  await expect(work).toContainText("Ask Ilsa for work");
  await expect(work).toContainText("You can pass.");
  const face = await work.locator("img").getAttribute("src");
  await work.click();
  await expect(page.locator("#night-answer")).toContainText("Ilsa Bräun");
  await expect(page.locator("#night-answer img")).toHaveAttribute("src", face!);
  await fits(page);
  expect(await saved(page)).toMatchObject({ ...once, phase: "hook" });
  await page.getByText("Review, negotiate or pass").click();
  await expect(page.getByRole("button", { name: "Take the job" })).toBeEnabled();
  await expect(page.locator(".lucy-asks button").first()).toBeEnabled();
  await page.getByRole("button", { name: "Pass on this offer" }).click();
  await fits(page);
  await page.getByRole("button", { name: "Decline and return to Life" }).click();
  await expect.poll(async () => (await saved(page)).phase).toBe("life");
  expect((await saved(page)).mission).toBeNull();
  expect(errors).toEqual([]);
});

test("a reduced-motion arrival is still, stays home and recovers a lost acknowledgement", async ({
  page,
}) => {
  const errors = await enter(page, "relay&file=700&drop");
  await expect(page.locator(".descent[data-still]")).toBeVisible();
  await expect(page.locator(".dsc-city")).toBeHidden();
  const stay = (await choices(page)).nth(2);
  await expect(stay).toContainText("Rewind the tape.");
  await stay.click();
  await expect(page.getByRole("alert")).toContainText("Lost the connection.");
  await expect(page.locator(".night-choice[data-taken]")).toContainText("Stay home");
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.locator("#night-answer")).toContainText("The tape winds back.");
  expect(await saved(page)).toMatchObject({ ...once, phase: "life" });
  const draft = page.locator("#life-intent");
  await draft.fill("Play it again.");
  await page.getByRole("button", { name: "Show full campaign" }).click();
  await expect(page.locator(".night-reply")).toHaveCount(0);
  await expect(draft).toHaveValue("Play it again.");
  await expect(page.getByRole("group", { name: "Home view" })).toBeVisible();
  expect((await saved(page)).gm).toBe(0);
  expect(errors).toEqual([]);
});

test("Static can retry the writing in the same studio and join in", async ({ page, isMobile }) => {
  if (isMobile) await page.setViewportSize({ width: 844, height: 390 });
  const errors = await enter(page, "static&fail");
  await expect(page.getByRole("alert")).toContainText("The line went quiet.", { timeout: 25_000 });
  const room = page.locator(".night-room img");
  await expect(room).toHaveAttribute("src", /studio/);
  expect((await saved(page)).generated).toBe(1);
  await page.getByRole("button", { name: "Try again" }).click();
  const doors = await choices(page);
  await expect(page.locator("#night-passage")).toContainText("neon cat");
  await expect(doors.last()).toContainText("Play along on guitar.");
  await doors.last().click();
  await expect(page.locator("#night-answer")).toContainText("twice as fast");
  await expect(room).toHaveAttribute("src", /studio/);
  expect(await saved(page)).toMatchObject({ ...once, generated: 2 });
  await fits(page);
  expect(errors).toEqual([]);
});

test("a slow story waits inside and opens every door at once", async ({ page }) => {
  const errors = await enter(page, "relay&write=8350&portrait", true);
  await expect(page.locator(".night-photo[data-developed=true]")).toBeVisible({ timeout: 14_000 });
  await expect(page.locator(".descent[data-beat=hold]")).toContainText("Writing your opening…");
  await expect(page.locator(".night-choice")).toHaveCount(0);
  await choices(page);
  await expect(page.locator("#night-passage")).toContainText("Someone whistles back.");
  expect(await saved(page)).toMatchObject({ filed: 1, generated: 1, chosen: 0, gm: 0 });
  expect(errors).toEqual([]);
});

test("a failed save returns to the creator and a quick start needs no opening request", async ({
  page,
}) => {
  const errors = await enter(page, "relay&fileError&quick");
  await expect(page.getByText("The file did not save.")).toBeVisible();
  expect(await saved(page)).toMatchObject({ filed: 1, started: 0, generated: 0 });
  await page.waitForTimeout(380);
  await page.getByRole("button", { name: "Enter Night City" }).click();
  await choices(page);
  await expect(page.locator(".night-scene[data-quick]")).toBeVisible();
  expect(await saved(page)).toMatchObject({ filed: 2, started: 1, generated: 0 });
  expect(errors).toEqual([]);
});

test("retrying the first campaign read keeps the room and never files again", async ({ page }) => {
  const errors = await enter(page, "relay&routeError", true);
  await expect(page.getByRole("alert")).toContainText("Your character is saved", {
    timeout: 30_000,
  });
  await expect(page.locator(".night-room img")).toHaveAttribute("src", /container/);
  expect(await saved(page)).toMatchObject({ filed: 1, started: 1, generated: 0 });
  await page.evaluate(() => window.dispatchEvent(new Event("resume-route")));
  await page.getByRole("button", { name: "Try again" }).click();
  await choices(page);
  expect(await saved(page)).toMatchObject({ filed: 1, started: 1, generated: 1, chosen: 0 });
  expect(errors).toEqual([]);
});

test("reload during the decision restores the story and clears temporary text on commitment", async ({
  page,
}) => {
  const errors = await enter(page);
  await choices(page);
  const story = await page.locator("#night-passage").innerText();
  await page.reload({ waitUntil: "domcontentloaded" });
  const doors = await choices(page);
  expect(await page.locator("#night-passage").innerText()).toBe(story);
  expect(await saved(page)).toMatchObject({ generated: 0, chosen: 0, gm: 0 });
  await doors.last().click();
  await expect(page.locator("#night-answer")).toContainText("Is that thing on?");
  expect(await saved(page)).toMatchObject({
    generated: 0,
    chosen: 1,
    gm: 0,
    receipts: 1,
    selections: 1,
  });
  expect(
    await page.evaluate(() =>
      Object.keys(sessionStorage).some((k) => k.startsWith("nct.night-one.")),
    ),
  ).toBe(false);
  expect(errors).toEqual([]);
});

test("Skip intro bypasses the rest of the cuts and a double tap cannot choose", async ({
  page,
  isMobile,
}) => {
  // Place the final choice directly under Skip in both WebKit and Chromium.
  if (isMobile) await page.setViewportSize({ width: 414, height: 758 });
  const errors = await enter(page, "static", true);
  await page.waitForFunction(() => window.nightAudit.arrived > 0);
  const skip = page.getByRole("button", { name: /Skip intro/i });
  const box = await skip.boundingBox();
  expect(box).not.toBeNull();
  const point = { x: box!.x + 15, y: box!.y + 10 };
  if (isMobile) {
    await page.touchscreen.tap(point.x, point.y);
    await page.touchscreen.tap(point.x, point.y);
    expect(
      await page.evaluate(
        ({ x, y }) => !!document.elementFromPoint(x, y)?.closest(".night-choice"),
        point,
      ),
    ).toBe(true);
  } else await page.mouse.dblclick(point.x, point.y);
  const doors = await choices(page);
  expect((await saved(page)).chosen).toBe(0);
  await doors.nth(2).click();
  await expect(page.locator("#night-answer")).toContainText("The cat hums");
  expect(await saved(page)).toMatchObject(once);
  expect(errors).toEqual([]);
});
