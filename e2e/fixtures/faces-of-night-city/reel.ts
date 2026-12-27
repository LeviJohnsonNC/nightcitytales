import { test, expect } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
import { localLife } from "./browser";
import type { Shot } from "./campaign";

/** Optional evidence. Capture the actual composited window in real time.
 * Browser timestamps keep the quiet holds intact between actor frames. */
export function reel(folder: string) {
  test("record the conversation reel", async ({ page }, info) => {
    test.setTimeout(120000);
    const phone = info.project.name === "phone";
    const size = phone ? { width: 390, height: 844 } : { width: 1366, height: 768 };
    await page.setViewportSize(size);
    const { hero, next, verify } = await localLife(page, { who: "gio", cut: "look" });
    const video = hero.locator("video");
    const caption = hero.getByRole("heading");
    const draft = page.locator("#life-intent");
    await expect(caption).toHaveText("Downstairs bar");
    await hero.getByRole("img").evaluate((e: HTMLImageElement) => e.decode());
    await page.evaluate(() => document.fonts.ready.then(() => {}));
    const dir = folder + "/" + info.project.name;
    await mkdir(dir, { recursive: true });
    const session = await page.context().newCDPSession(page);
    const frames: { file: string; stamp: number }[] = [];
    const writes: Promise<void>[] = [];
    const quality: { who: string; at: number; frames: number; dropped: number }[] = [];
    session.on("Page.screencastFrame", ({ data, sessionId, metadata }) => {
      const file = "frame-" + String(frames.length).padStart(4, "0") + ".jpg";
      frames.push({ file, stamp: metadata.timestamp! });
      writes.push(writeFile(dir + "/" + file, Buffer.from(data, "base64")));
      writes.push(session.send("Page.screencastFrameAck", { sessionId }).then(() => {}));
    });
    const note = async (who: string) => {
      quality.push({
        who,
        ...(await video.evaluate((v: HTMLVideoElement) => {
          const q = v.getVideoPlaybackQuality();
          return { at: v.currentTime, frames: q.totalVideoFrames, dropped: q.droppedVideoFrames };
        })),
      });
    };
    const go = async (shot: Shot, name: string) => {
      await next(shot);
      await expect(caption).toHaveText(name);
      await expect(video).toHaveAttribute("data-playing", "true");
    };
    try {
      await session.send("Page.startScreencast", {
        format: "jpeg",
        quality: 91,
        maxWidth: phone ? 585 : size.width,
        maxHeight: phone ? 1266 : size.height,
        everyNthFrame: 1,
      });
      await page.waitForTimeout(1020);
      await go({ who: "gio" }, "Gio Katz");
      await draft.focus();
      await draft.pressSequentially("I keep my voice low.", { delay: 91 });
      await expect(video).toHaveJSProperty("ended", true);
      await note("gio");
      await go({ who: "kit" }, "Kit Mwangi");
      await expect(draft).toBeFocused();
      await page.keyboard.type(" Who else knows?", { delay: 105 });
      await note("kit");
      await next({ who: "gio", cut: "look" });
      await expect(caption).toHaveText("Downstairs bar");
      await expect(video).toHaveCount(0);
      await expect(draft).toBeFocused();
      await expect(draft).toHaveValue("I keep my voice low. Who else knows?");
      await page.waitForTimeout(1350);
      await draft.clear();
      await draft.blur();
      for (const [who, name] of [
        ["merle", "Merle Cade"],
        ["harlan", "Harlan Poe"],
      ] as const) {
        await go({ who, minute: who === "harlan" ? 704 : 1315 }, name);
        await expect(video).toHaveJSProperty("ended", true);
        await note(who);
      }
      await next({ who: "keeper" });
      await expect(caption).toHaveText("Mama Ishii");
      await expect(video).toHaveCount(0);
      await hero.getByRole("img").evaluate((e: HTMLImageElement) => e.decode());
      await page.waitForTimeout(650);
    } finally {
      await session.send("Page.stopScreencast");
      await Promise.all(writes);
      await session.detach();
    }
    const list = frames.map(({ file, stamp }, i) => {
      const next = frames[i + 1];
      const duration = next ? Math.max(0.001, next.stamp - stamp) : 1.75;
      return "file " + file + "\noption framerate 120\nduration " + duration.toFixed(6);
    });
    await writeFile(
      dir + "/reel.ffconcat",
      ["ffconcat version 1.0", ...list, "file " + frames.at(-1)!.file, "option framerate 120"].join(
        "\n",
      ) + "\n",
    );
    await writeFile(dir + "/quality.json", JSON.stringify({ quality, frames }, null, 2));
    verify();
  });
}
