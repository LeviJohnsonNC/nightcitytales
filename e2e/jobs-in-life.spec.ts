import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import memoryRules from "../src/data/rules/people-remember.json" with { type: "json" };
import { lifeMethods } from "./fixtures/lifeBackend";
import type { Db } from "../src/features/life/__tests__/lifeTurnHarness";

test.use({
  browserName: process.env["JOBS_WEBKIT"] ? "webkit" : "chromium",
  contextOptions: { reducedMotion: "reduce" },
});

async function open(
  page: Page,
  pilot:
    | "opera"
    | "quick"
    | "counter"
    | "tale"
    | "personal"
    | "together"
    | "studio"
    | "hotel"
    | "stadium"
    | "retrieval",
  media = false,
) {
  const width =
    Number(process.env["JOBS_WIDTH"]) || (test.info().project.name === "phone" ? 390 : 1366);
  await page.setViewportSize({ width, height: width === 390 ? 844 : width <= 375 ? 700 : 768 });
  const die =
    media || pilot === "studio" || pilot === "hotel"
      ? '(window.jobsDb.events.some(e=>e.type==="skill_check") ? 0.84 : 0.14)'
      : 0.8;
  // The first cold Vite load fetches the whole signed-in route in CI.
  test.setTimeout(215_000);
  const failures: string[] = [];
  page.on("pageerror", (error) => failures.push(error.message));
  await page.route("**/*", (route) => {
    const url = new URL(route.request().url());
    // Opening Radio asks for local track metadata, even while music is off.
    if (
      url.hostname === "127.0.0.1" &&
      route.request().method() === "HEAD" &&
      /^\/src\/assets\/creator\/.*\.(mp3|m4a)$/.test(url.pathname)
    )
      return route.fallback();
    if (url.hostname === "127.0.0.1" && route.request().method() === "GET") return route.fallback();
    if (url.hostname !== "fonts.googleapis.com") failures.push(url.pathname);
    return route.abort();
  });
  const fixture = "/e2e/fixtures/jobsCampaign.ts";
  const substitutions = {
    ...Object.fromEntries(
      ["index", "campaigns", "life"].map((name) => [
        "/src/lib/backend/" + name + ".ts",
        'import {api} from "' + fixture + '"; export const {' + lifeMethods + "}=api;",
      ]),
    ),
    "/src/lib/backend/chatInventory.ts":
      "export const listSceneItems=async()=>[], putSceneItems=async()=>{};",
    "/src/features/life/lifeOracleOps.ts":
      "export const consultOracles=async()=>({wireOffers:false});",
    "/src/features/play/rollCheck.ts":
      'import {rollPendingCheck as roll} from "/src/features/play/rollCheck.ts?jobsBase"; export const rollPendingCheck=input=>roll(input,()=>' +
      die +
      ");",
  };
  for (const [path, overrides] of Object.entries(substitutions))
    await page.route("**" + path + "*", (route) =>
      route.request().url().includes("jobsBase")
        ? route.continue()
        : route.fulfill({
            contentType: "application/javascript",
            body: 'export * from "' + path + '?jobsBase";' + overrides,
          }),
    );
  for (const server of ["lifeTurn", "gm/gmTurn"]) {
    await page.route("**/src/features/life/" + server + ".server.ts*", (route) =>
      route.fulfill({
        contentType: "application/javascript",
        body: 'export {lifeTurnFn,gmLifeTurnFn} from "' + fixture + '";',
      }),
    );
  }
  await page.route("**/src/features/dev/SceneReview.tsx*", (route) =>
    route.fulfill({
      contentType: "application/javascript",
      body: 'export {SceneReview} from "/e2e/fixtures/jobsScene.tsx";',
    }),
  );
  const route = pilot === "together" ? "personal&together" : pilot;
  await page.goto("/scene-review?pilot=" + route + (media ? "&media" : ""), {
    waitUntil: "domcontentloaded",
  });
  if (pilot === "opera") {
    const review = page.getByText("Review, negotiate or pass");
    await review.waitFor({ timeout: 110000 });
    await capture(page, "opera-first");
    await review.click();
  }
  await expect(
    page.getByRole("button", {
      name:
        pilot === "stadium"
          ? /Approach reader/
          : pilot === "personal" || pilot === "together"
            ? "I’ll be there"
            : "Take the job",
    }),
  )
    .toBeVisible({ timeout: 90000 })
    .catch((e) => {
      throw failures.length ? new Error(failures.join(" / ")) : e;
    });
  return async () => {
    expect(failures).toEqual([]);
    const size = await page.evaluate(() => document.documentElement.scrollWidth);
    const overflow =
      size > width
        ? await page.evaluate(() =>
            Array.from(document.querySelectorAll("body *"))
              .filter((node) => node.getBoundingClientRect().right > innerWidth)
              .map((node) => node.tagName + "." + node.className)
              .slice(0, 8),
          )
        : [];
    expect(size, overflow.join(", ")).toBeLessThanOrEqual(width);
  };
}

async function capture(page: Page, name: string) {
  const dir = process.env["JOBS_REVIEW"];
  if (!dir) return;
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.allSettled(
      Array.from(document.images)
        .filter((i) => i.loading !== "lazy")
        .map((i) => i.decode()),
    );
  });
  await page.screenshot({
    path: dir + "/" + name + "-" + page.viewportSize()?.width + ".jpg",
    fullPage: true,
    scale: "css",
    animations: "disabled",
    quality: 86,
  });
}

const ledger = (page: Page) =>
  page.evaluate(() => {
    const { events, campaign, vitals } = (window as unknown as { jobsDb: Db }).jobsDb;
    return {
      phase: campaign.phase,
      place: campaign.location_key,
      cash: vitals.eurobucks,
      luck: vitals.luck_current,
      travel: events.filter((e) => e.type === "travelled").length,
      checks: events.filter((e) => e.type === "skill_check").length,
      started: events.filter((e) => e.type === "mission_started").length,
      settled: events.filter((e) => e.type === "job_settled").length,
    };
  });
const type = async (page: Page, words: string) => {
  await page.locator("#life-intent").fill(words);
  await page.locator(".life-act").click();
};
async function scan(page: Page, scope: string) {
  const { violations } = await new AxeBuilder({ page })
    .include(scope)
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect
    .soft(
      violations.map((v) => [v.id, v.nodes.map((n) => [n.target, n.failureSummary])]),
      scope,
    )
    .toEqual([]);
}

// A grid cell can report no overflow while its text covers a neighbour.
// Check the actual brand ink and every visible control, on both screens.
async function mastFits(page: Page) {
  const overlaps = await page.locator(".life-mast").evaluate((mast) => {
    const boxes = Array.from(mast.querySelectorAll(".life-brand,button,.life-header-stats > span"))
      .map((node) => {
        const box = node.getBoundingClientRect();
        const range = document.createRange();
        range.selectNodeContents(node);
        const { left, top, bottom, right } = node.classList.contains("life-brand")
          ? range.getBoundingClientRect()
          : box;
        return {
          left,
          top,
          bottom,
          right,
          label: node.getAttribute("aria-label") ?? node.textContent?.trim().slice(0, 35),
        };
      })
      .filter((b) => b.right > b.left && b.bottom > b.top);
    return boxes.flatMap((a, i) =>
      boxes
        .slice(i + 1)
        .filter(
          (b) =>
            Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 &&
            Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1,
        )
        .map((b) => [a.label, b.label]),
    );
  });
  expect.soft(overlaps).toEqual([]);
}

async function fits(page: Page, selector: string) {
  const box = await page.locator(selector).boundingBox();
  expect(box).toBeTruthy();
  const bottom = (await page.evaluate(() => scrollY)) + box!.y + box!.height;
  if (process.env["JOBS_REVIEW"])
    console.log(page.viewportSize()?.width, selector, Math.round(bottom));
  if ((page.viewportSize()?.width ?? 0) >= 390)
    expect(bottom).toBeLessThanOrEqual(page.viewportSize()!.height);
}
for (const pilot of ["opera", "quick"] as const) {
  test(pilot + " offer and acceptance", async ({ page }) => {
    const clean = await open(page, pilot);
    await capture(page, pilot + "-offer");
    await fits(page, ".lucy-decisions button:first-child");
    if (pilot === "quick") await fits(page, ".life-act");
    await page.getByRole("button", { name: "Take the job" }).click();
    await expect(page.locator("#life-job")).toBeAttached({ timeout: 12000 });
    await expect(page.locator("#life-intent")).toBeEnabled();
    await capture(page, pilot + "-accepted");
    expect(await ledger(page)).toMatchObject({ phase: "job", place: "u2", travel: 0, started: 1 });
    await fits(page, ".life-act");
    const file = page.getByRole("button", { name: "Job file" });
    await file.focus();
    const top = await page.evaluate(() => scrollY);
    await file.press("Enter");
    await expect(page.getByRole("dialog")).toBeVisible();
    await capture(page, pilot + "-file");
    // An otherwise short file must not distribute the viewport's spare
    // height between its terms and the next stop.
    const blankLines = await page.locator(".job-routes").evaluate((routes) => {
      const lastTerm = routes.previousElementSibling!.lastElementChild!;
      const gap = routes.getBoundingClientRect().top - lastTerm.getBoundingClientRect().bottom;
      return gap / parseFloat(getComputedStyle(lastTerm).fontSize);
    });
    expect(blankLines).toBeLessThanOrEqual(2);
    await page.keyboard.press("Escape");
    await expect(file).toBeFocused();
    await expect.poll(() => page.evaluate(() => scrollY)).toBe(top);
    await clean();
    // Two clicks may be delivered before a pending mutation has rendered.
    // Hold the first network save and count requests as well as receipts.
    await page.evaluate(() => sessionStorage.setItem("hold-trip", "1"));
    const go = page.locator(".job-strip > .job-go");
    await go.dblclick();
    await expect(go).toBeDisabled();
    await expect(page.locator("#life-intent")).not.toBeEditable();
    await page.waitForFunction(() => sessionStorage.getItem("trip-count"));
    expect(await page.evaluate(() => sessionStorage.getItem("trip-count"))).toBe("1");
    expect((await ledger(page)).travel).toBe(0);
    await page.evaluate(() => {
      sessionStorage.removeItem("hold-trip");
      window.dispatchEvent(new Event("release-trip"));
    });
    await expect(page.locator("h1")).toContainText(pilot === "opera" ? "University" : "Danger Gal");
    await expect(go).toHaveCount(0);
    await expect(page.locator(".life-entry textarea")).toBeEditable();
    expect(await ledger(page)).toMatchObject({ travel: 1, started: 1 });
    await capture(page, pilot + "-arrival");
    await clean();
    if (pilot === "quick") {
      await type(page, "I duck past the guard.");
      const roll = page.getByRole("button", { name: "Roll d10" });
      await expect(roll).toBeVisible();
      await expect(page.locator(".job-stakes")).toContainText("guard gets a good look");
      await fits(page, ".gc-roll");
      await capture(page, "quick-prompt");
      await page.getByRole("button", { name: "Not what I meant" }).click();
      await expect(page.locator("#life-intent")).toHaveValue("I duck past the guard.");
      expect((await ledger(page)).checks).toBe(0);
      await type(page, "I duck past the guard when she looks down.");
      await page.getByRole("button", { name: "Dedicate one more Luck Point" }).click();
      await roll.click();
      await expect(page.locator(".life-entry textarea")).toBeEditable();
      await capture(page, "quick-rolled");
      await clean();
      await fits(page, ".life-act");
      expect(await ledger(page)).toMatchObject({ checks: 1, luck: 4 });
      await type(page, "I pick up the crate.");
      await expect(page.locator(".job-strip > .job-go")).toBeVisible();
      await capture(page, "quick-pickup");
      await page.reload();
      await page.locator(".job-strip > .job-go").click({ timeout: 65000 });
      const give = page.getByRole("button", { name: /Hand the crate to/ });
      await expect(give).toBeEnabled();
      await capture(page, "quick-meet");
      await give.click();
      await expect(page.getByRole("button", { name: "Get paid" })).toBeVisible();
      await expect(page.getByText("Handoff completed", { exact: true }).first()).toBeVisible();
      await expect(page.locator(".receipt")).toHaveCount(0);
      await capture(page, "quick-gave");
      await page.getByRole("button", { name: "Get paid" }).click();
      await expect.poll(async () => (await ledger(page)).phase).toBe("aftermath");
      await expect(page.getByText("Back to the street", { exact: false }).first()).toBeVisible();
      const mast = page.locator(".aftermath .life-mast");
      await expect(mast.getByRole("button", { name: "Open the map of Night City" })).toBeVisible();
      await expect(mast.locator(".life-radio")).toHaveCount(1);
      await expect(mast.locator(".life-header-stats")).toContainText("1,300");
      await expect(page.locator(".after-lead .job-speaker .night-icon")).toBeVisible();
      await expect(page.locator(".after-title button")).toBeVisible();
      await capture(page, "quick-paid");
      await fits(page, ".after-return");
      await scan(page, ".after-content");
      const status = mast.getByRole("button", { name: /open full status/i });
      await status.click();
      await expect(page.getByLabel("Character status", { exact: true })).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(status).toBeFocused();
      const sheet = page.getByRole("button", { name: "Character sheet", exact: true });
      await sheet.click();
      const character = page.getByRole("dialog", { name: /Vincent Kang.*Character sheet/ });
      await character.getByRole("tab", { name: "Armory" }).click();
      await character.getByRole("button", { name: "Service record" }).click();
      await expect(character).toContainText("No attacks recorded in this adventure.");
      await character.getByRole("tab", { name: "Overview" }).click();
      const memory = character.getByRole("button", { name: /History/ });
      await expect(memory).toContainText("Job 1");
      await expect(memory).toContainText("+600 eb");
      await memory.click();
      const history = page.getByRole("dialog", { name: /Vincent Kang.*History/ });
      await expect(history).toBeVisible();
      await expect(history).toContainText("+600 eb");
      await page.keyboard.press("Escape");
      await expect(history).toBeHidden();
      await expect(memory).toBeFocused();
      await page.keyboard.press("Escape");
      await expect(character).toBeHidden();
      await expect(sheet).toBeFocused();
      const radio = mast.getByRole("button", { name: "Radio", exact: true });
      await radio.click();
      await expect(page.getByRole("dialog", { name: "NCAmp" })).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(radio).toHaveAttribute("aria-expanded", "false");
      await mast.getByRole("button", { name: "Open the map of Night City" }).click();
      const atlas = page.getByRole("dialog", { name: "Map of Night City" });
      await expect(atlas).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(atlas).toBeHidden();
      expect(await ledger(page)).toMatchObject({
        phase: "aftermath",
        cash: 1300,
        settled: 1,
        travel: 2,
      });
      const headerFits = async () => {
        await mastFits(page);
        const clipping = await page
          .locator(".aftermath :is(button, summary), .aftermath .life-utilities > button span")
          .evaluateAll((nodes) =>
            nodes
              .filter((n) => n.clientWidth > 0 && n.scrollWidth > n.clientWidth + 2)
              .map((n) => [
                n.getAttribute("aria-label") ?? n.textContent?.trim().slice(0, 35),
                n.scrollWidth,
                n.clientWidth,
              ]),
          );
        expect.soft(clipping).toEqual([]);
      };
      await headerFits();
      for (const scale of [115, 125, 150, 175]) {
        const style = await page.addStyleTag({ content: `html {font-size:${scale}% !important}` });
        await mastFits(page);
        await style.evaluate((node) => (node as HTMLStyleElement).remove());
      }
      const enlarged = await page.addStyleTag({ content: "html {font-size:200% !important}" });
      await capture(page, "large-after");
      await headerFits();
      const returnNow = page.locator(".after-return");
      await returnNow.scrollIntoViewIfNeeded();
      await expect(returnNow).toBeInViewport({ ratio: 0.95 });
      await clean();
      // Even a single frame of two-row type in a one-row mast can shift
      // keyboard focus and leave the page scrolled sideways.
      const overflow = await enlarged.evaluate(async (style) => {
        (style as HTMLStyleElement).remove();
        const frames: number[] = [];
        for (let i = 0; i < 5; i++) {
          await new Promise<void>((done) => requestAnimationFrame(() => done()));
          frames.push(document.documentElement.scrollWidth - innerWidth);
        }
        return Math.max(...frames);
      });
      expect(overflow).toBeLessThanOrEqual(0);
      await clean();
      await expect(
        page.locator(".after-panel > summary").filter({ hasText: "Pick a card" }),
      ).toBeVisible();
      for (const summary of await page.locator(".after-content .after-panel > summary").all()) {
        await summary.click();
        await clean();
      }
      await capture(page, "quick-open");
      await page.getByRole("button", { name: "Back to the street" }).click();
      await expect(page.locator("#life-intent")).toBeEditable();
      await capture(page, "quick-life");
      const returned = await page.evaluate(() => {
        const entries = (window as unknown as { jobsDb: Db }).jobsDb.events.map((e) => e.type);
        return entries.slice(entries.lastIndexOf("job_settled") + 1);
      });
      expect(returned).toContain("phase_changed");
      expect(returned).not.toContain("life_narration");
      await page.reload();
      await page.locator(".life-status-trigger").click({ timeout: 65000 });
      await expect(page.locator(".climb-strip")).toContainText("A card to pick");
      await page.keyboard.press("Escape");
      expect(await ledger(page)).toMatchObject({ phase: "life", luck: 5 });
      expect(await ledger(page)).toMatchObject({ cash: 1300, settled: 1, travel: 2, checks: 1 });
    }
    await clean();
  });
}

for (const reply of ["Yes, and I head over.", "Yes, let’s go."]) {
  test(
    "an explicit yes and departure takes one trip and one agreement · " + reply,
    async ({ page }) => {
      const clean = await open(page, "opera");
      await page.getByText("Review, negotiate or pass").click();
      await type(page, reply);
      await expect(page.locator(".job-strip")).toBeVisible();
      await expect(page.locator("#life-intent")).toBeEditable();
      expect(await ledger(page)).toMatchObject({ phase: "job", started: 1, travel: 1 });
      await expect(page.locator(".job-speaker")).toHaveCount(0);
      await page.reload();
      await expect(page.locator(".job-strip")).toBeVisible({ timeout: 65000 });
      expect(await ledger(page)).toMatchObject({ phase: "job", started: 1, travel: 1 });
      await clean();
    },
  );
}

test("the character sheet keeps a Job reply in progress and returns to its caller", async ({
  page,
}) => {
  const clean = await open(page, "opera");
  await page.getByRole("button", { name: "Take the job" }).click();
  const intent = page.locator("#life-intent");
  const draft = "Wait. Can we talk here?";
  await intent.fill(draft);
  const before = await ledger(page);
  const status = page.getByRole("button", { name: /open full status/i });
  await status.click();
  const openSheet = page.getByRole("button", { name: "Character", exact: true });
  await openSheet.click();
  const sheet = page.getByRole("dialog", { name: /Vincent Kang.*Character sheet/ });
  await expect(sheet.getByRole("heading", { name: "Hit points 40 / 40" })).toBeVisible();
  await sheet.getByRole("tab", { name: "Skills" }).click();
  await sheet.getByRole("tab", { name: "Armory" }).click();
  await sheet.getByRole("button", { name: "Service record" }).click();
  await expect(sheet).toContainText("No attacks recorded in this adventure.");
  await page.keyboard.press("Escape");
  await expect(sheet).toBeHidden();
  await expect(openSheet).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(status).toBeFocused();
  await expect(intent).toHaveValue(draft);
  expect(await ledger(page)).toEqual(before);
  await clean();
});

test("Opera names the client, lets me withdraw a question and keeps the quote", async ({
  page,
}) => {
  const clean = await open(page, "opera");
  await expect(page.getByText("Ask who’s paying")).toHaveCount(0);
  const ask = page.getByRole("button", { name: /Ask around quietly/ });
  await ask.click();
  const cancel = page.getByRole("button", { name: "Take back the question" });
  await expect(cancel).toBeVisible();
  await capture(page, "opera-push");
  await fits(page, ".gc-roll");
  await page.getByText("News & pitch").click();
  await expect(page.getByAltText("Lucy’s student photo on the Net 54 broadcast")).toBeVisible();
  await page.getByText("News & pitch").click();
  await cancel.click();
  await expect(page.getByRole("button", { name: "Take the job" })).toBeEnabled();
  if (!(await ask.isVisible())) await page.getByText("Negotiate or ask around").click();
  await expect(ask).toBeEnabled();
  expect(await ledger(page)).toMatchObject({ checks: 0, phase: "hook", luck: 5 });
  await ask.click();
  await page.getByRole("button", { name: "Roll d10" }).click();
  await expect(page.getByRole("button", { name: "Take the job" })).toBeEnabled();
  await expect(ask).toHaveCount(0);
  expect(await ledger(page)).toMatchObject({ checks: 1, phase: "hook", started: 0 });
  await capture(page, "opera-quote");
  await fits(page, ".life-act");
  await fits(page, ".lucy-decisions button:first-child");
  const screen = page.viewportSize();
  if (screen && screen.width >= 1024) {
    // A landed roll and both disclosures still leave room for a reply.
    // The room carries the clock when the duplicate heading folds away.
    await page.setViewportSize({ width: 1280, height: 720 });
    await expect(page.locator(".life-hero .life-location p:last-child")).toContainText("6:45 PM");
    await expect(page.locator(".life-hero .life-location p:last-child")).toBeVisible();
    await fits(page, ".life-act");
    await fits(page, ".lucy-decisions button:first-child");
    await page.setViewportSize(screen);
  }
  await page.getByText("Questions", { exact: true }).click();
  await page.getByRole("button", { name: /Ask for a higher fee/ }).click();
  await expect(cancel).toBeVisible();
  await expect(page.locator(".job-result")).toHaveCount(0);
  await page.reload();
  await cancel.click({ timeout: 65000 });
  await page.getByRole("button", { name: "Take the job" }).click({ timeout: 65000 });
  await expect(page.locator(".job-strip")).toBeVisible();
  expect(await ledger(page)).toMatchObject({ started: 1, checks: 1 });
  await clean();
});

test("saying yes to the seller leaves the outstanding job open", async ({ page }) => {
  const clean = await open(page, "counter");
  const before = await ledger(page);
  await page.getByRole("button", { name: /open full status/i }).click();
  await page.getByText("Tools and services", { exact: true }).click();
  await page.getByRole("button", { name: "Shop", exact: true }).click();
  const reply = page.getByRole("textbox", { name: "Say something across the counter" });
  await expect(reply).toBeEditable();
  await reply.fill("Yes.");
  await reply.press("Enter");
  await expect(reply).toHaveValue("");
  await expect(reply).toBeEditable();
  expect(await ledger(page)).toEqual(before);
  await page.getByText("There is work on the table. See the terms.").click();
  await expect(page.getByRole("button", { name: "Take the job" })).toBeEnabled();
  await expect(page.locator("#life-intent")).toBeEditable();
  await type(page, "Yes.");
  await expect(page.locator("#life-job")).toBeVisible();
  expect(await ledger(page)).toMatchObject({ phase: "job", started: 1, travel: 0 });
  await clean();
});

test("a Job draft and its limits follow me home and back before I travel", async ({ page }) => {
  const clean = await open(page, "quick");
  await page.getByRole("button", { name: "Take the job" }).click();
  const reply = page.locator("#life-intent");
  await expect(reply).toBeEditable();
  const before = await ledger(page);
  const room = page.getByAltText(/Your apartment with|Example floor plan/);
  await expect(room).toBeVisible();
  await reply.fill("I take a shift here.");
  await expect(page.locator("#life-limit")).toContainText("Paid local work");
  await page.getByRole("button", { name: "Your place", exact: true }).click();
  const foot = page.locator(".hm-foot");
  const apartment = foot.locator("textarea");
  await expect(apartment).toHaveValue("I take a shift here.", { timeout: 65000 });
  await expect(foot).toContainText("Paid local work");
  const say = foot.getByRole("button", { name: "Say", exact: true });
  await expect(say).toBeDisabled();
  await apartment.press("Enter");
  await expect(apartment).toHaveValue("I take a shift here.");
  const words = "I ask when the guard changes shift.";
  await apartment.fill(words);
  await expect(say).toBeEnabled();
  await apartment.dispatchEvent("keydown", { key: "Enter", isComposing: true });
  await page.getByRole("button", { name: "Scene", exact: true }).click();
  await expect(reply).toHaveValue(words);
  await expect(room).toBeVisible();
  expect(await ledger(page)).toEqual(before);
  await reply.clear();
  await page.locator(".job-strip > .job-go").click();
  await expect(page.locator(".life-hero")).toContainText("Danger Gal Offices");
  await expect(room).toHaveCount(0);
  expect(await ledger(page)).toMatchObject({ started: 1, travel: 1 });
  await clean();
});

test("a job suggestion is a draft and unavailable work takes no turn", async ({ page }) => {
  const clean = await open(page, "quick");
  await page.getByRole("button", { name: "Take the job" }).click();
  const draft = page.locator("#life-intent");
  await expect(page.locator("#life-job")).toBeAttached();
  await expect(draft).toBeEditable();
  const before = await ledger(page);
  await draft.fill("I take a shift here.");
  await expect(page.locator("#life-limit")).toContainText("Paid local work");
  await expect(page.locator(".life-act")).toBeDisabled();
  await draft.press("Enter");
  await draft.fill("I ask the guard when the shift changes.");
  await expect(page.locator(".life-act")).toBeEnabled();
  await draft.clear();
  await page.getByRole("button", { name: "Suggest actions" }).click();
  const idea = page.getByRole("button", { name: /Study the doorway/ });
  await expect(idea).toBeEnabled();
  await expect(idea).not.toContainText("400eb");
  await expect(page.getByRole("button", { name: /Take a shift/ })).toHaveCount(0);
  await idea.press("Enter");
  await expect(draft).toHaveValue("Study the doorway. Watch who comes and goes.");
  await expect(draft).toBeFocused();
  expect(await ledger(page)).toEqual(before);
  await capture(page, "quick-idea");
  await draft.fill("I listen at the window instead.");
  await draft.press("Enter");
  await expect(idea).toHaveCount(0);
  await expect(draft).toHaveValue("");
  expect(await ledger(page)).toEqual(before);
  await clean();
});

test("a Media can review a different approach after a miss and a reload", async ({ page }) => {
  const clean = await open(page, "opera", true);
  await page.getByRole("button", { name: "Take the job" }).click();
  await page.locator(".job-strip > .job-go").click();
  await expect.poll(async () => (await ledger(page)).travel).toBe(1);
  const before = Date.now();
  await type(page, "I hear the client out.");
  await expect(page.locator("#life-intent")).toBeEditable();
  const speaker = page.locator(".life-passage .job-speaker");
  await expect(speaker).toContainText("Mr. Harrow");
  const reply = Date.now();
  const photo = speaker.locator("img");
  await expect(photo).toBeVisible();
  await expect(photo).toHaveAttribute("src", /^\/images\/people\/stories\//);
  await photo.evaluate(async (img: HTMLImageElement) => {
    await img.decode();
  });
  console.log("Reply and portrait ms", reply - before, Date.now() - reply);
  await expect(page.locator(".life-faces")).toHaveCount(0);
  await capture(page, "opera-talk");
  await fits(page, ".life-act");
  await type(page, "I interview the students.");
  await expect(page.locator(".job-stakes")).toContainText("alert feed");
  const roll = page.getByRole("button", { name: "Roll d10" });
  await roll.click();
  const draft = page.getByRole("button", { name: /Draft a reply/ });
  await expect(draft).toBeVisible();
  await capture(page, "opera-recovery");
  await fits(page, ".life-act");
  await clean();
  await page.reload();
  await draft.waitFor({ timeout: 65000 });
  await draft.press("Enter");
  await expect(page.locator("#life-intent")).toBeFocused();
  await expect(page.locator("#life-intent")).toHaveValue(/private tip line/);
  await page.locator(".life-act").click();
  await expect(page.locator(".job-stakes")).toContainText("post your number");
  await expect(page.locator(".job-stakes")).toContainText(
    "You find out what the seven missing people have in common.",
  );
  await fits(page, ".gc-roll");
  // Short phones can scroll to the roll. Both the stakes and the button
  // must actually be visible before a tap, without Playwright scrolling.
  await expect(page.locator(".job-stakes")).toBeInViewport({ ratio: 1 });
  await expect(roll).toBeInViewport({ ratio: 1 });
  await capture(page, "opera-second-check");
  await roll.click();
  await expect(page.locator("#life-intent")).toBeEditable();
  await expect(draft).toHaveCount(0);
  expect(await ledger(page)).toMatchObject({ checks: 2, travel: 1, started: 1, phase: "job" });
  await clean();
});

test("a studio delay survives a recovery, the payday and other people’s stories in Life", async ({
  page,
}) => {
  const clean = await open(page, "studio");
  const intent = page.locator("#life-intent");
  const turn = async (words: string) => {
    await type(page, words);
    await expect(intent).toBeEditable();
  };
  await page.getByRole("button", { name: "Take the job" }).click();
  await page.locator(".job-strip > .job-go").click();
  await expect.poll(async () => (await ledger(page)).place).toBe("x5");
  await turn("I hear about the film from Fanta.");
  await type(page, "I look at the light that fell.");
  await expect(page.locator(".job-stakes")).toContainText("cost Fanta a take");
  const roll = page.getByRole("button", { name: "Roll d10" });
  await roll.click();
  const draft = page.getByRole("button", { name: /Draft a reply/ });
  await expect(draft).toBeVisible();
  await clean();
  await page.reload();
  await draft.click({ timeout: 65000 });
  await expect(intent).toHaveValue(/photograph the playback/);
  await scan(page, ".job-strip");
  await capture(page, "studio-another-way");
  await page.locator(".life-act").click();
  await expect(page.locator(".job-stakes")).toContainText("unreleased footage");
  await expect(page.locator(".job-stakes")).toContainText(
    "You find out why the light fell and where to look next.",
  );
  await fits(page, ".gc-roll");
  await capture(page, "studio-second-check");
  await roll.click();
  await expect(intent).toBeEditable();
  await expect(draft).toHaveCount(0);
  await turn("I ask Lazar about the costume that somebody altered.");
  await type(page, "I take the three wrong zombies out of the crowd before anybody rolls.");
  await roll.click();
  await expect(intent).toBeEditable();
  await turn("I tell Fanta to roll, now that the crowd is only a crowd.");
  await type(page, "I call it a wrap.");
  await page.getByRole("button", { name: "See how it ends" }).click();
  const back = page.getByRole("button", { name: "Back to the street" });
  await expect(back).toBeEnabled();
  const cost = "Fanta had to account for the time you cost the crew.";
  await expect(page.locator(".after-lead")).toContainText(cost);
  await page.getByText("Receipt and consequences").click();
  const details = page
    .locator(".after-panel[open]")
    .filter({ hasText: "Receipt and consequences" });
  await expect(details).toContainText(cost);
  await expect(details).toContainText("New contact · Trust 1");
  await expect(details).not.toContainText("Nothing the city noticed");
  await expect(details).not.toContainText("credited at settlement");
  await page.evaluate(() => window.scrollTo(0, 0));
  await scan(page, ".after-lead, .after-panel[open]");
  await capture(page, "studio-after");
  await clean();
  await back.click();
  await expect(intent).toBeEditable();
  await expect(page.locator(".life-voicemail")).toHaveCount(0);
  expect(await ledger(page)).toMatchObject({
    phase: "life",
    cash: 1700,
    checks: 3,
    started: 1,
    settled: 1,
  });
  await page.reload();
  await expect(intent).toBeEditable({ timeout: 65000 });
  const recap = page.getByTestId("previously");
  await expect(recap).toContainText("You got her the last shot.");
  await expect(recap).not.toContainText("overtime sheets");
  const days = await page.evaluate(async (maxDays) => {
    const { jobsDb: db, jobsTomorrow } = window as unknown as {
      jobsDb: Db;
      jobsTomorrow: () => Promise<{ personName: string | null }>;
    };
    // Another cast member's story may be due first. Let the city choose.
    const seen: (string | null)[] = [];
    for (let i = 0; i < maxDays; i++) {
      const { personName } = await jobsTomorrow();
      seen.push(personName);
      if (
        db.situations.some(
          (s) => s.status === "live" && (s.data as { why?: string })?.why === "calls",
        )
      )
        break;
    }
    return seen;
  }, memoryRules.work.callDays);
  expect(days, JSON.stringify(days)).toContain("Fanta Senait");
  await page.reload();
  const message = page.locator(".life-voicemail");
  await expect(intent).toBeEditable({ timeout: 65000 });
  await expect(message).toContainText("overtime sheets");
  await expect(message).toContainText("Fanta Senait");
  const photo = message.locator("img");
  await expect(photo).toHaveAttribute("src", /^\/images\/people\/stories\//);
  const src = await photo.getAttribute("src");
  if (test.info().project.name === "desktop") {
    await page.getByRole("button", { name: "Contacts", exact: true }).click();
    const person = page
      .getByRole("dialog", { name: "Contacts and standing" })
      .getByRole("listitem")
      .filter({ hasText: "Fanta Senait" })
      .filter({ hasText: cost });
    await expect(person).toBeVisible();
    await expect(person.locator("img").first()).toHaveAttribute("src", src!);
    await page.keyboard.press("Escape");
    await expect(person).toBeHidden();
  }
  await scan(page, ".life-voicemail");
  await capture(page, "studio-tomorrow");
  await clean();
  const before = await ledger(page);
  await page.getByRole("button", { name: /Draft a call back/ }).press("Enter");
  await expect(intent).toBeFocused();
  await expect(intent).toHaveValue(/^I call Fanta Senait back/);
  expect(await ledger(page)).toEqual(before);
  await page.locator(".life-act").click();
  await expect(page.locator(".life-agent-call")).toContainText("Fanta Senait");
  await expect(page.locator(".life-agent-contact img")).toHaveAttribute("src", src!);
  await expect(page.getByText(cost, { exact: true })).toBeVisible();
  await expect(message).toHaveCount(0);
  await capture(page, "studio-callback");
  await page.reload();
  await expect(intent).toBeEditable({ timeout: 65000 });
  await expect(message).toHaveCount(0);
  expect(await ledger(page)).toEqual(before);
  await page.getByRole("button", { name: "Hang up" }).click();
  await expect(page.locator(".life-agent-call")).toHaveCount(0);
  const sight = page.locator(".life-return-sight");
  await expect(sight).toHaveCount(0);
  const go = async (place: string) => {
    await page.evaluate(
      (to) =>
        (window as unknown as { jobsTravel: (place: string) => Promise<void> }).jobsTravel(to),
      place,
    );
    await page.reload();
    await expect(intent).toBeEditable({ timeout: 65000 });
  };
  await go("o3");
  await expect(sight).toHaveCount(0);
  await go("x5");
  await expect(sight).toContainText("time lost to visitors");
  await capture(page, "studio-return");
  await turn("I see if the film is playing.");
  await expect(sight).toHaveCount(0);
  expect(await ledger(page)).toMatchObject({ ...before, travel: 3 });
  await clean();
});

test("the hotel guest list is a choice and the engineer remembers after a reload", async ({
  page,
}) => {
  const clean = await open(page, "hotel");
  const intent = page.locator("#life-intent");
  await page.getByRole("button", { name: "Take the job" }).click();
  await page.locator(".job-strip > .job-go").click();
  await type(page, "I go through Quentin’s notebook.");
  const terms = page.locator(".job-ways summary");
  await expect(terms).toContainText("guest list");
  const before = await ledger(page);
  await terms.press("Enter");
  await expect(page.locator(".life-faces img").first()).toBeVisible({ timeout: 30000 });
  await page.evaluate(() => window.scrollTo(0, 0));
  await scan(page, ".job-ways");
  await capture(page, "hotel-terms");
  await clean();
  await page.getByRole("button", { name: /cut the names off/ }).click();
  await expect(intent).toBeFocused();
  await expect(intent).toHaveValue("I cut the names off the guest register.");
  expect(await ledger(page)).toEqual(before);
  await page.locator(".life-act").click();
  await expect(terms).toHaveCount(0);
  await expect(intent).toBeEditable();
  await page.reload();
  await expect(intent).toBeEditable({ timeout: 65000 });
  await expect(terms).toHaveCount(0);
  await type(page, "I go down to the basement and have a look round.");
  const roll = page.getByRole("button", { name: "Roll d10" });
  await expect(page.locator(".job-stakes")).toContainText("soak the basement");
  await roll.click();
  const engineer = page.getByRole("button", { name: /Draft a reply/ });
  await expect(engineer).toBeVisible();
  await capture(page, "hotel-engineer");
  await engineer.click();
  await expect(intent).toHaveValue(/ask the building engineer/);
  await page.locator(".life-act").click();
  await expect(page.locator(".job-stakes")).toContainText("old plan");
  await expect(page.locator(".job-stakes")).toContainText(
    "You trace how the sickness reaches the guests.",
  );
  await fits(page, ".gc-roll");
  await capture(page, "hotel-second-check");
  await roll.click();
  await expect(intent).toBeEditable();
  await expect(engineer).toHaveCount(0);
  expect(await ledger(page)).toMatchObject({ phase: "job", checks: 2, started: 1, settled: 0 });
  await clean();
});

test("a personal promise made at the meeting place starts together and needs no trip", async ({
  page,
}) => {
  const clean = await open(page, "together");
  await page.getByRole("button", { name: "I’ll be there" }).click();
  const file = page.getByRole("button", { name: "Promise", exact: true });
  for (const visit of ["now", "resumed"]) {
    if (visit === "resumed") await page.reload();
    await expect(file).toBeVisible({ timeout: 60000 });
    await expect(page.locator("#life-job")).not.toHaveText(/^Meet /);
    await file.click();
    await expect(page.getByRole("dialog")).toContainText("With you");
    expect((await ledger(page)).travel).toBe(0);
    await clean();
  }
});

for (const pilot of ["personal", "tale"] as const) {
  test(
    pilot + " survives reload, respects company and closes a withdrawal once",
    async ({ page }) => {
      const clean = await open(page, pilot);
      const personal = pilot === "personal";
      const file = page.getByRole("button", {
        name: personal ? "Promise" : "Job file",
        exact: true,
      });
      await capture(page, pilot + "-offer");
      await page.getByRole("button", { name: personal ? "I’ll be there" : "Take the job" }).click();
      await expect(file).toBeVisible();
      await expect(page.locator("#life-intent")).toBeEditable();
      await page.reload();
      await expect(file).toBeVisible({ timeout: 60000 });
      await clean();
      await fits(page, ".life-act");
      await capture(page, pilot + "-agreed");
      const panel = page.getByRole("dialog");
      if (personal) {
        await expect(page.locator("#life-job")).toHaveText(/^Meet /);
        await file.click();
        await expect(panel).not.toContainText("With you");
        await page.keyboard.press("Escape");
        await page.locator(".job-strip > .job-go").click();
        await expect.poll(async () => (await ledger(page)).travel).toBe(1);
        await expect(page.locator("#life-job")).not.toHaveText(/^Meet /);
        await file.click();
        await expect(panel).toContainText("With you");
      } else {
        await expect(page.locator(".job-speaker")).toContainText("Voice message");
        const portrait = await page.locator(".job-speaker img").getAttribute("src");
        expect(portrait).toBeTruthy();
        await type(page, "I call back. I'm alone. What did you hear?");
        await expect(page.locator(".job-speaker")).toHaveCount(0);
        await expect(page.locator("#life-intent")).toBeEditable();
        await file.click();
        await expect(panel).toContainText("called.");
        expect(
          await panel
            .locator("li img")
            .evaluateAll((images) => images.map((img) => img.getAttribute("src"))),
        ).toContain(portrait);
      }
      await capture(page, pilot + "-file");
      await panel.locator(".job-leave summary").click();
      await expect(panel).toContainText("can’t undo");
      expect((await ledger(page)).settled).toBe(0);
      await panel.getByRole("button", { name: "Confirm and walk away" }).click();
      const end = page.getByRole("button", { name: "See how it ends" });
      await expect(end).toBeVisible();
      await page.reload();
      await end.click();
      await expect(page.getByRole("button", { name: "Back to the street" })).toBeVisible();
      await clean();
      if (personal) await expect(page.locator(".after-lead")).not.toContainText("fee");
      await capture(page, pilot + "-after");
      await page.getByRole("button", { name: "Back to the street" }).click();
      await expect.poll(async () => (await ledger(page)).phase).toBe("life");
      expect(await ledger(page)).toMatchObject({ settled: 1, started: 1 });
      await clean();
    },
  );
}

// The result card can render and finish between two Playwright calls.
// Record actual die mounts with their saved state, including on reload.
async function watchJobThrow(page: Page) {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const observe = () => {
    const seen: string[] = [];
    const track = () => {
      const card = document.querySelector(".job-result .gc-stripe[data-showing]");
      if (!card?.querySelector(".glass-die[data-rolling]")) return;
      const showing = card.getAttribute("data-showing")!;
      if (seen.at(-1) !== showing) {
        seen.push(showing);
        sessionStorage.setItem("job-throws", seen.join(","));
      }
      const { events, vitals } = (window as unknown as { jobsDb: Db }).jobsDb;
      if (events.some((event) => event.type === "skill_check")) {
        sessionStorage.setItem("saved-mid-throw", String(vitals.luck_current));
        if (sessionStorage.getItem("reload-mid-throw")) {
          sessionStorage.removeItem("reload-mid-throw");
          location.reload();
        }
      }
    };
    new MutationObserver(track).observe(document, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ["data-rolling", "data-showing"],
    });
  };
  await page.evaluate(observe);
  await page.addInitScript(observe);
}

test("the glass die shows one committed Job roll and stays quiet on reload", async ({ page }) => {
  const clean = await open(page, "quick");
  await page.getByRole("button", { name: "Take the job" }).click();
  await page.locator(".job-strip > .job-go").click();
  await type(page, "I duck past the guard when she looks down.");
  const more = page.getByRole("button", { name: "Dedicate one more Luck Point" });
  await more.click();
  const details = page.getByRole("button", { name: "Roll details" });
  await details.click();
  await watchJobThrow(page);
  // Deliver duplicate clicks within the same turn, even if React removes the button.
  await page.locator(".gc-roll").evaluate((button: HTMLButtonElement) => {
    button.click();
    button.click();
  });
  const inspect = page.getByRole("button", { name: "Inspect glass die showing 9" });
  await expect(inspect).toBeEnabled();
  expect(await page.evaluate(() => sessionStorage.getItem("job-throws"))).toBe("actor");
  expect(await page.evaluate(() => sessionStorage.getItem("saved-mid-throw"))).toBe("4");
  await expect(details).toHaveAttribute("aria-expanded", "true");
  await expect(page.locator(".gc-terms")).toContainText("duck past the guard");
  await expect(page.locator(".gc-cost")).toContainText("4 left");
  await capture(page, "quick-math");
  await inspect.click();
  const viewer = page.getByRole("dialog", { name: "Glass d10" });
  await expect(viewer).toContainText("Face 9");
  await page.keyboard.press("Escape");
  await expect(viewer).toBeHidden();
  await expect(inspect).toBeFocused();
  const recorded = await ledger(page);
  expect(recorded).toMatchObject({ checks: 1, luck: 4 });
  await page.evaluate(() => sessionStorage.removeItem("job-throws"));
  await page.reload();
  await expect(inspect).toBeEnabled({ timeout: 65000 });
  await expect(page.locator(".gc-roll")).toHaveCount(0);
  expect(await page.evaluate(() => sessionStorage.getItem("job-throws"))).toBeNull();
  expect(await ledger(page)).toEqual(recorded);
  await clean();
});

test("reloading during the throw keeps the same face and Luck when the reply is lost", async ({
  page,
}) => {
  const clean = await open(page, "quick");
  await page.getByRole("button", { name: "Take the job" }).click();
  await page.locator(".job-strip > .job-go").click();
  await type(page, "I duck past the guard when she looks down.");
  await page.getByRole("button", { name: "Dedicate one more Luck Point" }).click();
  await watchJobThrow(page);
  await page.evaluate(() => {
    sessionStorage.setItem("drop-next-reply", "1");
    sessionStorage.setItem("reload-mid-throw", "1");
  });
  await Promise.all([
    page.waitForEvent("framenavigated", { predicate: (frame) => frame === page.mainFrame() }),
    page.getByRole("button", { name: "Roll d10" }).click(),
  ]);
  const hear = page.getByRole("button", { name: "Hear what happened" });
  await expect(hear).toBeEnabled({ timeout: 65000 });
  await expect(page.getByRole("button", { name: "Inspect glass die showing 9" })).toBeEnabled();
  await expect(page.locator(".gc-roll")).toHaveCount(0);
  expect(await page.evaluate(() => sessionStorage.getItem("saved-mid-throw"))).toBe("4");
  const recorded = await ledger(page);
  expect(recorded).toMatchObject({ checks: 1, luck: 4, travel: 1, started: 1 });
  await hear.click();
  await expect(page.getByText(/The door clicks shut/).first()).toBeVisible();
  expect(await ledger(page)).toEqual(recorded);
  await clean();
});

test("a job standoff names the stakes before a move and saves a throw once", async ({ page }) => {
  const clean = await open(page, "quick");
  await page.getByRole("button", { name: "Take the job" }).click();
  await page.locator(".job-strip > .job-go").click();
  await expect(page.locator("#life-intent")).toBeEditable();
  await type(page, "I stand up to the guard by the desk.");
  await expect(page.locator("#life-standoff")).toBeVisible();
  const card = page.locator(".life-standoff");
  await expect(card).toContainText("still need to pick up");
  await expect(card).toContainText("By the front desk");
  await clean();
  await capture(page, "quick-standoff");
  await fits(page, ".life-standoff-foot .life-check-button");
  await page.getByRole("button", { name: "My own idea" }).click();
  await expect(page.locator("#life-standoff-words")).toBeFocused();
  await fits(page, ".life-standoff-moves li:first-child button");
  const talk = page.getByRole("button", { name: /Talk them down/ });
  if (!(await talk.count())) await page.locator(".life-standoff-more").click();
  await talk.click({ timeout: 7000 });
  await expect(page.locator(".job-stakes")).toContainText("Success");
  await capture(page, "quick-standoff-check");
  await page.getByRole("button", { name: "Not what I meant" }).click();
  expect((await ledger(page)).checks).toBe(0);
  await talk.click({ timeout: 7000 });
  await expect(page.locator(".gc-header")).toContainText("One throw rolls both sides.");
  await page.getByRole("button", { name: "Dedicate one more Luck Point" }).click();
  await watchJobThrow(page);
  await page.getByRole("button", { name: "Roll d10" }).click();
  await expect.poll(async () => (await ledger(page)).checks).toBe(1);
  await expect(page.locator(".job-result .gc-stripe:not([data-showing])")).toBeVisible();
  expect(await page.evaluate(() => sessionStorage.getItem("job-throws"))).toBe("actor,rival");
  await expect(page.locator(".job-result .gc-readout")).toHaveCount(2);
  await capture(page, "quick-opposed");
  const luck = (await ledger(page)).luck;
  expect(luck).toBe(4);
  await page.reload();
  await expect(page.locator("#life-job")).toBeVisible({ timeout: 60000 });
  expect(await ledger(page)).toMatchObject({ checks: 1, luck: 4 });
  await clean();
});

type SoundAudit = Window & { roomLoops: AudioBufferSourceNode[] };
test("Life sound stays opt-in and carries one room through the agreement, then yields to a fight", async ({
  page,
}) => {
  const requests: string[] = [];
  page.on("request", (r) => {
    if (r.url().includes("/audio/life-v1/")) requests.push(r.url().split("/").at(-1)!);
  });
  await page.addInitScript(() => {
    localStorage.setItem("nct.music", "off");
    const w = window as unknown as SoundAudit;
    w.roomLoops = [];
    const original = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.loop && this.buffer && this.buffer.duration > 40) w.roomLoops.push(this);
      return original.apply(this, args);
    };
  });
  const state = () =>
    page.evaluate(() => {
      const loops = (window as unknown as SoundAudit).roomLoops;
      return {
        count: loops.length,
        state: loops.at(-1)?.context.state,
        music: localStorage.getItem("nct.music"),
      };
    });
  const radio = page.getByRole("button", { name: "Radio", exact: true });
  const master = page.getByRole("switch", { name: "Life sound", exact: true });
  const clean = await open(page, "quick");
  await radio.click({ timeout: 10000 });
  await expect(master).toHaveAttribute("aria-checked", "false");
  expect(requests).toEqual([]);
  await master.click();
  await expect.poll(state).toMatchObject({ count: 1, state: "running", music: "off" });
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Take the job" }).click();
  await expect(page.locator("#life-intent")).toBeEditable();
  await expect(page.locator("#life-job")).toBeVisible();
  expect(await state()).toMatchObject({ count: 1, state: "running", music: "off" });
  expect(requests.filter((r) => r === "home.mp3")).toHaveLength(1);
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", { configurable: true, value: true });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await expect.poll(state).toMatchObject({ state: "suspended" });
  await page.evaluate(() => {
    Reflect.deleteProperty(document, "hidden");
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await page.locator("#life-intent").click();
  await expect.poll(state).toMatchObject({ count: 2, state: "running" });
  await page.locator(".job-strip > .job-go").click();
  await expect.poll(async () => (await ledger(page)).travel).toBe(1);
  await type(page, "I stand up to the guard.");
  await expect(page.locator("#life-standoff")).toBeVisible();
  await expect.poll(state).toMatchObject({ state: "suspended" });
  await radio.click({ timeout: 10000 });
  await master.click();
  await expect(master).toHaveAttribute("aria-checked", "false");
  const total = requests.length;
  await page.reload();
  await expect(page.locator("#life-standoff")).toBeVisible({ timeout: 60000 });
  expect(requests).toHaveLength(total);
  expect(await state()).toMatchObject({ count: 0, music: "off" });
  await clean();
});

test("the Jobs map offers the same earned stop and travel quote as the file", async ({ page }) => {
  const clean = await open(page, "opera");
  await page.getByRole("button", { name: "Take the job" }).click();
  const go = page.locator(".job-strip > .job-go");
  await expect(go).toBeEnabled();
  const quote = await go.locator("span").last().innerText();
  await page.getByRole("button", { name: "Open the map of Night City" }).click();
  const dialog = page.getByRole("dialog", { name: "Map of Night City" });
  const select = dialog.getByRole("button", { name: "Jobs", exact: true });
  await select.click();
  const destinations = dialog.locator(".nc-results .nc-address");
  await expect(destinations).toHaveCount(1);
  await expect(destinations).toContainText("Night City University");
  await expect(destinations.locator("time")).toHaveText(quote);
  await destinations.click();
  const confirm = dialog.locator(".nc-go");
  await expect(confirm).toContainText(quote);
  expect((await ledger(page)).travel).toBe(0);
  await capture(page, "opera-map");
  await confirm.click();
  await expect(dialog).toBeHidden();
  await expect.poll(async () => (await ledger(page)).travel).toBe(1);
  await expect(page.locator("#life-intent")).toBeEditable();
  expect(await ledger(page)).toMatchObject({ phase: "job", place: "f4", started: 1, travel: 1 });
  await clean();
});

test("an interrupted reply can be heard after reload without paying or rolling twice", async ({
  page,
}) => {
  const clean = await open(page, "quick");
  await page.getByRole("button", { name: "Take the job" }).click();
  await page.locator(".job-strip > .job-go").click();
  await type(page, "I duck past the guard when she looks down.");
  await page.getByRole("button", { name: "Dedicate one more Luck Point" }).click();
  await page.evaluate(() => sessionStorage.setItem("drop-next-reply", "1"));
  await page.getByRole("button", { name: "Roll d10" }).click();
  const hear = page.getByRole("button", { name: "Hear what happened" });
  await expect(hear).toBeEnabled({ timeout: 15000 });
  const recorded = await ledger(page);
  expect(recorded).toMatchObject({ checks: 1, luck: 4, travel: 1, started: 1 });
  await clean();
  await capture(page, "quick-interrupted");
  await page.reload();
  await expect(hear).toBeEnabled({ timeout: 65000 });
  await expect(page.getByRole("button", { name: "Roll d10" })).toHaveCount(0);
  await hear.click();
  await expect(page.getByText(/The door clicks shut/).first()).toBeVisible();
  await expect(hear).toHaveCount(0);
  await expect(page.locator("#life-intent")).toBeEditable();
  expect(await ledger(page)).toEqual(recorded);
  await page.reload();
  await expect(page.locator("#life-intent")).toBeEditable({ timeout: 65000 });
  await expect(hear).toHaveCount(0);
  expect(await ledger(page)).toEqual(recorded);
  await clean();
});

test("the offer, file, composer and check have accessible controls", async ({ page }) => {
  const clean = await open(page, "quick");
  await scan(page, ".work-offer");
  await page.getByRole("button", { name: "Take the job" }).click();
  await expect(page.locator("#life-intent")).toBeEditable();
  await scan(page, ".job-strip, .life-entry");
  const file = page.getByRole("button", { name: "Job file" });
  await file.click();
  await scan(page, ".job-file");
  await page.keyboard.press("Escape");
  await expect(file).toBeFocused();
  await page.locator(".job-strip > .job-go").click();
  await type(page, "I duck past the guard when she looks down.");
  await page.getByRole("button", { name: "Roll d10" }).waitFor();
  await scan(page, ".life-check");
  await clean();
});

test("moving back through a long Job file keeps the focused control visible", async ({
  page,
  browserName,
}) => {
  const clean = await open(page, "opera");
  await page.getByRole("button", { name: "Take the job" }).click();
  await expect(page.locator("#life-intent")).toBeEditable();
  const initial = page.viewportSize()!;
  await page.setViewportSize({ width: 640, height: 540 });
  await page.addStyleTag({ content: "html {font-size:200% !important}" });
  const file = page.getByRole("button", { name: "Job file" });
  await file.press("Enter");
  const dialog = page.getByRole("dialog");
  await dialog.locator(".job-leave summary").press("Enter");
  const leave = dialog.getByRole("button", { name: "Confirm and walk away" });
  await leave.focus();
  // WebKit on macOS uses Option to include buttons in keyboard traversal.
  const back =
    browserName === "webkit" && process.platform === "darwin" ? "Alt+Shift+Tab" : "Shift+Tab";
  await page.keyboard.press(back);
  await page.keyboard.press(back);
  const company = dialog.getByRole("button", { name: "Bring somebody along" });
  await expect(company).toBeFocused();
  await expect
    .poll(() =>
      company.evaluate((button) => {
        const { x, y, width, height } = button.getBoundingClientRect();
        return button.contains(document.elementFromPoint(x + width / 2, y + height / 2));
      }),
    )
    .toBe(true);
  await page.keyboard.press("Escape");
  await expect(file).toBeFocused();
  await file.press("Enter");
  await expect(dialog.locator(".job-terms")).toBeInViewport();
  await page.keyboard.press("Escape");
  await page.setViewportSize(initial);
  await clean();
});

test("large type reflows the job file, long replies, draft and dice", async ({ page }) => {
  const clean = await open(page, "quick");
  await page.addStyleTag({ content: "html {font-size:200% !important}" });
  const reflows = async (selector: string) => {
    await clean();
    const clipped = await page.locator(selector).evaluateAll((nodes) =>
      nodes
        .flatMap((n) => [n, ...n.querySelectorAll("button,summary,p,h1,h2,h3,span,textarea")])
        .filter(
          (n) =>
            n.clientWidth > 0 &&
            n.scrollWidth > n.clientWidth + 2 &&
            !n.classList.contains("sr-only"),
        )
        .map((n) => [n.nodeName, n.className, n.clientWidth, n.scrollWidth])
        .slice(0, 6),
    );
    expect.soft(clipped, selector).toEqual([]);
  };
  await reflows(".work-offer");
  await page.getByRole("button", { name: "Take the job" }).click();
  await expect(page.locator("#life-intent")).toBeEditable();
  await reflows(".job-strip, .life-entry, .life-mast");
  await mastFits(page);
  const dest = page.locator(".job-strip > .job-go > span").first();
  expect
    .soft(await dest.evaluate((n) => n.clientWidth || n.getBoundingClientRect().width))
    .toBeGreaterThan(105);
  await capture(page, "large-accepted");
  const file = page.getByRole("button", { name: "Job file" });
  await file.focus();
  await file.press("Enter");
  await expect(page.getByRole("dialog")).toBeVisible();
  await reflows(".job-file,.job-pages");
  await capture(page, "large-file");
  await page.getByRole("button", { name: "Close file" }).click();
  await expect(file).toBeFocused();
  await page.locator(".job-strip > .job-go").click();
  await type(page, "I want the full account.");
  await expect(page.locator(".life-passage")).toContainText("One last name", { timeout: 10000 });
  await expect(page.locator(".life-passage")).toContainText("A hundred voices");
  await reflows(".job-strip, .life-passage, .life-entry");
  await capture(page, "large-reply");
  await page.locator("#life-intent").focus();
  await expect(page.locator("#life-intent")).toBeInViewport();
  await type(
    page,
    "I duck past the guard when she looks down and head towards the other end of the room.",
  );
  const roll = page.getByRole("button", { name: "Roll d10" });
  await roll.waitFor();
  await reflows(".life-check, .job-stakes");
  await capture(page, "large-check");
  await roll.click();
  await expect(page.locator("#life-intent")).toBeEditable();
  expect(await ledger(page)).toMatchObject({ checks: 1 });
  await clean();
});

test("Opera keeps a complete investigation and a single payout through return to Life", async ({
  page,
}) => {
  const clean = await open(page, "opera");
  const file = page.getByRole("button", { name: "Job file" });
  const intent = page.locator("#life-intent");
  const visit = async (name: RegExp, count: number) => {
    await file.click({ timeout: 12000 });
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("button", { name }).click({ timeout: 6500 });
    await expect.poll(async () => (await ledger(page)).travel).toBe(count);
  };
  const initial = await ledger(page);
  await page.getByRole("button", { name: "Take the job" }).click();
  await page.locator(".job-strip > .job-go").click();
  await type(page, "I hear the client out.");
  await expect(page.locator(".life-passage .job-speaker")).toContainText("Mr. Harrow");
  await visit(/Go to .*Symphony Hall/i, 2);
  const calm = page.getByRole("button", { name: "Back down" });
  await expect(calm).toBeVisible();
  await clean();
  await calm.click();
  await expect(intent).toBeEditable();
  await type(page, "I look at what they left behind.");
  await expect(intent).toBeEditable();
  await page.reload();
  await file.waitFor({ timeout: 65000 });
  await visit(/Go to .*Chapel Steps/i, 3);
  await type(page, "I watch those boarded doors.");
  const roll = page.getByRole("button", { name: "Roll d10" });
  await expect(roll).toBeEnabled();
  await page.getByRole("button", { name: "Dedicate one more Luck Point" }).click();
  await roll.click();
  await expect(intent).toBeEditable();
  await type(page, "I give Mr. Harrow the address.");
  const end = page.getByRole("button", { name: "See how it ends" });
  await expect(end).toBeVisible();
  await expect(intent).toHaveCount(0);
  await clean();
  const before = await ledger(page);
  expect(before).toMatchObject({
    phase: "job",
    checks: 1,
    travel: 3,
    settled: 0,
    started: 1,
    luck: 4,
  });
  await page.reload();
  await end.click({ timeout: 65000 });
  const back = page.getByRole("button", { name: "Back to the street" });
  await expect(back).toBeEnabled();
  await fits(page, ".after-return");
  await clean();
  expect(await ledger(page)).toMatchObject({
    phase: "aftermath",
    settled: 1,
    cash: initial.cash + 800,
  });
  await page.reload();
  await back.click({ timeout: 65000 });
  await expect(intent).toBeEditable();
  await page.reload();
  await expect(intent).toBeEditable({ timeout: 65000 });
  await expect(file).toHaveCount(0);
  expect(await ledger(page)).toMatchObject({
    phase: "life",
    started: 1,
    checks: 1,
    travel: 3,
    settled: 1,
    luck: 5,
    cash: initial.cash + 800,
  });
  await clean();
});

test("the longer original Opera phone reply still leaves the action on screen", async ({
  page,
}) => {
  const clean = await open(page, "opera");
  await page.evaluate(() => sessionStorage.setItem("longer-opening", "1"));
  await page.getByRole("button", { name: "Take the job" }).click();
  await expect(page.locator("#life-intent")).toBeEditable();
  await expect(page.locator(".life-passage")).toContainText("eight hundred worth of quiet");
  await clean();
  await capture(page, "opera-longer");
  await fits(page, ".life-act");
  await page.locator("#life-intent").focus();
  // Short landscape views and a reduced height can scroll to the
  // composer without being trapped behind the fixed campaign masthead.
  await page.setViewportSize({ width: 844, height: 390 });
  const draft = page.locator("#life-intent");
  await draft.fill("I call the fixer back.");
  await draft.scrollIntoViewIfNeeded();
  await expect(draft).toBeInViewport({ ratio: 0.9 });
  await expect(page.locator(".life-act")).toBeInViewport();
  await page.locator(".job-file-button").click();
  await expect(page.getByRole("button", { name: "Close file" })).toBeInViewport();
  await page.keyboard.press("Escape");
  await expect(draft).toHaveValue("I call the fixer back.");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(844);
});

test("a long break restores an earned change and the remaining risk without replay", async ({
  page,
}) => {
  const clean = await open(page, "quick");
  await page.getByRole("button", { name: "Take the job" }).click();
  await page.locator(".job-strip > .job-go").click();
  await type(page, "I duck past the guard.");
  const roll = page.getByRole("button", { name: "Roll d10" });
  const takeBreak = async () => {
    await page.evaluate(() => {
      const last = (window as unknown as { jobsDb: Db }).jobsDb.events.at(-1)!;
      last.created_at = new Date(Date.now() - 4 * 3_600_000).toISOString();
    });
    await page.reload();
  };
  await expect(roll).toBeEnabled();
  await takeBreak();
  await expect(roll).toBeEnabled({ timeout: 65000 });
  const resume = page.locator(".job-reminder");
  await expect(resume).toHaveCount(0);
  await roll.click();
  await expect(page.locator(".life-entry textarea")).toBeEditable();
  await expect(resume).toHaveCount(0);
  const before = await ledger(page);
  await takeBreak();
  await expect(resume).toBeVisible({ timeout: 65000 });
  await expect(resume).toContainText("You got inside and past the guards.");
  await expect(resume.locator("p")).toHaveCount(2);
  await capture(page, "quick-resume");
  expect(await ledger(page)).toEqual(before);
  await clean();
  await page.getByText("Where you left off", { exact: true }).click();
  await expect(resume.locator("p").first()).not.toBeVisible();
  await type(page, "I pick up the crate.");
  await expect(page.locator(".job-strip > .job-go")).toBeEnabled();
  await expect(resume).toHaveCount(0);
  await clean();
});

test("retrieval NET · type, reload and unlock the same job door", async ({ page }) => {
  const finish = await open(page, "retrieval");
  await page.getByRole("button", { name: "Take the job" }).click();
  const access = page.getByLabel("NET access");
  await expect(access).toContainText("One link this job");
  await type(page, "jack in");
  const move = (name: RegExp) => page.locator(".nr-commands").getByRole("button", { name }).click();
  await move(/Backdoor/);
  await expect(page.getByText("Retry · sure pass")).toBeVisible();
  await page.reload({ waitUntil: "domcontentloaded" });
  await move(/Backdoor/);
  await move(/Control/);
  await move(/Unlock door/);
  await move(/Jack out/);
  await page.getByRole("button", { name: "Return to Life" }).click();
  await expect(access).toContainText("Door open", { timeout: 30000 });
  await type(page, "jack in");
  await expect(
    page.getByRole("status").filter({ hasText: "one connection has been used" }),
  ).toBeVisible();
  const receipts = await page.evaluate(() =>
    (window as unknown as { jobsDb: Db }).jobsDb.events.map((e) => e.type),
  );
  expect(receipts.filter((t) => t === "net_action")).toHaveLength(6);
  expect(receipts).not.toContain("life_net_action");
  expect(await ledger(page)).toMatchObject({ checks: 0, phase: "job", started: 1, settled: 0 });
  await finish();
});

test("stadium NET · type, retry, reload in the deck and cross the open gate", async ({ page }) => {
  const finish = await open(page, "stadium");
  const access = page.getByLabel("NET access");
  const move = (name: string) =>
    page
      .locator(".nr-commands")
      .getByRole("button", { name: new RegExp(name, "i") })
      .click();
  const count = () =>
    page.evaluate(
      () =>
        (window as unknown as { jobsDb: Db }).jobsDb.events.filter(
          (e) => e.type === "life_net_action",
        ).length,
    );
  await capture(page, "stadium-approach");
  await scan(page, ".life-net");
  await type(page, "Scan for access points");
  await page.getByRole("button", { name: "Step away" }).click();
  expect(await count()).toBe(0);
  await type(page, "jack in");
  await expect(page.getByText("Pathfinder", { exact: true })).toBeVisible();
  expect(await count()).toBe(1);
  await capture(page, "stadium-net");
  await page.evaluate(() => sessionStorage.setItem("drop-net-response", "once"));
  await move("Backdoor");
  await page.getByRole("button", { name: "Retry save" }).click();
  await expect(page.getByRole("button", { name: /Control/ })).toBeVisible();
  expect(await count()).toBe(2);
  await page.reload({ waitUntil: "domcontentloaded" });
  await move("Control");
  await move("Open gate");
  await move("Go deeper");
  await move("Slide");
  await move("Eye-Dee");
  await move("Jack out");
  await page.getByRole("button", { name: "Return to Life" }).click();
  await expect(access).toContainText("Service gate open", { timeout: 30000 });
  await expect(access).toContainText("blue pipe");
  await capture(page, "stadium-return");
  await access.getByRole("button", { name: "Slip through the gate" }).click();
  await expect(access).toContainText("Nobody saw you cross");
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(access).toContainText("Nobody saw you cross", { timeout: 30000 });
  expect(await count()).toBe(9);
  expect(await ledger(page)).toMatchObject({ checks: 0, phase: "life", started: 0, place: "x3" });
  await finish();
});

test("stadium NET · approach card and a deliberate disconnect", async ({ page }) => {
  const finish = await open(page, "stadium");
  await page.getByRole("button", { name: /Approach reader/ }).click();
  await page.getByRole("button", { name: /Jack in/ }).click();
  await page.getByRole("button", { name: "Pull cable", exact: true }).click();
  await page.getByRole("button", { name: "Pull cable now" }).click();
  await page.getByRole("button", { name: "Return to Life" }).click();
  await expect(page.getByLabel("NET access")).toContainText("on alert", { timeout: 30000 });
  await expect(page.getByLabel("NET access")).not.toContainText("blue pipe");
  await expect(page.getByRole("button", { name: /Approach reader/ })).toHaveCount(0);
  await finish();
});
