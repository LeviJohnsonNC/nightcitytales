import { expect, type Page } from "@playwright/test";
import type { Shot } from "./campaign";
import { lifeMethods } from "../lifeBackend";

export async function localLife(page: Page, shot: Shot = { who: "gio" }) {
  const failures: string[] = [];
  page.on("pageerror", (error) => failures.push(error.message));
  await page.route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (url.hostname !== "127.0.0.1" || route.request().method() !== "GET") {
      if (url.hostname !== "fonts.googleapis.com") failures.push(url.pathname);
      return route.abort();
    }
    return route.fallback();
  });
  const fixtures = "/e2e/fixtures/faces-of-night-city";
  const routes = {
    "/src/lib/backend/index.ts": `import {api} from "${fixtures}/campaign.ts";export const {${lifeMethods}}=api;`,
    "/src/features/life/lifeOps.ts": `export {liveTurn} from "${fixtures}/campaign.ts";`,
  };
  for (const [path, overrides] of Object.entries(routes)) {
    await page.route("**" + path + "*", (route) =>
      route.request().url().includes("facesBase")
        ? route.continue()
        : route.fulfill({
            contentType: "application/javascript",
            body: `export * from "${path}?facesBase";${overrides}`,
          }),
    );
  }
  await page.route("**/src/features/dev/SceneReview.tsx*", (route) =>
    route.fulfill({
      contentType: "application/javascript",
      body: `export {SceneReview} from "${fixtures}/Life.tsx";`,
    }),
  );
  await page.goto("/scene-review?shot=" + encodeURIComponent(JSON.stringify(shot)), {
    waitUntil: "domcontentloaded",
  });
  const hero = page.locator(".life-hero");
  await expect(hero).toBeVisible({ timeout: 45000 });
  return {
    hero,
    verify: () => expect(failures).toEqual([]),
    next: (detail: Shot) =>
      page.evaluate((detail) => {
        window.dispatchEvent(new CustomEvent("next-shot", { detail }));
      }, detail),
  };
}
