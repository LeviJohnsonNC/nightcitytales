import { expect, test } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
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
  const contacts = process.env["FACES_COMPARE"] === "contacts";
  test("review the conversation camera " + version, async ({ page }, testInfo) => {
    const folder = output + "/" + version + "-" + testInfo.repeatEachIndex;
    await mkdir(folder, { recursive: true });
    if (baseline || contacts) {
      // Keep both sides of the contact comparison on the same server and
      // module path depth. Use the previous published camera, not just a
      // hidden video. The two face modules stay relative to that camera.
      const where = "faces.local/comparison/" + version;
      await mkdir(where + "/faces", { recursive: true });
      const base = contacts ? "e19283738b76" : "bfc761da7f3c";
      const files = contacts
        ? ["SceneHero.tsx", "faces/shot.ts", "faces/faces.css"]
        : ["SceneHero.tsx"];
      for (const file of files) {
        const path = "src/features/life/" + file;
        const source = baseline
          ? execFileSync("git", ["show", base + ":" + path], { encoding: "utf8" })
          : await readFile(path, "utf8");
        const local =
          file === "SceneHero.tsx"
            ? source
                .replaceAll('"./', '"@/features/life/')
                .replace('"@/features/life/faces/shot"', '"./faces/shot"')
                .replace('"@/features/life/faces/faces.css"', '"./faces/faces.css"')
            : source.replaceAll('"../scene', '"@/features/life/scene');
        await writeFile(where + "/" + file, local);
      }
      await page.route("**/src/features/life/SceneHero.tsx*", (route) =>
        route.fulfill({
          contentType: "application/javascript",
          body: 'export {SceneHero} from "/' + where + '/SceneHero.tsx"',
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
    const subject = contacts ? "yuri" : "gio";
    const { hero, next, verify } = await localLife(page, { who: subject });
    await expect(hero.getByRole("heading")).toHaveText(contacts ? "Yuri Pastrana" : "Gio Katz");
    await expect(hero.locator("video")).toHaveCount(baseline ? 0 : 1);
    const trace = await page.evaluate(async (contacts) => {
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
              (r.name.includes(contacts ? "yuri-pastrana" : "gio-katz") ||
                r.name.includes("/faces-of-night-city/") ||
                room?.includes(new URL(r.name).pathname)),
          )
          .map((r) => [new URL(r.name).pathname, r.encodedBodySize, r.duration]),
      };
    }, contacts);
    await page.screenshot({ path: file(subject + ".png"), scale: "css" });
    const gallery = contacts
      ? ([] as const)
      : ([
          ["merle", "Merle Cade"],
          ["harlan", "Harlan Poe"],
          ["keeper", "Mama Ishii"],
          ["kit", "Kit Mwangi"],
        ] as const);
    for (const [who, title] of gallery) {
      await next({ who });
      await expect(hero.getByRole("heading")).toHaveText(title);
      await hero.getByRole("img").evaluate((e: HTMLImageElement) => e.decode());
      await page.waitForTimeout(2350);
      await page.screenshot({ path: file(who + ".png"), scale: "css" });
    }
    const cuts = await page.evaluate(async (contacts) => {
      const changes: number[] = [];
      const old: HTMLVideoElement[] = [];
      for (let i = 0; i < 24; i++) {
        const who: Person = contacts ? (i % 2 ? "yuri" : "tally") : i % 2 ? "tavi" : "gio";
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
    }, contacts);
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
