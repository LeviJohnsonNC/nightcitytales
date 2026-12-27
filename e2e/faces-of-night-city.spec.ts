import { test, expect } from "@playwright/test";
import { localLife } from "./fixtures/faces-of-night-city/browser";

test("a saved speaker yields to the room without remounting the reply", async ({ page }) => {
  const { hero, next, verify } = await localLife(page);
  await expect(hero.getByRole("heading")).toHaveText("Gio Katz");
  const reply = page.locator(".life-entry textarea");
  await reply.fill("I ask how the story ends.");
  await next({ who: "gio", cut: "look" });
  await expect(hero.getByRole("heading")).toHaveText("Downstairs bar");
  await expect(reply).toHaveValue("I ask how the story ends.");
  await expect(reply).toBeFocused();
  verify();
});

import { review } from "./fixtures/faces-of-night-city/review";
if (process.env["FACES_REVIEW"]) review(process.env["FACES_REVIEW"]);

if (process.env["FACES_BOARD"]) {
  test.use({ launchOptions: { args: ["--enable-unsafe-swiftshader"] } });
  test("reference board", async ({ page }) => {
    await page.setViewportSize({ width: 1300, height: 1900 });
    page.on("pageerror", (e) => console.error(e.message));
    await page.route("**/*", (r) =>
      new URL(r.request().url()).hostname === "127.0.0.1" && r.request().method() === "GET"
        ? r.continue()
        : r.abort(),
    );
    await page.route("**/src/features/dev/SceneReview.tsx*", (r) =>
      r.fulfill({
        contentType: "application/javascript",
        body: 'export {SceneReview} from "/e2e/fixtures/faces-of-night-city/Board.tsx";',
      }),
    );
    await page.goto("/scene-review");
    await page
      .locator("#references[data-ready]")
      .screenshot({ path: process.env["FACES_BOARD"]!, timeout: 45000 });
  });
}
