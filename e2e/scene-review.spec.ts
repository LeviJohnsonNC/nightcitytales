/** Every kind of ground a fight can be on, drawn by the shipping renderer on `/scene-review`:
 * it finishes, it throws nothing, and its lights, damage and saved copy all still answer.
 * Leaves a picture of each for whoever reviews a change to how places look. Never creates a
 * campaign. */
import { expect, test } from "@playwright/test";
import { mkdir } from "node:fs/promises";

test.use({
  viewport: { width: 1440, height: 1000 },
  contextOptions: { reducedMotion: "reduce" },
  // Keep the trace without copying this image-heavy scene over and over.
  trace: { mode: "retain-on-failure", screenshots: false, snapshots: false, sources: false },
  launchOptions: {
    // CI has no GPU. Painting canvases on the CPU avoids stalls while atlases are sliced;
    // the scene itself still uses WebGL.
    args: ["--enable-unsafe-swiftshader", "--disable-accelerated-2d-canvas"],
  },
});

const SCENES = {
  "city block": "place=intersection&seed=8",
  "service alley": "place=alley&seed=4",
  "residential street": "place=residential&seed=4",
  office: "place=office&seed=4",
  nightclub: "place=nightclub&seed=4",
  warehouse: "place=warehouse&seed=4",
  garage: "place=garage&seed=4",
  "an ordinary room": "room=bar&seed=4",
  "a place on the map": "at=g2",
  "the alley by a place": "at=g2&outside=alley&light=neon&things=fire",
  "a made-up room": "at=g2&inside=flat&light=dark&color=green&things=books",
};

for (const [name, scene] of Object.entries(SCENES))
  test(name, async ({ page, isMobile }, info) => {
    test.skip(isMobile, "One size is enough to hold a scene; the page itself is held on both.");
    test.setTimeout(180_000);
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(`/scene-review?${scene}&night=1&lights=1&reveal=0`, {
      waitUntil: "domcontentloaded",
    });
    const drawn = page.getByText("Scenery only · shared shipping renderer");
    await expect(drawn).toBeVisible({ timeout: 90_000 });
    const canvas = page.locator(".scene-review-canvas canvas");
    await expect(canvas).toHaveCount(1);
    // The page's own styling gives the canvas its size; without it every picture is a sliver.
    expect((await canvas.boundingBox())!.height).toBeGreaterThan(200);
    await canvas.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    await mkdir(info.outputDir, { recursive: true });
    const picture = async (as: string) => {
      await page.waitForTimeout(500);
      const clip = (await canvas.boundingBox())!;
      return page.screenshot({ path: info.outputPath(`${as}.png`), clip, scale: "css" });
    };
    const night = await picture("night");
    const lights = page.getByRole("checkbox", { name: "Lights", exact: true });
    if (await lights.count()) {
      await lights.uncheck();
      expect((await picture("lights-off")).equals(night)).toBe(false);
      await lights.check();
    }
    await page.getByRole("button", { name: "Save review", exact: true }).click();
    const cover = page.getByRole("combobox", { name: "Cover", exact: true });
    await cover.selectOption("destroyed");
    expect((await picture("destroyed")).equals(night)).toBe(false);
    await page.getByRole("button", { name: "Load review", exact: true }).click();
    await expect(cover).toHaveValue("intact");
    await expect(
      page.getByText("Restored saved geometry, positions and damage.", { exact: true }),
    ).toBeVisible();
    await picture("restored");
    expect(errors).toEqual([]);
  });
