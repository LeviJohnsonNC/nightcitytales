import { expect, test, type Page } from "@playwright/test";
import { lifeMethods } from "./fixtures/lifeBackend";
import type { Db } from "../src/features/life/__tests__/lifeTurnHarness";

const balances = (page: Page) =>
  page.evaluate(() => {
    const db = (window as unknown as { earningsDb: Db }).earningsDb;
    return [
      db.vitals.eurobucks,
      db.campaign.minute,
      db.events.filter((e) => e.type === "skill_check").length,
    ];
  });

async function open(page: Page, place: string, die = 0.85) {
  // The first cold Vite load fetches the whole signed-in route in CI.
  test.setTimeout(215_000);
  const failures: string[] = [];
  page.on("pageerror", (error) => failures.push(error.message));
  await page.route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (url.hostname === "127.0.0.1" && route.request().method() === "GET") return route.fallback();
    if (url.hostname !== "fonts.googleapis.com") failures.push(url.pathname);
    return route.abort();
  });
  const fixture = "/e2e/fixtures/earningCampaign.ts";
  const substitutions = {
    "/src/lib/backend/index.ts":
      'import {api} from "' + fixture + '"; export const {' + lifeMethods + "}=api;",
    "/src/lib/backend/chatInventory.ts":
      "export const listSceneItems=async()=>[], putSceneItems=async()=>{};",
    "/src/features/life/lifeOracleOps.ts":
      "export const consultOracles=async()=>({wireOffers:false});",
    "/src/features/play/rollCheck.ts":
      'import {rollPendingCheck as roll} from "/src/features/play/rollCheck.ts?earningBase"; export const rollPendingCheck=input=>roll(input,()=>' +
      die +
      ");",
  };
  for (const [path, overrides] of Object.entries(substitutions))
    await page.route("**" + path + "*", (route) =>
      route.request().url().includes("earningBase")
        ? route.continue()
        : route.fulfill({
            contentType: "application/javascript",
            body: 'export * from "' + path + '?earningBase";' + overrides,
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
      body: 'export {SceneReview} from "/e2e/fixtures/earningScene.tsx";',
    }),
  );
  await page.goto("/scene-review?place=" + place, { waitUntil: "domcontentloaded" });
  await expect(page.locator("#life-intent"))
    .toBeVisible({ timeout: 110_000 })
    .catch((e) => {
      throw failures.length ? new Error(failures.join(" / ")) : e;
    });
  return async () => {
    expect(failures).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
  };
}

test("a free request for suggestions can reveal a paid shift with no model cards", async ({
  page,
}) => {
  const clean = await open(page, "u8");
  await expect(page.locator(".life-suggestion")).toHaveCount(0);
  await page.getByRole("button", { name: "Suggest actions" }).click();
  const shift = page.getByRole("button", { name: /Take the shift at The Tool Crib/ });
  await expect(shift).toContainText("50eb");
  await expect(shift).toContainText("4 hrs");
  await clean();
  expect(await balances(page)).toEqual([0, 1080, 0]);
  await shift.click();
  await expect.poll(() => balances(page)).toEqual([50, 1320, 0]);
  await expect(page.locator(".life-suggestion")).toHaveCount(0);
  await page.reload();
  await expect(page.locator("#life-intent")).toBeVisible({ timeout: 85_000 });
  expect(await balances(page)).toEqual([50, 1320, 0]);
  await clean();
});

test("pitch an idea in the composer, see the terms and roll once", async ({ page }) => {
  const clean = await open(page, "g6");
  await page
    .locator("#life-intent")
    .fill("I offer the manager an improvised comedy set to stop people leaving. For pay.");
  await page.getByRole("button", { name: "Act", exact: true }).click();
  const roll = page.getByRole("button", { name: "Roll d10" });
  await expect(roll).toBeVisible();
  await expect(page.locator("body")).toContainText("100eb");
  await expect(page.locator("body")).toContainText("2 hrs");
  expect(await balances(page)).toEqual([0, 1080, 0]);
  await clean();
  const question = await page.locator(".gc-header h2").innerText();
  await page.getByRole("button", { name: "Dedicate one more Luck Point" }).click();
  await page.getByRole("button", { name: "Roll d10 with 1 Luck" }).click();
  await expect.poll(() => balances(page)).toEqual([100, 1200, 1]);
  await expect(page.locator("body")).toContainText("pays you at the door");
  await expect(page.locator(".gc-cost")).toHaveText("−1 Luck · 4 left");
  await expect(page.locator(".gc-stamp")).toBeInViewport({ ratio: 1 });
  await expect(page.locator(".gc-header h2")).toHaveText(question);
  const equation = await page.locator(".gc-equation").innerText();
  await page.reload();
  await expect(page.locator("#life-intent")).toBeVisible({ timeout: 85_000 });
  await expect(roll).toHaveCount(0);
  await expect(page.locator(".gc-header h2")).toHaveText(question);
  await expect(page.locator(".gc-equation")).toHaveText(equation);
  await expect(page.locator(".glass-face")).toHaveAttribute("data-face", "9");
  await expect(page.locator(".gc-cost")).toHaveText("−1 Luck · 4 left");
  expect(await balances(page)).toEqual([100, 1200, 1]);
  await clean();
});

test("reload a quote, miss the roll, and see why offering again cannot pay", async ({ page }) => {
  const clean = await open(page, "g6", 0.15);
  const act = page.getByRole("button", { name: "Act", exact: true });
  const composer = page.locator("#life-intent");
  await composer.fill("I pitch an improvised whodunit to the club for pay.");
  await act.click();
  const roll = page.getByRole("button", { name: "Roll d10" });
  await expect(roll).toBeVisible();
  await page.reload();
  await expect(roll).toBeVisible({ timeout: 85_000 });
  await expect(page.locator("body")).toContainText("100eb");
  expect(await balances(page)).toEqual([0, 1080, 0]);
  await roll.click();
  await expect.poll(() => balances(page)).toEqual([0, 1200, 1]);
  await expect(page.locator("body")).toContainText("No pay");
  await composer.fill("Instead I put on a one-person show to keep the same crowd. Pay me.");
  await act.click();
  await expect(page.locator("body")).toContainText("gone for today");
  await expect(roll).toHaveCount(0);
  expect(await balances(page)).toEqual([0, 1200, 1]);
  await clean();
});
