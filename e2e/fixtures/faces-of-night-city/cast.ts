import { expect, test } from "@playwright/test";
import { localLife } from "./browser";
import { checkHands, frame } from "./frames";
import { fixers } from "./contacts";
import type { Person } from "./campaign";

export function cast(folder?: string) {
  const venues: Record<string, Person[]> = {
    "Club Atlantis": ["gio", "tavi", "lenora"],
    "Woodland Park": ["harlan", "ayu", "inez"],
    "Standing cast": ["kit", "ilsa"],
    "Fixer portraits": Object.keys(fixers) as Person[],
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
          const recurring = who === "kit" || who === "ilsa" || who in fixers;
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
