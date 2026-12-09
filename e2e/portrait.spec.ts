import { expect, test } from "@playwright/test";

const userId = "00000000-0000-4000-8000-000000000001";
const draftId = "00000000-0000-4000-8000-000000000002";
const user = { id: userId, aud: "authenticated", email: "solo@example.test" };
const png =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/l9sAAAAASUVORK5CYII=";

test("a rejected Solo portrait waits for Retake and the saved retake survives reload", async ({
  page,
}) => {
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
    posts++;
    if (posts === 1)
      return route.fulfill({
        status: 400,
        contentType: "text/plain",
        body: "OpenAI declined the portrait request (HTTP 400). Reference: req_portrait",
      });
    return route.fulfill({ json: { data: [{ b64_json: png }] } });
  });

  await page.clock.install();
  await page.goto("/create");
  const retake = page.getByRole("button", { name: "Retake" });
  await expect(page.getByRole("alert")).toContainText("Reference: req_portrait", {
    timeout: 40_000,
  });
  await expect(retake).toBeVisible();
  // The regression used to schedule the same paid request after four seconds.
  await page.clock.fastForward(6500);
  await expect(retake).toBeVisible();
  expect(posts).toBe(1);

  await retake.click();
  await expect.poll(() => uploads).toBe(1);
  await expect.poll(() => draft["portraitPath"]).toContain(draftId);
  await expect(retake).toHaveCount(0);
  expect(draft["portraitGenerations"]).toBe(1);
  await page.reload();
  const stored = page.locator('img[data-clarity][src*="/object/sign/portraits/"]');
  await expect(stored).toBeAttached();
  await expect.poll(() => stored.evaluate((img) => (img as HTMLImageElement).naturalWidth)).toBe(1);
  expect(posts).toBe(2);
  expect(uploads).toBe(1);
});
