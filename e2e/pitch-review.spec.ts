import { test, expect } from "@playwright/test";

test("the Counter keeps pitch revisions free, isolated from cancelled drafts and separate from the roll", async ({
  page,
}) => {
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
      if(data.input==="Delayed") await new Promise(resolve=>window.finishPitch=resolve);
      if(data.input==="Unavailable")return {failure:"unavailable"};
      const conditions=data.input==="Only in private"?[{rule:"private",operation:"add",quote:data.input}]:[];
      return {target:"seller",speaker:"player",purpose:"discount",approach:data.input==="Scratches"?"flaws":"bulk",conditions};
    }`,
    }),
  );
  await page.goto("/shop-review?shop=o3", { waitUntil: "domcontentloaded" });
  const button = (name: RegExp) => page.getByRole("button", { name });
  await button(/Talk the price down/).click({ timeout: 30000 });
  const start = button(/Pitch it in my own words/);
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
  await page.evaluate(() => (window as unknown as { finishPitch: () => void }).finishPitch());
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
  await box.fill("Unavailable");
  await review.click();
  await expect(page.getByRole("dialog").getByRole("alert")).toBeVisible();
  await expect(choose).toBeDisabled();
  await box.fill("Repeat orders");
  await review.click();
  await expect(page.getByText("Talk about next time", { exact: true })).toBeVisible();
  await choose.click();
  await expect(button(/Roll your 1d10 for Trading/)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(button(/Talk the price down/)).toBeEnabled();
  expect(writes).toEqual([]);
});
