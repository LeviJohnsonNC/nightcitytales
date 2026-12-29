import type { Page } from "@playwright/test";
import { lifeMethods } from "./lifeBackend";

export async function nightBrowser(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.addInitScript(() => {
    localStorage.setItem("nct.music", "off");
  });
  await page.route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (url.hostname === "127.0.0.1" && route.request().method() === "GET") return route.fallback();
    if (url.hostname !== "fonts.googleapis.com")
      errors.push(route.request().method() + " " + url.pathname);
    return route.abort();
  });
  const fixture = "/e2e/fixtures/nightCampaign.ts";
  const extra =
    "portraitUrl,getCurrentUser,getDraft,saveDraft,saveCompleteCharacter,getActiveCampaignForCharacter,getCharacterHome,startCampaign,getCampaignScreen";
  const overrides: Record<string, string> = {
    "/src/lib/backend/index.ts": `import {api} from "${fixture}"; export const {${lifeMethods},${extra}}=api;`,
    "/src/lib/backend/chatInventory.ts":
      "export const listSceneItems=async()=>[],putSceneItems=async()=>{};",
    "/src/features/life/lifeOracleOps.ts":
      "export const consultOracles=async()=>({wireOffers:false});",
  };
  for (const [path, source] of Object.entries(overrides)) {
    await page.route("**" + path + "*", (route) =>
      route.request().url().includes("nightBase")
        ? route.continue()
        : route.fulfill({
            contentType: "application/javascript",
            body: `export * from "${path}?nightBase";` + source,
          }),
    );
  }
  for (const file of ["opening/opening", "life/lifeTurn", "life/gm/gmTurn"]) {
    await page.route("**/src/features/" + file + ".server.ts*", (route) =>
      route.fulfill({
        contentType: "application/javascript",
        body: `export {openingFn,lifeTurnFn,gmLifeTurnFn} from "${fixture}";`,
      }),
    );
  }
  return errors;
}
