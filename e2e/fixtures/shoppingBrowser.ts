import { test, expect, type Locator, type Page } from "@playwright/test";
import { lifeMethods } from "./lifeBackend";
import type { LocalCounter } from "./shoppingCampaign";

declare global {
  interface Window {
    localCounter: LocalCounter;
  }
}
export const state = (page: Page) => page.evaluate(() => window.localCounter.db);
export const brief = async (page: Page) => {
  const db = await state(page);
  return {
    money: db.vitals.eurobucks,
    minute: db.campaign.minute,
    day: db.campaign.day,
    items: db.inventory,
    room: db.flags.find((f) => f.flag === "home_room")?.value,
    rolls: db.events.filter((e) => e.roll),
    purchases: db.events.filter((e) => e.type === "purchase"),
    holds: db.events.filter((e) => e.type === "hold_placed"),
  };
};
export const button = (page: Locator | Page, name: string | RegExp) =>
  page.getByRole("button", { name, exact: typeof name === "string" });
export async function buyFromSearch(page: Page, term: string) {
  const lookup = page.locator(".counter-lookup");
  if (!(await lookup.getByRole("searchbox").isVisible())) await lookup.locator("summary").click();
  await lookup.getByRole("searchbox").fill(term);
  await lookup.locator("li button").first().click();
  await expect(page.getByRole("dialog")).toBeVisible();
  return lookup;
}

export async function openLife(page: Page, query: string) {
  test.setTimeout(180000);
  page.setDefaultTimeout(15500);
  const failures: string[] = [];
  page.on("pageerror", (e) => failures.push(e.message));
  await page.route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (url.hostname === "127.0.0.1" && route.request().method() === "GET") return route.fallback();
    if (url.hostname !== "fonts.googleapis.com") failures.push(url.pathname);
    return route.abort();
  });
  const fixture = "/e2e/fixtures/shoppingCampaign.ts";
  const overrides = {
    "/src/lib/backend/life.ts":
      'import {api} from "' + fixture + '"; export const {setCampaignClock}=api;',
    "/src/lib/backend/campaigns.ts":
      'import {api} from "' + fixture + '"; export const {appendCampaignEvent,updateCampaign}=api;',
    "/src/lib/backend/index.ts":
      'import {api} from "' +
      fixture +
      '"; export const {' +
      lifeMethods +
      "}=api; export {getActiveFight, saveEncounter, recoveryFiled} from '/e2e/fixtures/shoppingFight.ts';",
    "/src/lib/backend/chatInventory.ts":
      "export const listSceneItems=async()=>[], putSceneItems=async()=>{};",
    "/src/features/life/lifeOracleOps.ts":
      "export const consultOracles=async()=>({wireOffers:false});",
  };
  for (const [path, body] of Object.entries(overrides)) {
    await page.route("**" + path + "*", (route) =>
      route.request().url().includes("shopBase")
        ? route.continue()
        : route.fulfill({
            contentType: "application/javascript",
            body: 'export * from "' + path + '?shopBase";' + body,
          }),
    );
  }
  for (const server of ["lifeTurn", "gm/gmTurn"]) {
    await page.route("**/src/features/life/" + server + ".server.ts*", (route) =>
      route.fulfill({
        contentType: "application/javascript",
        body: 'export {noGm as lifeTurnFn,noGm as gmLifeTurnFn} from "' + fixture + '";',
      }),
    );
  }
  await page.route("**/src/features/dev/SceneReview.tsx*", (route) =>
    route.fulfill({
      contentType: "application/javascript",
      body: 'export {SceneReview} from "/e2e/fixtures/shoppingScene.tsx";',
    }),
  );
  await page.goto("/scene-review?" + query, { waitUntil: "domcontentloaded" });
  await expect(page.locator("#life-intent"))
    .toBeVisible({ timeout: 100000 })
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

export async function browse(page: Page) {
  await button(page, "Browse the counter").click();
  await expect(
    page.locator(".counter-feature:visible, .swap-pickup:visible").first(),
  ).toBeVisible();
  const checkout = page.locator(".counter-picks:visible");
  if (await checkout.isVisible()) {
    const bounds = await checkout.boundingBox();
    expect(bounds!.y + bounds!.height).toBeLessThanOrEqual(page.viewportSize()!.height);
  }
}

export async function follow(page: Page, shop: RegExp, match: RegExp) {
  const tip = page.getByRole("complementary", { name: "Word around town" });
  await expect(tip).toContainText("Restocks day 15");
  const travel = button(tip, shop);
  const minutes = Number(/(\d+) min/.exec(await travel.innerText())![1]);
  const before = await brief(page);
  await travel.click();
  await expect(button(page, match)).toBeVisible();
  expect(await brief(page)).toEqual({ ...before, minute: before.minute + minutes });
  await button(page, match).click();
  await expect(page.locator(".counter-feature")).toBeVisible();
}
