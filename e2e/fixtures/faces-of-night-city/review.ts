import { expect, test } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import { localLife } from "./browser";
import type { Person } from "./campaign";

/** Optional captures against the shipping Life screen, using identical ledger
 * snapshots on both revisions. Run with FACES_REVIEW pointing at a local directory. */
export function review(output: string) {
  if (process.env["FACES_COMPARE"]) measure(output, true);
  measure(output, false);
}

function measure(output: string, baseline: boolean) {
  const version = baseline ? "before" : "after";
  test("review the conversation camera " + version, async ({ page }, testInfo) => {
    const folder = output + "/" + version + "-" + testInfo.repeatEachIndex;
    await mkdir(folder, { recursive: true });
    if (baseline) {
      // Use the actual old component on the same Vite server. The only
      // source substitution resolves its relative imports in the new location.
      const original = execFileSync(
        "git",
        ["show", "bfc761da7f3c:src/features/life/SceneHero.tsx"],
        { encoding: "utf8" },
      );
      await mkdir("faces.local/comparison", { recursive: true });
      await writeFile(
        "faces.local/comparison/SceneHero.tsx",
        original.replaceAll('"./', '"@/features/life/'),
      );
      await page.route("**/src/features/life/SceneHero.tsx*", (route) =>
        route.fulfill({
          contentType: "application/javascript",
          body: 'export {SceneHero} from "/faces.local/comparison/SceneHero.tsx"',
        }),
      );
    }
    test.setTimeout(150000);
    const mobile = testInfo.project.name === "phone";
    const width = mobile ? 390 : 1366;
    const file = (title: string) => folder + "/" + width + "-" + title;
    await page.setViewportSize({ width, height: mobile ? 844 : 768 });
    await page.addInitScript(() => {
      performance.setResourceTimingBufferSize(16000);
      const observer = new MutationObserver(() => {
        const hero = document.querySelector<HTMLImageElement>(".life-hero > img");
        if (!hero) return;
        observer.disconnect();
        performance.mark("hero-dom");
        hero.setAttribute("elementtiming", "life-portrait");
        new PerformanceObserver((list) => {
          for (const e of list.getEntries()) {
            if ((e as PerformanceEntry & { identifier?: string }).identifier === "life-portrait") {
              performance.mark("life-pixels", { startTime: e.startTime });
            }
          }
        }).observe({ type: "element", buffered: true });
        const video = document.querySelector<HTMLVideoElement>(".life-hero video");
        video?.requestVideoFrameCallback?.((now, metadata) => {
          performance.mark("first-movement", { startTime: metadata.expectedDisplayTime || now });
        });
        void hero.decode().then(() => requestAnimationFrame(() => performance.mark("hero-paint")));
      });
      observer.observe(document, { childList: true, subtree: true });
    });
    const { hero, next, verify } = await localLife(page);
    await expect(hero.getByRole("heading")).toHaveText("Gio Katz");
    await expect(hero.locator("video")).toHaveCount(baseline ? 0 : 1);
    const trace = await page.evaluate(async () => {
      const frames: number[] = [];
      const deadline = performance.now() + 4950;
      let last = 0;
      await new Promise<void>((resolve) => {
        function tick(now: number) {
          if (last) frames.push(now - last);
          last = now;
          if (now < deadline) requestAnimationFrame(tick);
          else resolve();
        }
        requestAnimationFrame(tick);
      });
      const mark = (name: string) => performance.getEntriesByName(name)[0]?.startTime;
      const poster = mark("hero-paint")!;
      const first = mark("hero-dom")!;
      const movement = mark("first-movement");
      const paint = mark("life-pixels");
      const video = document.querySelector<HTMLVideoElement>(".life-hero video");
      const quality = video?.getVideoPlaybackQuality();
      const room = document
        .querySelector<HTMLElement>(".life-hero .faces-room")
        ?.style.getPropertyValue("--room");
      frames.sort((a, b) => a - b);
      return {
        fcp: mark("first-contentful-paint"),
        first,
        poster,
        posterDelay: poster - first,
        paintDelay: paint && paint - first,
        motionDelay: movement && movement - first,
        total: quality?.totalVideoFrames,
        dropped: quality?.droppedVideoFrames,
        frames: frames.length,
        median: frames[Math.floor(frames.length * 0.5)],
        p95: frames[Math.floor(frames.length * 0.95)],
        slow: frames.filter((t) => t > 34).length,
        resources: (performance.getEntriesByType("resource") as PerformanceResourceTiming[])
          .filter(
            (r) =>
              r.name.includes("/images/") &&
              (/gio-katz|faces-of-night-city\//.test(r.name) ||
                room?.includes(new URL(r.name).pathname)),
          )
          .map((r) => [new URL(r.name).pathname, r.encodedBodySize, r.duration]),
      };
    });
    await page.screenshot({ path: file("gio.png"), scale: "css" });
    for (const [who, title] of [
      ["merle", "Merle Cade"],
      ["harlan", "Harlan Poe"],
      ["keeper", "Mama Ishii"],
      ["kit", "Kit Mwangi"],
    ] as const) {
      await next({ who });
      await expect(hero.getByRole("heading")).toHaveText(title);
      await hero.locator(":scope > img").evaluate((e: HTMLImageElement) => e.decode());
      await page.waitForTimeout(2350);
      await page.screenshot({ path: file(who + ".png"), scale: "css" });
    }
    const cuts = await page.evaluate(async () => {
      const changes: number[] = [];
      const old: HTMLVideoElement[] = [];
      for (let i = 0; i < 24; i++) {
        const who: Person = i % 2 ? "tavi" : "gio";
        const take = document.querySelector<HTMLVideoElement>(".life-hero video");
        if (take) old.push(take);
        const before = performance.now();
        window.dispatchEvent(new CustomEvent("next-shot", { detail: { who } }));
        await new Promise<void>((resolve, reject) => {
          const check = () => {
            const img = document.querySelector<HTMLImageElement>(".life-hero > img");
            if (img?.src.includes(who) && img.complete && img.naturalWidth) resolve();
            else if (performance.now() - before > 2500) reject(new Error("missed cut " + who));
            else requestAnimationFrame(check);
          };
          requestAnimationFrame(check);
        });
        changes.push(performance.now() - before);
        await new Promise((resolve) => setTimeout(resolve, 130));
      }
      return {
        changes,
        unreleased: old.filter((v) => v.isConnected || v.hasAttribute("src") || !v.paused).length,
      };
    });
    await next({ who: "gio", cut: "look" });
    await expect(hero.getByRole("heading")).toHaveText("Downstairs bar");
    await page.waitForTimeout(400);
    await page.screenshot({ path: file("venue.png"), scale: "css" });
    expect(cuts.unreleased).toBe(0);
    await expect(hero.locator("video")).toHaveCount(0);
    await writeFile(
      file("timings.json"),
      JSON.stringify({ ...trace, cuts: cuts.changes, unreleased: cuts.unreleased }, null, 2),
    );
    verify();
  });
}
