import AxeBuilder from "@axe-core/playwright";
import { test, expect, type Locator, type Page } from "@playwright/test";
import type { SheetItem } from "../src/engine/screamsheet";
import type { HomeStage } from "../src/features/home/stage/stage";
import { apartment, watchPanels } from "./fixtures/night-city-broadcast/local";

test.use({ launchOptions: { args: ["--enable-unsafe-swiftshader"] } });
test.setTimeout(150_000);

declare global {
  interface Window {
    homeStage: HomeStage;
    panels(): {
      key: string;
      visible: boolean;
      width: number;
      height: number;
      above: number | null;
      frame: number;
    }[];
    broadcastFixture: {
      items(): SheetItem[];
      clock(): number[];
      writes: string[];
      swap(): Promise<void>;
      refresh(): Promise<void>;
    };
  }
}
const button = (page: Page, name: string | RegExp) =>
  page.getByRole("button", { name, exact: typeof name === "string" });
const state = (page: Page) =>
  page.evaluate(() => ({
    clock: window.broadcastFixture.clock(),
    writes: window.broadcastFixture.writes,
    seen: localStorage.getItem("nct.sheet.seen.camp-1"),
  }));
const headlines = (page: Page) => page.evaluate(() => window.broadcastFixture.items());
const status = async (page: Page) => {
  await button(page, /open full status/).click();
  const more = page.getByText("More status and tools", { exact: true });
  if ((await more.isVisible()) && !(await button(page, "Broadcast").isVisible()))
    await more.click();
  await expect(button(page, "Broadcast")).toBeVisible();
};
const home = async (page: Page) => {
  await button(page, "Your place").click();
  await expect(button(page, "Project Night City")).toBeEnabled({ timeout: 50000 });
  await page.waitForFunction(() => window.homeStage.read().ready);
};
const escape = (page: Page) => page.keyboard.press("Escape");
const correct = async (surface: Locator, item: SheetItem) => {
  const words = await surface.ariaSnapshot();
  for (const text of [item.kicker, item.headline, item.deck, item.placeName]) {
    if (!text) continue;
    await expect(surface.getByText(text, { exact: true })).toBeVisible();
    expect(words).toContain(text);
  }
  await expect(surface).toContainText(item.day === null ? "Earlier" : "Day " + item.day + " · ");
  expect(words).not.toContain("private reason");
  if (!item.placeName) await expect(surface).not.toContainText("Club Atlantis");
  expect(await surface.evaluate((s) => s.scrollWidth - s.clientWidth)).toBeLessThanOrEqual(1);
};
const axe = async (page: Page, target: string) => {
  const report = await new AxeBuilder({ page }).include(target).analyze();
  expect(report.violations.map((v) => [v.id, v.nodes.map((n) => n.failureSummary)])).toEqual([]);
};

test("one powered room, one real story and a matching cutting without a paper read", async ({
  page,
  isMobile,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(() => localStorage.setItem("nct.sheet.seen.camp-1", "0"));
  const errors = await apartment(page);
  await home(page);
  const from = await state(page);
  const [item] = await headlines(page);
  expect(item?.placeName).toBe("Club Atlantis");
  expect(from.seen).toBe("0");
  const watch = button(page, "Watch TV");
  await expect(watch).toBeInViewport({ ratio: 0.98 });
  await watch.click();
  const play = button(page, "Play broadcast");
  await expect(play).toBeFocused();
  const view = page.locator(".nc-viewer");
  await expect(view.locator(".nc-glass")).toHaveAttribute("data-show", "vellum");
  const first = await page.evaluate(() => window.homeStage.broadcast!.seconds);
  expect(first).toBeGreaterThan(5);
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => window.homeStage.broadcast!.seconds)).toBe(first);
  await page.keyboard.press("ArrowRight");
  await correct(view.locator("article"), item!);
  await expect(button(page, "City desk")).toHaveAttribute("aria-pressed", "true");
  await axe(page, ".nc-viewer");
  if (isMobile) {
    const portrait = page.viewportSize()!;
    await page.setViewportSize({ width: 844, height: 390 });
    await expect(button(page, "Close broadcast")).toBeInViewport();
    await expect(button(page, /^Read cutting/)).toBeInViewport();
    await expect(button(page, "Ratwire")).toBeInViewport();
    await page.setViewportSize(portrait);
  }
  const inspect = button(page, /^Read cutting/);
  await inspect.click();
  const cutting = page.locator(".nc-cutting");
  await correct(cutting.locator("article"), item!);
  await axe(page, ".nc-cutting");
  const printed = await cutting.locator("article").innerText();
  await escape(page);
  await expect(inspect).toBeFocused();
  await escape(page);
  await expect(watch).toBeFocused();
  expect(await state(page)).toEqual(from);
  expect(await page.evaluate(() => window.homeStage.read().doing)).toBeNull();
  await button(page, "Leave").click();
  await status(page);
  const dock = button(page, /^Screamsheet/);
  await expect(dock).toContainText("new");
  await dock.click();
  await expect(page.getByText("Earlier", { exact: true })).toBeVisible();
  const firstLink = button(page, /^Read cutting/).first();
  await firstLink.click();
  await expect(cutting).toBeVisible();
  expect(await cutting.locator("article").innerText()).toBe(printed);
  await escape(page);
  await expect(firstLink).toBeFocused();
  expect((await state(page)).seen).toBe("0");
  await escape(page);
  await expect(dock).toBeFocused();
  expect((await state(page)).seen).toBe(String(item!.seq));
  await expect(dock).not.toContainText("new");
  expect(errors).toEqual([]);
});

test("a later edition displaces the selected story and a campaign swap closes every surface", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const errors = await apartment(page, "screens=none&paper=leak");
  await status(page);
  const [leak] = await headlines(page);
  expect(leak?.kicker).toBe("LEAKED FILE");
  const from = await state(page);
  expect(from.seen).toBe(String(leak!.seq));
  await button(page, "Broadcast").click();
  await button(page, "City desk").click();
  const tv = page.locator(".nc-viewer");
  await correct(tv.locator("article"), leak!);
  expect(await tv.ariaSnapshot()).not.toContain("Sable");
  await button(page, /^Read cutting/).click();
  const clip = page.locator(".nc-cutting");
  await correct(clip.locator("article"), leak!);
  expect(await clip.ariaSnapshot()).not.toContain("Sable");
  expect(await state(page)).toEqual(from);
  await page.evaluate(() => window.broadcastFixture.refresh());
  await expect(clip).toHaveCount(0);
  await button(page, "City desk").click();
  const [fresh] = await headlines(page);
  expect(fresh?.key).not.toBe(leak!.key);
  await correct(tv.locator("article"), fresh!);
  await expect(tv).not.toContainText(leak!.headline);
  await button(page, /^Read cutting/).click();
  await correct(clip.locator("article"), fresh!);
  await page.evaluate(() => window.broadcastFixture.swap());
  await expect(clip).toHaveCount(0);
  await expect(tv).toHaveCount(0);
  await status(page);
  await button(page, "Broadcast").click();
  await expect(tv).toBeVisible();
  await expect(button(page, "City desk")).toHaveCount(0);
  expect(await tv.ariaSnapshot()).not.toContain(fresh!.headline);
  expect((await state(page)).seen).toBe(from.seen);
  await escape(page);
  await button(page, /^Screamsheet/).click();
  await expect(page.getByTestId("sheet-empty")).toBeVisible();
  await expect(button(page, /^Read cutting/)).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("wordless glass follows the shipping combat board and never displaces the grid", async ({
  page,
  isMobile,
}) => {
  const errors = await watchPanels(page);
  const requests: string[] = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (url.pathname.includes("/images/night-city-broadcast/")) requests.push(url.pathname);
  });
  await page.emulateMedia({ reducedMotion: "reduce" });
  // One camera is held fixed so both real panels are in frame at once.
  await page.setViewportSize({ width: 1440, height: 900 });
  const selection = isMobile ? "g11&hour=night&cam=-395,-164,2.3" : "o3&hour=day&cam=-355,-113,2.6";
  await page.goto("/scene-review?outside=here&weather=rain&actors=1&at=" + selection, {
    waitUntil: "domcontentloaded",
  });
  await page.waitForFunction(
    () => performance.getEntriesByName("courtyard-rendered").length > 0,
    null,
    { timeout: 80000 },
  );
  const stage = page.locator(".combat-stage");
  const grid = stage.locator("svg.combat-arena");
  await expect(grid).toBeVisible();
  const panels = () => page.evaluate(() => window.panels?.().filter((p) => p.visible) ?? []);
  await expect.poll(async () => (await panels()).length).toBeGreaterThanOrEqual(2);
  await expect.poll(() => requests.length).toBeGreaterThanOrEqual(2);
  await page.waitForTimeout(700);
  const initial = await panels();
  expect(initial.length).toBeLessThanOrEqual(4);
  for (const panel of initial) {
    expect(panel.above).toBeGreaterThan(0);
    expect(panel.above).toBeLessThan(1);
    expect(Math.max(panel.width, panel.height)).toBeLessThanOrEqual(224);
    expect(panel.frame).toBeGreaterThan(1000);
  }
  expect(requests.some((url) => url.endsWith("-tower.webp"))).toBe(isMobile);
  expect(
    requests.every((url) => /\/(vellum|sunspit|sleepwalk|ratwire)-(panel|tower)\.webp$/.test(url)),
  ).toBe(true);
  const initialView = await grid.getAttribute("viewBox");
  await page.waitForTimeout(1700);
  expect(await panels()).toEqual(initial);
  const lights = page.getByRole("checkbox", { name: "Lights", exact: true });
  await lights.uncheck();
  await expect.poll(panels).toEqual([]);
  await lights.check();
  await expect.poll(panels).toEqual(initial);
  await expect(grid).toHaveAttribute("viewBox", initialView!);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect.poll(panels, { timeout: 20000 }).not.toEqual(initial);
  const rect = await stage.evaluate((el) => {
    const a = el.querySelector("canvas")!.getBoundingClientRect();
    const b = el.querySelector("svg.combat-arena")!.getBoundingClientRect();
    return Math.max(
      Math.abs(a.x - b.x),
      Math.abs(a.y - b.y),
      Math.abs(a.width - b.width),
      Math.abs(a.height - b.height),
    );
  });
  expect(rect).toBeLessThan(1);
  expect(errors).toEqual([]);
});
