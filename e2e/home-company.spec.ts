import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { apartment } from "./fixtures/night-city-broadcast/local";

test("share the work, sit closer and keep a copy of a photo after taking it down", async ({
  page,
}) => {
  test.setTimeout(600_000);
  const errors = await apartment(
    page,
    "day&screens=none&paper=quiet&doorstep&together&evening&screen-at-home",
  );
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const input = page.locator(".life-entry textarea");
  await input.fill("I watch TV with Yuri.");
  await input.press("Enter");
  await expect(page.locator(".life-passage")).toContainText("watch the show", { timeout: 45_000 });
  await button("Your place").click();
  await expect(button("Yuri")).toBeVisible({ timeout: 90_000 });
  await page.waitForFunction(
    () => {
      const { person, guests } = window.homeStage;
      return person?.using && !guests.gathering && guests.company.table?.kind === "watch";
    },
    undefined,
    { timeout: 110_000 },
  );
  const clock = await page.evaluate(() => window.broadcastSource.clock());
  for (const [label, kind] of [
    ["Cook together", "cook"],
    ["Wash dishes", "wash"],
    ["Shake hands", "handshake"],
    ["Fist bump", "bump"],
    ["Offer a hug", "hug"],
    ["Sit closer", "close"],
  ] as const) {
    await button("Together").click();
    await button(label).click();
    await page.waitForFunction(
      (wanted) => {
        const { guests, person } = window.homeStage;
        const part = person?.using?.part;
        return (
          guests.groupShot?.kind === wanted &&
          !guests.gathering &&
          guests.companyInView.length === 1 &&
          (part?.elapsed ?? 0) >= 0.95 &&
          (wanted === "cook" ||
            (wanted === "wash" ? part?.work === "scrub" : part?.touch === wanted))
        );
      },
      kind,
      { timeout: 110_000 },
    );
    await page.screenshot({ path: test.info().outputPath(kind + ".png") });
  }

  await button("Together").click();
  await button("Take a photo").click();
  await button("Photo album").click({ timeout: 90_000 });
  const album = page.getByRole("region", { name: "Photo album" });
  await button("Graphite").click();
  await button("Back wall").click();
  await expect(button("Back wall")).toHaveAttribute("aria-pressed", "true");
  await page.screenshot({ path: test.info().outputPath("graphite.png") });
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    album.getByRole("link", { name: "Download this photo" }).click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/^home-day-\d+\.jpg$/);
  const picture =
    "data:image/jpeg;base64," + (await readFile(await download.path())).toString("base64");
  await expect(album.locator("img")).toHaveAttribute("src", picture);
  await button("Take down").click();
  await expect(button("Back wall")).toHaveAttribute("aria-pressed", "false");
  await button("Remove").click();
  await button("Keep photo").click();
  await expect(album.locator("img")).toHaveAttribute("src", picture);
  await button("Remove").click();
  await button("Remove photo").click();
  await expect(button("Photo album")).toHaveCount(0);
  await expect
    .poll(() => page.evaluate(() => window.broadcastSource.apartment().album?.length ?? 0), {
      timeout: 40_000,
    })
    .toBe(0);
  expect(await page.evaluate(() => window.broadcastSource.asked.length)).toBe(1);
  expect(await page.evaluate(() => window.broadcastSource.clock())).toEqual(clock);
  expect(errors).toEqual([]);
});
