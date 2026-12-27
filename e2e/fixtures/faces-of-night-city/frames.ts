import { test, expect, type Locator } from "@playwright/test";
import { writeFile } from "node:fs/promises";
import { localLife } from "./browser";
import type { Person } from "./campaign";

// Seek only in optional still comparisons. Interaction tests and timing
// runs observe normal playback and never drive the performance.
export async function frame(hero: Locator, time: number) {
  const take = hero.locator("video");
  await expect(take).toHaveAttribute("data-playing", "true");
  await take.evaluate(async (video: HTMLVideoElement, target) => {
    video.pause();
    if (Math.abs(video.currentTime - target) < 0.001) return;
    const painted = new Promise<void>((resolve) =>
      video.addEventListener("seeked", () => resolve(), { once: true }),
    );
    video.currentTime = target;
    await painted;
  }, time);
}
export async function checkHands(hero: Locator, who: "olin" | "winnie" | "zuzu") {
  // These three gestures run along the bottom of the frame.
  // Check actual lettering against the visible hand, including
  // the crop of the 3:2 image in the desktop column.
  const clear = await hero.evaluate((e, who) => {
    const video = e.querySelector("video")!;
    const box = video.getBoundingClientRect();
    const range = document.createRange();
    range.selectNodeContents(e.querySelector("h1, h2")!);
    const letters = range.getBoundingClientRect();
    const width = Math.max(box.width, (box.height * video.videoWidth) / video.videoHeight);
    const anchor = parseFloat(getComputedStyle(video).objectPosition) / 100;
    const left = box.left + (box.width - width) * anchor;
    const x = left + ((who === "olin" ? 182 : who === "winnie" ? 151 : 293) / 512) * width;
    const radius = width * 0.045;
    const frame = e.getBoundingClientRect();
    return (
      x - radius > frame.left &&
      x + radius < frame.right &&
      (letters.left > x + radius || letters.right < x - radius)
    );
  }, who);
  expect(clear, "caption clear of " + who + "'s gesture").toBe(true);
}

export function lighting(folder: string) {
  test("review the light at the same beat in each room", async ({ page }, info) => {
    test.setTimeout(180000);
    const phone = info.project.name === "phone";
    const sizes = phone
      ? ([
          [390, 844],
          [320, 568],
          [844, 390],
          [430, 932],
        ] as const)
      : ([
          [1366, 768],
          [1024, 1366],
          [1440, 640],
          [768, 1024],
        ] as const);
    const { hero, next, verify } = await localLife(page);
    const report = [];
    for (const [width, height] of sizes) {
      await page.setViewportSize({ width, height });
      for (const [who, time] of [
        ["gio", 1.02],
        ["merle", 2.18],
        ["harlan", 0.423],
        ["ilsa", 0.46],
        ["olin", 0.58],
        ["winnie", 0.61],
        ["zuzu", 0.39],
        ["keeper", 0],
        ["door", 0],
      ] as const satisfies readonly [Person, number][]) {
        for (const [part, minute] of [
          ["day", 704],
          ["night", 1315],
        ] as const) {
          if (width !== 390 && width !== 1366 && part === "night") continue;
          await next({ who, minute });
          await expect(hero.getByRole("heading")).toContainText(
            who === "keeper" ? "Mama" : who === "door" ? /bouncer/i : new RegExp(who, "i"),
          );
          await expect(hero).toHaveAttribute("data-hour", part);
          await hero.getByRole("img").evaluate((el: HTMLImageElement) => el.decode());
          if (time) await frame(hero, time);
          await page.waitForTimeout(260);
          if (who === "olin" || who === "winnie" || who === "zuzu") await checkHands(hero, who);
          const file = folder + "/" + width + "-" + who + "-" + part;
          await hero.screenshot({ path: file + ".png", scale: "css" });
          const layout = await hero.evaluate((e) => {
            const loc = e.querySelector(".life-location")!.getBoundingClientRect();
            const picture = e.querySelector("img")!.getBoundingClientRect();
            return {
              height: e.clientHeight,
              text: Math.round(loc.right),
              art: [picture.x, picture.width, picture.height].map(Math.round),
              overflow: document.documentElement.scrollWidth > innerWidth,
            };
          });
          report.push({ width, who, part, ...layout });
          if (layout.overflow) throw new Error("horizontal overflow at " + file);
        }
      }
      await next({ who: "gio", cut: "look" });
      await expect(hero.getByRole("heading")).toHaveText("Downstairs bar");
      const roomHeight = (await hero.boundingBox())!.height;
      for (const record of report.filter((r) => r.width === width))
        expect(Math.abs(record.height - roomHeight)).toBeLessThan(1);
      report.push({ width, who: "room", height: roomHeight });
    }
    await writeFile(folder + "/" + info.project.name + ".json", JSON.stringify(report, null, 2));
    verify();
  });
}
