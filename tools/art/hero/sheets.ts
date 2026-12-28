import { pictures } from "./renderer";

/** Only local fixture tools import these assets. The offline viewer bundles
 * its own copy and the game build has no references to them. */
export function sheets() {
  return pictures(
    new URL("./head.webp", import.meta.url).href,
    new URL("./outfit.webp", import.meta.url).href,
    new URL("./crown.webp", import.meta.url).href,
    new URL("./hide.webp", import.meta.url).href,
    new URL("./hands.webp", import.meta.url).href,
    new URL("./hardware.webp", import.meta.url).href,
  );
}
