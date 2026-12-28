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
export type Mode = "board" | "room" | "portrait" | "brief";
/** The skirmish picker and mirror both show a single detailed figure.
 * Only the picker shares trimmed textures with its subsequent fight. */
export const singleModel = (mode: Mode) => mode === "portrait" || mode === "brief";

// The phone insert still needs the full face, weapon and jacket. Fine
// fibres and secondary fittings sample much smaller areas of the frame.
const PHONE_TRIMS = new Set(["strand", "crown", "hands", "whiskers", "utility", "footwear"]);
export function compactSheet(name: string, mode: Mode, shortEdge: number) {
  return mode === "room"
    ? ROOM_SHEETS.has(name)
    : (mode === "board" || mode === "brief") && shortEdge <= 500 && PHONE_TRIMS.has(name);
}

export const ROOM_WIDTH = 896;
export const ROOM_HEIGHT = 704;
