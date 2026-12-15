import { test, expect, type Page } from "@playwright/test";

async function setup(page: Page, site = "warehouse") {
  const writes: string[] = [];
  page.on("pageerror", (e) => console.error(e.message.slice(0, 170)));
  await page.route("**/*", (route) => {
    if (route.request().method() === "POST") {
      writes.push(new URL(route.request().url()).pathname);
      return route.abort();
    }
    return route.fallback();
  });
  await page.route("**/src/features/dev/SceneReview.tsx*", (route) =>
    route.fulfill({
      contentType: "application/javascript",
      body: 'export {SceneReview} from "/e2e/fixtures/combatReview.tsx";',
    }),
  );
  await page.goto("/scene-review?" + site, { waitUntil: "domcontentloaded" });
  const box = page.getByRole("textbox", { name: "What do you do?" });
  await expect(box).toBeVisible({ timeout: 30000 });
  return { box, writes };
}
test("a proposal and a correction are free, a direct command needs a separate confirmation", async ({
  page,
}) => {
  const { box, writes } = await setup(page);
  await box.fill("I ask the depot guard to walk away from this fight and go home in one piece.");
  await box.press("Enter");
  await expect(page.getByRole("heading", { name: "Ask them to walk away" })).toBeVisible();
  await expect(page.getByRole("button", { name: /Make the appeal/ })).toHaveCount(0);
  await page.getByLabel("Revise your plan").fill("Check my line of sight instead");
  await page.getByRole("button", { name: "Review change" }).click();
  await expect(page.getByRole("heading", { name: "Scout from here" })).toBeVisible();
  await page.getByRole("button", { name: "Restore previous review" }).click();
  await expect(page.getByRole("heading", { name: "Ask them to walk away" })).toBeVisible();
  await page.getByRole("button", { name: "Back to the board" }).click();
  await box.fill("I take the manifest");
  await box.press("Enter");
  await page.getByRole("button", { name: "Back to editing" }).click();
  await expect(box).toHaveValue("I take the manifest");
  expect(writes).toEqual([]);
  await page.getByRole("button", { name: /Use normal turn/ }).click();
  await expect(page).not.toHaveURL(/#confirmed/);
  await page.getByRole("button", { name: "Confirm normal turn" }).click();
  await expect(page).toHaveURL(/#confirmed/);
});
test("lookout sightlines are measured to each worker, even after rotation", async ({
  page,
}, info) => {
  const { box, writes } = await setup(page, "garage");
  await box.fill(
    "Can I get a look at the reflection in the reception glass to figure out which of the mechanics the lookout can actually see without giving myself away?",
  );
  await box.press("Enter");
  const lines = page.getByRole("region", { name: "Current sightlines" });
  for (const name of ["Ren Seo", "Kit Flores", "Val Reed"])
    await expect(lines.getByText("Night lookout → " + name, { exact: false })).toBeVisible();
  if (info.project.name === "phone") {
    await page
      .getByLabel("Revise your plan")
      .fill("Which of the marked exits is screened from their view?");
    await page.setViewportSize({ width: 844, height: 390 });
    await expect(page.getByLabel("Revise your plan")).toHaveValue(/marked exits/);
    await expect(page.getByRole("button", { name: "Review change" })).toBeInViewport();
  }
  expect(writes).toEqual([]);
});
test("the general reader distinguishes a service failure from a grounded interpretation", async ({
  page,
}) => {
  await page.route("**/src/features/gm/protectionIdea.server.ts*", (route) =>
    route.fulfill({
      contentType: "application/javascript",
      body: `let calls = 0;
      export async function sceneIdeaFn() {
        if (!calls++) return {failure:"request"};
        return { aim:"screen", actor:"player", scope:"individual", perspective:"unknown",
          purpose:"patch of shade for Ren", method:null, limit:null, approach:null };
      }
      export async function protectionIdeaFn() { throw Error("unexpected reader") }`,
    }),
  );
  const { box, writes } = await setup(page, "garage");
  await box.fill("How about a patch of shade for Ren on that final stretch?");
  await box.press("Enter");
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("Local fallback");
  await expect(dialog).toContainText("Provider rejected the review request");
  await dialog.getByRole("button", { name: "Back to the board" }).click();
  await page.getByRole("button", { name: "Review for free" }).click();
  await expect(dialog).toContainText("AI assisted");
  await expect(dialog).toContainText("For · Ren Seo");
  await expect(dialog).toContainText("I can’t reposition scenery");
  expect(writes).toEqual([]);
});
