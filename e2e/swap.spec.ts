import { expect, test } from "@playwright/test";
import { brief, browse, button, openLife } from "./fixtures/shoppingBrowser";

test("The Swap · questions and stock tips cost nothing, an unsent reply follows you back", async ({
  page,
}) => {
  const done = await openLife(page, "place=k3&week=8&regular&wallet=100");
  await browse(page);
  const before = await brief(page);
  await expect(page.locator(".swap-foot,#counter-talk")).toHaveCount(0);
  await button(page, "Talk to Marrow").click();
  const talk = page.locator(".swap-dialogue");
  await expect(talk).toContainText("Gunner");
  await expect(talk).toContainText("1 Life turn");
  await button(talk, /What else gets me out/).click();
  await expect(talk.locator(".swap-option").first()).toBeVisible();
  await button(talk, /Back to Rabbit/).click();
  await button(talk, /Keep an eye out/).click();
  await expect(talk.locator(".swap-tips")).toBeVisible();
  await button(talk, /Back to Rabbit/).click();
  await button(talk, /Tell me about/).click();
  await expect(talk.locator(".swap-surroundings")).toBeVisible();
  const draft = talk.getByRole("textbox");
  const words = "Where did you find her?";
  await draft.fill(words);
  await button(page, "Orders").click();
  await button(page, "Saved").click();
  await button(page, "Browse").click();
  await button(page, /Review purchase/i).click();
  await button(page, /Ask Marrow about this/).click();
  await expect(draft).toHaveValue(words);
  await button(talk, /Show me how/).click();
  await expect(page.getByRole("dialog")).toContainText("crawler bolts");
  await page.keyboard.press("Escape");
  await expect(draft).toHaveValue(words);
  await button(talk, "Close conversation").click();
  await expect(button(page, "Talk to Marrow")).toBeFocused();
  expect(await brief(page)).toEqual(before);
  await done();
});

test("The Swap · the name and claim number follow Rabbit home across a reload", async ({
  page,
}) => {
  const done = await openLife(page, "place=k3&week=8&regular&wallet=50");
  await browse(page);
  const before = await brief(page);
  const key = button(page, "Wind up Rabbit");
  await key.click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText(/crawler bolts straight into his mug/);
  await page.keyboard.press("Escape");
  await expect(key).toBeFocused();
  expect(await brief(page)).toEqual(before);
  await button(page, /Review purchase/i).click();
  await dialog.getByRole("radio", { name: /Hold for me/ }).check();
  await expect(dialog).toContainText("40 eb");
  await expect(dialog).toContainText("Day 16");
  await expect(dialog).toContainText("No time spent");
  await button(dialog, "Pay deposit · 10eb").click();
  await expect(dialog).toBeHidden();
  const ticket = page.locator(".swap-collection .swap-paper");
  await expect(ticket).toBeVisible();
  const billed = await brief(page);
  expect(billed.money).toBe(40);
  expect(billed.minute).toBe(before.minute);
  expect(billed.holds).toHaveLength(1);
  expect(billed.items).toEqual(before.items);
  const name = await ticket.locator(".swap-name strong").innerText();
  expect(name.length).toBeGreaterThan(0);
  const ink = page.locator(".swap-ink text");
  const tag = await ink.allTextContents();
  expect(tag[0]).toBe(name.toUpperCase());
  expect(tag[1]).toMatch(/^\d{3}$/);
  await expect(ticket).toContainText("No. " + tag[1]);
  await button(page, "Cancel hold").click();
  await expect(page.locator(".swap-cancel")).toContainText("10 eb");
  await button(page, "Keep hold").click();
  await button(page, "Keep browsing").click();
  await button(page, "Saved").click();
  await expect(page.locator(".swap-open")).toHaveCount(0);
  await button(page, /^Orders/).click();
  await expect(page.locator(".swap-reservation")).toContainText("40 eb");
  await button(page, /Review hold/i).click();
  await expect(ticket).toBeVisible();
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(page.locator("#life-intent")).toBeVisible({ timeout: 60000 });
  await button(page, "Browse the counter").click();
  await expect(ticket).toContainText(name);
  await expect(ink).toHaveText(tag);
  await page.evaluate(() => {
    window.localCounter.fail = "lost";
  });
  await button(page, /Pay 40 eb & collect/i).click();
  await expect(ticket).toBeHidden();
  await expect(dialog).toContainText("Collected");
  await expect(dialog).toContainText("Deposit already paid");
  await expect(dialog).toContainText("40 eb");
  await button(dialog, "View inventory").click();
  await expect(page.locator(".swap-orders article").filter({ hasText: "Rabbit" })).toHaveCount(1);
  await button(page, "Back to orders").click();
  await expect(page.locator(".swap-orders article")).toHaveCount(1);
  await expect(page.locator(".swap-orders article")).toContainText("Rabbit");
  const collected = await brief(page);
  expect(collected.money).toBe(0);
  expect(collected.purchases).toHaveLength(1);
  expect(collected.items.filter((i) => i.item_id === "rabbit")).toHaveLength(1);
  expect(collected.minute).toBeGreaterThan(before.minute);
  await done();
});

test("The Swap · bookmarks cost nothing and a compatible refill charges once", async ({ page }) => {
  const done = await openLife(page, "place=k3&week=8&refill&wallet=100");
  await browse(page);
  const before = await brief(page);
  await button(page, "Save Rabbit").click();
  await button(page, "Saved").click();
  await expect(page.locator(".swap-open")).toContainText("Rabbit");
  await button(page, "Leave the shop").click();
  await browse(page);
  await expect(button(page, "Save Rabbit")).toHaveAttribute("aria-pressed", "true");
  expect(await brief(page)).toEqual(before);
  await button(page, /^Refill.*20 rounds/).click();
  const modal = page.getByRole("dialog");
  await expect(modal).toContainText("Heavy Pistol");
  await button(modal, "One fewer").click();
  await expect(button(modal, "Confirm refill · 10eb")).toBeEnabled();
  await button(modal, "One more").click();
  await button(modal, "Confirm refill · 20eb").click();
  await expect(modal).toBeHidden();
  await expect(page.locator(".swap-refilled")).toContainText("20 eb paid");
  await button(page, "Dismiss receipt").click();
  const after = await brief(page);
  expect(after.money).toBe(80);
  expect(after.purchases).toHaveLength(before.purchases.length + 1);
  expect(after.items.find((i) => i.item_id === "basic_ammo")?.quantity).toBe(20);
  await done();
});

test("The Swap · on a quiet week a stranger can browse, but cannot reserve or enter the back room", async ({
  page,
}) => {
  await page.goto("/shop-review?shop=k3&day=16&known=0", { waitUntil: "domcontentloaded" });
  await expect(page.locator(".swap-stage")).toBeVisible({ timeout: 60000 });
  await expect(page.locator(".swap-stage>img")).toHaveAttribute("src", "/images/swap/marrow.webp");
  await expect(button(page, "Wind up Rabbit")).toHaveCount(0);
  await page.keyboard.press("/");
  await expect(page.getByRole("searchbox")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("searchbox")).toBeHidden();
  await button(page, "Talk to Marrow").click();
  const draft = page.getByRole("textbox", { name: /Say something to Marrow/ });
  await draft.fill("How late are you open?");
  await button(page, "Say").click();
  await expect(page.locator(".swap-say")).toContainText("Preview only");
  await expect(draft).toHaveValue("");
  await button(page, "Close conversation").click();
  await button(page, /Haggle for/).click();
  await expect(page.getByRole("dialog")).toContainText("Talk Marrow down");
  await page.keyboard.press("Escape");
  await button(page, "Sell").click();
  await button(page, /^Sell ·/)
    .first()
    .click();
  await expect(button(page, "Confirm sale")).toBeVisible();
  await button(page, "Keep it").click();
  await expect(button(page, "Confirm sale")).toBeHidden();
  await button(page, "Browse").click();
  await button(page, "Back room").click();
  await expect(page.locator(".swap-shelf")).toContainText("opens to regulars");
  await button(page, "Ammo").click();
  await page.locator(".swap-open").first().click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(page.getByRole("radio", { name: /Hold for me/ })).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(page.locator(".swap-open").first()).toBeFocused();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
