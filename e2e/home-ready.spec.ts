import { expect, test } from "@playwright/test";
import { apartment } from "./fixtures/night-city-broadcast/local";

test.use({
  launchOptions:
    process.platform === "darwin"
      ? {
          channel: "chromium",
          ignoreDefaultArgs: ["--enable-unsafe-swiftshader"],
          args: ["--enable-gpu", "--use-angle=metal"],
        }
      : { args: ["--enable-unsafe-swiftshader"] },
});

test("a direct shower and Get ready share one saved preparation and one clock", async ({
  page,
  isMobile,
}) => {
  test.setTimeout(150_000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  const errors = await apartment(page, "day&screens=none&paper=quiet");
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const saved = () =>
    page.evaluate(() => ({
      minute: window.broadcastSource.clock()[1],
      writes: window.broadcastSource.writes.filter((w) => w === "setCampaignFlag/home_ready")
        .length,
    }));
  await button("Your place").click();
  await page.waitForFunction(
    () => window.homeStage?.read().ready && window.homeStage.person?.resting,
  );
  const open = async (good: string, height: number) => {
    const { x, y } = await page.evaluate(
      ({ good, height }) => {
        const stage = window.homeStage;
        const item = stage.home.items.find((i) => i.good === good)!;
        return stage.onPage([item.x, item.y, item.z + height]);
      },
      { good, height },
    );
    if (isMobile) await page.touchscreen.tap(x, y);
    else await page.mouse.click(x, y);
  };

  // Inspecting or switching the fixture off never chooses a bonus.
  await open("shower", 1.15);
  const shower = button("Shower");
  await expect(shower).toHaveAccessibleDescription(/Scrubbed up.*1 hr.*\+2.*Persuasion/);
  await expect(shower).toBeInViewport({ ratio: 1 });
  await button("Turn off").click();
  await expect(button("Turn on")).toBeVisible();
  await button("Close actions").click();
  await expect(shower).toHaveCount(0);
  expect(await saved()).toEqual({ minute: 720, writes: 0 });

  // Walking away before reaching the shower spends nothing.
  await open("shower", 1.15);
  await shower.click();
  await page.keyboard.press("Escape");
  await page.waitForFunction(() => !window.homeStage.person!.doing);
  expect(await saved()).toEqual({ minute: 720, writes: 0 });

  // An idle animation at a real stove doesn't choose a preparation for the player.
  await page.evaluate(() => {
    const s = window.homeStage;
    s.use(s.home.items.find((i) => i.good === "cooker")!.id, "cook", true);
  });
  await page.waitForFunction(() => window.homeStage.read().doing === "cook");
  expect(await saved()).toEqual({ minute: 720, writes: 0 });

  await open("shower", 1.15);
  await shower.click();
  await expect(button("Ready")).toBeVisible({ timeout: 30_000 });
  expect(await saved()).toEqual({ minute: 780, writes: 1 });
  await expect(page.locator(".hm-said")).toContainText("+2 on your first roll of Persuasion");
  await button("Ready").click();
  await expect(page.getByRole("button", { name: /Get properly clean.*Done/ })).toBeDisabled();
  await page.locator(".hm-ready").getByRole("button", { name: "Close" }).click();
  await open("cooker", 0.6);
  await expect(button("Cook")).toHaveAccessibleDescription(/A proper meal.*Replaces Scrubbed up/);
  await button("Cook").click();
  await expect.poll(saved, { timeout: 30_000 }).toEqual({ minute: 840, writes: 2 });

  // The reverse direction works too. The menu can replace the direct preparation.
  await button("Ready").click();
  await expect(page.getByRole("button", { name: /Cook a proper meal.*Done/ })).toBeDisabled();
  await page.getByRole("button", { name: /Get properly clean/ }).click();
  await expect.poll(saved, { timeout: 30_000 }).toEqual({ minute: 900, writes: 3 });
  await open("shower", 1.15);
  await expect(shower).toHaveAccessibleDescription("Already prepared · Scrubbed up");
  await shower.click();
  await page.waitForFunction(() => window.homeStage.person?.using?.use === "shower");
  expect(await saved()).toEqual({ minute: 900, writes: 3 });
  expect(errors).toEqual([]);
});
