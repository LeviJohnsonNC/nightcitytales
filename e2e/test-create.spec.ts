/**
 * Character creation, played through in a browser on the page that needs no account.
 * `create.spec.ts` is the same chair with an account behind it.
 *
 * What these hold is what somebody with a phone would notice: the lit button never moves,
 * nothing has to be scrolled or is cut off, the dice can do all of it, nothing said is
 * lost, a device that cannot draw the figure still gets to the end, and none of it asks a
 * server for anything.
 */
import { expect, test, type Page } from "@playwright/test";
import { at, go, noFaults, sitForIt, throughActOne, throughTheNight, throwAndGo } from "./creator";

/** The screens it is held to. The scan for faults is one size of each. */
const SIZES = [
  { on: "phone", width: 390, height: 664, scan: true },
  { on: "phone", width: 360, height: 640, scan: false },
  { on: "desktop", width: 1280, height: 720, scan: true },
];

async function sitDown(page: Page) {
  const asked: string[] = [];
  const thrown: string[] = [];
  page.on("pageerror", (e) => thrown.push(e.message));
  page.on("request", (r) => {
    const url = new URL(r.url());
    const ours = url.hostname === "127.0.0.1" || !url.protocol.startsWith("http");
    // The site's own typefaces come from Google, on every page there is.
    if (/^fonts\.(googleapis|gstatic)\.com$/.test(url.hostname)) return;
    if (!ours || /^\/(_serverFn|api)\b/.test(url.pathname) || r.method() !== "GET")
      asked.push(`${r.method()} ${url.origin}${url.pathname}`);
  });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/test-create");
  await expect(go(page)).toBeVisible();
  return { asked, thrown };
}

/** Nothing scrolls, nothing is cut off, and the lit button is where it was. */
async function sits(page: Page, where: string, button: { x: number; y: number }) {
  const over = await page.evaluate(() => {
    const scene = document.querySelector(".scene")!;
    const root = document.documentElement;
    return {
      page: [root.scrollWidth - innerWidth, root.scrollHeight - innerHeight],
      scene: [scene.scrollWidth - scene.clientWidth, scene.scrollHeight - scene.clientHeight],
      cut: [...document.querySelectorAll<HTMLElement>(".chair :is(button, h2, p)")]
        .filter(
          (el) =>
            el.checkVisibility() &&
            !el.closest(".look-strip, .role-card, .ncamp, .holo-die, .you-are, .city"),
        )
        .filter((el) => {
          const box = el.getBoundingClientRect();
          return (
            box.left < -1 ||
            box.right > innerWidth + 1 ||
            box.bottom > innerHeight + 1 ||
            el.scrollWidth > el.clientWidth + 2
          );
        })
        .map((el) => el.innerText.slice(0, 40)),
      // A card cuts off whatever is too tall for it, so its words are measured against it.
      tall: [...document.querySelectorAll<HTMLElement>(".card-words")]
        .filter((el) => {
          const box = el.getBoundingClientRect();
          const card = el.parentElement!.getBoundingClientRect();
          return box.bottom > card.bottom + 2 || box.top < card.top - 2;
        })
        .map((el) => el.innerText.slice(0, 40)),
      // Ten numbers over the one being read, and never on top of it.
      under: [...document.querySelectorAll(".stat")].filter(
        (el) =>
          el.getBoundingClientRect().bottom >
          document.querySelector(".numbers-one")!.getBoundingClientRect().top + 1,
      ).length,
    };
  });
  // The last page is everything at once, and a phone may turn it.
  if (await page.locator(".you-are").count()) over.scene[1] = 0;
  expect(over, where).toEqual({
    page: [0, 0],
    scene: [0, 0],
    cut: [],
    tall: [],
    under: 0,
  });
  const box = (await go(page).boundingBox())!;
  expect({ x: box.x, y: box.y }, `${where}: the button moved`).toEqual(button);
}

/** Whether whoever is in the print is the one flat dark all over, from the chin to the chest. */
const onlyAnOutline = (page: Page) =>
  page.locator(".develop .photo-shot").evaluate(async (el) => {
    const print = el as HTMLImageElement;
    await print.decode();
    const canvas = document.createElement("canvas");
    [canvas.width, canvas.height] = [print.naturalWidth, print.naturalHeight];
    const g = canvas.getContext("2d")!;
    g.drawImage(print, 0, 0);
    const { width: w, height: h } = canvas;
    const { data } = g.getImageData(w * 0.44, h * 0.6, w * 0.12, h * 0.35);
    return data.every((v, i) => i % 4 === 3 || v < 48);
  });

test("the selected fixer loops in both crops and stays in the corner on the next page", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/test-create");
  await at(page, "meet");
  await page.locator(".meet .card").first().click();
  const card = page.locator(".meet video.loop");
  const corner = page.locator(".say-face video.loop");
  for (const video of [card, corner]) {
    await expect(video).toHaveAttribute("data-playing", "true");
    await expect(video).toHaveJSProperty("loop", true);
    await expect(video).toHaveJSProperty("muted", true);
  }
  const src = await card.getAttribute("src");
  expect(src).toMatch(/\/fixer-\w+\.webm$/);
  await expect(corner).toHaveAttribute("src", src!.replace(".webm", "-face.webm"));
  const duration = await card.evaluate((v: HTMLVideoElement) => v.duration);
  await expect(corner).toHaveJSProperty("duration", duration);

  // Let each decoder cross its own cut. The film must stay over the still.
  for (const video of [card, corner]) {
    await video.evaluate((v: HTMLVideoElement) => {
      v.currentTime = v.duration - 0.4;
    });
  }
  for (const video of [card, corner]) {
    await expect
      .poll(() =>
        video.evaluate(
          (v: HTMLVideoElement) =>
            !v.paused &&
            !v.seeking &&
            v.currentTime > 0 &&
            v.currentTime < 2 &&
            v.dataset["playing"] === "true",
        ),
      )
      .toBe(true);
  }
  const face = await corner.elementHandle();
  await go(page).click();
  await at(page, "who");
  expect(await face!.evaluate((v: HTMLVideoElement) => v.isConnected && !v.paused)).toBe(true);
  await face!.dispose();
});

test("a late portrait joins the running crop, even after switching fixers", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/test-create");
  await at(page, "meet");
  const card = page.locator(".meet video.loop");
  const corner = page.locator(".say-face video.loop");
  const gap = () =>
    card.evaluate((v: HTMLVideoElement) => {
      const face = document.querySelector<HTMLVideoElement>(".say-face video.loop")!;
      const delta = Math.abs(v.currentTime - face.currentTime);
      return Math.min(delta, v.duration - delta);
    });

  for (const lateCard of [true, false]) {
    const pattern = lateCard ? /\/fixer-\w+\.webm$/ : /\/fixer-\w+-face\.webm$/;
    let release!: () => void;
    const wait = new Promise<void>((resolve) => {
      release = resolve;
    });
    await page.route(pattern, async (route) => {
      await wait;
      await route.continue();
    });
    const early = lateCard ? corner : card;
    const late = lateCard ? card : corner;
    try {
      await page
        .locator(".meet .card")
        .nth(lateCard ? 0 : 1)
        .click();
      await expect(early).toHaveAttribute("data-playing", "true");
      await expect
        .poll(() => early.evaluate((v: HTMLVideoElement) => v.currentTime))
        .toBeGreaterThan(0.8);
      await expect(late).not.toHaveAttribute("data-playing", "true");
    } finally {
      release();
    }
    await expect(late).toHaveAttribute("data-playing", "true");
    await page.unroute(pattern);
    await expect.poll(gap, { timeout: 3500 }).toBeLessThan(1 / 24);
    await expect(corner).toHaveJSProperty("playbackRate", 1);
  }

  await go(page).click();
  await at(page, "who");
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await at(page, "meet");
  await expect(card).toHaveAttribute("data-playing", "true");
  await expect.poll(gap, { timeout: 3500 }).toBeLessThan(1 / 24);
});

test("a short phone shows the next question after picking the bottom portrait", async ({
  page,
}, info) => {
  test.skip(info.project.name !== "phone", "only a short phone needs to scroll");
  await page.setViewportSize({ width: 360, height: 640 });
  const { asked, thrown } = await sitDown(page);
  await throughActOne(page);
  await page.locator(".from .card").nth(3).click();
  await go(page).click();
  await at(page, "people");
  await page.setViewportSize({ width: 320, height: 568 });
  const scene = page.locator(".scene");
  for (let pin = 0; pin < 4; pin++) {
    await expect(page.locator(".pins button").nth(pin)).toHaveAttribute("aria-pressed", "true");
    await expect(scene).toHaveJSProperty("scrollTop", 0);
    const portraits = page.locator(".face > img");
    await expect(portraits).toHaveCount(pin === 3 ? 4 : 3);
    for (const portrait of await portraits.all()) await expect(portrait).toBeVisible();
    await scene.evaluate((el) => el.scrollTo(0, el.scrollHeight));
    await page.locator(".face").last().tap();
    await go(page).tap();
  }
  await expect(page.locator(".board")).toBeVisible();
  expect(thrown).toEqual([]);
  expect(asked).toEqual([]);
});

for (const { on, scan, ...size } of SIZES) {
  test(`act one fits ${size.width} by ${size.height}, and the button never moves`, async ({
    page,
  }, info) => {
    test.skip(info.project.name !== on, "the other screens are the other project's");
    await page.setViewportSize(size);
    const { asked, thrown } = await sitDown(page);
    const { x, y } = (await go(page).boundingBox())!;
    const check = async (scene: string) => {
      await at(page, scene);
      await sits(page, `${scene} at ${size.width}`, { x, y });
      if (scan) await noFaults(page, scene);
    };
    await check("meet");
    await page.locator(".meet .card").first().click();
    await check("meet");
    await expect(page.locator(".meet video[src], .say-face video[src]")).toHaveCount(0);
    await go(page).click();
    await check("who");
    await page.getByLabel("What they call you").fill("Ember");
    await page.getByRole("button", { name: "Nonbinary" }).click();
    await check("who");
    await go(page).click();
    // Every Role says its piece in the same room.
    for (let n = 0; n < 10; n += 1) {
      await sits(page, `Role ${n + 1} at ${size.width}`, { x, y });
      await page.locator(".role-row button").last().click();
    }
    await check("role");
    await go(page).click();
    await check("way");
    await page.locator(".way .card").first().click();
    await check("way");
    await go(page).click();
    for (const tab of ["Hair", "Face", "Manner", "Clothes"]) {
      await page.locator(".look-tabs").getByRole("button", { name: tab }).click();
      await check("look");
    }
    await go(page).click();
    await expect(go(page)).toHaveText("Keep it");
    // The button lights up as it changes, and halfway there is nobody's color.
    await page.waitForTimeout(500);
    expect(await onlyAnOutline(page), "nobody's figure is in the picture").toBe(true);
    if (scan) await noFaults(page, "the picture");
    await go(page).click();
    await at(page, "from");
    expect(thrown).toEqual([]);
    expect(asked, "nobody is asked for anything").toEqual([]);
  });

  test(`act two fits ${size.width} by ${size.height}, and the button never moves`, async ({
    page,
  }, info) => {
    test.skip(info.project.name !== on, "the other screens are the other project's");
    test.slow();
    await page.setViewportSize(size);
    const { asked, thrown } = await sitDown(page);
    const { x, y } = (await go(page).boundingBox())!;
    const check = async (scene: string, part = scene) => {
      await at(page, scene);
      await sits(page, `${part} at ${size.width}`, { x, y });
      if (scan) await noFaults(page, part);
    };
    await throughActOne(page);

    await check("from");
    await page.locator(".from .card").nth(3).click();
    await check("from", "from, picked");
    await go(page).click();
    for (const who of ["a friend", "an enemy", "who pays you", "a supplier"]) {
      await check("people", who);
      // A picture can fill the entire button in WebKit, behind otherwise well-fitted text.
      const portraits = page.locator(".face > img");
      await expect(portraits).toHaveCount(who === "a supplier" ? 4 : 3);
      const obscured = await portraits.evaluateAll(async (images: HTMLImageElement[]) => {
        await Promise.all(images.map((img) => img.decode()));
        return images
          .filter((img) => {
            const art = img.getBoundingClientRect();
            const words = img.parentElement!.querySelector(".card-words")!.getBoundingClientRect();
            return !art.height || (art.right > words.left + 1 && art.bottom > words.top + 1);
          })
          .map((img) => img.parentElement!.innerText);
      });
      expect(obscured, `portrait space for ${who}`).toEqual([]);
      await page.locator(".face").first().click();
      await go(page).click();
    }
    await expect(go(page)).toHaveText("That's everybody");
    await check("people", "the board");
    await go(page).click();
    await check("want");
    for (let n = 0; n < 6; n += 1) {
      await page.locator(".want .card").nth(n).click();
      await at(page, "want");
      await sits(page, `want ${n + 1}, picked, at ${size.width}`, { x, y });
    }
    await check("want", "want, picked");
    await go(page).click();

    await check("numbers", "points or dice");
    await page.locator(".door").first().click();
    await check("numbers", "points");
    // Take one point, and it has to go somewhere before anybody moves on.
    await page.locator(".numbers-move button").first().click();
    await expect(go(page)).toHaveText("Spend 1 more");
    await page.locator(".numbers-by button").last().click();
    await expect(go(page)).toHaveText("Throw all ten");
    // One of them on its own, and then the rest.
    await page.locator(".stat").first().click();
    await expect(page.locator(".tray[data-landed]")).toBeVisible();
    await expect(page.locator(".tray")).toHaveCount(0, { timeout: 10_000 });
    await check("numbers", "one die thrown");
    await expect(go(page)).toHaveText("Throw the other 9");
    await go(page).click();
    await expect(page.locator(".tray[data-landed]")).toBeVisible();
    await expect(page.locator(".tray")).toHaveCount(0, { timeout: 10_000 });
    await check("numbers", "dice");
    await go(page).click();

    await check("skills");
    for (const n of [0, 1, 2]) await page.locator(".saying").nth(n).click();
    await check("skills", "three sayings");
    await page.getByRole("button", { name: "Every Skill" }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    if (scan) await noFaults(page, "every Skill");
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await go(page).click();

    await check("night", "what this is");
    await expect(go(page)).toHaveText("Go back to it");
    await go(page).click();
    for (const beat of ["the first", "the second", "the third"]) {
      await check("night", `${beat} thing that happened`);
      await page.locator(".night-do button").first().click();
      await expect(go(page)).toHaveText("Go on");
      await check("night", `what came of ${beat}`);
      await go(page).click();
    }
    await expect(go(page)).toHaveText("Take the picture");
    await check("night", "the morning");
    await go(page).click();
    await expect(go(page)).toHaveText("Keep it");
    await go(page).click();

    for (let card = 1; card <= 5; card += 1) {
      await check("end", `line ${card} read back`);
      await go(page).click();
    }
    await expect(page.locator(".you-are")).toBeVisible();
    await check("end", "all of it");
    expect(thrown).toEqual([]);
    expect(asked, "nobody is asked for anything").toEqual([]);
  });
}

for (const { on, scan, ...size } of SIZES) {
  test(`act four fits ${size.width} by ${size.height}, and the button never moves`, async ({
    page,
  }, info) => {
    test.skip(info.project.name !== on, "the other screens are the other project's");
    test.slow();
    await page.setViewportSize(size);
    const { asked, thrown } = await sitDown(page);
    const { x, y } = (await go(page).boundingBox())!;
    const check = async (scene: string, part = scene) => {
      await at(page, scene);
      await sits(page, `${part} at ${size.width}`, { x, y });
      if (scan) await noFaults(page, part);
    };
    /** Something that opens over the page: scanned while it is up, then put away. */
    const over = async (what: string, within?: () => Promise<void>) => {
      await expect(page.getByRole("dialog")).toBeVisible();
      const spill = (el: Element) => el.scrollWidth - el.clientWidth;
      expect(await page.getByRole("dialog").evaluate(spill), what).toBeLessThanOrEqual(1);
      if (scan) await noFaults(page, what);
      await within?.();
      if (await page.getByRole("dialog").count()) await page.keyboard.press("Escape");
      await expect(page.getByRole("dialog")).toHaveCount(0);
    };
    await throughActOne(page);
    await throughTheNight(page);

    await check("chrome", "the chair");
    await expect(go(page)).toHaveText("Pick a job, or a part");
    await page.locator(".job").first().click();
    await check("chrome", "a job");
    await expect(go(page)).toHaveText("That's enough of me");
    await page.getByRole("button", { name: /^Eyes/ }).click();
    await over("a part of them");
    await go(page).click();

    await check("carry");
    await page.locator(".slot").first().click();
    await over("a slot", () => page.locator(".swap:not(:disabled)").nth(1).click());
    await page.getByRole("button", { name: "The full shelves" }).click();
    await over("the full shelves");
    await check("carry", "packed by hand");
    await sitForIt(page);

    await check("home");
    await page.locator(".doorways .card").last().click();
    await page.locator(".shelf-thing").nth(2).click();
    await check("home", "a door and a thing on the shelf");
    await page.getByRole("button", { name: "Somewhere else" }).click();
    await over("somewhere else");
    await go(page).click();

    await at(page, "file");
    const box = (await go(page).boundingBox())!;
    expect({ x: box.x, y: box.y }).toEqual({ x, y });
    if (scan) await noFaults(page, "the file");
    await page.getByRole("button", { name: "Change your handle" }).click();
    await over("another handle", async () => {
      await page.getByRole("textbox", { name: "Handle" }).fill("Halfway");
      await page.getByRole("button", { name: "That's the one" }).click();
    });
    await expect(page.locator(".filed h2")).toHaveText("Halfway");
    await page.getByRole("button", { name: "Every number" }).click();
    await over("every number");
    expect(thrown).toEqual([]);
    expect(asked, "nobody is asked for anything").toEqual([]);
  });
}

/** Everything they have said so far, whatever it was. */
const told = (page: Page) =>
  page.evaluate(() => {
    const kept = JSON.parse(sessionStorage.getItem("nct.test-create.v1")!) as {
      draft: Record<string, unknown>;
    };
    const { handle, sex, age, roleId, castPlan, stats, skills, lifepath } = kept.draft;
    return { handle, sex, age, roleId, castPlan, stats, skills, lifepath };
  });

test("the dice can do all of it, and nothing said is lost", async ({ page }) => {
  test.slow();
  await sitDown(page);
  await throughActOne(page);
  for (const scene of ["from", "people", "want", "numbers"]) {
    await at(page, scene);
    await throwAndGo(page);
  }
  await at(page, "skills");
  await page.waitForTimeout(600);
  const before = await told(page);
  await page.reload();
  await at(page, "skills");
  expect(await told(page)).toEqual(before);
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await at(page, "numbers");
  await go(page).click();
  await at(page, "skills");
  expect(await told(page)).toEqual(before);

  await throwAndGo(page);
  await at(page, "night");
  await page.getByRole("button", { name: "Let the dice decide this scene" }).click();
  await expect(go(page)).toHaveText("Take the picture", { timeout: 15_000 });
  await sitForIt(page);
  await at(page, "end");
});

test("a line can be put another way, or struck out, or put back", async ({ page }) => {
  test.slow();
  await sitDown(page);
  await throughActOne(page);
  for (const scene of ["from", "people", "want", "numbers", "skills"]) {
    await at(page, scene);
    await throwAndGo(page);
  }
  await at(page, "night");
  await go(page).click();
  for (let beat = 0; beat < 3; beat += 1) {
    await page.locator(".night-do button").last().click();
    await expect(go(page)).toHaveText("Go on");
    await page.waitForTimeout(400);
    await go(page).click();
  }
  await expect(go(page)).toHaveText("Take the picture");
  await page.waitForTimeout(400);
  await go(page).click();
  await expect(go(page)).toHaveText("Keep it");
  await page.waitForTimeout(400);
  await go(page).click();
  await at(page, "end");
  const line = page.locator(".read-line");
  const was = await line.innerText();
  await page.getByRole("button", { name: "Say it your way" }).click();
  await page.locator(".read textarea").fill("Nobody asks twice.");
  await page.getByRole("button", { name: "That's better" }).click();
  await expect(line).toHaveText("Nobody asks twice.");
  await page.getByRole("button", { name: "Put it back" }).click();
  await expect(line).toHaveText(was);
  await page.getByRole("button", { name: "Strike it out" }).click();
  await expect(line).toHaveAttribute("data-struck", "true");
  await page.getByRole("button", { name: "Put it back" }).click();
  await expect(line).not.toHaveAttribute("data-struck");
});

test("Enter presses the lit button, and never a button nobody chose", async ({ page }) => {
  await sitDown(page);
  await page.keyboard.press("Enter");
  await at(page, "meet");
  await page.locator(".meet .card").first().focus();
  await page.keyboard.press("Enter");
  await expect(page.locator(".meet .card").first()).toHaveAttribute("aria-pressed", "true");
  await at(page, "meet");
  await page.keyboard.press("Enter");
  await at(page, "who");
});

test("a device that cannot draw the figure still gets all the way", async ({ page }) => {
  test.slow();
  await page.addInitScript(() => {
    const real = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string) {
      // eslint-disable-next-line prefer-rest-params
      return /webgl/.test(kind) ? null : real.apply(this, arguments as never);
    } as typeof real;
  });
  await finish(page);
});

test("a figure that never arrives is no reason to stop", async ({ page }) => {
  test.slow();
  await page.route(/\/images\/people\/(models|figures)\//, (route) => route.abort());
  await finish(page);
});

/** All of it, by somebody whose figure never came. */
async function finish(page: Page) {
  const { thrown } = await sitDown(page);
  for (const scene of ["meet", "who", "role", "way"]) {
    await at(page, scene);
    await throwAndGo(page);
  }
  await at(page, "look");
  await expect(page.locator(".figure")).toHaveAttribute("data-state", "down");
  await page.locator(".look-tabs").getByRole("button", { name: "Hair" }).click();
  await page.getByRole("button", { name: "Mohawk" }).click();
  await expect(page.getByRole("button", { name: "Mohawk" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await go(page).click();
  await expect(go(page)).toHaveText("Keep it");
  await go(page).click();
  await at(page, "from");
  // The figure stands between the numbers too, and in the chair, and they have to do without it.
  await throughTheNight(page);
  await throwAndGo(page);
  await at(page, "carry");
  await page.getByRole("button", { name: "Let the dice decide this scene" }).click();
  await expect(page.locator(".tray")).toHaveCount(0, { timeout: 10_000 });
  await sitForIt(page);
  await at(page, "home");
  await throwAndGo(page);
  await at(page, "file");
  await expect(page.locator(".filed")).toBeVisible();
  expect(thrown).toEqual([]);
}
