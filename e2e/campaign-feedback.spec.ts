import { expect, test } from "@playwright/test";
import { apartment } from "./fixtures/night-city-broadcast/local";

test("send Journal feedback, preview opt-in text, and retry without duplicating a note", async ({
  page,
}) => {
  test.setTimeout(150_000);
  const attempts: Record<string, unknown>[] = [];
  const errors = await apartment(
    page,
    "day&screens=none&paper=quiet&doorstep&together&evening",
    async () => {
      await page.route("**/src/lib/backend/feedback.ts*", (route) =>
        route.fulfill({
          contentType: "application/javascript",
          body: `export async function submitCampaignFeedback(note) {
            const response = await fetch('/feedback-test', {method: 'POST', body: JSON.stringify(note)});
            if (!response.ok) throw Error('offline');
          }`,
        }),
      );
      await page.route("**/feedback-test", async (route) => {
        attempts.push(route.request().postDataJSON() as Record<string, unknown>);
        await route.fulfill({ status: attempts.length === 2 ? 503 : 204 });
      });
    },
  );
  const command = "Sal, come inside. Yuri, can you stretch dinner to three?";
  const input = page.locator(".life-entry textarea");
  await input.fill(command);
  await input.press("Enter");
  await expect(page.locator(".life-passage")).toContainText("divides the noodles", {
    timeout: 45000,
  });

  const journal = page.getByRole("button", { name: "Journal", exact: true });
  if (!(await journal.isVisible()))
    await page.getByRole("button", { name: /open full status/ }).click();
  await journal.click();
  const toggle = page.getByRole("button", { name: "Send feedback", exact: true });
  const note = page.getByRole("textbox", { name: "What worked well, or what got in your way?" });
  const send = page.getByRole("button", { name: "Send", exact: true });
  const include = page.getByRole("checkbox", { name: "Include last interaction" });
  await expect(note).toBeHidden();
  await toggle.click();
  await expect(send).toBeDisabled();
  await expect(include).not.toBeChecked();
  await note.fill("Dinner worked well.");
  await send.click();
  await expect(page.getByText("Feedback sent.", { exact: true })).toBeVisible();
  expect(attempts[0]).toMatchObject({ message: "Dinner worked well.", day: 8 });
  expect(attempts[0]?.["interactionSeq"]).toEqual(expect.any(Number));
  expect(attempts[0]).not.toHaveProperty("interactionExcerpt");

  await toggle.click();
  await note.fill("I wanted a clearer cost.");
  await include.check();
  const preview = page.getByLabel("Interaction to be shared");
  await expect(preview).toContainText(command);
  const excerpt = await preview.textContent();
  await send.click();
  await expect(page.getByText("Couldn’t send feedback. Your note is still here.")).toBeVisible();
  await expect(note).toHaveValue("I wanted a clearer cost.");
  await send.click();
  await expect(page.getByText("Feedback sent.", { exact: true })).toBeVisible();
  expect(attempts[1]?.["interactionExcerpt"]).toBe(excerpt);
  expect(attempts[2]).toEqual(attempts[1]);
  expect(errors).toEqual([]);
});
