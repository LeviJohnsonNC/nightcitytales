import type { Page } from "@playwright/test";
import { lifeMethods } from "../lifeBackend";

// Load the real Life loop over the same in-memory backend as the map tests.
// The application still prepares the bundle, paper, apartment and projector.
export async function isolate(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.addInitScript(() => {
    localStorage.setItem("nct.music", "off");
    localStorage.setItem("combat-muted", "true");
    performance.setResourceTimingBufferSize(6000);
  });
  await page.route("**/*", (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.hostname !== "127.0.0.1" || request.method() !== "GET") {
      if (url.hostname !== "fonts.googleapis.com") errors.push(url.pathname);
      return route.abort();
    }
    return route.continue();
  });
  return errors;
}

export async function apartment(page: Page, query = "", beforeOpen?: () => Promise<void>) {
  const errors = await isolate(page);
  if (new URLSearchParams(query).has("together")) {
    // Substitute only the server answer and external inputs. Keep the real
    // Life submission, ledger, room, turn application and query refresh.
    const overrides = {
      ...(new URLSearchParams(query).has("shout") && {
        // Fix only the bedtime draw. Character motion and all other rolls stay live.
        "/src/engine/homeRoom/night.ts": `
          import { bedtimeShout as draw } from "/src/engine/homeRoom/night.ts?homeBase";
          export function bedtimeShout() {
            window.bedtimeDraws = (window.bedtimeDraws ?? 0) + 1;
            return draw(() => 0.1);
          }`,
      }),
      "/src/lib/backend/chatInventory.ts":
        "export const listSceneItems=async()=>[], putSceneItems=async()=>{};",
      "/src/features/life/lifeOracleOps.ts":
        "export const consultOracles=async()=>({wireOffers:false});",
      "/src/features/life/gm/gmTurn.server.ts":
        'export {gmLifeTurnFn} from "/e2e/fixtures/night-city-broadcast/homeReply.ts";',
    };
    for (const [path, body] of Object.entries(overrides))
      await page.route("**" + path + "*", (r) =>
        r.request().url().includes("homeBase")
          ? r.continue()
          : r.fulfill({
              contentType: "application/javascript",
              body:
                (path.endsWith(".server.ts") ? "" : 'export * from "' + path + '?homeBase";') +
                body,
            }),
      );
  }
  const routes = {
    index: lifeMethods,
    life: "setCampaignClock",
    campaigns: "appendCampaignEvent,updateCampaign",
  };
  for (const [mod, methods] of Object.entries(routes)) {
    const path = "/src/lib/backend/" + mod + ".ts";
    await page.route("**" + path + "*", (r) =>
      r.request().url().includes("originalForBroadcast")
        ? r.continue()
        : r.fulfill({
            contentType: "application/javascript",
            body: `export * from "${path}?originalForBroadcast";import {api} from "/e2e/fixtures/night-city-broadcast/campaign.ts";export const {${methods}}=api;`,
          }),
    );
  }
  await page.route("**/src/features/dev/SceneReview.tsx*", (r) =>
    r.fulfill({
      contentType: "application/javascript",
      body: 'export {SceneReview} from "/e2e/fixtures/night-city-broadcast/Scene.tsx";',
    }),
  );
  await beforeOpen?.();
  await page.goto("/scene-review?broadcast&" + query, { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "Your place", exact: true }).waitFor({ timeout: 60000 });
  return errors;
}

export async function street(page: Page, at: string, hour: string, framing = "") {
  const errors = await isolate(page);
  await page.goto(`/scene-review?at=${at}&outside=here&hour=${hour}&weather=rain${framing}`, {
    waitUntil: "domcontentloaded",
  });
  await page.getByText("Scenery only · shared shipping renderer").waitFor({ timeout: 60000 });
  return errors;
}

/** Observe the real Phaser children and texture sources in tests only.
 * The board renders with the shipping function and unchanged arguments. */
export async function watchPanels(page: Page) {
  const errors = await isolate(page);
  const path = "/src/features/play/courtyard/wallBroadcast.ts";
  await page.route("**" + path + "*", (r) =>
    r.request().url().includes("?actualPanel")
      ? r.continue()
      : r.fulfill({
          contentType: "application/javascript",
          body: `import {wallBroadcast as install} from "${path}?actualPanel";
        export function wallBroadcast(owner,...args) {
          const scene=owner.scene;
          window.panels=()=>scene.children.list.flatMap(image=>{
            const key=image.texture?.key;
            if (!key?.startsWith("broadcast-")) return [];
            const c=image.texture.getSourceImage();
            const wall=scene.children.list.find(i=>key.startsWith("broadcast-"+i.texture?.key+"-"));
            return [{key,visible:image.visible,width:c.width,height:c.height,
              above:wall ? image.depth-wall.depth : null,
              frame:c.toDataURL().length}];
          });
          const { events, textures } = scene;
          const previous = new Set(events.listeners("postupdate"));
          install(owner,...args);
          if (!window.firstDisplaysGone) {
            const installed = events.listeners("postupdate").filter(fn => !previous.has(fn));
            if (!installed.length) throw Error("The first wall has no display handler");
            window.firstDisplaysGone = () =>
              !Object.keys(textures.list).some(k => k.startsWith("broadcast-")) &&
              !events.listeners("postupdate").some(fn => installed.includes(fn));
          }
        }`,
        }),
  );
  return errors;
}
