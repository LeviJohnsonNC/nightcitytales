import { expect, test, type Page, type Locator, type Route } from "@playwright/test";
import { localLife } from "./browser";
import { fixers, ripperdocs } from "./contacts";

// Physical interruption is asserted on the old DOM element. A fresh selector
// alone can miss a detached decoder whose promise is still live.
async function remember(video: Locator) {
  const handle = (await video.elementHandle())!;
  return async () => {
    await expect
      .poll(() =>
        handle.evaluate(
          (v: HTMLVideoElement) =>
            !v.isConnected && v.paused && !v.hasAttribute("src") && !v.dataset["playing"],
        ),
      )
      .toBe(true);
    await handle.dispose();
  };
}

function requests(page: Page) {
  const movies: string[] = [];
  page.on("request", (request) => {
    const path = new URL(request.url()).pathname;
    if (path.startsWith("/images/faces-of-night-city/")) movies.push(path);
  });
  return movies;
}

export function cuts() {
  test("only an eligible speaker survives a cut, including when their name is withheld", async ({
    page,
  }) => {
    const { hero, next, verify } = await localLife(page, { who: "gio", cut: "anonymous" });
    const title = hero.getByRole("heading");
    const image = hero.getByRole("img");
    const video = hero.locator("video");
    const reply = page.locator("#life-intent");
    await expect(title).toHaveText("Bartender");
    await expect(image).toHaveAttribute("alt", "Bartender");
    await expect(hero.getByRole("button")).toHaveAccessibleName("Expand image of Bartender");
    await expect(video).toHaveAttribute("data-playing", "true");
    expect(await hero.ariaSnapshot()).not.toMatch(/\b(?:Gio|Katz)\b/i);
    await reply.fill("I set down my glass.");
    for (const cut of ["mention", "ambiguous", "away", "dead", "look"] as const) {
      const gone = await remember(video);
      await next({ who: cut === "dead" || cut === "away" ? "kit" : "gio", cut });
      await expect(title, "return to the room on " + cut).toHaveText("Downstairs bar");
      await expect(hero).toHaveAttribute("data-portrait", "false");
      await expect(video).toHaveCount(0);
      await gone();
      await next({ who: "gio" });
      await expect(title).toHaveText("Gio Katz");
      await expect(video).toHaveAttribute("data-playing", "true");
      await expect(reply).toBeFocused();
      await expect(reply).toHaveValue("I set down my glass.");
    }
    await next({ who: "gio", cut: "item" });
    await expect(title).toHaveText("Braindance Viewer");
    await expect(hero).toHaveAttribute("data-item", "true");
    await expect(video).toHaveCount(0);
    await next({ who: "door" });
    await expect(image).toHaveAttribute("src", /club-bouncer-male-young\.webp$/);
    await expect(video).toHaveCount(0);
    if (page.viewportSize()!.width < 500) {
      // The bouncer stands well left of centre. Even with the keyboard
      // up, his face needs space between the last letter and Expand.
      const size = page.viewportSize()!;
      await page.setViewportSize({ width: 320, height: 481 });
      const gap = await image.evaluate(async (img: HTMLImageElement) => {
        await img.decode();
        const frame = img.closest("section")!;
        const box = img.getBoundingClientRect();
        const width = Math.max(box.width, (box.height * img.naturalWidth) / img.naturalHeight);
        const offset = parseFloat(getComputedStyle(img).objectPosition) / 100;
        // The painted contact crop is centred at 290 in the 1024px source.
        const centre = box.left + (box.width - width) * offset + (width * 290) / 1024;
        const name = frame.querySelector("h1,h2")!.getBoundingClientRect();
        const button = frame.querySelector(".life-expand")!.getBoundingClientRect();
        return Math.min(centre - name.right, button.left - centre);
      });
      expect(gap).toBeGreaterThan(35);
      await page.setViewportSize(size);
    }
    await next({ who: "keeper" });
    await expect(title).toHaveText("Mama Ishii");
    await expect(video).toHaveCount(0);
    await next({ who: "kit", cut: "call" });
    const call = page.getByRole("region", { name: "Agent voice call" });
    await expect(call).toContainText("Kit Mwangi");
    await expect(hero).toHaveAttribute("data-portrait", "false");
    await expect(video).toHaveCount(0);
    await expect(call.locator("video")).toHaveCount(0);
    verify();
  });

  test("a contact can leave, die or call without borrowing a local performance", async ({
    page,
  }) => {
    test.setTimeout(100000);
    const contacts = { ...fixers, ...ripperdocs };
    const { hero, next, verify } = await localLife(page, { who: "keeper" });
    const video = hero.locator("video");
    const reply = page.locator("#life-intent");
    const draft = "You still there?";
    await reply.fill(draft);
    for (const who of Object.keys(contacts) as (keyof typeof contacts)[]) {
      const name = contacts[who][2];
      await next({ who, day: 2 });
      await expect(hero.getByRole("img")).toHaveAttribute("alt", name);
      await expect(video).toHaveAttribute("data-playing", "true");
      const gone = await remember(video);
      for (const cut of ["away", "dead", "call"] as const) {
        await next({ who, cut, day: 2 });
        await expect(hero, who + " · " + cut).toHaveAttribute("data-portrait", "false");
        await expect(video).toHaveCount(0);
        if (cut === "away") await gone();
        if (cut === "call") {
          const panel = page.getByRole("region", { name: "Agent voice call" });
          await expect(panel).toContainText(name);
          await expect(panel.locator("video")).toHaveCount(0);
        }
        await expect(reply).toHaveValue(draft);
        await expect(reply).toBeFocused();
      }
    }
    verify();
  });

  test("a reply can interrupt the motion, then travel and reload discard the old take", async ({
    page,
  }, info) => {
    const { hero, next, verify } = await localLife(page);
    const video = hero.locator("video");
    const reply = page.locator("#life-intent");
    await expect(video).toHaveAttribute("data-playing", "true");
    const before = await remember(video);
    if (info.project.name === "phone") await reply.tap();
    else await reply.focus();
    await reply.pressSequentially("I look around.", { delay: 27 });
    await expect(reply).toBeFocused();
    await expect(video).toHaveJSProperty("ended", false);
    if (info.project.name === "phone") await page.locator(".life-act").tap();
    else await reply.press("Enter");
    await expect(video).toHaveCount(0);
    await expect(reply).toHaveJSProperty("readOnly", true);
    await expect(reply).toHaveValue("I look around.");
    await before();
    await page.evaluate(() => {
      window.dispatchEvent(new Event("answer"));
    });
    await expect(reply).toBeEditable();
    await expect(reply).toHaveValue("");
    await expect(hero.getByRole("heading")).toHaveText("Downstairs bar");
    await next({ who: "merle" });
    await expect(video).toHaveAttribute("data-playing", "true");
    const left = await remember(video);
    await next({ who: "merle", cut: "travel" });
    await expect(hero).toHaveAttribute("data-portrait", "false");
    await expect(hero.getByRole("heading")).not.toHaveText(/Merle|Rink rail/);
    await left();
    // Reload the in-memory seed for a different sitting. No backend call.
    await page.evaluate(() =>
      history.replaceState(
        null,
        "",
        "?shot=" + encodeURIComponent(JSON.stringify({ who: "tavi", day: 2 })),
      ),
    );
    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(hero.getByRole("heading")).toHaveText("Tavi Yoo", { timeout: 40000 });
    await expect(video).toHaveCount(1);
    await expect(video).toHaveAttribute("src", /tavi-alt\.webm$/);
    await expect(video).toHaveAttribute("data-playing", "true");
    verify();
  });

  test("the painted room stays behind a delayed speaker and returns without another transfer", async ({
    page,
  }) => {
    const requests: string[] = [];
    page.on("request", (r) => {
      if (r.resourceType() === "image") requests.push(new URL(r.url()).pathname);
    });
    let release!: () => void;
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    await page.route(/\/(?:gio-katz(?:-512)?\.webp|gio\.webm)$/, async (route) => {
      await held;
      await route.continue();
    });
    const { hero, next, verify } = await localLife(page, { who: "gio", cut: "look" });
    const poster = hero.getByRole("img");
    await poster.evaluate((v: HTMLImageElement) => v.decode());
    const room = (await poster.elementHandle())!;
    const src = await room.evaluate((v: HTMLImageElement) => new URL(v.currentSrc).pathname);
    const count = () => requests.filter((path) => path === src).length;
    const initial = count();
    expect(initial).toBeGreaterThan(0);
    const reply = page.locator("#life-intent");
    await reply.fill("I keep my voice low.");
    try {
      await next({ who: "gio" });
      await expect(poster).toHaveAttribute("alt", "Gio Katz");
      await expect(poster).toHaveCount(1);
      await expect(poster).toHaveJSProperty("complete", false);
      expect(
        await room.evaluate((v: HTMLImageElement) => v.isConnected && v.naturalWidth > 0 && !v.alt),
      ).toBe(true);
      await expect(hero.locator("img.faces-room")).toBeVisible();
      if (process.env["FACES_LIGHT"]) {
        await hero.screenshot({
          path: process.env["FACES_LIGHT"] + "/" + page.viewportSize()!.width + "-loading.png",
          scale: "css",
        });
      }
      await expect(reply).toBeFocused();
      await expect(reply).toHaveValue("I keep my voice low.");
    } finally {
      release();
    }
    await expect(hero.locator("video")).toHaveAttribute("data-playing", "true");
    await next({ who: "gio", cut: "look" });
    await expect(hero.getByRole("heading")).toHaveText("Downstairs bar");
    expect(await room.evaluate((v: HTMLImageElement) => v.isConnected && !!v.alt)).toBe(true);
    expect(count()).toBe(initial);
    await next({ who: "merle" });
    await expect(poster).toHaveAttribute("alt", "Merle Cade");
    expect(await room.evaluate((v) => v.isConnected)).toBe(false);
    // Returning directly on a speaker must not resurrect the large image
    // we left behind. The small phone backdrop is still appropriate.
    await next({ who: "gio" });
    await expect(poster).toHaveAttribute("alt", "Gio Katz");
    await expect(hero.locator("img.faces-room")).toHaveCount(0);
    await expect(hero.locator("video")).toHaveAttribute("data-playing", "true");
    await room.dispose();
    verify();
  });

  test("an interrupted transfer and a failed take leave the correct painting and keyboard focus", async ({
    page,
  }) => {
    let pending: Route | undefined;
    await page.route("**/images/faces-of-night-city/gio.webm", (route) => {
      pending = route;
    });
    await page.route("**/images/faces-of-night-city/olin.webm", (route) =>
      route.fulfill({ status: 503, body: "" }),
    );
    const { hero, next, verify } = await localLife(page);
    const still = hero.getByRole("img");
    const video = hero.locator("video");
    const reply = page.locator("#life-intent");
    await expect.poll(() => !!pending).toBe(true);
    await still.evaluate((e: HTMLImageElement) => e.decode());
    await expect(still).toBeVisible();
    await expect(video).toHaveCSS("opacity", "0");
    const first = await remember(video);
    await reply.fill("Before you go");
    await next({ who: "merle" });
    await expect(video).toHaveAttribute("src", /merle\.webm$/);
    await pending!.abort();
    await first();
    await expect(video).toHaveAttribute("data-playing", "true");
    await expect(reply).toBeFocused();
    await reply.press("End");
    await reply.pressSequentially(", one thing.");
    const second = await remember(video);
    await next({ who: "olin" });
    await expect(still).toHaveAttribute("alt", "Olin Soto");
    await second();
    await expect(video).not.toHaveAttribute("src", /.+/);
    await expect(video).toHaveCSS("opacity", "0");
    await expect(video).toHaveJSProperty("paused", true);
    await still.evaluate((e: HTMLImageElement) => e.decode());
    await expect(still).toBeVisible();
    await expect(reply).toBeFocused();
    await expect(reply).toHaveValue("Before you go, one thing.");
    await next({ who: "merle", day: 2 });
    await expect(video).toHaveAttribute("data-playing", "true");
    verify();
  });

  test("a direct cut across town waits for the whole painting without holding the previous face", async ({
    page,
  }) => {
    let release!: () => void;
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    await page.route(/\/(?:merle-cade(?:-512)?\.webp|merle\.webm)$/, async (route) => {
      await held;
      await route.continue();
    });
    const { hero, next, verify } = await localLife(page);
    const image = hero.getByRole("img");
    const take = hero.locator("video");
    await expect(take).toHaveAttribute("data-playing", "true");
    const previous = await remember(take);
    const input = page.locator("#life-intent");
    await input.fill("One lap, then.");
    try {
      await next({ who: "merle" });
      await expect(image).toHaveAttribute("alt", "Merle Cade");
      await previous();
      await expect(image).toHaveJSProperty("complete", false);
      await expect(image).toHaveCSS("opacity", "0");
      await expect(hero).toHaveAttribute("data-face", "rink");
      await expect(hero).toHaveCSS("background-image", /radial-gradient/);
      await expect(hero.locator("img.faces-room")).toHaveCount(0);
      if (page.viewportSize()!.width < 1024) {
        const room = await hero.locator(".faces-room").boundingBox();
        expect(Math.abs(room!.width - (await hero.boundingBox())!.width)).toBeLessThan(1);
      }
      await expect(input).toBeFocused();
      if (process.env["FACES_LIGHT"]) {
        await hero.screenshot({
          path: process.env["FACES_LIGHT"] + "/" + page.viewportSize()!.width + "-direct.png",
          scale: "css",
        });
      }
    } finally {
      release();
    }
    await expect(take).toHaveAttribute("data-playing", "true");
    await expect(image).toHaveCSS("opacity", "1");
    await expect(image).toHaveCSS("animation-name", "none");
    await expect(input).toHaveValue("One lap, then.");
    verify();
  });

  test("an unavailable illustration falls through to its venue", async ({ page }) => {
    await page.route("**/images/life-pilot-v1/gio-katz*.webp", (r) => r.abort());
    const { hero, verify } = await localLife(page);
    await expect(hero.getByRole("heading")).toHaveText("Downstairs bar");
    await expect(hero.locator("video")).toHaveCount(0);
    await hero.getByRole("img").evaluate((e: HTMLImageElement) => e.decode());
    await expect(page.locator("#life-intent")).toBeEditable();
    verify();
  });

  test("motion preferences and absent codec support make no media requests", async ({ page }) => {
    const seen = requests(page);
    await page.emulateMedia({ reducedMotion: "reduce" });
    const { hero, verify, next } = await localLife(page);
    const still = hero.getByRole("img");
    const video = hero.locator("video");
    await expect(still).toHaveAttribute("alt", "Gio Katz");
    await expect(video).toBeHidden();
    await next({ who: "harlan" });
    await expect(still).toHaveAttribute("alt", "Harlan Poe");
    await expect(still).toHaveCSS("transition-property", "none");
    await expect(still).toHaveCSS("opacity", "1");
    await expect(video).toBeHidden();
    await next({ who: "boro" });
    const name = ripperdocs.boro[2];
    await expect(hero.getByRole("heading")).toHaveAccessibleName(name);
    await expect(hero.getByRole("heading")).toHaveCSS("transition-property", "none");
    await expect(still).toHaveAttribute("alt", name);
    await expect(video).not.toHaveAttribute("src", /.+/);
    expect(seen).toEqual([]);
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await next({ who: "merle" });
    await expect(video).toHaveAttribute("data-playing", "true");
    await page.emulateMedia({ reducedMotion: "reduce" });
    await expect(video).not.toHaveAttribute("src", /.+/);
    await expect(video).toHaveJSProperty("paused", true);
    await expect(still).toBeVisible();
    await page.evaluate(() => {
      HTMLVideoElement.prototype.canPlayType = () => "";
    });
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await next({ who: "gio" });
    await expect(still).toHaveAttribute("alt", "Gio Katz");
    await still.evaluate((e: HTMLImageElement) => e.decode());
    await expect(video).not.toHaveAttribute("src", /.+/);
    expect(seen.length).toBeGreaterThan(0);
    expect(seen.every((src) => src.endsWith("/merle.webm"))).toBe(true);
    verify();
  });

  test("the open map pauses the portrait and returns focus to its own control", async ({
    page,
  }, info) => {
    const { hero, verify } = await localLife(page);
    const movie = hero.locator("video");
    await expect(movie).toHaveAttribute("data-playing", "true");
    const reply = page.locator("#life-intent");
    await reply.fill("Which street was it?");
    const map = page.getByRole("button", { name: "Open the map of Night City" });
    if (info.project.name === "phone") await map.tap();
    else await map.press("Enter");
    await expect(movie).toHaveJSProperty("paused", true);
    await expect(page.getByRole("dialog", { name: "Map of Night City" })).toBeVisible({
      timeout: 30000,
    });
    const held = await movie.evaluate((v: HTMLVideoElement) => v.currentTime);
    await page.waitForTimeout(210);
    expect(await movie.evaluate((v: HTMLVideoElement) => v.currentTime)).toBe(held);
    await expect(movie).toHaveJSProperty("ended", false);
    await page.keyboard.press("Escape");
    await expect(map).toBeFocused();
    await expect(movie).toHaveJSProperty("paused", false);
    await expect(reply).toHaveValue("Which street was it?");
    verify();
  });

  test("blocked playback keeps the still, with a clean start for the next speaker", async ({
    page,
  }) => {
    await page.addInitScript(() => {
      const play = HTMLVideoElement.prototype.play;
      HTMLVideoElement.prototype.play = function () {
        if (this.src.endsWith("/gio.webm") || this.src.endsWith("/kit.webm")) {
          this.dataset["blocked"] = "true";
          const reason = this.src.endsWith("/kit.webm") ? "AbortError" : "NotAllowedError";
          return Promise.reject(new DOMException("Local playback denied", reason));
        }
        return play.call(this);
      };
    });
    const { hero, next, verify } = await localLife(page);
    const video = hero.locator("video");
    const still = hero.getByRole("img");
    await expect(video).toHaveAttribute("data-blocked", "true");
    await expect(video).not.toHaveAttribute("src", /.+/);
    await expect(video).toHaveCSS("opacity", "0");
    await expect(still).toHaveAttribute("alt", "Gio Katz");
    await still.evaluate((img: HTMLImageElement) => img.decode());
    await expect(page.locator("#life-intent")).toBeEditable();
    await next({ who: "kit" });
    await expect(still).toHaveAttribute("alt", "Kit Mwangi");
    await expect(video).toHaveAttribute("data-blocked", "true");
    await expect(video).not.toHaveAttribute("src", /.+/);
    await next({ who: "merle" });
    await expect(video).toHaveAttribute("data-playing", "true");
    verify();
  });

  test("a short keyboard viewport keeps the cut clear of the draft and the caret", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 430 });
    const { hero, next, verify } = await localLife(page);
    const reply = page.locator("#life-intent");
    await reply.fill("I ask for a name.");
    await reply.evaluate((el: HTMLTextAreaElement) => el.setSelectionRange(5, 5));
    const rows = [];
    for (const [who, label] of [
      ["gio", "Gio Katz"],
      ["kit", "Kit Mwangi"],
      ["tavi", "Tavi Yoo"],
      ["harlan", "Harlan Poe"],
      ["inez", "Inez Solano"],
      ["lenora", "Lenora Winn"],
      ["gio", "Downstairs bar"],
    ] as const) {
      await next(label === "Downstairs bar" ? { who, cut: "look" } : { who });
      await expect(hero.getByRole("heading")).toHaveText(label);
      await expect(reply).toBeFocused();
      expect(await reply.evaluate((e: HTMLTextAreaElement) => e.selectionStart)).toBe(5);
      rows.push(await hero.evaluate((e) => e.clientHeight));
      await expect(reply).toBeInViewport({ ratio: 0.95 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      );
    }
    await page.keyboard.type(" again");
    await expect(reply).toHaveValue("I ask again for a name.");
    expect(Math.max(...rows) - Math.min(...rows)).toBeLessThanOrEqual(1);
    verify();
  });

  test("the sticky header can hide a face still inside the browser viewport", async ({ page }) => {
    const seen = requests(page);
    await page.setViewportSize({ width: 390, height: 481 });
    const { hero, verify, next } = await localLife(page);
    const video = hero.locator("video");
    const input = page.locator("#life-intent");
    await expect(video).toHaveAttribute("data-playing", "true");
    await input.fill("I wait for the rest.");
    // Scrolling a third of the frame past the mast keeps the entire box
    // in the viewport while hiding the eyes.
    await hero.evaluate((node) =>
      window.scrollTo({ top: node.clientHeight / 3, behavior: "instant" }),
    );
    await expect(hero).toBeInViewport({ ratio: 0.99 });
    await expect(video).toHaveJSProperty("paused", true);
    await expect(video).toHaveJSProperty("ended", false);
    // Leave the bottom edge of the hero inside the viewport, but behind
    // the opaque masthead. Ordinary viewport intersection still reports it.
    await hero.evaluate((node) => {
      const mast = document.querySelector(".life-mast")!.getBoundingClientRect();
      window.scrollBy({
        top: node.getBoundingClientRect().bottom - mast.bottom / 2,
        behavior: "instant",
      });
    });
    await expect(hero).toBeInViewport();
    await expect(video).toHaveJSProperty("paused", true);
    await next({ who: "merle" });
    await hero.getByRole("img").evaluate((image: HTMLImageElement) => image.decode());
    await expect(hero.getByRole("heading")).toHaveText("Merle Cade");
    await expect(hero).toBeInViewport();
    await expect(video).not.toHaveAttribute("src", /.+/);
    expect(seen.some((url) => url.endsWith("/merle.webm"))).toBe(false);
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
    await expect(video).toHaveAttribute("data-playing", "true");
    await expect(input).toBeFocused();
    await expect(input).toHaveValue("I wait for the rest.");
    verify();
  });

  test("a hidden tab or a covered portrait suspends the same take", async ({ page }) => {
    const seen = requests(page);
    await page.addInitScript(() =>
      Object.defineProperty(document, "hidden", { configurable: true, value: true }),
    );
    const { hero, verify } = await localLife(page);
    const video = hero.locator("video");
    await hero.getByRole("img").evaluate((e: HTMLImageElement) => e.decode());
    await expect(video).not.toHaveAttribute("src", /.+/);
    expect(seen).toEqual([]);
    function hide(hidden: boolean) {
      return page.evaluate((hidden) => {
        Object.defineProperty(document, "hidden", { configurable: true, value: hidden });
        document.dispatchEvent(new Event("visibilitychange"));
      }, hidden);
    }
    await hide(false);
    await expect(video).toHaveAttribute("data-playing", "true");
    for (const reason of ["tab", "cover", "offscreen", "pagehide"] as const) {
      const change = (stop: boolean) =>
        reason === "tab"
          ? hide(stop)
          : reason === "cover"
            ? hero.evaluate((h, on) => {
                h.toggleAttribute("inert", on);
              }, stop)
            : reason === "offscreen"
              ? hero.evaluate((node, on) => {
                  node.style.transform = on ? "translateY(-200vh)" : "";
                }, stop)
              : page.evaluate((stop) => {
                  window.dispatchEvent(new Event(stop ? "pagehide" : "pageshow"));
                }, stop);
      await change(true);
      await expect(video).toHaveJSProperty("paused", true);
      if (reason === "pagehide") {
        // A closing sheet in the outgoing page must not restart playback.
        await hero.evaluate((node) => {
          node.toggleAttribute("inert", true);
          node.toggleAttribute("inert", false);
        });
      }
      const time = await video.evaluate((v: HTMLVideoElement) => v.currentTime);
      await page.waitForTimeout(130);
      expect(await video.evaluate((v: HTMLVideoElement) => v.currentTime)).toBe(time);
      await change(false);
      await expect(video).toHaveJSProperty("paused", false);
    }
    verify();
  });
}
