// Private local walkthrough for reviewers. No change to the game's routes.
// node tools/night-city-broadcast/visit.mjs
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { createServer } from "vite";
import { apartment } from "../../e2e/fixtures/night-city-broadcast/local.ts";

const host = "127.0.0.1";
const port = Number(process.env.PW_PORT ?? 5815);
const check = process.argv.includes("--verify");
const server = await createServer({ server: { host, port, strictPort: true } });
let browser;
try {
  await server.listen();
  browser = await chromium.launch({ headless: check });
  const page = await browser.newPage({
    baseURL: "http://" + host + ":" + port,
    viewport: { width: 1280, height: 800 },
  });
  await page.addInitScript(() => {
    window.addEventListener(
      "keydown",
      (e) => {
        if (!e.altKey || e.code !== "Digit2" || !window.broadcastFixture) return;
        e.preventDefault();
        e.stopImmediatePropagation();
        void window.broadcastFixture.swap();
      },
      true,
    );
  });
  const errors = await apartment(page);
  await page.getByRole("button", { name: "Your place", exact: true }).click();
  await page.getByRole("button", { name: "Watch TV" }).waitFor({ timeout: 60000 });
  console.log("Local fixtures only. Watch TV → City desk → Read cutting.");
  console.log(
    "Alt/Option + 2 switches to a second, empty campaign. Reload to start again. Close Chromium to finish.",
  );
  if (check) {
    const click = (name) =>
      page.getByRole("button", { name, exact: typeof name === "string" }).click();
    const paper = async () => {
      await click(/open full status/);
      if (!(await page.getByRole("button", { name: /^Screamsheet/ }).isVisible()))
        await page.getByText("More status and tools", { exact: true }).click();
      await click(/^Screamsheet/);
    };
    const read = async () => {
      await page
        .getByRole("button", { name: /^Read cutting/ })
        .first()
        .click();
      await page.locator(".nc-cutting:focus-within").waitFor();
      return page.locator(".nc-cutting article").innerText();
    };
    await click("Watch TV");
    await click("City desk");
    const fromTV = await read();
    assert.match(fromTV, /Club Atlantis/);
    await page.keyboard.press("Escape");
    await page.keyboard.press("Escape");
    await click("Leave");
    await paper();
    assert.equal(await read(), fromTV);
    await page.keyboard.press("Alt+2");
    await page.getByRole("button", { name: "Your place", exact: true }).waitFor();
    await paper();
    await page.getByTestId("sheet-empty").waitFor();
    await page.keyboard.press("Escape");
    await click("Broadcast");
    await page.getByRole("button", { name: "Traffic", exact: true }).waitFor();
    assert.equal(await page.getByRole("button", { name: "City desk" }).count(), 0);
    assert.equal(await page.evaluate(() => window.broadcastFixture.items().length), 0);
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.getByRole("button", { name: "Your place", exact: true }).click();
    await page.getByRole("button", { name: "Watch TV" }).waitFor({ timeout: 60000 });
    await click("Watch TV");
    await click("City desk");
    assert.equal(await read(), fromTV);
    assert.deepEqual(errors, []);
    console.log(
      "Matched TV and paper. Empty edition, traffic and original edition on reload verified.",
    );
  } else await page.waitForEvent("close", { timeout: 0 });
} finally {
  await browser?.close();
  await server.close();
}
