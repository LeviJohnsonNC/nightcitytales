import { test, expect } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
import { localLife } from "./browser";
import type { Shot } from "./campaign";
import { fixers, ripperdocs } from "./contacts";

/** Optional evidence. Capture the actual composited window in real time.
 * Browser timestamps keep the quiet holds intact between actor frames. */
export function reel(folder: string) {
  test("record the conversation reel", async ({ page }, info) => {
    const contacts = !!process.env["FACES_CONTACTS"];
    test.setTimeout(contacts ? 200000 : 120000);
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
    const quality: { who: string; stamp: number; at: number; frames: number; dropped: number }[] =
      [];
    session.on("Page.screencastFrame", ({ data, sessionId, metadata }) => {
      const file = "frame-" + String(frames.length).padStart(4, "0") + ".jpg";
      frames.push({ file, stamp: metadata.timestamp! });
      writes.push(writeFile(dir + "/" + file, Buffer.from(data, "base64")));
      writes.push(session.send("Page.screencastFrameAck", { sessionId }).then(() => {}));
    });
    const note = async (who: string) => {
      quality.push({
        who,
        stamp: Date.now() / 1000,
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
      const second = contacts ? "yuri" : "kit";
      await go({ who: second }, contacts ? fixers.yuri[2] : "Kit Mwangi");
      await expect(draft).toBeFocused();
      await page.keyboard.type(" Who else knows?", { delay: 105 });
      if (contacts) await expect(video).toHaveJSProperty("ended", true);
      await note(second);
      await next({ who: "gio", cut: "look" });
      await expect(caption).toHaveText("Downstairs bar");
      await expect(video).toHaveCount(0);
      await expect(draft).toBeFocused();
      await expect(draft).toHaveValue("I keep my voice low. Who else knows?");
      await page.waitForTimeout(1350);
      await draft.clear();
      await draft.blur();
      // Independent ledger snapshots. Each cut uses a real choice in
      // the day rotation, not a claim that one save contains every fixer.
      const cast = { ...fixers, ...ripperdocs };
      const program: [Shot, string][] = contacts
        ? [
            [{ who: "tally", day: 2 }, cast.tally[2]],
            [{ who: "dinh", day: 3 }, cast.dinh[2]],
            [{ who: "rosalind" }, cast.rosalind[2]],
            [{ who: "ana", minute: 704 }, cast.ana[2]],
            [{ who: "boro", day: 2 }, cast.boro[2]],
            [{ who: "meiling", day: 3 }, cast.meiling[2]],
            [{ who: "reg", day: 3, minute: 704 }, cast.reg[2]],
            [{ who: "ness", day: 3 }, cast.ness[2]],
            [{ who: "priya", day: 2 }, cast.priya[2]],
          ]
        : [
            [{ who: "merle", minute: 1315 }, "Merle Cade"],
            [{ who: "harlan", minute: 704 }, "Harlan Poe"],
          ];
      for (const [shot, name] of program) {
        await go(shot, name);
        await expect(video).toHaveJSProperty("ended", true);
        await note(shot.who + (shot.day ? "-" + shot.day : ""));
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
