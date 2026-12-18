import { test, expect, type Page } from "@playwright/test";

// Most cases exercise the offline path. The tests below override just this
// reader when they need a specific response or a delayed request. Keep
// rejecting every POST so a mutation cannot masquerade as a review.
test.beforeEach(async ({ page }) => {
  await page.route("**/src/features/gm/protectionIdea.server.ts*", (route) =>
    route.fulfill({
      contentType: "application/javascript",
      body: `export async function sceneIdeaFn(){return {failure:"unavailable"}}
 export async function protectionIdeaFn(){return {failure:"unavailable"}}`,
    }),
  );
});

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

test("an unmatched proposal can turn into a specific free sightline check and back", async ({
  page,
}) => {
  await page.route("**/src/features/gm/protectionIdea.server.ts*", (route) =>
    route.fulfill({
      contentType: "application/javascript",
      body: 'export async function sceneIdeaFn(){return {failure:"unmatched"}}; export async function protectionIdeaFn(){throw Error("unexpected reader")}',
    }),
  );
  const { box, writes } = await setup(page, "garage-near");
  await box.fill("What about a lucky coin for the enforcer?");
  await box.press("Enter");
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Check whether Street enforcer can see you" }).click();
  await expect(dialog.getByRole("region", { name: "Current sightlines" })).toContainText(
    "Street enforcer → You",
  );
  await expect(dialog.getByRole("region", { name: "Current sightlines" })).not.toContainText(
    "Night lookout",
  );
  await dialog.getByRole("button", { name: /Restore previous review/ }).click();
  await expect(dialog).toContainText("lucky coin");
  await dialog.getByRole("button", { name: "Buy time by delaying Street enforcer" }).click();
  await expect(
    dialog.getByRole("button", { name: /Preview a diversion · Street enforcer/ }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  expect(writes).toEqual([]);
});

test("a question about an exchange never selects custody and a read needs confirmation", async ({
  page,
}) => {
  const { box, writes } = await setup(page, "office");
  await box.fill(
    "I study both guards to work out which one could notice Luz passing me the document.",
  );
  await box.press("Enter");
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("Who could spot the exchange?");
  await expect(dialog).not.toContainText("Sign for it");
  await dialog.getByRole("button", { name: /Preview Read the room/i }).click();
  await expect(dialog).toContainText("Human Perception");
  await expect(dialog).toContainText("recognize the switch");
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  expect(writes).toEqual([]);
});

test("read the opposition and back out without rolling or contacting anyone", async ({ page }) => {
  const { box, writes } = await setup(page, "garage-near");
  await box.fill("I check who is calling the shots and who looks likely to bolt.");
  await box.press("Enter");
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("No chain of command");
  await dialog
    .getByLabel("Revise your plan")
    .fill(
      "From their body language alone, can I tell which of those two would be the first to call it quits?",
    );
  await dialog.getByRole("button", { name: "Review change" }).click();
  await expect(dialog).toContainText("body language alone");
  await expect(dialog).toContainText("Size up the opposition");
  await expect(dialog.getByRole("button", { name: /Preview Read the room/ })).toHaveCount(0);
  await dialog.getByRole("button", { name: /Preview Read their nerve/ }).click();
  await expect(dialog).toContainText("Street enforcer");
  await expect(dialog).toContainText("Night lookout");
  await expect(dialog.getByRole("button", { name: /^Read their nerve/ })).toBeEnabled();
  const reply = dialog.getByLabel("Revise your plan");
  await reply.fill("Check who can see Val instead.");
  await reply.press("Enter");
  await expect(dialog).toContainText("Scout from here");
  await dialog.getByRole("button", { name: "Restore previous review" }).click();
  await expect(dialog.getByRole("button", { name: /^Read their nerve/ })).toBeEnabled();
  await dialog.getByLabel("Revise your plan").fill("Hold on");
  await expect(dialog.getByRole("button", { name: /^Read their nerve/ })).toBeDisabled();
  await page.keyboard.press("Escape");
  expect(writes).toEqual([]);
});

test("an improvised diversion and a negotiated pause stay distinct through correction and restore", async ({
  page,
}) => {
  const { box, writes } = await setup(page, "garage-near");
  await box.fill(
    "I put on my best insurance adjuster voice and ask the enforcer for a claim number.",
  );
  await box.press("Enter");
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: /Preview a diversion/ }).click();
  await expect(dialog.getByRole("button", { name: "Acting · Perform" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(dialog.getByRole("button", { name: /Distract Street enforcer/ })).toBeEnabled();
  await dialog
    .getByLabel("Revise your plan")
    .fill("I negotiate with the lookout for the car only after the crew get out.");
  await dialog.getByRole("button", { name: "Review change" }).click();
  await expect(dialog).toContainText("Keep · only after the crew get out");
  await dialog.getByRole("button", { name: /Preview a negotiated pause/ }).click();
  await expect(dialog.getByRole("button", { name: /Negotiate with Night lookout/ })).toBeEnabled();
  await expect(dialog).toContainText("No payment or exchange");
  await dialog.getByRole("button", { name: "Restore previous review" }).click();
  await expect(dialog).toContainText("claim number");
  await expect(dialog.getByRole("button", { name: /Distract Street enforcer/ })).toBeEnabled();
  await expect(dialog.getByRole("button", { name: "Acting · Perform" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  expect(writes).toEqual([]);
});

test("a listener and method picked in the review survive a correction and undo", async ({
  page,
}) => {
  const { box, writes } = await setup(page, "garage-near");
  await box.fill("I need to buy us time until the crew are outside.");
  await box.press("Enter");
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: /Preview a diversion/ }).click();
  await dialog.getByRole("button", { name: "Street enforcer", exact: true }).click();
  await dialog.getByRole("button", { name: "Persuasion · Pause" }).click();
  await expect(
    dialog.getByRole("button", { name: /Negotiate with Street enforcer/ }),
  ).toBeEnabled();
  await dialog.getByLabel("Revise your plan").fill("The same pitch, but just the lookout instead.");
  await dialog.getByRole("button", { name: "Review change" }).click();
  await expect(dialog).toContainText("Street enforcer → Night lookout");
  await expect(dialog).toContainText("Keep · until the crew are outside");
  await dialog.getByRole("button", { name: /Preview a negotiated pause · Night lookout/ }).click();
  await expect(dialog.getByRole("button", { name: /Negotiate with Night lookout/ })).toBeEnabled();
  await dialog.getByRole("button", { name: "Restore previous review" }).click();
  await expect(dialog.getByRole("button", { name: "Persuasion · Pause" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(
    dialog.getByRole("button", { name: /Negotiate with Street enforcer/ }),
  ).toBeEnabled();
  await page.keyboard.press("Escape");
  expect(writes).toEqual([]);
});

test("planning keeps a reachable close control, the current crew and the draft through rotation", async ({
  page,
}, info) => {
  const { box, writes } = await setup(page, "garage");
  await box.fill(
    "I ask Ren to talk me through the usual closing routine so I can tell what’s out of place.",
  );
  await box.press("Enter");
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("Shift routine");
  await expect(dialog).toContainText("service bell");
  const facts = dialog.getByRole("region", { name: "What you know" });
  for (const name of ["Kit Flores", "Val Reed", "Ren Seo"]) await expect(facts).toContainText(name);
  const edit = dialog.getByLabel("Revise your plan");
  await edit.fill("Just ask about the spare key");
  for (const size of info.project.name === "phone"
    ? [
        [390, 844],
        [844, 390],
      ]
    : [[1382, 721]]) {
    await page.setViewportSize({ width: size[0]!, height: size[1]! });
    await dialog.getByRole("button", { name: "Back to the board" }).scrollIntoViewIfNeeded();
    await expect(edit).toHaveValue("Just ask about the spare key");
    const close = dialog.getByRole("button", { name: "Close", exact: true });
    await expect(close).toBeInViewport({ ratio: 1 });
    const rect = await close.boundingBox();
    expect(rect?.width).toBeGreaterThanOrEqual(44);
    expect(rect?.height).toBeGreaterThanOrEqual(44);
    await close.click({ trial: true });
    await page.screenshot({ path: info.outputPath("review-" + size[0] + ".png") });
  }
  await dialog.getByRole("button", { name: "Close", exact: true }).click();
  await expect(dialog).toHaveCount(0);
  expect(writes).toEqual([]);
});

test("accepting the offered destination in words matches clicking it, without a write", async ({
  page,
}) => {
  const { box, writes } = await setup(page, "office");
  const dialog = page.getByRole("dialog");
  await box.fill("I point at the Staff entrance and mouth danger.");
  for (const mode of ["words", "button"]) {
    await box.press("Enter");
    const offer = dialog.getByRole("button", { name: /False page → Staff entrance/ });
    await expect(offer).toBeVisible();
    if (mode === "words") {
      await dialog
        .getByLabel("Answer the GM")
        .fill("Fine, use the false page to get both of them looking toward that entrance.");
      await dialog.getByRole("button", { name: "Review reply" }).click();
    } else await offer.click();
    await expect(
      dialog
        .getByRole("group", { name: "False exit" })
        .getByRole("button", { name: "Staff entrance" }),
    ).toHaveAttribute("aria-pressed", "true");
    await expect(dialog).not.toContainText("Which way");
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
  }
  expect(writes).toEqual([]);
});

test("keeps the paper in place through a change of purpose and a private edit", async ({
  page,
}) => {
  const { box, writes } = await setup(page, "office");
  const dialog = page.getByRole("dialog");
  await box.fill(
    "I ask both guards for a temporary truce while the signed paper stays on the desk. Nobody takes it.",
  );
  await box.press("Enter");
  const limit = dialog.getByText(/Keep · .*paper stays on the desk. Nobody takes it/);
  await expect(limit).toBeVisible();
  for (const text of [
    "I invite both guards to join me against their employer.",
    "Make that invitation to Ganger 2 alone.",
  ]) {
    await dialog.getByLabel("Revise your plan").fill(text);
    await dialog.getByRole("button", { name: "Review change" }).click();
    await expect(dialog.getByRole("heading", { name: "Find common ground" })).toBeVisible();
    await expect(limit).toBeVisible();
  }
  await expect(dialog).toContainText("Opponent · Ganger 2");
  await expect(dialog.getByRole("button", { name: /Preview public appeal/ })).toHaveCount(0);
  await dialog.getByRole("button", { name: "Restore previous review" }).click();
  await expect(dialog).toContainText("Intended audience · whole group");
  await expect(limit).toBeVisible();
  await page.keyboard.press("Escape");
  expect(writes).toEqual([]);
});

test("a delayed correction cannot replace a new review after cancellation", async ({ page }) => {
  await page.route("**/src/features/gm/protectionIdea.server.ts*", (route) =>
    route.fulfill({
      contentType: "application/javascript",
      body: `export async function sceneIdeaFn({data}) {
      if (!data.input.includes("any other arrangement")) return {failure:"unavailable"};
      return new Promise(resolve => {window.completeReview = () => resolve({failure:"timeout"})});
    }
    export async function protectionIdeaFn() { throw Error("unexpected reader"); }`,
    }),
  );
  const { box, writes } = await setup(page, "garage-near");
  const dialog = page.getByRole("dialog");
  await box.fill("I ask the enforcer for a truce.");
  await box.press("Enter");
  await dialog
    .getByLabel("Revise your plan")
    .fill("Is there any other arrangement he would consider?");
  await dialog.getByRole("button", { name: "Review change" }).click();
  await page.waitForFunction(() => "completeReview" in window);
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await box.fill("I ask Kit privately whether the customer left a spare remote.");
  await box.press("Enter");
  await expect(dialog).toContainText("A private question for Kit Flores");
  await page.evaluate(async () => {
    (window as unknown as { completeReview: () => void }).completeReview();
    await new Promise(requestAnimationFrame);
  });
  await dialog
    .getByLabel("Revise your plan")
    .fill(
      "Ask Kit on a private line about the spare remote while everyone stays right where they are.",
    );
  await dialog.getByRole("button", { name: "Review change" }).click();
  await expect(dialog).toContainText("Keep · while everyone stays right where they are");
  await expect(dialog).not.toContainText("everyone in earshot");
  await expect(dialog).not.toContainText("timed out");
  await expect(dialog).toContainText("A private question for Kit Flores");
  expect(writes).toEqual([]);
});

test("a false page offers the actual public pickup preview and cannot place a call by assent", async ({
  page,
}) => {
  const { box, writes } = await setup(page, "garage");
  await box.fill(
    "Could I use the service PA to fake a page for the enforcer to come sign for a delivery at the vehicle bay?",
  );
  await box.press("Enter");
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("Shop bench");
  await expect(
    dialog.getByRole("button", { name: /Preview false pickup · Vehicle bay/ }),
  ).toBeVisible();
  const reply = dialog.getByLabel("Revise your plan");
  await reply.fill("Reception instead.");
  await reply.press("Enter");
  await expect(
    dialog.getByRole("button", { name: /Preview false pickup · Reception/ }),
  ).toBeVisible();
  await dialog.getByRole("button", { name: "Restore previous review" }).click();
  await reply.fill("Yes, that one.");
  await reply.press("Enter");
  await expect(dialog.getByRole("heading", { name: "Plant a false lead" })).toBeVisible();
  await expect(dialog.getByRole("button", { name: /^Vehicle bay$/ })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(
    dialog.getByRole("group", { name: "Broadcast method" }).locator('[aria-pressed="true"]'),
  ).toContainText("Acting");
  await expect(dialog.getByRole("button", { name: /Broadcast · 1 Action/ })).toBeDisabled();
  const back = dialog.getByRole("button", { name: "Back" });
  await dialog.getByRole("button", { name: /Basic Tech/ }).click();
  await dialog.getByRole("button", { name: /^Reception/ }).click();
  await back.click();
  await expect(dialog).toContainText("Broadcast method · Basic Tech");
  await dialog.getByRole("button", { name: /Preview false pickup · Reception/ }).click();
  await expect(dialog.getByRole("button", { name: /Basic Tech/ })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(dialog.getByRole("button", { name: /^Reception/ })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await back.click();
  await dialog.getByRole("button", { name: "Restore previous review" }).click();
  await expect(dialog).toContainText("Broadcast method · Acting");
  await expect(
    dialog.getByRole("button", { name: /Preview false pickup · Vehicle bay/ }),
  ).toBeVisible();
  await reply.fill("Reception instead.");
  await reply.press("Enter");
  await expect(
    dialog.getByRole("button", { name: /Preview false pickup · Reception/ }),
  ).toBeVisible();
  await dialog.getByRole("button", { name: "Restore previous review" }).click();
  await dialog.getByRole("button", { name: /Preview false pickup · Vehicle bay/ }).click();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(page).not.toHaveURL(/#confirmed/);
  expect(writes).toEqual([]);
});

test("a protection correction checks the outgoing name and a new sightline question retires the contest", async ({
  page,
}) => {
  const { box, writes } = await setup(page, "garage-near");
  await box.fill(
    "I mime being trapped under the bench so the enforcer notices me and leaves Kit alone.",
  );
  await box.press("Enter");
  const dialog = page.getByRole("dialog");
  const edit = async (text: string) => {
    await dialog.getByLabel("Your protective idea").fill(text);
    await dialog.getByRole("button", { name: "Review", exact: true }).click();
  };
  const selected = async (name: RegExp) =>
    expect(dialog.getByRole("button", { name })).toHaveAttribute("aria-pressed", "true");
  await selected(/Kit Flores/);
  await edit("Make that Val instead of Kit, please.");
  await selected(/Val Reed/);
  await selected(/^Street enforcer/);
  await selected(/^Make a scene/);
  await edit("Ren instead of Kit.");
  await expect(dialog).toContainText("Change unconfirmed");
  await selected(/Val Reed/);
  await expect(dialog.getByRole("button", { name: /Roll ·/ })).toBeDisabled();
  await dialog.getByRole("button", { name: "Restore previous review" }).click();
  await selected(/Val Reed/);
  await edit("Can I check who can see Val from here instead?");
  const lines = dialog.getByRole("region", { name: "Current sightlines" });
  await expect(lines).toContainText("Street enforcer → Val Reed");
  await expect(lines).toContainText("Night lookout → Val Reed");
  await expect(dialog.getByRole("button", { name: /Roll ·/ })).toHaveCount(0);
  expect(writes).toEqual([]);
});

test("the cover alternative keeps the named lookout and worker on the actual controls", async ({
  page,
}) => {
  const { box, writes } = await setup(page, "garage");
  await box.fill(
    "I want to make cover for Ren by pulling a canvas sheet across the gap so the lookout can’t see Ren.",
  );
  await box.press("Enter");
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: /Preview protective positions/ }).click();
  for (const name of ["Night lookout", "Ren Seo"])
    await expect(dialog.getByRole("button", { name })).toHaveAttribute("aria-pressed", "true");
  expect(writes).toEqual([]);
});

test("game build checks the server independently of the current client", async ({ page }) => {
  const { writes } = await setup(page);
  const build = page.getByText("Game build", { exact: true });
  await build.click();
  const client = page.getByText(/^Client · /);
  await expect(client).toHaveText(/^Client · [a-f0-9]{16}$/);
  await expect(page.getByRole("status").filter({ hasText: "Server ·" })).toHaveText(
    (await client.innerText()).replace("Client", "Server"),
  );
  await build.click();
  await page.route("**/api/game-revision", (route) =>
    route.fulfill({ json: { revision: "1111222233334444" } }),
  );
  await build.click();
  await expect(page.getByText("Server · 1111222233334444")).toBeVisible();
  await expect(client).not.toContainText("1111222233334444");
  expect(writes).toEqual([]);
});

test("a real question asked in character cannot become a stall after a correction", async ({
  page,
}) => {
  await page.route("**/src/features/gm/protectionIdea.server.ts*", (route) =>
    route.fulfill({
      contentType: "application/javascript",
      body: `export async function sceneIdeaFn({data}){
 return {aim:"stall",actor:"player",approach:"acting",scope:"individual",perspective:"unknown",
 method:null,purpose:data.input,limit:null,change:data.previous?"amend":"fresh",
 terms:{result:"information",topic:"identity",recipient:data.previous?null:"Ganger 1",performer:null,place:null,beneficiary:null,channel:data.previous?"unspecified":"private"}};
 } export async function protectionIdeaFn(){throw Error("unexpected reader")}`,
    }),
  );
  const { box, writes } = await setup(page, "office");
  await box.fill("As the relief clerk I privately ask Ganger 1 who sent the cleanup crew.");
  await page.getByRole("button", { name: "Review for free" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("AI assisted");
  await expect(dialog).toContainText("Listening · Ganger 1");
  await dialog
    .getByLabel("Revise your plan")
    .fill("Posing as the clerk, I ask whose name belongs in the employer box.");
  await dialog.getByRole("button", { name: "Review change" }).click();
  await expect(dialog.getByRole("button", { name: "Restore previous review" })).toBeVisible();
  await expect(dialog).toContainText("Listening · Ganger 1");
  await expect(dialog).toContainText("Channel · private");
  await expect(dialog).toContainText("No message sent");
  await expect(
    dialog.getByRole("button", { name: /diversion|Roll|appeal|pause|Confirm/i }),
  ).toHaveCount(0);
  await dialog.getByRole("button", { name: "Back to the board" }).click();
  expect(writes).toEqual([]);
});

test("a private correction removes the public relay and restore returns the original selection", async ({
  page,
}) => {
  await page.route("**/src/features/gm/protectionIdea.server.ts*", (route) =>
    route.fulfill({
      contentType: "application/javascript",
      body: `export async function sceneIdeaFn({data}){
 return {aim:"redirect",actor:"player",approach:null,scope:"individual",perspective:"unknown",
 method:null,purpose:data.input,limit:null,change:data.previous?"amend":"fresh",
 terms:{result:"destination",topic:null,recipient:data.previous?null:"the enforcer",performer:null,place:data.previous?null:"Reception",beneficiary:null,channel:"public"}};
 } export async function protectionIdeaFn(){throw Error("unexpected reader")}`,
    }),
  );
  const { box, writes } = await setup(page, "garage");
  const dialog = page.getByRole("dialog");
  await box.fill("I splice a fake pickup recording into the PA for the enforcer at Reception.");
  await page.getByRole("button", { name: "Review for free" }).click();
  const preview = dialog.getByRole("button", { name: /Preview false pickup · Reception/ });
  await expect(preview).toBeVisible();
  await dialog.getByLabel("Revise your plan").fill("Keep it private.");
  await dialog.getByRole("button", { name: "Review change" }).click();
  await expect(dialog).toContainText("Channel · private");
  await expect(preview).toHaveCount(0);
  await expect(dialog.getByRole("button", { name: /Broadcast|Roll/ })).toHaveCount(0);
  await dialog.getByRole("button", { name: "Restore previous review" }).click();
  await preview.click();
  await expect(dialog.getByRole("button", { name: "Reception", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(
    dialog.getByRole("group", { name: "Broadcast method" }).locator('[aria-pressed="true"]'),
  ).toContainText("Basic Tech");
  await expect(dialog.getByRole("button", { name: /Broadcast ·/ })).toBeDisabled();
  expect(writes).toEqual([]);
});
for (const site of ["garage", "office"]) {
  test(
    site + " drops a cancelled initial answer before and after another submission",
    async ({ page }) => {
      await page.route("**/src/features/gm/protectionIdea.server.ts*", (route) =>
        route.fulfill({
          contentType: "application/javascript",
          body: `export async function sceneIdeaFn({data}) {
        if(!data.input.includes("shipment")) return {failure:"unavailable"};
        await new Promise(resolve=>{ window.release = resolve; });
        window.returned=(window.returned||0)+1;
        return {failure:"timeout"};
      }
      export async function protectionIdeaFn(){throw Error("unexpected reader")}`,
        }),
      );
      const { box, writes } = await setup(page, site + "-panel");
      for (const submit of [false, true]) {
        await box.fill("Could I ask privately who was expecting the shipment before we got here?");
        await box.press("Enter");
        await page.waitForFunction(() => "release" in window);
        if (submit) await page.keyboard.press("Escape");
        else await page.getByRole("button", { name: "Close", exact: true }).click();
        await page.getByRole("button", { name: "Reopen composer" }).click();
        const next = "Check my line of sight from here.";
        await box.fill(next);
        if (submit) {
          await box.press("Enter");
          await expect(page.getByRole("heading", { name: "Scout from here" })).toBeVisible();
        }
        await page.evaluate(async () => {
          const w = window as unknown as { release?: () => void };
          w.release!();
          delete w.release;
          await new Promise(requestAnimationFrame);
          await new Promise(requestAnimationFrame);
        });
        expect(
          await page.evaluate(() => (window as unknown as { returned: number }).returned),
        ).toBe(submit ? 2 : 1);
        if (submit)
          await expect(page.getByRole("heading", { name: "Scout from here" })).toBeVisible();
        else await expect(box).toHaveValue(next);
        await expect(page.getByText(/expecting the shipment/)).toHaveCount(0);
      }
      expect(writes).toEqual([]);
    },
  );
}
test("a silent read and a conditional offer each require an explicit action", async ({ page }) => {
  await page.route("**/src/features/gm/protectionIdea.server.ts*", (route) =>
    route.fulfill({
      contentType: "application/javascript",
      body: `export async function sceneIdeaFn({data}) {
    const read=data.input.includes("study");
    return {aim:read?"leadership":"payment",purpose:data.input,method:null,actor:"player",approach:null,limit:read?"without a word":null,
    scope:read?"group":"individual",perspective:"unknown",change:"fresh",
    terms:{result:read?"observation":"bargain",topic:read?"leadership":null,
    recipient:read?null:"enforcer",performer:null,channel:"unspecified",place:null,beneficiary:null}};
   }
   export async function protectionIdeaFn(){throw Error("unexpected reader")}`,
    }),
  );
  const { box, writes } = await setup(page, "garage-near");
  const dialog = page.getByRole("dialog");
  await box.fill("I study both intruders to work out who is in charge without a word.");
  await box.press("Enter");
  await expect(dialog).toContainText("AI assisted");
  await expect(dialog).toContainText("without a word");
  await dialog.getByRole("button", { name: /Preview Study their composure/ }).click();
  await expect(dialog).toContainText("No one is contacted");
  const roll = dialog.getByRole("button", { name: "Study their composure · 1 Action" });
  await expect(roll).toBeEnabled();
  await dialog.getByLabel("Revise your plan").fill("Wait");
  await expect(roll).toBeDisabled();
  await page.keyboard.press("Escape");
  await box.fill("I offer the enforcer a cut to let the mechanics through unharmed.");
  await box.press("Enter");
  await expect(dialog).toContainText("No money or property");
  await dialog.getByLabel("Revise your plan").fill("Yes, that one.");
  await dialog.getByRole("button", { name: "Review change" }).click();
  await expect(dialog).toContainText("no closer");
  await expect(dialog.getByRole("button", { name: "Offer a step back · 1 Action" })).toBeEnabled();
  await dialog.getByLabel("Revise your plan").fill("Night lookout instead.");
  await dialog.getByRole("button", { name: "Review change" }).click();
  await expect(dialog.locator(".field-ruling")).toContainText("Night lookout");
  await dialog.getByRole("button", { name: "Restore previous review" }).click();
  await expect(dialog.locator(".field-ruling")).toContainText("Street enforcer");
  await page.keyboard.press("Escape");
  expect(writes).toEqual([]);
});

test("lifting privacy reopens the same bargain and Restore reinstates the restriction", async ({
  page,
}) => {
  await page.route("**/src/features/gm/protectionIdea.server.ts*", (route) =>
    route.fulfill({
      contentType: "application/javascript",
      body: `export async function sceneIdeaFn({data}) {
        const add=data.input.includes("in private");
        const lift=data.input.includes("overheard");
        return {aim:"terms",actor:"player",scope:"individual",approach:"persuasion",
          perspective:"unknown",purpose:data.input,method:null,limit:add?"in private":null,
          terms:{result:"bargain",topic:null,channel:add?"private":"unspecified",
            performer:null,recipient:"Night lookout",beneficiary:null,place:null},
          conditions:add||lift?[{rule:"private",operation:add?"add":"lift",
            quote:add?"in private":"don't mind being overheard after all"}]:[],
          change:add||lift?"amend":"fresh"};
      }
      export async function protectionIdeaFn(){throw Error("unexpected reader")}`,
    }),
  );
  const { box, writes } = await setup(page, "garage-routes");
  const dialog = page.getByRole("dialog");
  const preview = dialog.getByRole("button", { name: /Preview Offer a step back/ });
  const revise = async (words: string) => {
    await dialog.getByLabel("Revise your plan").fill(words);
    await dialog.getByRole("button", { name: "Review change" }).click();
  };
  await box.fill("I'd stay well clear of the lookout in return for a step back from her.");
  await box.press("Enter");
  await expect(preview).toBeEnabled();
  await revise("I have to make this offer in private.");
  await expect(dialog).toContainText("Keep · in private");
  await expect(preview).toHaveCount(0);
  await revise("I don't mind being overheard after all. I offer the same exchange of space.");
  await expect(preview).toBeEnabled();
  await expect(dialog.locator(".field-ruling")).toContainText("Night lookout");
  await preview.click();
  const step = dialog.getByRole("button", { name: /Preview Move .*Still out of reach/ });
  await expect(step).toBeEnabled();
  await expect(dialog).toContainText("Check again next turn");
  await expect(dialog.getByRole("button", { name: "Offer a step back · 1 Action" })).toHaveCount(0);
  await dialog.getByRole("button", { name: "Restore previous review" }).click();
  await expect(dialog).toContainText("Keep · in private");
  await expect(preview).toHaveCount(0);
  await expect(step).toHaveCount(0);
  await page.keyboard.press("Escape");
  expect(writes).toEqual([]);
});

test("Office movement returns to the original study", async ({ page }) => {
  await page.route("**/src/features/gm/protectionIdea.server.ts*", (route) =>
    route.fulfill({
      contentType: "application/javascript",
      body: `export async function sceneIdeaFn({data}){return {aim:"leadership",purpose:data.input,method:null,actor:"player",approach:null,limit:null,
 scope:"individual",perspective:"unknown",change:"fresh",conditions:[],
 terms:{result:"observation",topic:"leadership",recipient:"Ganger 2",performer:null,channel:"unspecified",place:null,beneficiary:null}}}
 export async function protectionIdeaFn(){throw Error("unexpected reader")}`,
    }),
  );
  const { box, writes } = await setup(page, "office-routes");
  await box.fill("I silently study Ganger 2 to read their composure.");
  await box.press("Enter");
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: /Preview Study their composure/i }).click();
  await dialog.getByRole("button", { name: /Preview Move/ }).click();
  await page.getByRole("button", { name: /Resume · Study their composure/ }).click();
  await expect(dialog).toContainText("Ganger 2");
  await expect(dialog.getByRole("button", { name: /Preview Move/ })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: /Resume/ })).toHaveCount(0);
  expect(writes).toEqual([]);
});

test("verbal assent cannot silently accept loss of payment and Restore requires a new choice", async ({
  page,
}) => {
  await page.route("**/src/features/gm/protectionIdea.server.ts*", (route) =>
    route.fulfill({
      contentType: "application/javascript",
      body: `export async function sceneIdeaFn({data}){
 const must=!!data.previous;
 return {aim:"payment",actor:"player",scope:"individual",approach:null,purpose:must?data.input:"gain space",method:null,limit:null,perspective:"unknown",
 change:must?"amend":"fresh",terms:{result:"bargain",recipient:must?null:"enforcer",performer:null,beneficiary:null,channel:"unspecified",topic:null,place:null},
 conditions:must?[{rule:"payment",operation:"add",quote:data.input}]:[{rule:"incentive",operation:"add",quote:"25 eb"}]}}
 export async function protectionIdeaFn(){throw Error("unexpected reader")}`,
    }),
  );
  const { box, writes } = await setup(page, "garage-near");
  await box.fill("I offer the enforcer 25 eb to gain space.");
  await box.press("Enter");
  const dialog = page.getByRole("dialog");
  const preview = dialog.getByRole("button", { name: "Preview without payment" });
  const reply = dialog.getByLabel("Revise your plan");
  const open = dialog.getByRole("button", { name: /Preview Offer a step back/i });
  await expect(preview).toBeVisible();
  await reply.fill("Yes, that one.");
  await reply.press("Enter");
  await expect(open).toHaveCount(0);
  await preview.click();
  await open.click();
  await expect(dialog.getByRole("button", { name: /Offer a step back · 1 Action/ })).toBeEnabled();
  await reply.fill("Payment is mandatory");
  await reply.press("Enter");
  await expect(dialog).toContainText("can’t bind anyone");
  await expect(preview).toHaveCount(0);
  await expect(open).toHaveCount(0);
  await dialog.getByRole("button", { name: "Restore previous review" }).click();
  await expect(preview).toBeVisible();
  await expect(dialog.getByRole("button", { name: /Offer a step back · 1 Action/ })).toHaveCount(0);
  expect(writes).toEqual([]);
});

test("forecasting one exit and approaching a specific opponent are separate free reviews", async ({
  page,
}) => {
  await page.route("**/src/features/gm/protectionIdea.server.ts*", (route) =>
    route.fulfill({
      contentType: "application/javascript",
      body: `export async function sceneIdeaFn({data}){
     const asking=data.input.includes("exposed");
     if(data.input.includes("hold position"))return {
       aim:"stall",purpose:data.input,method:null,limit:"hold position",actor:"player",approach:"persuasion",
       scope:"individual",perspective:"unknown",change:"fresh",conditions:[],
       terms:{result:"delay",topic:null,channel:"unspecified",performer:null,recipient:"enforcer",beneficiary:"crew",place:null}
     };
     return {aim:asking?"question":"stall",purpose:data.input,method:null,limit:null,actor:"player",approach:asking?null:"acting",
       scope:asking?"unknown":"individual",perspective:"unknown",change:"fresh",conditions:[],
       terms:{result:asking?"information":"attention",topic:asking?"firstStop":null,channel:"unspecified",
       performer:null,recipient:asking?null:"enforcer",beneficiary:asking?null:"mechanics",place:null}};
   }
   export async function protectionIdeaFn(){throw Error("unexpected reader")}`,
    }),
  );
  const { box, writes } = await setup(page, "garage-routes");
  const dialog = page.getByRole("dialog");
  await box.fill("Which members of the crew would be exposed after one Move toward the exit?");
  await box.press("Enter");
  await expect(dialog).toContainText("Which exit should I check?");
  await dialog.getByLabel("Revise your plan").fill("Reception");
  await dialog.getByRole("button", { name: "Review change" }).click();
  await expect(dialog).toContainText("Via Reception");
  await expect(dialog).toContainText("No signal sent");
  for (const name of ["Kit Flores", "Ren Seo", "Val Reed"])
    await expect(dialog).toContainText(name);
  await expect(dialog.getByRole("button", { name: /Preview Move|Signal crew/ })).toHaveCount(0);
  await dialog.getByRole("button", { name: "Restore previous review" }).click();
  await expect(dialog).toContainText("Which exit should I check?");
  await page.keyboard.press("Escape");
  await box.fill("I play the angry customer to occupy the enforcer while the mechanics wait.");
  await box.press("Enter");
  await dialog.getByRole("button", { name: /Preview a diversion · Street enforcer/ }).click();
  await expect(dialog.getByRole("button", { name: "Acting · Perform" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(dialog.getByRole("button", { name: /Distract Street enforcer/ })).toHaveCount(0);
  await expect(dialog.getByRole("button", { name: /Preview Move/ })).toBeVisible();
  await expect(dialog).toContainText("The full route takes");
  await dialog.getByRole("button", { name: /Preview Move/ }).click();
  await page.getByRole("button", { name: "Resume distraction" }).click();
  await expect(dialog).toContainText("Street enforcer");
  await page.keyboard.press("Escape");
  await box.fill("Ask the enforcer to hold position for a moment for the crew.");
  await box.press("Enter");
  await dialog.getByRole("button", { name: /Preview a negotiated pause/ }).click();
  await expect(dialog).toContainText("Street enforcer holds position");
  await dialog.getByRole("button", { name: "Night lookout", exact: true }).click();
  await expect(dialog).toContainText("Night lookout holds position");
  await expect(dialog).toContainText("Selected · Persuasion · Pause");
  await expect(dialog.getByRole("button", { name: "Acting · Perform" })).toHaveCount(0);
  await expect(dialog.getByRole("button", { name: /Preview Move/ })).toBeVisible();
  expect(writes).toEqual([]);
});

test("a short Office question about paper gets a bounded answer and no action", async ({
  page,
}) => {
  await page.route("**/src/features/gm/protectionIdea.server.ts*", (route) =>
    route.fulfill({
      contentType: "application/javascript",
      body: `export async function sceneIdeaFn({data}){
      return {aim:"question",purpose:data.input,method:null,limit:null,actor:"player",approach:null,
        scope:"unknown",perspective:"unknown",change:"fresh",conditions:[],
        terms:{result:"information",topic:"document",channel:"unspecified",
        performer:null,recipient:null,beneficiary:null,place:null}};
    }
    export async function protectionIdeaFn(){throw Error("unexpected reader")}`,
    }),
  );
  const { box, writes } = await setup(page, "office");
  await box.fill("Is the order on paper?");
  await box.press("Enter");
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("paper original at the desk");
  await expect(dialog).toContainText("read the text from here");
  await expect(dialog.getByRole("button", { name: /Preview|Roll|Take the/ })).toHaveCount(0);
  expect(writes).toEqual([]);
});

test("a typed retarget keeps the requested pause and refuses an incompatible challenge", async ({
  page,
}) => {
  await page.route("**/src/features/gm/protectionIdea.server.ts*", (route) =>
    route.fulfill({
      contentType: "application/javascript",
      body: `export async function sceneIdeaFn({data}){
    const edit=!!data.previous;
    return {
      aim:"stall", actor:"player", approach:"persuasion", scope:"individual",perspective:"unknown",limit:null,
      purpose:edit?"The crew still needs time":"so the crew has time",
      method:edit?"Make that the night lookout":"wait right where he is",
      change:edit?"amend":"fresh",conditions:[],
      terms:{result:"delay",topic:null,channel:"unspecified",performer:null,
         recipient:edit?"night lookout":"street enforcer",beneficiary:"crew",place:null}
    }}
    export async function protectionIdeaFn(){throw Error("unexpected reader")}`,
    }),
  );
  const { box, writes } = await setup(page, "garage-routes");
  const dialog = page.getByRole("dialog");
  await box.fill("I ask the street enforcer to wait right where he is so the crew has time.");
  await box.press("Enter");
  await expect(
    dialog.getByRole("button", { name: /Preview a negotiated pause · Street enforcer/ }),
  ).toBeVisible();
  await dialog
    .getByLabel("Revise your plan")
    .fill("Make that the night lookout. The crew still needs time.");
  await dialog.getByRole("button", { name: "Review change" }).click();
  await dialog.getByRole("button", { name: /Preview a negotiated pause · Night lookout/ }).click();
  await expect(dialog).toContainText("Night lookout holds position");
  await expect(dialog.getByRole("button", { name: "Persuasion · Challenge" })).toHaveCount(0);
  await dialog.getByRole("button", { name: /Neither fits/ }).click();
  await expect(dialog.getByLabel("Revise your plan")).toBeFocused();
  await expect(dialog).toContainText("Night lookout");
  await dialog.getByLabel("Revise your plan").fill("yes");
  await dialog.getByRole("button", { name: "Review change" }).click();
  await expect(
    dialog.getByRole("button", { name: /Preview Move|Distract|Negotiate with/ }),
  ).toHaveCount(0);
  await dialog.getByRole("button", { name: "Restore previous review" }).click();
  await expect(
    dialog.getByRole("button", { name: /Preview a negotiated pause · Night lookout/ }),
  ).toBeVisible();
  expect(writes).toEqual([]);
});

test("a single unnamed guard stays open, then a movement limit binds only the chosen listener", async ({
  page,
}) => {
  await page.route("**/src/features/gm/protectionIdea.server.ts*", (route) =>
    route.fulfill({
      contentType: "application/javascript",
      body: `export async function sceneIdeaFn({data}){
      const amend=!!data.previous;
      return {aim:"stall",actor:"player",scope:"individual",approach:"persuasion",
       perspective:"unknown",purpose:data.input,method:null,limit:null,change:amend?"amend":"fresh",
       motion:{effect:"hold",quote:amend?"do not let him get closer":"stay put"},
       conditions:[],terms:{result:"delay",topic:null,channel:"unspecified",performer:null,
       recipient:amend?"Ganger 2":"a single guard",beneficiary:amend?null:"Luz",place:null}};
    }
    export async function protectionIdeaFn(){ throw Error("unexpected protection call") }`,
    }),
  );
  const { box, writes } = await setup(page, "office");
  const dialog = page.getByRole("dialog");
  await box.fill("Ask a single guard to stay put for Luz.");
  await box.press("Enter");
  await expect(dialog).toContainText("Who should hear you?");
  for (const name of ["Ganger 1", "Ganger 2"])
    await expect(dialog.getByRole("button", { name, exact: true })).toBeVisible();
  await dialog.getByLabel("Revise your plan").fill("Ganger 2, do not let him get closer.");
  await dialog.getByRole("button", { name: "Review change" }).click();
  await dialog.getByRole("button", { name: /Preview a negotiated pause · Ganger 2/ }).click();
  await expect(dialog).toContainText("Ganger 2 holds position");
  await dialog.getByRole("button", { name: /Restore previous/ }).click();
  await expect(dialog).toContainText("Preview a result on a win");
  await dialog.getByRole("button", { name: /Restore previous/ }).click();
  await expect(dialog).toContainText("Who should hear you?");
  await page.keyboard.press("Escape");
  expect(writes).toEqual([]);
});

for (const [guard, site, idea] of [
  ["Ganger 1", "office-routes", "I distract Ganger 1 for Luz."],
  ["Ganger 1", "office-near", "I distract Ganger 1 for Luz."],
  ["Ganger 2", "office-near", "I stall Ganger 2 for Luz."],
] as const)
  test(
    site +
      " " +
      guard +
      " a named distraction opens a discussion and carries both people into a correction",
    async ({ page }) => {
      await page.route("**/src/features/gm/protectionIdea.server.ts*", (route) =>
        route.fulfill({
          contentType: "application/javascript",
          body: `export async function sceneIdeaFn({data}){
      if(!data.previous)throw Error("missing prior");
      return {aim:"stall",actor:"player",scope:"individual",approach:"persuasion",
        perspective:"unknown",purpose:data.input,method:null,limit:null,change:"amend",
        motion:{effect:"hold",quote:"stay on his square"},conditions:[],
        terms:{result:"delay",topic:null,channel:"unspecified",performer:null,
        recipient:null,beneficiary:null,place:null}};
    }
    export async function protectionIdeaFn(){throw Error("unexpected reader")}`,
        }),
      );
      const { box, writes } = await setup(page, site);
      const dialog = page.getByRole("dialog");
      await box.fill(idea);
      await box.press("Enter");
      await expect(dialog).toContainText(guard + " busy for Luz");
      await dialog
        .getByLabel("Answer the GM")
        .fill("I need him to stay on his square for one turn.");
      await dialog.getByRole("button", { name: "Review reply" }).click();
      await expect(dialog).toContainText("Luz");
      await dialog
        .getByRole("button", { name: new RegExp("Preview a negotiated pause · " + guard) })
        .click();
      const result = dialog.getByRole("region", { name: "One opponent" });
      await expect(result).toContainText(
        guard + " holds position for their next activation. They can still block the way.",
      );
      await expect(result).toContainText("1 Action");
      await expect(dialog).toContainText("Luz");
      if (site === "office-routes") {
        await expect(result.getByRole("button", { name: /Preview Move/ })).toBeEnabled();
        await expect(result.getByRole("button", { name: /Negotiate with/ })).toHaveCount(0);
      } else if (guard === "Ganger 2") {
        await expect(result).toContainText("They need a clear view of you.");
        await expect(result.getByRole("button", { name: /Negotiate with/ })).toHaveCount(0);
      } else {
        await expect(
          result.getByRole("button", { name: "Negotiate with " + guard + " · 1 Action" }),
        ).toBeEnabled();
      }
      await dialog.getByRole("button", { name: /Restore previous/ }).click();
      await dialog.getByRole("button", { name: /Restore previous/ }).click();
      await expect(dialog.getByLabel("Answer the GM")).toBeVisible();
      await expect(dialog).toContainText(guard + " busy for Luz");
      expect(writes).toEqual([]);
    },
  );

test("Office listener edits and Restore leave both distraction methods unselected", async ({
  page,
}) => {
  const { box, writes } = await setup(page, "office-near");
  const dialog = page.getByRole("dialog");
  const previews = dialog.getByRole("group", { name: "Alternative previews" });
  const check = async (guard: string) => {
    await expect(dialog).toContainText(guard + " busy for Luz");
    await expect(previews.getByRole("button")).toHaveCount(2);
    for (const label of ["Keep them talking", "Stage a call"])
      await expect(
        previews.getByRole("button", { name: new RegExp(label + " · " + guard) }),
      ).toBeEnabled();
    await expect(dialog.getByRole("button", { name: "Roll · 1 Action" })).toBeDisabled();
  };
  await box.fill("I distract Ganger 1 for Luz.");
  await box.press("Enter");
  await check("Ganger 1");
  const reply = dialog.getByLabel("Answer the GM");
  const buttons = previews.getByRole("button");
  const locked = async () => {
    await expect(buttons).toHaveCount(2);
    await expect(buttons.first()).toBeDisabled();
    await expect(buttons.last()).toBeDisabled();
    await expect(dialog.getByRole("button", { name: "Roll · 1 Action" })).toBeDisabled();
    await expect(dialog.getByRole("button", { name: "Review reply" })).toBeEnabled();
    await expect(reply).toHaveValue("Ganger 2");
  };
  await reply.fill("Ganger 2");
  await locked();
  await buttons.first().focus();
  await expect(buttons.first()).not.toBeFocused();
  const viewport = page.viewportSize()!;
  await page.setViewportSize({ width: viewport.height, height: viewport.width });
  await locked();
  await page.setViewportSize(viewport);
  await reply.fill("");
  await check("Ganger 1");
  await reply.fill("Ganger 2");
  await locked();
  await reply.press("Enter");
  await check("Ganger 2");
  await dialog.getByRole("button", { name: "Restore previous review" }).click();
  await check("Ganger 1");
  await dialog.getByLabel("Answer the GM").fill("Keep them talking.");
  await dialog.getByRole("button", { name: "Review reply" }).click();
  const pitch = dialog.getByRole("region", { name: "Pitch preview" });
  await expect(pitch).toContainText("Ganger 1");
  await expect(pitch).toContainText("to give Luz Varela time");
  await dialog.getByRole("button", { name: "Back", exact: true }).click();
  await expect(dialog).toHaveCount(0);
  expect(writes).toEqual([]);
});

test("Office protection keeps positioning, escape warnings and an explicit challenge", async ({
  page,
}) => {
  const { box, writes } = await setup(page, "office-near");
  const dialog = page.getByRole("dialog");
  for (const [input, warning] of [
    ["I shield Luz and distract Ganger 1.", "Preview a position first."],
    [
      "I distract Ganger 1 while Luz walks to the staff exit.",
      "without issuing a route order or promising a clear exit",
    ],
    ["I challenge Ganger 1 to protect Luz.", null],
  ] as const) {
    await box.fill(input);
    await box.press("Enter");
    await expect(dialog.getByLabel("Your protective idea")).toHaveValue(input);
    for (const name of [/^Luz/, /^Ganger 1/])
      await expect(dialog.getByRole("button", { name })).toHaveAttribute("aria-pressed", "true");
    if (warning) {
      await expect(dialog).toContainText(warning);
      await expect(dialog.getByRole("button", { name: "Choose your play" })).toBeDisabled();
    } else {
      await expect(dialog.getByRole("button", { name: /^Challenge/ })).toHaveAttribute(
        "aria-pressed",
        "true",
      );
      await expect(dialog.getByRole("button", { name: /Roll · .*Ganger 1/ })).toBeEnabled();
    }
    await dialog.getByRole("button", { name: "Cancel" }).click();
    await expect(dialog).toHaveCount(0);
  }
  expect(writes).toEqual([]);
});

test("Office protection preserves the intended exit across corrections without giving orders", async ({
  page,
}) => {
  const { box, writes } = await setup(page, "office-near");
  const dialog = page.getByRole("dialog");
  const edit = dialog.getByLabel("Your protective idea");
  const warning = dialog.getByText(/without issuing a route order/);
  await box.fill("I distract Ganger 1 while Luz walks to the staff exit.");
  await box.press("Enter");
  await expect(warning).toContainText("Staff entrance");
  await edit.fill("Ganger 2");
  for (const name of [/^Challenge/, /^Make a scene/, /^Ganger 1/, /^Ganger 2/, /^Luz/])
    await expect(dialog.getByRole("button", { name })).toBeDisabled();
  await edit.press("Enter");
  await expect(dialog.getByRole("button", { name: /^Ganger 2/ })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(warning).toContainText("Staff entrance");
  await edit.fill("Reception instead.");
  await dialog.getByRole("button", { name: "Review", exact: true }).click();
  await expect(warning).toContainText("Reception");
  await expect(warning).not.toContainText("Staff entrance");
  await dialog.getByRole("button", { name: "Restore previous review" }).click();
  await expect(warning).toContainText("Staff entrance");
  await expect(dialog.getByRole("button", { name: "Choose your play" })).toBeDisabled();
  await dialog.getByRole("button", { name: "Cancel" }).click();
  expect(writes).toEqual([]);
});

test("Office cancellation isolates a delayed reply from the next discussion", async ({ page }) => {
  await page.route("**/src/features/gm/protectionIdea.server.ts*", (route) =>
    route.fulfill({
      contentType: "application/javascript",
      body: `export async function sceneIdeaFn() {
      await new Promise(resolve => { window.releaseOfficeReply = resolve });
      window.officeReplyReturned = true;
      return {failure:"timeout"};
    }
    export async function protectionIdeaFn() { throw Error("unexpected reader"); }`,
    }),
  );
  const { box, writes } = await setup(page, "office-near");
  const dialog = page.getByRole("dialog");
  const reply = dialog.getByLabel("Answer the GM");
  await box.fill("I distract Ganger 1 for Luz.");
  await box.press("Enter");
  await reply.fill("I need him to stay on his square for one turn.");
  await reply.press("Enter");
  await page.waitForFunction(() => "releaseOfficeReply" in window);
  await expect(reply).toBeDisabled();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await box.fill("I stall Ganger 2 for Luz.");
  await box.press("Enter");
  await reply.fill("Unsubmitted wording");
  await page.evaluate(() =>
    (window as unknown as { releaseOfficeReply: () => void }).releaseOfficeReply(),
  );
  await page.waitForFunction(() => "officeReplyReturned" in window);
  await page.evaluate(() => new Promise(requestAnimationFrame));
  await expect(reply).toHaveValue("Unsubmitted wording");
  await expect(dialog).toContainText("Ganger 2 busy for Luz");
  await expect(dialog).not.toContainText("timed out");
  await page.keyboard.press("Escape");
  expect(writes).toEqual([]);
});
