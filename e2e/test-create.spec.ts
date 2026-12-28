/**
 * The first two acts of the new character creation, played through in a browser.
 *
 * What these hold is what somebody with a phone would notice: the lit button never moves,
 * nothing has to be scrolled or is cut off, the dice can do all of it, nothing said is
 * lost, a device that cannot draw the figure still gets to the end, and none of it asks a
 * server for anything.
 */
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

/** The screens it is held to. The scan for faults is one size of each. */
const SIZES = [
  { on: "phone", width: 390, height: 664, scan: true },
  { on: "phone", width: 360, height: 640, scan: false },
  { on: "desktop", width: 1280, height: 720, scan: true },
];

const go = (page: Page) => page.locator(".go");
/** On this scene, and past the moment in which a second tap is taken for a slip. */
async function at(page: Page, scene: string) {
  await expect(page.locator(".chair")).toHaveAttribute("data-page", scene);
  await page.waitForTimeout(400);
}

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

/** Lets the dice answer the scene, then moves on. The figure is not waited for. */
async function throwAndGo(page: Page) {
  await page.getByRole("button", { name: "Let the dice decide this scene" }).click();
  await expect(page.locator(".tray[data-landed]")).toBeVisible();
  await expect(go(page)).toHaveAttribute("aria-disabled", "false");
  await go(page).click();
}

/** Scenes 1 to 5 by dice, as far as the first question of act two. */
async function throughActOne(page: Page) {
  for (const scene of ["meet", "who", "role", "way"]) {
    await at(page, scene);
    await throwAndGo(page);
  }
  await at(page, "look");
  await go(page).click();
  await expect(go(page)).toHaveText("Keep it");
  await page.waitForTimeout(400);
  await go(page).click();
  await at(page, "from");
}

async function noFaults(page: Page, where: string) {
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
  expect(
    violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`),
    where,
  ).toEqual([]);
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
            !el.closest(".look-strip, .role-card, .ncamp, .holo-die, .you-are"),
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
    };
  });
  // The last page is everything at once, and a phone may turn it.
  if (await page.locator(".you-are").count()) over.scene[1] = 0;
  expect(over, where).toEqual({ page: [0, 0], scene: [0, 0], cut: [], tall: [] });
  const box = (await go(page).boundingBox())!;
  expect({ x: box.x, y: box.y }, `${where}: the button moved`).toEqual(button);
}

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
      await page.locator(".face").first().click();
      await go(page).click();
    }
    await expect(go(page)).toHaveText("That's everybody");
    await check("people", "the board");
    await go(page).click();
    await check("want");
    await page.locator(".want .card").nth(1).click();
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

/** Everything they have said so far, whatever it was. */
const told = (page: Page) =>
  page.evaluate(() => {
    const kept = JSON.parse(localStorage.getItem("nct.test-create.v1")!) as {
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
  // Dice still turning are nobody's reason to wait.
  await expect(async () => {
    await go(page).click();
    await expect(go(page)).toHaveText("Keep it", { timeout: 1500 });
  }).toPass({ timeout: 15_000 });
  await go(page).click();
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

test("a device that cannot draw the figure still gets its picture", async ({ page }) => {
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
  await page.route(/\/images\/people\/(models|figures)\//, (route) => route.abort());
  await finish(page);
});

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
  for (const scene of ["from", "people", "want"]) {
    await at(page, scene);
    await throwAndGo(page);
  }
  // The figure stands between the numbers too, and they have to do without it.
  await at(page, "numbers");
  await throwAndGo(page);
  await at(page, "skills");
  expect(thrown).toEqual([]);
}
