/** The character review can also run on WebKit without changing the game's timing tools. */
import { webkit } from "playwright";
import { launchBrowser as chromium, positional as args } from "../../scenes/timing-browser.mjs";
export { density, verifyRenderer } from "../../scenes/timing-browser.mjs";

export const useWebKit = args.includes("--webkit");
if (useWebKit && process.argv.includes("--metal")) throw Error("Choose --webkit or --metal");
export const positional = args.filter((arg) => arg !== "--webkit");
export const launchBrowser = useWebKit ? () => webkit.launch() : chromium;
