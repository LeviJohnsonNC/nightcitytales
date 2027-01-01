import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { apartment } from "./fixtures/night-city-broadcast/local";

test("download a private campaign transcript from the Journal", async ({ page }) => {
  test.setTimeout(150_000);
  const errors = await apartment(page, "day&screens=none&paper=quiet&doorstep&together&evening");
  const command =
    "Sal, come inside. Yuri, can you stretch dinner to three? I switch off the neon cat.";
  const input = page.locator(".life-entry textarea");
  await input.fill(command);
  await input.press("Enter");
  await expect(page.locator(".life-passage")).toContainText("divides the noodles", {
    timeout: 45000,
  });

  const journal = page.getByRole("button", { name: "Journal", exact: true });
  if (!(await journal.isVisible()))
    await page.getByRole("button", { name: /open full status/ }).click();
  await journal.click();
  await page.getByText("Export campaign log", { exact: true }).click();
  // The apartment can still save its lights while the Journal is open.
  const activity = () =>
    page.evaluate(() => ({
      calls: window.broadcastSource.asked.length,
      ledger: window.broadcastSource.writes.filter((w) => w === "appendCampaignEvent").length,
      clock: window.broadcastSource.clock(),
    }));
  const before = await activity();
  for (const range of ["recent", "day", "all"]) {
    await page.getByLabel("Log range").selectOption(range);
    const downloaded = page.waitForEvent("download", { timeout: 15000 });
    await page.getByRole("button", { name: "Download TXT" }).click();
    const file = await downloaded;
    const text = await readFile(await file.path(), "utf8");
    expect(text).toContain("P> " + command);
    expect(text).toContain("divides the noodles");
    expect(text).toContain("Day 8");
    expect(text).not.toMatch(/gm_notes|requestId|campaign_id/);
  }
  expect(await activity()).toEqual(before);
  expect(errors).toEqual([]);
});
