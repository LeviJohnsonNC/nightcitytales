import { expect, test } from "@playwright/test";
import { apartment } from "./fixtures/night-city-broadcast/local";

test("the same container, two people and a draft survive switching views", async ({ page }) => {
  test.setTimeout(240_000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  const errors = await apartment(page, "day&screens=none&paper=quiet&doorstep");
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const hero = page.locator('.life-hero img.life-apartment[src^="data:image/jpeg"]');
  await expect(hero).toBeVisible({ timeout: 50_000 });
  await expect(page.locator(".life-hero")).toContainText("Zero’s container");
  await expect(page.locator(".life-hero")).toContainText("Eagle Rock Stadium");
  const before = await hero.getAttribute("src");
  expect(before?.startsWith("data:image/jpeg;base64,")).toBe(true);
  await page.screenshot({ path: test.info().outputPath("life.png") });
  const draft = page.locator(".life-entry textarea");
  await draft.fill("The cat is on");
  await button("Your place").click();
  await expect(button("Sal")).toBeVisible({ timeout: 90_000 });
  await expect(button("Yuri")).toBeVisible({ timeout: 45_000 });
  // This visit is late enough in the campaign for a stray to arrive.
  // Its appearance must not put a line in the player's mouth.
  await page.waitForFunction(() => window.homeStage.read().stray !== null, null, {
    timeout: 30_000,
  });
  await expect(button("A cat at your door")).toBeVisible();
  expect(await page.evaluate(() => window.homeStage.read().bubble)).toBeNull();
  await expect(page.locator(".hm-said")).toHaveCount(0);
  await page.screenshot({ path: test.info().outputPath("apartment.png") });
  const foot = page.locator(".hm-foot");
  await expect(foot).toContainText("did you touch the building line?");
  await expect(foot.locator("textarea")).toHaveValue("The cat is on");
  await expect(foot).not.toContainText("You crack the front door.");
  await button("More").click();
  await expect(foot).toContainText("You crack the front door.");
  await button("Less").click();
  const at = await page.evaluate(() => {
    const stage = window.homeStage;
    const { guests, bubble } = stage.read();
    const sal = stage.guests.top("sal_ozturk")!;
    const you = stage.person!;
    return {
      names: guests.map((g) => g.name).sort(),
      bubble,
      walking: you.walking,
      facingSal: Math.cos(you.facing - Math.atan2(sal[1] - you.at.y, sal[0] - you.at.x)),
      sal,
      yuri: stage.guests.top("yuri_pastrana"),
      visits: window.broadcastSource.writes.filter(
        (w) => w.includes("home_guests") || w === "setNpcDisposition",
      ),
    };
  });
  expect(at.names).toEqual(["Sal Ozturk", "Yuri Pastrana"]);
  expect(at.sal![1]).toBeLessThan(0.8);
  expect(at.facingSal).toBeGreaterThan(0.98);
  expect(at.yuri![1]).toBeGreaterThan(at.sal![1]);
  expect(at.bubble).toBeNull();
  expect(at.walking).toBe(false);
  expect(at.visits).toEqual([]);
  await button("Sal").click();
  await expect(page.getByRole("group", { name: "Sal Ozturk" })).toContainText("At the door");
  await expect(button("Say goodbye")).toHaveCount(0);
  await button("Talk").click();
  await expect(foot.locator("textarea")).toBeFocused();
  await foot.locator("textarea").fill("The cat is on its own supply.");
  await page.evaluate(() => window.broadcastFixture.refresh());
  await expect(foot).toContainText("Did he fix it?");
  await expect(button("Sal")).toHaveCount(0);
  await expect(button("Yuri")).toBeVisible();
  await expect(foot.locator("textarea")).toHaveValue("The cat is on its own supply.");
  await expect(foot.locator("textarea")).not.toHaveAttribute("placeholder", /Sal/);
  await page.evaluate(() => {
    const stage = window.homeStage;
    stage.flipIt(stage.home.items.find((it) => it.good === "sign_cat")!.id);
  });
  await expect
    .poll(() =>
      page.evaluate(() => window.broadcastSource.writes.includes("setCampaignFlag/home_room")),
    )
    .toBe(true);
  await button("Scene").click();
  await expect(draft).toHaveValue("The cat is on its own supply.");
  // The new speaker has a portrait. The same room is now his backdrop.
  await expect(page.getByRole("heading", { name: "Yuri Pastrana" })).toBeVisible();
  const backdrop = page.locator('.life-hero img.faces-room[src^="data:image/jpeg"]');
  await expect(backdrop).toBeAttached({ timeout: 50_000 });
  await expect.poll(async () => (await backdrop.getAttribute("src")) !== before).toBe(true);
  expect(errors).toEqual([]);
});
