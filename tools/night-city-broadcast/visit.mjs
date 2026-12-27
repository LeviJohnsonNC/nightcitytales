// Private local walkthrough for reviewers. No change to the game's routes.
// node tools/night-city-broadcast/visit.mjs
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
    await page.getByRole("button", { name: "Watch TV" }).click();
    await page.getByRole("button", { name: "City desk" }).click();
    await page.getByRole("button", { name: /^Read cutting/ }).click();
    await page.locator(".nc-cutting").waitFor();
    await page.keyboard.press("Alt+2");
    await page.getByRole("button", { name: "Your place", exact: true }).waitFor();
    if (errors.length || (await page.evaluate(() => window.broadcastFixture.items().length)))
      throw Error("Unexpected walkthrough state " + errors.join(", "));
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.getByRole("button", { name: "Your place", exact: true }).click();
    await page.getByRole("button", { name: "Watch TV" }).waitFor({ timeout: 60000 });
    if (errors.length || !(await page.evaluate(() => window.broadcastFixture.items().length)))
      throw Error("The first local edition did not return " + errors.join(", "));
  } else await page.waitForEvent("close", { timeout: 0 });
} finally {
  await browser?.close();
  await server.close();
}
