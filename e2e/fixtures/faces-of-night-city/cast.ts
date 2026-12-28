import { expect, test } from "@playwright/test";
import { localLife } from "./browser";
import { checkHands, frame } from "./frames";
import { fixers, ripperdocs } from "./contacts";
import type { Person } from "./campaign";

export function cast(folder?: string) {
  framing();
  const venues: Record<string, Person[]> = {
    "Club Atlantis": ["gio", "tavi", "lenora"],
    "Woodland Park": ["harlan", "ayu", "inez"],
    "Standing cast": ["kit", "ilsa"],
    "Fixer portraits": Object.keys(fixers) as Person[],
    "Ripperdoc portraits": Object.keys(ripperdocs) as Person[],
    Xanadu: ["merle", "olin", "winnie", "zuzu"],
  };
  for (const [where, people] of Object.entries(venues)) {
    test(
      where + " keeps the sitting on each day and clears it on a room cut",
      async ({ page }, info) => {
        test.setTimeout(120000);
        const phone = info.project.name === "phone";
        await page.setViewportSize(
          phone ? { width: 390, height: 844 } : { width: 1366, height: 768 },
        );
        const { hero, next, verify } = await localLife(page, {
          who: people[0]!,
          day: 1,
          minute: 1315,
        });
        const clip = hero.locator("video");
        const reply = page.locator("#life-intent");
        await reply.fill("I’ll wait until you’re finished.");
        const still = hero.getByRole("img");
        const height = (await hero.boundingBox())!.height;
        for (const who of people) {
          const variants = new Set<string>();
          const recurring = who === "kit" || who === "ilsa" || who in fixers || who in ripperdocs;
          const days = recurring ? [1, 2, 3] : [1, 2];
          for (const day of days) {
            const id = who + (day === 1 ? "" : recurring ? "-" + day : "-alt");
            await next({ who, day, minute: 1315 });
            await expect(clip).toHaveAttribute(
              "src",
              "/images/faces-of-night-city/" + id + ".webm",
            );
            await expect(clip).toHaveAttribute("data-playing", "true");
            await expect(clip).toHaveAttribute("aria-hidden", "true");
            await expect(still).toHaveAttribute("alt", new RegExp(who, "i"));
            await still.evaluate((img: HTMLImageElement) => img.decode());
            if (day === 1 && (who === "olin" || who === "winnie" || who === "zuzu")) {
              await checkHands(hero, who);
            }
            const painting = (await still.getAttribute("src"))!;
            variants.add(painting);
            if (folder) {
              await frame(hero, 1.48);
              await page.waitForTimeout(260);
              await hero.screenshot({
                path: folder + "/" + info.project.name + "-" + id + ".png",
                scale: "css",
              });
            }
            if (where === "Woodland Park") {
              await next({ who, day, minute: 704 });
              await expect(still).toHaveAttribute("src", painting);
              await expect(hero).toHaveAttribute("data-hour", "day");
              const file = id + (who === "inez" ? "" : "-day");
              await expect(clip).toHaveAttribute(
                "src",
                "/images/faces-of-night-city/" + file + ".webm",
              );
              await expect(clip).toHaveAttribute("data-playing", "true");
              if (folder) {
                await frame(hero, 1.48);
                await page.waitForTimeout(260);
                await hero.screenshot({
                  path: folder + "/" + info.project.name + "-" + id + "-day.png",
                  scale: "css",
                });
              }
            }
            expect(Math.abs((await hero.boundingBox())!.height - height)).toBeLessThan(1);
            await expect(reply).toBeFocused();
            await expect(reply).toHaveValue("I’ll wait until you’re finished.");
          }
          expect(variants.size).toBe(days.length);
        }
        await next({ who: people[0]!, cut: "look" });
        await expect(clip).toHaveCount(0);
        await expect(hero).toHaveAttribute("data-portrait", "false");
        expect(Math.abs((await hero.boundingBox())!.height - height)).toBeLessThan(1);
        await expect(reply).toBeFocused();
        verify();
      },
    );
  }
}

// A point on each gesture, in the same 512-unit coordinates as its
// painted surface. Measure it through the browser's actual cover crop.
const details = [
  ["tally", 2, 278, 284], // counting finger
  ["dinh", 3, 136, 242], // ash
  ["rosalind", 1, 109, 307], // ring against the braid
  ["yuri", 1, 246, 463], // chain
  ["ana", 3, 116, 269], // index
  ["boro", 2, 188, 102], // ice
  ["meiling", 1, 112, 276], // stylus
  ["reg", 3, 53, 225], // steam at the cup
  ["ness", 3, 201, 267], // fingers on the rail
  ["priya", 2, 235, 290], // ring on the cloth
] as const;

function framing() {
  test("keeps gestures and names visible above a focused reply", async ({ page }, info) => {
    test.setTimeout(120000);
    const { hero, next, verify } = await localLife(page);
    const contacts = { ...fixers, ...ripperdocs };
    const reply = page.locator("#life-intent");
    const sizes =
      info.project.name === "phone"
        ? ([
            [320, 568],
            [844, 390],
          ] as const)
        : ([
            [1024, 1366],
            [1440, 640],
          ] as const);
    for (const [width, height] of sizes) {
      await page.setViewportSize({ width, height });
      await next({ who: "gio", cut: "look" });
      await expect(hero).toHaveAccessibleName("Downstairs bar");
      await reply.fill("I’m listening.");
      await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
      const original = (await hero.boundingBox())!.height;
      for (const [who, day, x, y] of details) {
        await next({ who, day, minute: 704 });
        const name = contacts[who][2];
        await expect(hero).toHaveAccessibleName(name);
        await expect(hero.getByRole("img")).toHaveAttribute("alt", name);
        await expect(hero.locator("video")).toHaveAttribute("data-playing", "true");
        const visible = await hero.evaluate(
          async (e, { x, y }) => {
            await document.fonts.ready;
            const frame = e.getBoundingClientRect();
            const video = e.querySelector("video")!;
            const box = video.getBoundingClientRect();
            const [u = 0, v = 0] = getComputedStyle(video)
              .objectPosition.split(" ")
              .map((n) => parseFloat(n) / 100);
            const scale = Math.max(box.width / video.videoWidth, box.height / video.videoHeight);
            const unit = (scale * video.videoWidth) / 512;
            const px = box.left + u * (box.width - scale * video.videoWidth) + x * unit;
            const py = box.top + v * (box.height - scale * video.videoHeight) + y * unit;
            const radius = 10 * unit;
            const range = document.createRange();
            range.selectNodeContents(e.querySelector("h1,h2")!);
            return (
              [box, frame].every(
                (r) =>
                  px - radius > r.left &&
                  px + radius < r.right &&
                  py - radius > r.top &&
                  py + radius < r.bottom,
              ) &&
              Array.from(range.getClientRects()).every(
                (r) =>
                  px + radius < r.left ||
                  px - radius > r.right ||
                  py + radius < r.top ||
                  py - radius > r.bottom,
              ) &&
              document.documentElement.scrollWidth <= innerWidth
            );
          },
          { x, y },
        );
        expect(visible, who + " at " + width).toBe(true);
        expect(
          Math.abs((await hero.boundingBox())!.height - original),
          who + " at " + width,
        ).toBeLessThan(1);
        await expect(reply).toBeFocused();
      }
    }
    await expect(reply).toHaveValue("I’m listening.");
    verify();
  });
}
