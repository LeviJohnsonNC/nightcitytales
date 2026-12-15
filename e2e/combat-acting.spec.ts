import { test, expect } from "@playwright/test";

test.use({
  launchOptions: { args: ["--enable-unsafe-swiftshader", "--disable-accelerated-2d-canvas"] },
});

test("guard response, recovery and skip stay local to playback", async ({ page }, info) => {
  test.setTimeout(125000);
  const phone = info.project.name === "phone";
  await page.setViewportSize(phone ? { width: 390, height: 844 } : { width: 1382, height: 721 });
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.route("**/src/features/dev/SceneReview.tsx*", (route) =>
    route.fulfill({
      contentType: "application/javascript",
      body: 'export {SceneReview} from "/e2e/fixtures/combatActing.tsx";',
    }),
  );
  // Software WebGL screenshots may take longer than the entire response.
  // Drive the real queue one beat at a time, regardless of GPU speed.
  await page.goto("/scene-review?dispatch", { waitUntil: "domcontentloaded" });
  await expect(page.locator(".combat-scenic")).toBeVisible({ timeout: 90000 });
  const board = page.locator("svg.combat-arena");
  const epoch = Date.now();
  await page.clock.install({ time: epoch });
  await page.clock.pauseAt(epoch + 3000);
  const before = await board.getAttribute("viewBox");
  const start = page.getByRole("button", { name: "Show response" });
  const skip = page.getByRole("button", { name: "Skip playback" });
  const shot = page.locator(".reaction-strip");
  await page.screenshot({ path: info.outputPath("cast.png") });
  await start.click();
  await expect(shot).toContainText("The folder!");
  await page.clock.fastForward(270);
  await page.clock.runFor(55);
  await expect(page.locator(".combat-speaker")).toHaveCount(1);
  await expect(page.locator('[data-response-route="divert"]')).toHaveCount(1);
  await expect(board).not.toHaveAttribute("viewBox", before!);
  await expect(shot).toBeInViewport({ ratio: 1 });
  await expect(skip).toBeInViewport();
  await page.screenshot({ path: info.outputPath("diversion.png") });
  await page.clock.fastForward(2600);
  await expect(shot).toContainText("Breaking away");
  await page.clock.fastForward(1100);
  await page.clock.runFor(70);
  await expect(shot).toContainText("recovered it inside");
  await expect(page.getByRole("region", { name: "Evidence objective" })).toHaveText(
    "File recoveredInside the office",
  );
  await expect(shot.locator(".combat-portrait")).toHaveCount(2);
  await page.screenshot({ path: info.outputPath("recovery.png") });
  await page.clock.fastForward(2100);
  await expect(start).toBeEnabled();
  await expect(board).toHaveAttribute("viewBox", before!);
  await page.getByRole("button", { name: "Diagram view" }).click();
  await expect(page.getByRole("button", { name: "Scenic view" })).toBeVisible();
  const diagram = await board.getAttribute("viewBox");
  await start.click();
  await expect(page.locator('[data-gesture="divert"]')).toBeVisible();
  await skip.click();
  await expect(shot).toHaveCount(0);
  await expect(board).toHaveAttribute("viewBox", diagram!);
  await page.clock.resume();
  await page.reload();
  await expect(start).toBeEnabled();
  await expect(shot).toHaveCount(0);
  expect(errors).toEqual([]);
});

async function officeFixture(page: import("@playwright/test").Page, hash = "") {
  await page.route("**/src/features/dev/SceneReview.tsx*", (route) =>
    route.fulfill({
      contentType: "application/javascript",
      body: 'export {SceneReview} from "/e2e/fixtures/combatActing.tsx";',
    }),
  );
  await page.goto("/scene-review?dispatch" + hash, { waitUntil: "domcontentloaded" });
  if (hash === "#preview")
    await page.getByRole("button", { name: "Open office preview" }).click({ timeout: 30000 });
}
test("an ambiguous pass stays free while refining and rotating", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await officeFixture(page, "#preview");
  const dialog = page.getByRole("dialog");
  const roll = dialog.getByRole("button", { name: "Roll · 1 Action" });
  await expect(roll).toBeDisabled({ timeout: 30000 });
  const choices = dialog.getByRole("group", { name: "Alternative previews" });
  await expect(choices.getByRole("button")).toHaveCount(2);
  await choices.getByRole("button", { name: /Staff entrance/ }).click();
  await expect(dialog.getByRole("button", { name: "Staff entrance", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await dialog.getByRole("button", { name: "Refine idea" }).click();
  const input = dialog.getByRole("textbox");
  await expect(input).toHaveValue(/Reception or staff/);
  await input.fill("I whistle as loud as I can.");
  await dialog.getByRole("button", { name: "Preview changes" }).click();
  await expect(roll).toBeEnabled();
  await page.setViewportSize({ width: 844, height: 390 });
  const luck = dialog.getByRole("button", { name: /one more Luck/ });
  await luck.click();
  await expect(dialog).toContainText("4 of 5 left");
  for (const element of [
    luck,
    roll,
    dialog.locator("blockquote"),
    dialog.getByRole("button", { name: "Refine idea" }),
  ])
    await expect(element).toBeInViewport({ ratio: 1 });
  await dialog.getByRole("button", { name: "Refine idea" }).click();
  await expect(input).toHaveValue("I whistle as loud as I can.");
  await input.fill("I meet both guards’ eyes and watch their reactions.");
  await dialog.getByRole("button", { name: "Preview changes" }).click();
  await expect(dialog).toContainText("5 of 5 left");
  expect(errors).toEqual([]);
});
test("Instant keeps no scheduled beats after a saved exchange", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("nightcity.combat.pace", "Instant"));
  await officeFixture(page);
  const show = page.getByRole("button", { name: "Show response" });
  await expect(show).toBeEnabled({ timeout: 30000 });
  await show.click();
  await expect
    .poll(() => page.evaluate(() => performance.getEntriesByName("nct-combat-ready").length))
    .toBe(1);
  await expect(page.locator(".reaction-strip,.combat-playback-report")).toHaveCount(0);
  const duration = await page.evaluate(
    () => performance.getEntriesByName("nct-combat-save-to-ready")[0]!.duration,
  );
  const presentation = await page.evaluate(
    () => performance.getEntriesByName("nct-combat-presentation")[0]?.duration,
  );
  expect(presentation).toBeDefined();
  expect(presentation).toBeLessThanOrEqual(duration);
  console.log("Instant fixture save-to-ready ms", duration, "presentation", presentation);
  expect(duration).toBeLessThan(300);
});

test("refining a decoy keeps the actor, the exit and the decision to spend", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await officeFixture(page, "#preview");
  const dialog = page.getByRole("dialog");
  const roll = dialog.getByRole("button", { name: "Roll · 1 Action" });
  const refine = async (text: string) => {
    await dialog.getByRole("button", { name: "Refine idea" }).click();
    await dialog.getByRole("textbox").fill(text);
    await dialog.getByRole("button", { name: "Preview changes" }).click();
    await expect(dialog.locator("blockquote")).toContainText(text);
  };
  const exit = (name: string) => dialog.getByRole("button", { name, exact: true });
  await expect(roll).toBeDisabled({ timeout: 30000 });
  await refine(
    "I pretend to be a new hire and get the guards to walk me through the entire sign-out procedure.",
  );
  await expect(dialog).toContainText("Keep them talking");
  await expect(roll).toBeEnabled();
  await refine("I point urgently past the guards at Reception and mouth the word fire.");
  await expect(dialog).toContainText("You want their attention on Reception.");
  await expect(roll).toBeDisabled();
  const suggestions = dialog.getByRole("group", { name: "Alternative previews" });
  await expect(suggestions.getByRole("button", { name: /Staff entrance/ })).toHaveCount(0);
  await suggestions.getByRole("button", { name: "False page → Reception" }).click();
  await expect(exit("Reception")).toHaveAttribute("aria-pressed", "true");
  await expect(roll).toBeEnabled();
  await refine("I display a dummy envelope as if it is priceless by the staff door.");
  await expect(exit("Staff entrance")).toHaveAttribute("aria-pressed", "true");
  await expect(dialog).toContainText("Flash an empty folder and make for Staff entrance.");
  // Neither guard can see this desk. Understand the request, still enforce
  // visibility and wait for the player to choose a different way to do it.
  await expect(dialog).toContainText("No guard here can see the folder");
  await expect(roll).toBeDisabled();
  await dialog.getByRole("button", { name: "False page → Staff entrance" }).click();
  await expect(exit("Staff entrance")).toHaveAttribute("aria-pressed", "true");
  await expect(roll).toBeEnabled();
  await dialog.getByRole("button", { name: /one more Luck/ }).click();
  await expect(dialog).toContainText("4 of 5 left");
  await refine("I display a dummy envelope by the staff door if Luz agrees.");
  await expect(roll).toBeDisabled();
  await refine("I ask the dispatcher to keep security busy while I take the document.");
  await expect(roll).toBeDisabled();
  await expect(dialog).toContainText("can’t stall security for you");
  await refine("I bargain for free passage with a duplicate of the order.");
  await expect(roll).toBeDisabled();
  await expect(dialog).toContainText("The signed original has to leave in person");
  await refine("I convince everyone I already left by projecting a hologram of me outside.");
  await expect(roll).toBeDisabled();
  const choices = dialog.getByRole("group", { name: "Alternative previews" });
  await expect(choices.getByRole("button")).toHaveCount(2);
  await choices.getByRole("button", { name: /Empty folder.*Reception/ }).click();
  await expect(exit("Reception")).toHaveAttribute("aria-pressed", "true");
  await expect(roll).toBeDisabled();
  await dialog
    .getByRole("group", { name: "Try from here" })
    .getByRole("button", { name: "False page → Reception" })
    .click();
  await expect(exit("Reception")).toHaveAttribute("aria-pressed", "true");
  await expect(dialog).toContainText("5 of 5 left");
  await expect(roll).toBeEnabled();
  expect(errors).toEqual([]);
});

test("an improvised alarm can become a different preview by reply without spending", async ({
  page,
}, info) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const phone = info.project.name === "phone";
  await page.setViewportSize(phone ? { width: 390, height: 844 } : { width: 1382, height: 721 });
  await officeFixture(page, "#preview");
  const dialog = page.getByRole("dialog");
  const roll = dialog.getByRole("button", { name: "Roll · 1 Action" });
  const edit = async (text: string) => {
    await dialog.getByRole("button", { name: "Refine idea" }).click();
    await dialog.getByRole("textbox").fill(text);
    await dialog.getByRole("button", { name: "Preview changes" }).click();
    await expect(dialog.locator("blockquote")).toContainText(text);
  };
  await edit(
    "I slide a chair across Reception so I can hear it scrape if someone enters the hall.",
  );
  const answer = dialog.getByLabel("Answer the GM");
  await expect(roll).toBeDisabled();
  await expect(answer).toBeVisible();
  await expect(
    dialog.getByRole("group", { name: "Alternative previews" }).getByRole("button"),
  ).toHaveCount(2);
  await expect(dialog).toContainText("Staff");
  await page.screenshot({ path: info.outputPath("answer.png") });
  if (phone) await page.setViewportSize({ width: 844, height: 390 });
  await answer.fill("The chime on the service door");
  await dialog.getByRole("button", { name: "Review reply" }).click();
  await expect(dialog).toContainText("Basic Tech");
  await expect(dialog).toContainText("security door controls");
  await expect(roll).toBeDisabled();
  await edit("I quietly ask Luz to slip the original under the desk to me.");
  await expect(dialog).toContainText("Conceal/Reveal Object");
  await expect(dialog).toContainText("You carry the file");
  await expect(roll).toBeEnabled();
  await expect(roll).toBeInViewport({ ratio: 0.99 });
  await page.screenshot({ path: info.outputPath("pocket.png") });
  await edit("I fake a call on my Agent to hold the attention of both guards.");
  await expect(dialog).toContainText("Acting");
  await expect(dialog).toContainText("No real call");
  await expect(dialog.getByRole("combobox")).toHaveValue("");
  expect(errors).toEqual([]);
});

test("the player can change an alibi into a private lead and correct the exit for free", async ({
  page,
}, info) => {
  await page.setViewportSize(
    info.project.name === "phone" ? { width: 390, height: 844 } : { width: 1382, height: 721 },
  );
  await officeFixture(page, "#preview");
  const dialog = page.getByRole("dialog");
  const roll = dialog.getByRole("button", { name: "Roll · 1 Action" });
  await expect(roll).toBeDisabled({ timeout: 30000 });
  await dialog.getByRole("button", { name: "Refine idea" }).click();
  await dialog
    .getByLabel("Revise your idea")
    .fill("I take the blame and tell the crew Luz followed procedure.");
  await dialog.getByRole("button", { name: "Preview changes" }).click();
  await expect(dialog).toContainText("Give an alibi");
  await expect(roll).toBeEnabled();
  const answer = dialog.getByLabel("Answer the GM");
  const change = async (text: string) => {
    await answer.fill(text);
    await expect(roll).toBeDisabled();
    await dialog.getByRole("button", { name: "Review reply" }).click();
    await expect(dialog.locator("blockquote")).toContainText(text);
  };
  await change("Only Ganger 2");
  await expect(dialog.getByRole("combobox")).toHaveValue("Ganger 2");
  await expect(dialog).toContainText("Not addressed");
  await expect(roll).toBeEnabled();
  await page.screenshot({ path: info.outputPath("alibi.png") });
  await change("No, I tell him the buyer just left via Reception so he can chase them.");
  await expect(dialog).toContainText("False lead");
  await expect(dialog.getByRole("combobox")).toHaveValue("Ganger 2");
  await change("Staff entrance instead");
  await expect(dialog.getByRole("button", { name: "Staff entrance", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(dialog.getByRole("combobox")).toHaveValue("Ganger 2");
  await expect(roll).toBeEnabled();
  if (info.project.name === "phone") await page.setViewportSize({ width: 844, height: 390 });
  await expect(roll).toBeInViewport({ ratio: 1 });
  await page.screenshot({ path: info.outputPath("lead.png") });
  await change(
    "I give Luz an alibi with guard 2 then I have Luz carry the original out through Staff then I wave the empty folder toward Reception",
  );
  const sequence = dialog.getByRole("list", { name: "Your plan" });
  await expect(sequence.getByRole("listitem")).toHaveCount(3);
  await change("Guard 1 instead");
  await expect(sequence.getByRole("listitem").first()).toContainText("Ganger 1");
  await expect(sequence.getByRole("listitem").last()).toContainText("Reception");
  await dialog.getByRole("button", { name: "First step only" }).click();
  await change("Just Ganger 2");
  await expect(sequence).toHaveCount(0);
  await change("Cancel");
  await expect(roll).toBeDisabled();
  await expect(dialog).toContainText("Set aside");
});
test("an alternative names the speaker change and keeps the courier route separate", async ({
  page,
}, info) => {
  const phone = info.project.name === "phone";
  await page.setViewportSize(phone ? { width: 390, height: 844 } : { width: 1382, height: 721 });
  await officeFixture(page, "#preview");
  const dialog = page.getByRole("dialog");
  const roll = dialog.getByRole("button", { name: "Roll · 1 Action" });
  await expect(roll).toBeDisabled({ timeout: 30000 });
  const revise = async (text: string) => {
    await dialog.getByRole("button", { name: "Refine idea" }).click();
    await dialog.getByLabel("Revise your idea").fill(text);
    await dialog.getByRole("button", { name: "Preview changes" }).click();
    await expect(dialog.locator("blockquote")).toContainText(text);
  };
  await revise(
    "Luz just had to double back. I ask her to send the guards a routine pickup notice for Reception while she slips through Staff.",
  );
  await expect(roll).toBeDisabled();
  const proposal = dialog.getByRole("group", { name: "Alternative previews" });
  await expect(proposal.getByRole("button")).toHaveCount(1);
  const offer = proposal.getByRole("button", { name: /False page → Reception/ });
  await expect(offer).toBeVisible();
  await page.screenshot({ path: info.outputPath("notice.png"), scale: "css" });
  await offer.click();
  const pitch = dialog.getByRole("region", { name: "Pitch preview" });
  await expect(pitch).toContainText("Change of speaker");
  await expect(pitch).toContainText("Staff entrance is the intended escape route");
  await expect(roll).toBeEnabled();
  await revise("I ask Luz to page everyone to Staff while she slips out through Reception.");
  await expect(roll).toBeDisabled();
  await dialog.getByLabel("Answer the GM").fill("I'll make the page myself");
  await dialog.getByRole("button", { name: "Review reply" }).click();
  await expect(pitch).toContainText("Draw eligible guards to Staff entrance");
  await expect(pitch).toContainText("Reception is the intended escape route");
  await expect(pitch).toContainText("Change of speaker");
  await revise(
    "I raise my voice so Ganger 1 hears me complain that Luz refused to show me a single page. I want him blaming me, not her.",
  );
  await expect(pitch).toContainText("Ganger 1");
  await expect(pitch).not.toContainText("escape route");
  await expect(pitch).not.toContainText("Change of speaker");
  await expect(dialog.getByRole("combobox")).toHaveValue("Ganger 1");
  await expect(roll).toBeEnabled();
  await expect(roll).toBeInViewport({ ratio: 1 });
  await page.screenshot({ path: info.outputPath("take-blame.png"), scale: "css" });
  for (const guard of ["2", "1", "2", "1", "2"]) {
    await dialog.getByLabel("Answer the GM").fill("Only Ganger " + guard);
    await expect(roll).toBeDisabled();
    await dialog.getByRole("button", { name: "Review reply" }).click();
    await expect(pitch).toContainText("Ganger " + guard);
  }
  if (phone) await page.setViewportSize({ width: 844, height: 390 });
  await dialog.locator("summary").filter({ hasText: "Earlier wording" }).click();
  await expect(dialog.locator(".switch-thread details")).toContainText("I pass the file to Luz");
  await expect(dialog.locator(".switch-thread details")).toContainText("I raise my voice");
  await expect(roll).toBeInViewport({ ratio: 1 });
  expect(await dialog.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
  await page.screenshot({ path: info.outputPath("history.png"), scale: "css" });
  await revise("Do not give Luz an alibi.");
  await expect(roll).toBeDisabled();
  await expect(pitch).toHaveCount(0);
});
test("offline interpretation keeps a private listener and the reply stays a preview", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await officeFixture(page, "#preview");
  const dialog = page.getByRole("dialog");
  const roll = dialog.getByRole("button", { name: "Roll · 1 Action" });
  await expect(roll).toBeDisabled({ timeout: 30000 });
  await page.route("**/*", (r) => (r.request().method() === "POST" ? r.abort() : r.fallback()));
  await dialog.getByRole("button", { name: "Refine idea" }).click();
  await dialog
    .getByLabel("Revise your idea")
    .fill("I’d like to monopolize Ganger 1's imagination with some shadow puppets.");
  await dialog.getByRole("button", { name: "Preview changes" }).click();
  await expect(dialog).toContainText("Local fallback");
  await expect(roll).toBeDisabled();
  const alternatives = dialog.getByRole("group", { name: "Alternative previews" });
  await expect(alternatives.getByRole("button", { name: /Ganger 1/ })).toHaveCount(2);
  await dialog.getByLabel("Answer the GM").fill("Keep them talking");
  await dialog.getByRole("button", { name: "Review reply" }).click();
  await expect(dialog.getByRole("combobox")).toHaveValue("Ganger 1");
  await expect(dialog).toContainText("5 of 5 left");
  expect(errors).toEqual([]);
});

test("observing, hiding an exchange and showing a decoy stay distinct through corrections", async ({
  page,
}, info) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const writes: string[] = [];
  page.on("request", (req) => {
    if (req.url().includes("/rpc/")) writes.push(req.method());
  });
  await officeFixture(page, "#preview");
  const dialog = page.getByRole("dialog");
  const answer = dialog.getByLabel("Answer the GM");
  const roll = dialog.getByRole("button", { name: "Roll · 1 Action" });
  await expect(roll).toBeDisabled({ timeout: 30000 });
  async function reply(text: string) {
    await answer.fill(text);
    await expect(roll).toBeDisabled();
    await dialog.getByRole("button", { name: "Review reply" }).click();
    await expect(dialog.locator("blockquote")).toContainText(text);
  }
  await reply(
    "I turn my pockets inside out in front of the pair of them to convince them nothing has changed hands yet.",
  );
  await expect(dialog).toContainText("can’t erase a sighting");
  await expect(roll).toBeDisabled();
  const choices = dialog.getByRole("group", { name: "Alternative previews" });
  await expect(choices).toContainText("Read the room");
  await expect(choices).not.toContainText("Give an alibi");
  await reply("No, I’m trying to learn something. I don’t want them to notice me.");
  await expect(dialog).toContainText("Human Perception");
  await expect(roll).toBeEnabled();
  await reply(
    "I scrawl a bogus signature on my shopping list and flash it like the prize so their eyes follow the wrong sheet.",
  );
  await expect(dialog).toContainText("empty-folder bluff");
  await expect(roll).toBeDisabled();
  await reply("Staff entrance instead");
  await expect(dialog).toContainText("Flash an empty folder and make for Staff entrance.");
  await expect(roll).toBeDisabled();
  await reply("I give Ganger 2 a false lead that the signed order is waiting at Reception.");
  await expect(dialog.getByRole("combobox")).toHaveValue("Ganger 2");
  await expect(dialog.getByRole("button", { name: "Reception", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  if (info.project.name === "phone") await page.setViewportSize({ width: 844, height: 390 });
  await expect(dialog.getByText(/Earlier wording/)).toBeVisible();
  await expect(roll).toBeInViewport();
  const close = dialog.getByRole("button", { name: "Close", exact: true });
  await expect(close).toBeInViewport({ ratio: 1 });
  const size = await close.boundingBox();
  expect(size?.width).toBeGreaterThanOrEqual(44);
  expect(size?.height).toBeGreaterThanOrEqual(44);
  await page.screenshot({ path: info.outputPath("private-lead.png"), scale: "css" });
  await reply("Cancel");
  await expect(roll).toBeDisabled();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  expect(writes).toEqual([]);
  expect(errors).toEqual([]);
});

test("an improvised method keeps the player's words and waits for approval", async ({
  page,
}, info) => {
  // Exercise the real validator and UI, replacing only the metered call.
  const input =
    "I drone on to Ganger 1 about last decade’s tax codes until he stops checking the desk.";
  const evidence = {
    technique: "engage",
    method: "drone on to Ganger 1 about last decade’s tax codes",
    purpose: "he stops checking the desk",
  };
  const proposal = {
    meaning: {
      speaker: "player",
      listener: "Ganger 1",
      beneficiary: "unknown",
      aim: "occupy",
      fit: "alternative",
    },
    kind: "unsupported",
    evidence,
    steps: [],
  };
  await page.route("**/src/features/gm/dispatchIdea.server.ts*", (route) =>
    route.fulfill({
      contentType: "application/javascript",
      body: `import { reviewInterpretation } from "/src/features/gm/dispatchIdea.ts";
    export async function dispatchIdeaFn({data}) {
      return reviewInterpretation(data, ${JSON.stringify(proposal)});
    }`,
    }),
  );
  const errors: string[] = [];
  page.on("pageerror", (err) => errors.push(err.message));
  await officeFixture(page, "#preview");
  const dialog = page.getByRole("dialog");
  const roll = dialog.getByRole("button", { name: "Roll · 1 Action" });
  await expect(roll).toBeDisabled({ timeout: 30000 });
  await dialog.getByRole("button", { name: "Refine idea" }).click();
  await dialog.getByLabel("Revise your idea").fill(input);
  await dialog.getByRole("button", { name: "Preview changes" }).click();
  await expect(dialog).toContainText("AI assisted");
  const meaning = dialog.getByRole("region", { name: "How I read your plan" });
  await expect(meaning).toContainText(evidence.method);
  await expect(meaning).toContainText(evidence.purpose);
  await expect(roll).toBeDisabled();
  await expect(
    dialog
      .getByRole("group", { name: "Alternative previews" })
      .getByRole("button", { name: /Ganger 1/ }),
  ).toHaveCount(1);
  await expect(dialog).toContainText("Keep Ganger 1 busy with your story.");
  await expect(dialog).not.toContainText("the intercom reaches the whole office");
  await page.screenshot({ path: info.outputPath("method.png"), scale: "css" });
  await dialog.getByLabel("Answer the GM").fill("Yes");
  await dialog.getByRole("button", { name: "Review reply" }).click();
  await expect(dialog.getByRole("combobox")).toHaveValue("Ganger 1");
  await expect(meaning).toContainText(evidence.method);
  await dialog.getByLabel("Answer the GM").fill("No, I just want to study their faces.");
  await dialog.getByRole("button", { name: "Review reply" }).click();
  await expect(dialog).toContainText("Human Perception");
  await expect(meaning).toBeHidden();
  await expect(dialog.getByRole("combobox")).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("a destination edit keeps the decoy and a public change needs consent", async ({
  page,
}, info) => {
  const writes: string[] = [];
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("request", (r) => {
    if (r.method() === "POST") writes.push(r.url());
  });
  await officeFixture(page, "#preview");
  const dialog = page.getByRole("dialog");
  const roll = dialog.getByRole("button", { name: "Roll · 1 Action" });
  const revision = dialog.getByRole("region", { name: "Plan review" });
  const reply = async (text: string) => {
    await dialog.getByLabel("Answer the GM").fill(text);
    await expect(roll).toBeDisabled();
    await dialog.getByRole("button", { name: "Review reply" }).click();
    await expect(dialog.locator("blockquote")).toContainText(text);
  };
  await reply("I wave a fake ledger like the prize.");
  await reply("I want them following that ledger toward Reception.");
  await reply("Actually, draw them to the Staff entrance instead.");
  await expect(revision).toContainText("Empty folder");
  await expect(revision.locator("del")).toHaveText("Reception");
  await expect(revision).toContainText("Staff entrance");
  await expect(dialog.getByRole("button", { name: "Staff entrance", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.screenshot({ path: info.outputPath("decoy.png"), scale: "css" });
  await reply("I give Ganger 2 a false lead that the signed order is waiting at Reception.");
  await reply("Tell him it’s at the Staff entrance instead.");
  await reply("Make that Ganger 1 instead.");
  await expect(dialog.getByRole("combobox")).toHaveValue("Ganger 1");
  await reply("Actually I want to announce it publicly to the whole office.");
  await expect(roll).toBeDisabled();
  await expect(revision).toContainText("Proposed change");
  await expect(revision).toContainText("Whole office");
  await expect(revision).toContainText("Ganger 1");
  await expect(revision).toContainText("Staff entrance");
  if (info.project.name === "phone") await page.setViewportSize({ width: 844, height: 390 });
  const choice = dialog.getByRole("button", { name: /False page → Staff entrance/ });
  await choice.scrollIntoViewIfNeeded();
  await expect(choice).toBeInViewport();
  await expect(dialog.getByRole("button", { name: "Close", exact: true })).toBeInViewport({
    ratio: 1,
  });
  await expect(roll).toBeInViewport({ ratio: 1 });
  await page.screenshot({ path: info.outputPath("scope.png"), scale: "css" });
  await choice.click();
  await expect(dialog.getByRole("combobox")).toHaveCount(0);
  await expect(dialog).toContainText("Office speakers");
  await expect(dialog.getByRole("button", { name: "Staff entrance", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await reply("Luz should pass me the real sheet under cover of the other paperwork at her desk.");
  await expect(revision).toContainText("Carrier You");
  await expect(dialog).toContainText("You carry the file");
  await expect(dialog.getByRole("button", { name: "Staff entrance", exact: true })).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  expect(writes).toEqual([]);
  expect(errors).toEqual([]);
});

test("closing during a slow reply cannot reopen or replace another draft", async ({ page }) => {
  await page.route("**/src/features/gm/dispatchIdea.server.ts*", (route) =>
    route.fulfill({
      contentType: "application/javascript",
      body: `export async function dispatchIdeaFn() {
      await fetch("/deferred-review");
      throw new Error("Unavailable");
    }`,
    }),
  );
  let release!: () => void;
  const wait = new Promise<void>((r) => {
    release = r;
  });
  await page.route("**/deferred-review", async (route) => {
    await wait;
    await route.fulfill({ body: "done" });
  });
  await officeFixture(page, "#preview");
  const dialog = page.getByRole("dialog");
  await dialog
    .getByLabel("Answer the GM")
    .fill("I’d like to monopolize Ganger 1's imagination with some shadow puppets.");
  const started = page.waitForRequest("**/deferred-review");
  await dialog.getByRole("button", { name: "Review reply" }).click();
  await started;
  await dialog.getByRole("button", { name: "Close", exact: true }).click();
  await expect(dialog).toBeHidden();
  await page.getByRole("button", { name: "Open office preview" }).click();
  const complete = page.waitForResponse("**/deferred-review");
  release();
  await complete;
  await expect(dialog.locator("blockquote")).toContainText("I pass the file to Luz");
  await expect(dialog).not.toContainText("Local fallback");
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
});
