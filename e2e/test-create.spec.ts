/**
 * Act one of the new character creation, played through in a browser.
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
        .filter((el) => el.checkVisibility() && !el.closest(".look-strip, .role-card, .ncamp"))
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
    };
  });
  expect(over, where).toEqual({ page: [0, 0], scene: [0, 0], cut: [] });
  const box = (await go(page).boundingBox())!;
  expect({ x: box.x, y: box.y }, `${where}: the button moved`).toEqual(button);
}

for (const { on, scan, ...size } of SIZES) {
  test(`every scene fits ${size.width} by ${size.height}, and the button never moves`, async ({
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
    if (scan) await noFaults(page, "the picture");
    await go(page).click();
    await check("end");
    expect(thrown).toEqual([]);
    expect(asked, "this page has nobody to ask").toEqual([]);
  });
}

test("the dice can do all of it, and nothing said is lost", async ({ page }) => {
  await sitDown(page);
  for (const scene of ["meet", "who", "role", "way"]) {
    await at(page, scene);
    await throwAndGo(page);
  }
  await at(page, "look");
  const told = async () =>
    page.evaluate(() => {
      const kept = JSON.parse(localStorage.getItem("nct.test-create.v1")!) as {
        draft: Record<string, unknown>;
      };
      const { handle, sex, age, roleId, castPlan } = kept.draft;
      return { handle, sex, age, roleId, castPlan };
    });
  await expect.poll(async () => (await told()).roleId).toBeTruthy();
  const before = await told();
  await page.reload();
  await at(page, "look");
  expect(await told()).toEqual(before);
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await at(page, "way");
  await expect(page.locator(".way .card[aria-pressed=true]")).toHaveCount(1);
  await go(page).click();
  await at(page, "look");
  expect(await told()).toEqual(before);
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
  await at(page, "end");
  expect(thrown).toEqual([]);
}
