import { expect, test } from "@playwright/test";

test("Garage forecasts and performance edits stay free through Restore", async ({ page }) => {
  const writes: string[] = [];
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
  await page.route("**/src/features/gm/protectionIdea.server.ts*", (route) =>
    route.fulfill({
      contentType: "application/javascript",
      body: `export async function sceneIdeaFn({data}){
      const input=data.input, amend=!!data.previous, route=/Vehicle bay|Reception/.test(input);
      return {aim:route?"question":amend?"stall":"diversion",purpose:input,actor:"player",
        scope:route?"unknown":"individual",perspective:"unknown",change:amend?"amend":"fresh",
        approach:route?null:amend?"persuasion":"acting",method:route||amend?null:"I fake a stumble",limit:null,
        motion:route?null:amend?{effect:"hold",quote:"hold his ground"}:{effect:"approach",quote:"draw Street enforcer closer"},
        conditions:route||amend?[]:[{rule:"stayHere",quote:"I’m planted here",operation:"add"}],
        terms:{result:route?"information":amend?"delay":"attention",topic:route?"firstStop":null,
          performer:null,channel:"unspecified",recipient:route?null:"Street enforcer",
          beneficiary:route?(amend?"Same three people":"each worker"):null,
          place:route?(amend?"Reception":"Vehicle bay"):null}};
    }
    export async function protectionIdeaFn(){throw Error("unexpected reader")}`,
    }),
  );
  await page.goto("/scene-review?garage-routes", { waitUntil: "domcontentloaded" });
  const box = page.getByLabel("What do you do?");
  const dialog = page.getByRole("dialog");
  const first = async (line: string) => {
    await box.fill(line);
    await page.getByRole("button", { name: "Review for free" }).click();
  };
  const change = async (line: string) => {
    await dialog.getByLabel("Revise your plan").fill(line);
    await dialog.getByRole("button", { name: "Review change" }).click();
  };
  const restore = dialog.getByRole("button", { name: "Restore previous review" });
  // The fixture is a saved layout variant. The unit suite compares the
  // displayed coordinates to live crewPreview results for arbitrary exits.
  const verify = async (exit: string, stops: string[]) => {
    await expect(dialog).toContainText("Via " + exit);
    await expect(dialog).toContainText("No signal sent");
    const facts = dialog.getByRole("region", { name: "What you know" });
    await expect(facts.locator("dt")).toHaveText(["Ren Seo", "Kit Flores", "Val Reed"]);
    await expect(facts.locator("dd")).toContainText(stops);
    await expect(dialog.getByRole("button", { name: /Signal|Preview Move/ })).toHaveCount(0);
  };
  const bay = [
    "Exposed at the first stop · column 11, row 10",
    "Exposed at the first stop · column 6, row 14",
    "Exposed at the first stop · column 12, row 11",
  ];
  await first(
    "Before I flag anyone down, where would each worker first get to on the way to Vehicle bay?",
  );
  await verify("Vehicle bay", bay);
  await change("Same three people, but show me Reception. No signal.");
  await verify("Reception", [
    "Screened at the first stop · column 8, row 7",
    "Screened at the first stop · column 4, row 6",
    "Exposed at the first stop · column 9, row 8",
  ]);
  await restore.click();
  await verify("Vehicle bay", bay);
  await page.keyboard.press("Escape");
  await first("I’m planted here. I fake a stumble to draw Street enforcer closer.");
  const acting = dialog.getByRole("button", { name: /Draw closer with Acting/ });
  await expect(acting).toBeVisible();
  await change("Change that. Have him hold his ground instead. I’m still planted here.");
  await expect(dialog).toContainText("With Acting, the listener may approach you.");
  await expect(dialog).toContainText("I fake a stumble");
  await expect(dialog).toContainText("I’m planted here");
  await expect(
    dialog.getByRole("button", {
      name: /Preview a negotiated pause|Preview Move|Draw closer|1 Action/,
    }),
  ).toHaveCount(0);
  await restore.click();
  await expect(acting).toBeVisible();
  await page.keyboard.press("Escape");
  // Dismissing a preview leaves the original idea editable. The correction
  // must not replace it, and clearing the original must not submit an order.
  await expect(dialog).toHaveCount(0);
  await expect(box).toHaveValue(
    "I’m planted here. I fake a stumble to draw Street enforcer closer.",
  );
  await box.clear();
  await expect(page.getByRole("button", { name: "Review for free" })).toBeDisabled();
  expect(writes).toEqual([]);
  expect(new URL(page.url()).hash).toBe("");
});
