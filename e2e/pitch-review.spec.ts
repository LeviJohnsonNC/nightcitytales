import { test, expect } from "@playwright/test";

test("the Counter keeps pitch revisions free, isolated from cancelled drafts and separate from the roll", async ({
  page,
}) => {
  test.setTimeout(150_000);
  const writes: string[] = [];
  await page.route("**/*", (route) => {
    if (route.request().method() === "POST") {
      writes.push(new URL(route.request().url()).pathname);
      return route.abort();
    }
    return route.fallback();
  });
  // Exercise the shipping UI and reducer. Only the authenticated model
  // transport is stubbed, including a response delivered after Cancel.
  await page.route("**/src/features/gm/pitchIdea.server.ts*", (route) =>
    route.fulfill({
      contentType: "application/javascript",
      body: `export async function pitchIdeaFn({data}){
      if(data.input==="Delayed"){
        await new Promise(resolve=>window.finishPitch=resolve);
        delete window.finishPitch;
        window.lateCount=(window.lateCount||0)+1;
      }
      if(data.input==="Unavailable")return {failure:"unavailable"};
      if(data.input.includes("photographs"))return {target:"seller",speaker:"player",purpose:"exchange",approach:"own",conditions:[]};
      if(data.input.startsWith("Withdraw"))return {target:"seller",speaker:"player",purpose:"discount",approach:null,conditions:[]};
      if(data.input.includes("neighbors"))return {target:"seller",speaker:"player",purpose:"discount",approach:"own",conditions:[]};
      const conditions=data.input==="Only in private"?[{rule:"private",operation:"add",quote:data.input}]:[];
      return {target:"seller",speaker:"player",purpose:"discount",approach:data.input==="Scratches"?"flaws":"bulk",conditions};
    }`,
    }),
  );
  await page.goto("/shop-review?shop=o3", { waitUntil: "domcontentloaded" });
  await page.locator(".counter-screen").waitFor({ timeout: 90_000 });
  const button = (name: RegExp) => page.getByRole("button", { name });
  await button(/Talk the price down|Haggle for/).click({ timeout: 30000 });
  const start = button(/Pitch it in my own words/);
  await expect(page.getByText(/once per seller per day/)).toBeVisible();
  await start.click();
  const box = page.getByRole("dialog").getByRole("textbox");
  const review = button(/Review (pitch|change)/);
  const choose = button(/Use this pitch/);
  await box.fill("Delayed");
  await review.click();
  await expect(button(/Reviewing/)).toBeDisabled();
  await button(/Back to pitches/).click();
  await start.click();
  await box.fill("Scratches");
  await page.waitForFunction(() => "finishPitch" in window);
  await page.evaluate(async () => {
    (window as unknown as { finishPitch: () => void }).finishPitch();
    await new Promise(requestAnimationFrame);
    await new Promise(requestAnimationFrame);
  });
  expect(await page.evaluate(() => (window as unknown as { lateCount: number }).lateCount)).toBe(1);
  await expect(box).toHaveValue("Scratches");
  await expect(choose).toHaveCount(0);
  await review.click();
  await expect(choose).toBeEnabled();
  await expect(page.getByText("Pick it apart", { exact: true })).toBeVisible();
  await box.fill("Only in private");
  await expect(choose).toBeDisabled();
  await review.click();
  await expect(page.getByText(/Other shoppers might overhear/)).toBeVisible();
  await expect(choose).toHaveCount(0);
  await button(/Restore/).click();
  await expect(page.getByText("Pick it apart", { exact: true })).toBeVisible();
  await choose.click();
  await expect(button(/Roll your 1d10 for Trading/)).toHaveCount(0);
  await button(/Drop other terms · preview discount/).click();
  await expect(button(/Roll your 1d10 for Trading/)).toBeVisible();
  await expect(page.getByRole("dialog")).toContainText("Scratches");
  await expect(page.getByRole("dialog")).not.toContainText("last season");
  await button(/Edit pitch/).click();
  await expect(choose).toBeEnabled();
  await box.fill("Delayed");
  await review.click();
  await expect(button(/Reviewing/)).toBeDisabled();
  await button(/Back to pitches/).click();
  await start.click();
  await box.fill("Scratches");
  await review.click();
  await expect(choose).toBeEnabled();
  await page.waitForFunction(() => "finishPitch" in window);
  await page.evaluate(async () => {
    (window as unknown as { finishPitch: () => void }).finishPitch();
    await new Promise(requestAnimationFrame);
    await new Promise(requestAnimationFrame);
  });
  expect(await page.evaluate(() => (window as unknown as { lateCount: number }).lateCount)).toBe(2);
  await expect(page.getByText("Pick it apart", { exact: true })).toBeVisible();
  await expect(button(/Restore/)).toHaveCount(0);
  await box.fill("Unavailable");
  await review.click();
  await expect(page.getByRole("dialog").getByRole("alert")).toBeVisible();
  await expect(choose).toBeDisabled();
  await box.fill("I could refer a colleague, but I won't promise to return.");
  await review.click();
  await expect(button(/Ask for a quantity discount/)).toBeEnabled();
  await expect(page.getByRole("dialog")).not.toContainText("I'm going to be back");
  await expect(choose).toHaveCount(0);
  await expect(button(/Roll your 1d10 for Trading/)).toHaveCount(0);
  await button(/Suggest my own future business/).click();
  await expect(page.getByRole("dialog")).toContainText("No purchase is promised");
  await expect(button(/Roll your 1d10 for Trading/)).toHaveCount(0);
  await button(/Drop other terms · preview discount/).click();
  await expect(button(/Roll your 1d10 for Trading/)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(button(/Talk the price down|Haggle for/)).toBeEnabled();
  await button(/Talk the price down|Haggle for/).click();
  await start.click();
  // The reader misses a required exchange. The offer and its condition
  // remain blocked, even when the reader calls both personal appeals.
  const spend = button(/Roll your 1d10 for Trading/);
  await box.fill("Staff price if I send my neighbors in to shop.");
  await review.click();
  await expect(page.getByRole("dialog")).toContainText("another exchange");
  await expect(button(/Preview Trading with my pitch/)).toHaveCount(0);
  await box.fill("Only if my referrals count toward the price.");
  await review.click();
  await expect(page.getByRole("dialog")).toContainText("another exchange");
  await expect(spend).toHaveCount(0);
  await button(/Back to pitches/).click();
  await start.click();
  // A different exchange still gets through as an ordinary discount.
  // Consent must hold even when both the reader and the local guards miss it.
  await box.fill("Staff price in return for vouchers for my neighbors.");
  await review.click();
  await button(/Preview Trading with my pitch/).click();
  await expect(spend).toHaveCount(0);
  await expect(page.getByRole("dialog")).toContainText("will be dropped");
  await button(/Drop other terms · preview discount/).click();
  await expect(spend).toBeEnabled();
  await button(/Edit pitch/).click();
  await box.fill("Only if the neighbors count.");
  await review.click();
  await button(/Preview Trading with my pitch/).click();
  await expect(spend).toHaveCount(0);
  await page.keyboard.press("Escape");
  await button(/Talk the price down|Haggle for/).click();
  await button(/Pick it apart/).click();
  await expect(spend).toBeEnabled();
  await expect(page.getByRole("dialog")).not.toContainText("neighbors");
  await page.keyboard.press("Escape");
  await button(/Talk the price down|Haggle for/).click();
  await start.click();
  const referral = "My neighbors shop nearby. A fair deal would be worth a recommendation.";
  await box.fill(referral);
  await review.click();
  const preview = button(/Preview Trading with my pitch/);
  await expect(preview).toBeVisible();
  await expect(button(/Roll your 1d10 for Trading/)).toHaveCount(0);
  await box.fill("Only in private");
  await expect(preview).toBeDisabled();
  await review.click();
  await expect(preview).toHaveCount(0);
  await button(/Restore/).click();
  await preview.click();
  await expect(page.getByRole("dialog")).toContainText(referral);
  await expect(page.getByRole("dialog")).toContainText("Any other terms");
  await expect(page.getByRole("dialog")).not.toContainText("future business");
  await expect(button(/Roll your 1d10 for Trading/)).toHaveCount(0);
  await button(/Drop other terms · preview discount/).click();
  await expect(button(/Roll your 1d10 for Trading/)).toBeVisible();
  await page.keyboard.press("Escape");
  await button(/Talk the price down|Haggle for/).click();
  await start.click();
  await box.fill("You could use my photographs in return for a discount.");
  await review.click();
  await expect(page.getByRole("dialog")).toContainText("another exchange");
  await expect(preview).toHaveCount(0);
  const replace = "Withdraw that offer. Ask for a break on rent day.";
  await box.fill(replace);
  await review.click();
  await preview.click();
  await expect(page.getByRole("dialog")).toContainText(replace);
  await expect(page.getByText(/Pitch · .*photographs/)).toHaveCount(0);
  await expect(button(/Roll your 1d10 for Trading/)).toHaveCount(0);
  await button(/Drop other terms · preview discount/).click();
  await expect(button(/Roll your 1d10 for Trading/)).toBeVisible();
  await page.keyboard.press("Escape");
  expect(writes).toEqual([]);
});

test("a shelf check and rejecting both pitches never spend a turn or keep an old roll", async ({
  page,
}) => {
  const writes: string[] = [];
  await page.route("**/*", (r) => {
    if (r.request().method() === "POST") {
      writes.push("POST");
      return r.abort();
    }
    return r.fallback();
  });
  await page.route("**/src/features/gm/pitchIdea.server.ts*", (r) =>
    r.fulfill({
      contentType: "application/javascript",
      body: `export async function pitchIdeaFn({data}) {
 const stock=data.input.includes("ammo");
 return {speaker:"player",target:"seller",purpose:stock?"stock":"discount",approach:stock?null:"quantity",item:stock?"ammo":null,conditions:[]}
 }`,
    }),
  );
  await page.goto("/shop-review?shop=o3", { waitUntil: "domcontentloaded" });
  await page.locator(".counter-screen").waitFor({ timeout: 90_000 });
  await page.locator("summary[aria-label='Search stock']").click({ timeout: 30000 });
  await page.getByLabel("Item or category").fill("missingthing");
  await expect(page.getByText(/No visible shelf match/)).toBeVisible();
  const button = (name: RegExp) => page.getByRole("button", { name });
  await button(/Talk the price down|Haggle for/).click();
  await button(/Pitch it in my own words/).click();
  const editor = page.getByRole("dialog").getByRole("textbox");
  await editor.fill("Can you knock a little off for the crate?");
  await button(/Review pitch/).click();
  await button(/Ask for a quantity/).click();
  await expect(page.getByRole("dialog")).toContainText("Any other terms");
  await button(/Edit pitch/).click();
  await button(/Neither fits/).click();
  await expect(editor).toBeFocused();
  await expect(button(/Ask for a quantity|Suggest my own|Roll your/)).toHaveCount(0);
  await editor.fill("Do you have ammo?");
  await button(/Review change/).click();
  await expect(page.getByRole("dialog")).toContainText("No time spent");
  await expect(button(/Roll your/)).toHaveCount(0);
  await button(/Restore/).click();
  await expect(button(/Ask for a quantity/)).toBeEnabled();
  await expect(button(/Roll your/)).toHaveCount(0);
  expect(writes).toEqual([]);
});

test("past custom needs fresh consent and leaving a firm price aside clears it only in the new review", async ({
  page,
}) => {
  test.setTimeout(150_000);
  const writes: string[] = [];
  await page.route("**/*", (r) => {
    if (r.request().method() !== "POST") return r.fallback();
    writes.push(r.request().method());
    return r.abort();
  });
  await page.route("**/src/features/gm/pitchIdea.server.ts*", (r) =>
    r.fulfill({
      contentType: "application/javascript",
      body: `export async function pitchIdeaFn({data:{input}}) {
        const shelf = input.includes("ammo");
        const price = input.includes("61 eb");
        return {speaker:"player",target:"seller",purpose:shelf?"stock":"discount",
          approach:shelf?null:price?"walk":input.includes("scuff")?"flaws":"bulk",
          item:shelf?"ammo":null, conditions: price?[{rule:"payment",operation:"add",quote:"61 eb"}]:[]};
      }`,
    }),
  );
  await page.goto("/shop-review?shop=o3", { waitUntil: "domcontentloaded" });
  await page.locator(".counter-screen").waitFor({ timeout: 90_000 });
  const dialog = page.getByRole("dialog");
  const button = (name: RegExp) => page.getByRole("button", { name });
  await button(/Talk the price down|Haggle for/).click({ timeout: 30000 });
  const start = button(/Pitch it in my own words/);
  await start.click();
  const editor = dialog.getByRole("textbox");
  const review = button(/Review (pitch|change)/);
  const accept = button(/Drop other terms · preview discount/);
  const spend = button(/Roll your 1d10 for Trading/);
  await editor.fill("Knock something off for the scuffs?");
  await review.click();
  const initial = button(/Use this pitch/);
  await initial.click();
  await accept.click();
  await expect(spend).toBeEnabled();
  await button(/Edit pitch/).click();
  await editor.fill("I’m asking because I shop here often instead.");
  await expect(initial).toBeDisabled();
  await review.click();
  await expect(button(/Ask for a quantity|Suggest my own/)).toHaveCount(0);
  await button(/Preview Trading with my pitch/).click();
  await expect(spend).toHaveCount(0);
  await expect(dialog).toContainText("shop here often");
  await accept.click();
  await expect(spend).toBeEnabled();
  await button(/Edit pitch/).click();
  await button(/Back to pitches/).click();
  await start.click();
  await editor.fill("I can go to 61 eb, exactly, or I walk.");
  await review.click();
  await expect(dialog).toContainText("Keep · 61 eb");
  await editor.fill("Leave that aside. Is ammo on the shelf today?");
  await review.click();
  await expect(dialog).toContainText("Dropped · 61 eb");
  await expect(dialog).not.toContainText("Keep · 61 eb");
  await expect(dialog).toContainText("No time spent");
  await button(/Restore/).click();
  await expect(dialog).toContainText("Keep · 61 eb");
  await expect(dialog).toContainText("specific price");
  await expect(spend).toHaveCount(0);
  await page.keyboard.press("Escape");
  expect(writes).toEqual([]);
});
