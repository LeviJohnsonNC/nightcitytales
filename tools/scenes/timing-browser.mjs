/** Keep the two scene timing tools on the same renderer. Metal needs
 * Playwright's full Chromium on macOS. Preserve the headless default. */
import { chromium } from "playwright";

const metal = process.argv.includes("--metal");
export const density = process.argv.includes("--retina") ? 2 : 1;
export const positional = process.argv
  .slice(2)
  .filter((arg) => arg !== "--metal" && arg !== "--retina");

export function launchBrowser() {
  const options = metal
    ? {
        channel: "chromium",
        ignoreDefaultArgs: ["--enable-unsafe-swiftshader"],
        args: ["--enable-gpu", "--use-angle=metal"],
      }
    : { args: ["--enable-unsafe-swiftshader"] };
  return chromium.launch({
    ...options,
    ...(process.env.CHROMIUM && { executablePath: process.env.CHROMIUM }),
  });
}

export function verifyRenderer(renderer) {
  if (metal && (!/metal/i.test(renderer) || /swiftshader/i.test(renderer)))
    throw Error(`Expected Metal, got ${renderer}`);
}
