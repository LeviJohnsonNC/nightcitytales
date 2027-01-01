import { test, expect, type Page } from "@playwright/test";
import { lifeMethods } from "./fixtures/lifeBackend";
import type { InstallCyberwarePayload } from "@/lib/backend";
import type { Db } from "@/features/life/__tests__/lifeTurnHarness";

test.describe.configure({ timeout: 160000 });
async function capture(page: Page, name: string) {
  const dir = process.env["CHROME_CAPTURES"];
  if (!dir) return;
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.allSettled([...document.images].map((img) => img.decode()));
  });
  await page.screenshot({
    path: dir + "/clinic-" + test.info().project.name + "-" + name + ".png",
  });
}
const button = (page: Page, name: string | RegExp) =>
  page.getByRole("button", { name, exact: typeof name === "string" });
async function clinic(page: Page, params = "") {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (url.hostname === "127.0.0.1" && route.request().method() === "GET") return route.fallback();
    if (url.hostname !== "fonts.googleapis.com") errors.push(url.pathname);
    return route.abort();
  });
  const replace = {
    "/src/lib/backend/index.ts":
      'import {api} from "/e2e/fixtures/clinicCampaign.ts"; export const {' +
      lifeMethods +
      ",installCyberware}=api;",
    "/src/lib/backend/chatInventory.ts":
      "export const listSceneItems=async()=>[], putSceneItems=async()=>{};",
    "/src/features/life/lifeOracleOps.ts":
      "export const consultOracles=async()=>({wireOffers:false});",
  };
  for (const [path, body] of Object.entries(replace)) {
    await page.route("**" + path + "*", (route) =>
      route.request().url().includes("clinicBase")
        ? route.continue()
        : route.fulfill({
            contentType: "application/javascript",
            body: 'export * from "' + path + '?clinicBase";' + body,
          }),
    );
  }
  await page.route("**/src/features/dev/SceneReview.tsx*", (route) =>
    route.fulfill({
      contentType: "application/javascript",
      body: 'export {SceneReview} from "/e2e/fixtures/clinicScene.tsx";',
    }),
  );
  if (params !== "retry")
    await page.addInitScript(() =>
      localStorage.setItem("nct.clinic.user-1.char-1", JSON.stringify({ itemId: "virtuality" })),
    );
  await page.goto("/scene-review?clinic&" + params, { waitUntil: "domcontentloaded" });
  const enter = button(page, "Ripperdoc");
  await expect(enter)
    .toBeVisible({ timeout: 95000 })
    .catch((e) => {
      throw errors.length ? new Error(errors.join(" / ")) : e;
    });
  if (params === "retry") {
    await button(page, "Character sheet").click();
    await page.getByRole("tab", { name: "Cyberware" }).click();
    await button(page, "Preview cyberware").click();
    await button(page, "All chrome").click();
    await page.getByRole("searchbox").fill("Virtuality");
    await page.locator(".cw-catalog .cw-line").click();
    await button(page, "Pin for clinic").click();
    await expect(page.locator(".cw-estimate")).toContainText("300 eb");
    expect((await ledger(page)).calls).toHaveLength(0);
    await page.keyboard.press("Escape");
    await expect(page.locator(".cw-estimate")).toHaveCount(0);
    await expect(page.locator(".cs-in-play")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.locator(".cs-in-play")).toHaveCount(0);
  }
  page.setDefaultTimeout(18_000);
  await enter.click();
  await expect(page.getByRole("heading", { name: "Virtuality", exact: true })).toBeVisible();
  return errors;
}
const ledger = (page: Page) =>
  page.evaluate(() => {
    const { calls, db } = (
      window as unknown as { clinic: { db: Db; calls: InstallCyberwarePayload[] } }
    ).clinic;
    return {
      calls,
      phase: db.campaign.phase,
      day: db.campaign.day,
      minute: db.campaign.minute,
      money: db.vitals.eurobucks,
      humanity: db.vitals.humanity_current,
      pin: localStorage.getItem("nct.clinic.user-1.char-1"),
    };
  });

test("Life rechecks a pin, fits one missing eye first and rolls only on confirmation", async ({
  page,
}) => {
  const errors = await clinic(page, "retry");
  await capture(page, "virtuality");
  await expect(page.locator(".cw-needs")).toContainText("2 procedures");
  await expect(page.locator(".cw-needs")).toContainText("300 eb");
  await expect(button(page, /Review install/)).toHaveCount(0);
  await button(page, "Preview Cybereye").click();
  await expect(page.locator('.cw-plate [data-eye="left"] svg.cw-proposed')).toHaveCount(1);
  await capture(page, "eye");
  await button(page, /Review install · 100 eb/).click();
  await expect(page.locator(".cw-review")).toContainText("Back on your feet");
  await capture(page, "review");
  await button(page, "Back").click();
  expect(await ledger(page)).toMatchObject({ calls: [], humanity: 36, money: 3840 });
  await button(page, /Review install · 100 eb/).click();
  await button(page, "Install · 100 eb").click();
  await expect(page.locator(".cw-review")).toContainText("Lost response");
  await button(page, "Install · 100 eb").click();
  await expect(page.locator(".cw-review")).toHaveCount(0);
  const first = await ledger(page);
  expect(first.calls).toHaveLength(2);
  expect(first.calls[0]).toEqual(first.calls[1]);
  expect(first.calls[0]?.implants).toMatchObject([{ item_id: "cybereye" }]);
  expect(first.money).toBe(3740);
  expect(first.pin).toContain("virtuality");
  await expect(page.locator(".cw-fitted")).toContainText("Left Cybereye");
  await expect(page.locator(".cw-fitted")).toContainText("Roll");
  await capture(page, "first");
  await button(page, "Preview Virtuality").click();
  const second = button(page, /Review install · 200 eb/);
  await expect(second).toBeVisible();
  // Stepping away after the prerequisite must keep the original plan.
  // Reopen from Life and check the new price without making another payment.
  await button(page, "Close cyberware").click();
  await button(page, "Ripperdoc").click();
  await expect(page.getByRole("heading", { name: "Virtuality", exact: true })).toBeVisible();
  await expect(second).toBeVisible();
  expect(await ledger(page)).toEqual(first);
  await capture(page, "pair");
  await second.click();
  await button(page, "Install · 200 eb").click();
  await expect(page.locator(".cw-review")).toHaveCount(0);
  const after = await ledger(page);
  expect(after.calls).toHaveLength(3);
  expect(after.money).toBe(3540);
  expect(after.humanity).toBeLessThan(first.humanity);
  expect(after.pin).toBeNull();
  await expect(page.locator(".cw-fitted")).toContainText("3,540 eb");
  await expect(page.locator(".cw-fitted")).toContainText("Roll 2");
  await expect(button(page, /Review install/)).toHaveCount(0);
  await capture(page, "result");
  const optics = after.calls[2]!.implants;
  expect(optics.map((i) => i.item_id)).toEqual(["virtuality", "virtuality"]);
  expect(new Set(optics.map((i) => i.foundational_for))).toEqual(
    new Set(["installed-4", first.calls[0]!.implants[0]!.id]),
  );
  await button(page, "Back to Life").click();
  await button(page, "Character sheet").click();
  await page.getByRole("tab", { name: "Cyberware" }).click();
  await expect(button(page, "Preview cyberware")).toBeVisible();
  await button(page, /Installed cyberware/).click();
  await expect(page.getByRole("menuitem", { name: /Virtuality/ })).toHaveCount(2);
  expect(errors).toEqual([]);
});

test("keeps injury treatment in reach and lets the player back out without passing on a job", async ({
  page,
}) => {
  const errors = await clinic(page, "offer");
  const before = await ledger(page);
  expect(before.phase).toBe("hook");
  await button(page, "Ruined arm").click();
  await expect(page.getByText(/Treatment takes/)).toBeVisible();
  await expect(button(page, /Get it fixed for/)).toBeEnabled();
  await page.keyboard.press("Escape");
  await button(page, "Left · Missing").click();
  await button(page, /Review install/).click();
  await expect(page.locator(".cw-review")).toContainText("passes on the job");
  await expect(button(page, /Pass job & install/)).toBeEnabled();
  await capture(page, "offer");
  await button(page, "Back").click();
  expect(await ledger(page)).toEqual(before);
  expect(errors).toEqual([]);
});

test("off-site browsing leads to directions and a chip never offers surgery", async ({ page }) => {
  const errors = await clinic(page, "away");
  await button(page, "All chrome").click();
  const find = page.getByRole("searchbox");
  await find.fill("Pain Editor");
  await page.locator(".cw-catalog .cw-line").click();
  await expect(button(page, /Review install/)).toHaveCount(0);
  await expect(page.locator(".cw-studio")).toContainText("no surgical procedure");
  await button(page, "Preview Chipware Socket").click();
  await button(page, "Get directions").click();
  await expect(button(page, /Go ·/).first()).toBeVisible();
  await button(page, /Go ·/).first().click();
  await button(page, "Ripperdoc").click();
  await button(page, "Preview Cybereye").click();
  await expect(button(page, /Review install/)).toBeEnabled();
  expect((await ledger(page)).calls).toEqual([]);
  expect(errors).toEqual([]);
});
