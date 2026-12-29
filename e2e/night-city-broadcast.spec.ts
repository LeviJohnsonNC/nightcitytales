import AxeBuilder from "@axe-core/playwright";
import { test, expect, type Locator, type Page } from "@playwright/test";
import { weekdayFor } from "../src/engine/clock";
import type { SheetItem } from "../src/engine/screamsheet";
import type { HomeStage } from "../src/features/home/stage/stage";
import { apartment, watchPanels } from "./fixtures/night-city-broadcast/local";

// Match the project's scene timing rig on macOS. Use the headless
// software renderer on other platforms, including Linux CI.
test.use({
  launchOptions:
    process.platform === "darwin"
      ? {
          channel: "chromium",
          ignoreDefaultArgs: ["--enable-unsafe-swiftshader"],
          args: ["--enable-gpu", "--use-angle=metal"],
        }
      : { args: ["--enable-unsafe-swiftshader"] },
});
test.setTimeout(150_000);

declare global {
  interface Window {
    homeStage: HomeStage;
    failedTextureAlive?(): boolean;
    firstDisplaysGone(): boolean;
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
const homeEntry = (page: Page) =>
  page.getByRole("button", { name: "Your place", exact: true, pressed: false });
const home = async (page: Page) => {
  await homeEntry(page).click();
  await expect(button(page, "Project Night City")).toBeEnabled({ timeout: 50000 });
  await page.waitForFunction(() => window.homeStage.read().ready);
};
const escape = (page: Page) => page.keyboard.press("Escape");
const correct = async (surface: Locator, item: SheetItem) => {
  await expect(surface).toBeVisible();
  const words = await surface.ariaSnapshot();
  const date = item.day === null ? "Earlier" : "Day " + item.day + " · " + weekdayFor(item.day);
  for (const text of [item.kicker, item.headline, item.deck, item.placeName, date]) {
    if (!text) continue;
    await expect(surface.getByText(text, { exact: true })).toBeVisible();
    expect(words).toContain(text);
  }
  expect(words).not.toContain("private reason");
  if (!item.placeName) await expect(surface).not.toContainText("Club Atlantis");
  expect(await surface.evaluate((s) => s.scrollWidth - s.clientWidth)).toBeLessThanOrEqual(1);
};
const axe = async (page: Page, target: string) => {
  const report = await new AxeBuilder({ page }).include(target).analyze();
  expect(report.violations.map((v) => [v.id, v.nodes.map((n) => n.failureSummary)])).toEqual([]);
};

test("switching between Scene and Your place keeps the draft and clock", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const errors = await apartment(page);
  const view = page.getByRole("group", { name: "Home view" });
  const scene = view.getByRole("button", { name: "Scene", exact: true });
  const room = view.getByRole("button", { name: "Your place", exact: true });
  const draft = page.getByRole("textbox", { name: "What do you do?" });
  const clock = (await state(page)).clock;
  await expect(view).toBeInViewport({ ratio: 0.98 });
  await expect(scene).toHaveAttribute("aria-pressed", "true");
  await expect(room).toHaveAttribute("aria-pressed", "false");
  const box = (await view.boundingBox())!;
  const passage = (await page.locator(".life-passage").boundingBox())!;
  expect(box.y + box.height).toBeLessThanOrEqual(passage.y);
  await axe(page, ".life-home-switch");
  await draft.fill("Check the hallway.");
  // Navigation must work even while the 3D room is still loading.
  // The powered room test below exercises the same switch after startup.
  await page.route("**/images/combat/places/grain.webp", () => {});
  await room.press("Enter");
  await expect(page.locator(".hm-room canvas")).toBeVisible();
  await expect(view).toBeInViewport({ ratio: 0.98 });
  await expect(scene).toHaveAttribute("aria-pressed", "false");
  await expect(room).toHaveAttribute("aria-pressed", "true");
  await expect(room).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(scene).toBeFocused();
  await page.keyboard.press("Space");
  await expect(scene).toHaveAttribute("aria-pressed", "true");
  await expect(scene).toBeFocused();
  await expect(room).toHaveAttribute("aria-pressed", "false");
  await expect(draft).toHaveValue("Check the hallway.");
  expect((await state(page)).clock).toEqual(clock);
  expect(errors).toEqual([]);
});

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
  if (isMobile) {
    const original = page.viewportSize()!;
    for (const width of [320, 338, 360, 375, 568]) {
      await page.setViewportSize({ width, height: width === 568 ? 320 : 710 });
      await expect(button(page, "Scene")).toBeInViewport({ ratio: 0.98 });
      await expect(button(page, "Your place")).toBeInViewport({ ratio: 0.98 });
      const row = await page.locator(".hm-tools").evaluate((tray) => {
        const ys = Array.from(tray.querySelectorAll("button"))
          .filter((b) => b.offsetWidth > 0)
          .map((b) => Math.round(b.getBoundingClientRect().top));
        return new Set(ys).size;
      });
      expect(row, "Controls at " + width).toBe(1);
    }
    await page.setViewportSize(original);
  }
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
  await button(page, "Scene").click();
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
  const errors = await apartment(page, "screens=none&paper=story");
  await status(page);
  const [told] = await headlines(page);
  expect(told?.kicker).toBe("FRONT PAGE");
  const from = await state(page);
  expect(from.seen).toBe(String(told!.seq));
  await button(page, "Broadcast").click();
  await button(page, "City desk").click();
  const tv = page.locator(".nc-viewer");
  await correct(tv.locator("article"), told!);
  expect(await tv.ariaSnapshot()).not.toContain("Sable");
  await button(page, /^Read cutting/).click();
  const clip = page.locator(".nc-cutting");
  await correct(clip.locator("article"), told!);
  expect(await clip.ariaSnapshot()).not.toContain("Sable");
  expect(await state(page)).toEqual(from);
  await page.evaluate(() => window.broadcastFixture.refresh());
  await expect(clip).toHaveCount(0);
  await button(page, "City desk").click();
  const [fresh] = await headlines(page);
  expect(fresh?.key).not.toBe(told!.key);
  await correct(tv.locator("article"), fresh!);
  await expect(tv).not.toContainText(told!.headline);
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

test("an open apartment refreshes its cutting and releases the set on a campaign change", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const errors = await apartment(page, "paper=story");
  await home(page);
  const from = await state(page);
  const [told] = await headlines(page);
  const tv = page.locator(".nc-viewer");
  const clip = page.locator(".nc-cutting");
  await button(page, "Watch TV").click();
  await button(page, "City desk").click();
  await correct(tv.locator("article"), told!);
  // Put this edition on an actual wall. Its last frame would otherwise
  // remain visible behind the viewer until the room resumes drawing.
  await escape(page);
  await expect(button(page, "Watch TV")).toBeFocused();
  await page.waitForFunction(() => {
    const set = Reflect.get(Reflect.get(window.homeStage, "painter")!, "tv");
    return set.texture && Reflect.get(set, "receiver")?.current.show === "desk";
  });
  await button(page, "Watch TV").click();
  await button(page, /^Read cutting/).click();
  await correct(clip.locator("article"), told!);
  await page.evaluate(() => window.broadcastFixture.refresh());
  await expect(clip).toHaveCount(0);
  await expect(tv.locator(".nc-glass")).toHaveAttribute("data-show", "vellum");
  await expect(page.locator(".nc-shade[data-replaced]")).toHaveCSS(
    "background-color",
    "rgb(6, 8, 13)",
  );
  await expect.poll(() => sets(page)).toMatchObject({ linked: true, texture: false, error: 0 });
  await expect(page.locator(".nc-viewer:focus-within")).toBeVisible();
  await page.keyboard.press("ArrowRight");
  const [next] = await headlines(page);
  expect(next!.key).not.toBe(told!.key);
  await correct(tv.locator("article"), next!);
  expect(await tv.ariaSnapshot()).not.toContain(told!.headline);
  await button(page, /^Read cutting/).click();
  await correct(clip.locator("article"), next!);
  expect(await state(page)).toEqual(from);
  await page.evaluate(() => window.broadcastFixture.swap());
  await expect(clip).toHaveCount(0);
  await expect(tv).toHaveCount(0);
  await expect(homeEntry(page)).toBeVisible();
  await page.waitForFunction(() => {
    const old = window.homeStage;
    return old.closed && !old.broadcast && old.gl?.isContextLost();
  });
  await status(page);
  await button(page, /^Screamsheet/).click();
  await expect(page.getByTestId("sheet-empty")).toBeVisible();
  await expect(button(page, /^Read cutting/)).toHaveCount(0);
  expect((await state(page)).seen).toBe(from.seen);
  expect(errors).toEqual([]);
});

test("wordless glass lights the shipping street and never moves the picture", async ({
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
  const original = page.viewportSize()!;
  await page.setViewportSize({ width: 1440, height: 900 });
  const selection = isMobile ? "g11&hour=night&cam=-395,-164,2.3" : "o3&hour=day&cam=-355,-113,2.6";
  await page.goto("/scene-review?outside=here&weather=rain&at=" + selection, {
    waitUntil: "domcontentloaded",
  });
  await page.waitForFunction(
    () => performance.getEntriesByName("courtyard-rendered").length > 0,
    null,
    { timeout: 80000 },
  );
  const stage = page.locator(".scene-review-canvas");
  const picture = stage.locator("canvas");
  await expect(picture).toBeVisible();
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
  await page.waitForTimeout(1700);
  expect(await panels()).toEqual(initial);
  const lights = page.getByRole("checkbox", { name: "Lights", exact: true });
  await lights.uncheck();
  await expect.poll(panels).toEqual([]);
  await lights.check();
  await expect.poll(panels).toEqual(initial);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect.poll(panels, { timeout: 20000 }).not.toEqual(initial);
  /** How far the picture is from filling the space it was given. */
  const alignment = () =>
    stage.evaluate((el) => {
      const canvas = el.querySelector("canvas")!;
      const a = canvas.getBoundingClientRect();
      const b = canvas.parentElement!.getBoundingClientRect();
      return Math.max(
        Math.abs(a.x - b.x),
        Math.abs(a.y - b.y),
        Math.abs(a.width - b.width),
        Math.abs(a.height - b.height),
      );
    });
  expect(await alignment()).toBeLessThan(1);
  await page.setViewportSize(original);
  await expect.poll(alignment).toBeLessThan(1);
  await expect(picture).toBeVisible();
  expect((await panels()).length).toBeLessThanOrEqual(4);
  // Remount the real renderer through its existing review switch.
  // The previous panel handlers and textures must leave with the board.
  await expect.poll(() => page.evaluate(() => window.firstDisplaysGone())).toBe(false);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.getByRole("combobox", { name: "Reflections" }).selectOption("skip");
  await expect
    .poll(() => page.evaluate(() => window.firstDisplaysGone()), { timeout: 30000 })
    .toBe(true);
  await expect
    .poll(async () => (await panels()).length, { timeout: 60000 })
    .toBeGreaterThanOrEqual(2);
  await expect.poll(alignment).toBeLessThan(1);
  expect(errors).toEqual([]);
});

for (const [paper, kind] of [
  ["named", "job"],
  ["fame", "fame"],
  ["fight", "fight"],
  ["undated", "place"],
  ["old", "place"],
  ["long", "job"],
  ["address", "place"],
] as const) {
  test(`published words survive the TV and the cutting · ${paper}`, async ({ page, isMobile }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    if (isMobile) await page.setViewportSize({ width: 320, height: 568 });
    const errors = await apartment(page, "paper=" + paper);
    await status(page);
    const from = await state(page);
    const [item] = await headlines(page);
    expect(item?.kind).toBe(kind);
    if (paper === "named" || paper === "fame")
      expect(item!.headline + " " + item!.deck).toContain("Sable");
    if (paper === "undated") expect(item!.day).toBeNull();
    if (paper === "long") expect(item!.headline.length).toBeGreaterThan(120);
    if (paper === "address") expect(item!.placeName!.length).toBeGreaterThan(50);
    const open = button(page, "Broadcast");
    await open.click();
    await button(page, "City desk").click();
    const tv = page.locator(".nc-viewer");
    await correct(tv.locator("article"), item!);
    expect(await tv.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
    await expect(tv.locator("footer b")).toHaveText(
      ["old", "undated"].includes(paper) ? "Archive" : "In print",
    );
    expect(await tv.ariaSnapshot()).not.toMatch(/breaking/i);
    if (isMobile && (paper === "long" || paper === "address")) {
      for (const [width, height] of [
        [568, 320],
        [580, 320],
        [640, 360],
        [667, 375],
        [800, 600],
        [844, 390],
        [1024, 600],
        [320, 568],
      ] as const) {
        await page.setViewportSize({ width, height });
        await expect
          .poll(
            () =>
              tv.evaluate((el) => {
                const picture = el.querySelector(".nc-glass")!.getBoundingClientRect();
                const title = el.querySelector("header")!.getBoundingClientRect();
                return Math.max(
                  el.scrollHeight - el.clientHeight,
                  el.scrollWidth - el.clientWidth,
                  title.bottom - picture.top,
                  picture.bottom - el.getBoundingClientRect().bottom,
                );
              }),
            { message: paper + " at " + width + "×" + height },
          )
          .toBeLessThanOrEqual(1);
        for (const control of [
          button(page, "Close broadcast"),
          button(page, /^Read cutting/),
          tv.locator(".nc-presets button").last(),
        ]) {
          await expect(control).toBeInViewport({ ratio: 0.99 });
        }
      }
    }
    await button(page, /^Read cutting/).click();
    await correct(page.locator(".nc-cutting article"), item!);
    await button(page, "Close cutting").click();
    await button(page, "Close broadcast").click();
    await expect(open).toBeFocused();
    expect(await state(page)).toEqual(from);
    expect(errors).toEqual([]);
  });
}

for (const [screens, paper] of [
  ["none", "quiet"],
  ["off", "empty"],
]) {
  test(`an empty paper and independent Agent programming · ${screens}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    const loads: string[] = [];
    page.on("request", (r) => {
      if (r.url().includes("/images/night-city-broadcast/")) loads.push(r.url());
    });
    const errors = await apartment(page, "screens=" + screens + "&paper=" + paper);
    await home(page);
    await expect(button(page, "Watch TV")).toHaveCount(0);
    expect(await page.evaluate(() => window.homeStage.broadcast)).toBeNull();
    await button(page, "Scene").click();
    await status(page);
    expect(loads).toEqual([]);
    expect(await headlines(page)).toEqual([]);
    const from = await state(page);
    await button(page, "Broadcast").click();
    const view = page.locator(".nc-viewer");
    for (const station of ["Sunspit", "Sleepwalk", "Traffic", "Vellum", "Ratwire"]) {
      await button(page, station).click();
      await expect(button(page, station)).toHaveAttribute("aria-pressed", "true");
      await expect(view.locator("article")).toHaveCount(0);
      await expect(button(page, "City desk")).toHaveCount(0);
      await expect(button(page, /^Read cutting/)).toHaveCount(0);
    }
    await expect.poll(() => loads.length).toBeGreaterThanOrEqual(4);
    await escape(page);
    await expect(view).toHaveCount(0);
    expect(await state(page)).toEqual(from);
    await button(page, /^Screamsheet/).click();
    await expect(page.getByTestId("sheet-empty")).toBeVisible();
    await escape(page);
    expect((await state(page)).seen).toBeNull();
    expect(errors).toEqual([]);
  });
}

test("late, missing and unusable artwork leaves manual tuning and the real cutting", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const errors = await apartment(page, "screens=none&paper=place");
  let ready!: () => void;
  const hold = new Promise<void>((done) => {
    ready = done;
  });
  await page.route("**/images/night-city-broadcast/vellum.webp", async (route) => {
    await hold;
    await route.continue();
  });
  await page.route("**/images/night-city-broadcast/sunspit.webp", (route) =>
    route.fulfill({ status: 503 }),
  );
  await status(page);
  const [item] = await headlines(page);
  const from = await state(page);
  await button(page, "Broadcast").click();
  const glass = page.locator(".nc-viewer canvas");
  const sample = () => glass.evaluate((c: HTMLCanvasElement) => c.toDataURL().length);
  const early = await sample();
  await expect(page.locator(".nc-caption")).toContainText("Vellum executive");
  ready();
  await expect.poll(sample).toBeGreaterThan(early + 10000);
  await button(page, "Sunspit").click();
  await expect(page.locator(".nc-caption")).toContainText("Contains no sun");
  await button(page, "City desk").click();
  await correct(page.locator(".nc-desk"), item!);
  await escape(page);
  await page.evaluate(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    Object.defineProperty(HTMLCanvasElement.prototype, "getContext", {
      configurable: true,
      value: function (this: HTMLCanvasElement, ...args: unknown[]) {
        if (this.closest(".nc-glass")) return null;
        return Reflect.apply(original, this, args);
      },
    });
  });
  await button(page, "Broadcast").click();
  await expect(button(page, "Manual tuning only")).toBeDisabled();
  await expect(button(page, "Previous programme")).toBeFocused();
  // Reopening the same edition keeps the tuned programme, even without a canvas.
  await expect(button(page, "City desk")).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("ArrowLeft");
  await expect(button(page, "Vellum")).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("ArrowRight");
  await correct(page.locator(".nc-desk"), item!);
  await button(page, "Ratwire").click();
  await expect(page.locator(".nc-caption")).toBeVisible();
  await button(page, "City desk").click();
  await button(page, /^Read cutting/).click();
  await correct(page.locator(".nc-cutting article"), item!);
  await escape(page);
  await escape(page);
  expect(await state(page)).toEqual(from);
  expect(errors).toEqual([]);
});

const pickSet = (page: Page, good: "tv" | "wallscreen") =>
  page.evaluate((good) => {
    const stage = window.homeStage;
    stage.pick(stage.home.items.find((it) => it.good === good)!.id);
  }, good);
const sets = (page: Page) =>
  page.evaluate(() => {
    const s = window.homeStage;
    const p = Reflect.get(s, "painter")!;
    const texture = Reflect.get(p, "tv").texture;
    const set = (name: string) => s.home.items.find((i) => i.good === name);
    return {
      wall: set("wallscreen")?.on ?? null,
      wallX: set("wallscreen")?.x ?? null,
      tube: set("tv")?.on ?? null,
      linked: !!s.broadcast,
      texture: !!texture && p.gl.isTexture(texture),
      error: p.gl.getError(),
    };
  });

test("a shared texture follows both power switches, moving, packing and a room reload", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const errors = await apartment(page, "keep&paper=place");
  await home(page);
  const watch = button(page, "Watch TV");
  await expect
    .poll(() => sets(page))
    .toMatchObject({
      wall: true,
      tube: true,
      linked: true,
      texture: true,
      error: 0,
    });
  const before = await sets(page);
  const card = page.locator(".hm-card");
  const power = (action: "on" | "off") =>
    card.getByRole("button", { name: "Turn " + action, exact: true }).click({ timeout: 15000 });
  await pickSet(page, "tv");
  await power("off");
  await expect(watch).toBeVisible();
  await expect.poll(() => sets(page)).toEqual({ ...before, tube: false });
  await pickSet(page, "wallscreen");
  await power("off");
  await expect(watch).toHaveCount(0);
  await expect
    .poll(() => sets(page))
    .toEqual({
      ...before,
      wall: false,
      tube: false,
      linked: false,
      texture: false,
    });
  await pickSet(page, "wallscreen");
  await power("on");
  await expect.poll(() => sets(page)).toEqual({ ...before, tube: false });
  await button(page, "Decorate").click();
  await expect(watch).toHaveCount(0);
  await pickSet(page, "wallscreen");
  await card.getByRole("button", { name: "Move", exact: true }).click();
  await page.waitForTimeout(400);
  const to = await page.evaluate(() => {
    const s = window.homeStage;
    const it = s.home.items.find((it) => it.good === "wallscreen")!;
    return s.onPage([it.x + 0.5, it.y, it.z]);
  });
  await page.mouse.move(to.x, to.y);
  await page.mouse.click(to.x, to.y);
  await expect.poll(() => sets(page)).toMatchObject({ wall: true, wallX: before.wallX! + 0.5 });
  await button(page, "Done").click();
  await expect.poll(() => sets(page)).toMatchObject({ texture: true, error: 0 });
  await button(page, "Decorate").click();
  await pickSet(page, "wallscreen");
  await card.getByRole("button", { name: "Put it away" }).click();
  await button(page, "Done").click();
  await expect(watch).toHaveCount(0);
  const packed = { wall: null, wallX: null, tube: false, linked: false, texture: false, error: 0 };
  await expect.poll(() => sets(page)).toEqual(packed);
  await button(page, "Scene").click();
  await expect(homeEntry(page)).toBeVisible();
  await page.reload({ waitUntil: "domcontentloaded" });
  await home(page);
  await expect.poll(() => sets(page)).toEqual(packed);
  await expect(watch).toHaveCount(0);
  await pickSet(page, "tv");
  await power("on");
  await expect
    .poll(() => sets(page))
    .toEqual({ ...packed, tube: true, linked: true, texture: true });
  const from = await state(page);
  const [story] = await headlines(page);
  await watch.click();
  await button(page, "City desk").click();
  await correct(page.locator(".nc-desk"), story!);
  await escape(page);
  await expect(watch).toBeFocused();
  expect(await state(page)).toEqual(from);
  expect(errors).toEqual([]);
});

const airtime = (page: Page) => page.evaluate(() => window.homeStage.broadcast!.seconds);
const frozen = async (page: Page) => {
  const time = await airtime(page);
  await page.waitForTimeout(450);
  expect(await airtime(page)).toBe(time);
};
const running = async (page: Page) => {
  const time = await airtime(page);
  await expect.poll(() => airtime(page)).not.toEqual(time);
};
const hide = (page: Page, hidden: boolean) =>
  page.evaluate((hidden) => {
    if (hidden) Object.defineProperty(document, "hidden", { configurable: true, value: true });
    else Reflect.deleteProperty(document, "hidden");
    document.dispatchEvent(new Event("visibilitychange"));
  }, hidden);

test("the room cuts to a consequence, then yields to the map, decoration and a hidden tab", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const errors = await apartment(page, "paper=place&screens=wall");
  await home(page);
  const from = await state(page);
  const [item] = await headlines(page);
  const show = () => page.evaluate(() => window.homeStage.broadcast!.current.show);
  await expect.poll(show).toBe("vellum");
  await running(page);
  await hide(page, true);
  await frozen(page);
  await hide(page, false);
  await running(page);
  await expect.poll(show, { timeout: 40000 }).toBe("desk");
  const watch = button(page, "Watch TV");
  await watch.click();
  const pause = button(page, "Pause broadcast");
  await expect(pause).toBeFocused();
  await correct(page.locator(".nc-desk"), item!);
  await page.keyboard.press("Space");
  await expect(button(page, "Play broadcast")).toBeFocused();
  await frozen(page);
  await page.keyboard.press("Space");
  await running(page);
  await hide(page, true);
  await frozen(page);
  await hide(page, false);
  await running(page);
  await escape(page);
  await expect(watch).toBeFocused();
  // Turn the wall out of view and return. A concealed set must
  // never keep the animation or the texture upload loop running.
  await page.keyboard.press("e");
  await page.keyboard.press("e");
  await expect.poll(async () => (await sets(page)).texture).toBe(false);
  await frozen(page);
  await page.keyboard.press("q");
  await page.keyboard.press("q");
  await expect.poll(async () => (await sets(page)).texture).toBe(true);
  await running(page);
  const project = button(page, "Project Night City");
  await project.click();
  const map = page.getByRole("dialog", { name: "Night City hologram" });
  await expect(map.locator("canvas[data-ready=true]")).toBeVisible({ timeout: 30000 });
  await frozen(page);
  await escape(page);
  await expect(project).toBeFocused();
  await running(page);
  await button(page, "Decorate").click();
  await expect(watch).toHaveCount(0);
  await frozen(page);
  await button(page, "Done").click();
  await running(page);
  for (let i = 0; i < 4; i++) {
    await watch.click();
    await expect(pause).toBeFocused();
    await button(page, "Ratwire").click();
    await escape(page);
    await expect(watch).toBeFocused();
    expect(
      await page.evaluate(() => {
        const r = window.homeStage.broadcast!;
        return [r.watching, Reflect.get(r, "listeners").size, window.homeStage.read().doing];
      }),
    ).toEqual([false, 0, null]);
  }
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect
    .poll(() => page.evaluate(() => window.homeStage.broadcast!.read().paused))
    .toBe(true);
  await frozen(page);
  expect(await state(page)).toEqual(from);
  expect(errors).toEqual([]);
});

test("company stays put while watching, and the receiver rests during sleep", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const errors = await apartment(page, "company&paper=place");
  await home(page);
  await button(page, "Ask somebody over").click();
  const invite = button(page, /Ask Fern over/);
  await expect(invite).toBeVisible();
  await invite.click();
  const here = () =>
    page.evaluate(() =>
      window.homeStage
        .read()
        .guests.filter((g) => !g.going)
        .map((g) => g.name),
    );
  await expect.poll(here, { timeout: 40000 }).toContain("Fern");
  const watch = button(page, "Watch TV");
  await watch.click();
  const from = await state(page);
  await button(page, "Play broadcast").click();
  await running(page);
  await button(page, "City desk").click();
  await button(page, /^Read cutting/).click();
  await escape(page);
  await button(page, "Play broadcast").click();
  await running(page);
  await escape(page);
  await expect(watch).toBeFocused();
  expect(await here()).toContain("Fern");
  expect(await state(page)).toEqual(from);
  await page.evaluate(() => {
    const s = window.homeStage;
    s.pick(s.home.items.find((it) => s.usesOf(it.id).includes("sleep"))!.id);
  });
  await page.locator(".hm-card").getByRole("button", { name: "Sleep" }).click();
  await page.waitForFunction(() => window.homeStage.read().doing === "sleep", null, {
    timeout: 40000,
  });
  await expect(watch).toHaveCount(0);
  await frozen(page);
  await expect(button(page, "Project Night City")).toBeDisabled();
  await expect(watch).toBeVisible({ timeout: 50000 });
  await expect.poll(async () => (await state(page)).clock).not.toEqual(from.clock);
  await watch.click();
  const morning = await state(page);
  await button(page, "City desk").click();
  await correct(page.locator(".nc-desk"), (await headlines(page))[0]!);
  await escape(page);
  expect(await state(page)).toEqual(morning);
  expect(errors).toEqual([]);
});

test("a failed room texture leaves the real controls and an anonymous desk intact", async ({
  page,
  isMobile,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const errors = await apartment(page, "paper=story&screens=crt");
  await page.evaluate((failCanvas) => {
    if (!failCanvas) {
      const original = WebGL2RenderingContext.prototype.texImage2D;
      Object.defineProperty(WebGL2RenderingContext.prototype, "texImage2D", {
        configurable: true,
        value: function (this: WebGL2RenderingContext, ...args: unknown[]) {
          const source = args.at(-1);
          if (
            source instanceof HTMLCanvasElement &&
            source.width === 384 &&
            source.height === 216
          ) {
            const picture = this.getParameter(this.TEXTURE_BINDING_2D);
            if (picture) window.failedTextureAlive = () => this.isTexture(picture);
            throw new Error("No room upload");
          }
          return Reflect.apply(original, this, args);
        },
      });
      return;
    }
    const original = HTMLCanvasElement.prototype.getContext;
    Object.defineProperty(HTMLCanvasElement.prototype, "getContext", {
      configurable: true,
      value: function (this: HTMLCanvasElement, ...args: unknown[]) {
        if (this.width === 384 && this.height === 216 && args[0] === "2d")
          throw new Error("No room picture");
        return Reflect.apply(original, this, args);
      },
    });
  }, isMobile);
  await home(page);
  await expect
    .poll(() =>
      page.evaluate(() =>
        Reflect.get(Reflect.get(Reflect.get(window.homeStage, "painter")!, "tv"), "failed"),
      ),
    )
    .toBe(true);
  await expect
    .poll(() => sets(page))
    .toMatchObject({
      wall: null,
      tube: true,
      linked: true,
      texture: false,
      error: 0,
    });
  if (!isMobile) expect(await page.evaluate(() => window.failedTextureAlive?.())).toBe(false);
  const from = await state(page);
  const [told] = await headlines(page);
  const watch = button(page, "Watch TV");
  await watch.click();
  await button(page, "City desk").click();
  await correct(page.locator(".nc-desk"), told!);
  expect(await page.locator(".nc-viewer").ariaSnapshot()).not.toContain("Sable");
  await escape(page);
  await expect(watch).toBeFocused();
  expect(await state(page)).toEqual(from);
  await pickSet(page, "tv");
  await page.locator(".hm-card").getByRole("button", { name: "Turn off" }).click();
  await expect(watch).toHaveCount(0);
  await button(page, "Scene").click();
  await expect(homeEntry(page)).toBeVisible();
  expect(errors).toEqual([]);
});
