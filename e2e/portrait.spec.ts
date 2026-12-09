import { expect, test, type Page } from "@playwright/test";

const userId = "00000000-0000-4000-8000-000000000001";
const draftId = "00000000-0000-4000-8000-000000000002";
const user = { id: userId, aud: "authenticated", email: "solo@example.test" };
const png =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/l9sAAAAASUVORK5CYII=";

async function soloDraft(page: Page, first: "reject" | "hold" | "save-error") {
  const entries = Object.fromEntries(
    Object.entries({
      clothing_style: "Urban Flash",
      hairstyle: "Short and spiked",
      affectation: "Mirrorshades",
    }).map(([tableId, value]) => [tableId, { tableId, value, roll: 1, source: "rolled" }]),
  );

  let draft: Record<string, unknown> = {
    roleId: "solo",
    method: "edgerunner",
    pronouns: "she/her",
    sex: "female",
    age: 30,
    castPlan: { seed: 1234, picks: {} },
    lifepath: { general: { entries }, roleSpecific: {} },
  };
  let posts = 0;
  let uploads = 0;

  // All account, storage and generation calls are fulfilled by this local fixture.
  await page.route("**/*.supabase.co/**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === "/auth/v1/user") return route.fulfill({ json: user });
    if (path === "/rest/v1/chargen_drafts") {
      if (route.request().method() === "GET")
        return route.fulfill({ json: [{ id: draftId, state: draft }] });
      if (first === "save-error")
        return route.fulfill({ status: 400, json: { message: "Draft save failed." } });
      draft = route.request().postDataJSON().state;
      return route.fulfill({ json: { id: draftId, state: draft } });
    }
    if (path.startsWith("/storage/v1/object/sign/")) {
      return route.request().method() === "POST"
        ? route.fulfill({ json: { signedURL: path.replace("/storage/v1", "") + "?token=fixture" } })
        : route.fulfill({ contentType: "image/png", body: Buffer.from(png, "base64") });
    }
    if (path.startsWith("/storage/v1/object/portraits/")) {
      uploads++;
      return route.fulfill({ json: { Key: path } });
    }
    return route.fulfill({ json: [] });
  });
  await page.addInitScript(
    ({ user }) => {
      localStorage.setItem(
        "sb-vkgunavjsgmwnfiikavd-auth-token",
        JSON.stringify({
          access_token: "fixture-session",
          refresh_token: "fixture-refresh",
          token_type: "bearer",
          expires_at: Math.floor(Date.now() / 1000) + 3600,
          user,
        }),
      );
      localStorage.setItem("nct.music", "off");
    },
    { user },
  );
  await page.route("**/api/generate-portrait", async (route) => {
    expect(route.request().postDataJSON()).toMatchObject({ role: "Solo", age: 30, stream: false });
    expect(draft["portraitAttempt"]).toMatchObject({ stage: 1, id: expect.any(String) });
    posts++;
    // Leave the first request pending until page.reload() cancels it.
    if (posts === 1 && first === "hold") return;
    if (posts === 1)
      return route.fulfill({
        status: 400,
        contentType: "text/plain",
        body: "This app cannot access its configured portrait model. Reference: req_portrait",
      });
    return route.fulfill({ json: { data: [{ b64_json: png }] } });
  });

  await page.clock.install();
  await page.goto("/create");
  return { counts: () => ({ posts, uploads }), draft: () => draft };
}

test("refresh after a rejected Solo portrait spends nothing until Retake", async ({ page }) => {
  const fixture = await soloDraft(page, "reject");
  const retake = page.getByRole("button", { name: "Retake" });
  await expect(page.getByRole("alert")).toContainText("Reference: req_portrait", {
    timeout: 40_000,
  });
  await expect(retake).toBeVisible();
  // The regression used to schedule the same paid request after four seconds.
  await page.clock.fastForward(6500);
  await expect(retake).toBeVisible();
  expect(fixture.counts()).toEqual({ posts: 1, uploads: 0 });

  await page.reload();
  await expect(page.getByRole("alert")).toContainText("Reference: req_portrait");
  await expect(retake).toBeVisible();
  expect(fixture.counts()).toEqual({ posts: 1, uploads: 0 });

  await retake.click();
  await expect.poll(() => fixture.counts().uploads).toBe(1);
  await expect.poll(() => fixture.draft()["portraitPath"]).toContain(draftId);
  await expect(retake).toHaveCount(0);
  expect(fixture.draft()["portraitGenerations"]).toBe(1);
  expect(fixture.draft()["portraitAttempt"]).toBeNull();
  await page.reload();
  const stored = page.locator('img[data-clarity][src*="/object/sign/portraits/"]');
  await expect(stored).toBeAttached();
  await expect.poll(() => stored.evaluate((img) => (img as HTMLImageElement).naturalWidth)).toBe(1);
  expect(fixture.counts()).toEqual({ posts: 2, uploads: 1 });
});

test("refresh while a portrait is in flight requires a manual Retake", async ({ page }) => {
  const fixture = await soloDraft(page, "hold");
  await expect.poll(fixture.counts).toEqual({ posts: 1, uploads: 0 });
  await page.reload();
  // Navigation may save the fetch cancellation, or only the pre-request message.
  await expect(page.getByRole("alert")).toBeVisible();
  await expect(page.getByRole("button", { name: "Retake" })).toBeVisible();
  await page.clock.fastForward(6500);
  expect(fixture.counts()).toEqual({ posts: 1, uploads: 0 });
});

test("a failed draft save stops the portrait before any image request", async ({ page }) => {
  const fixture = await soloDraft(page, "save-error");
  await expect(page.getByRole("alert")).toContainText("Could not save this draft");
  await page.clock.fastForward(6500);
  expect(fixture.counts()).toEqual({ posts: 0, uploads: 0 });
});
