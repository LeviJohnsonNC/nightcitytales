import AxeBuilder from "@axe-core/playwright";
import { expect, type Page } from "@playwright/test";
import { savedCharacter, savedRows } from "./savedCharacter";

export async function openSheet(page: Page, data = savedRows()) {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (msg) => {
    if (msg.type() === "error" && !msg.text().includes("Failed to load resource"))
      errors.push(msg.text());
  });
  const requests = await savedCharacter(page, data);
  await page.goto("/character/zero");
  await expect(page.getByRole("tab", { name: "Overview" })).toHaveAttribute(
    "aria-selected",
    "true",
    { timeout: 60_000 },
  );
  return { errors, requests };
}

export async function checkPanel(page: Page) {
  await expect(page.getByRole("tabpanel")).toHaveCount(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
  const { violations } = await new AxeBuilder({ page })
    .include(".cs")
    .withTags(["wcag2a", "wcag2aa"])
    .analyze();
  expect(violations.map((v) => [v.id, v.nodes.map((n) => [n.target, n.failureSummary])])).toEqual(
    [],
  );
}
