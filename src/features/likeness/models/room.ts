/** Only common room surfaces justify an extra file. For the other
 * materials and portraits, library.ts downsamples the originals in memory. */
export const ROOM_SHEETS = new Set([
  "strand",
  "hide",
  "hardware",
  "hands",
  "outfit",
  "whiskers",
  "vex",
  "crown",
  "utility",
  "footwear",
]);
export const ROOM_WIDTH = 896;
export const ROOM_HEIGHT = 704;
