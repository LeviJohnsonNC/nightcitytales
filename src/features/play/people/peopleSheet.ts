/** How the drawn people are laid out on their sheets. The tool that draws them
 * (`tools/art/people`) and the board that shows them both read it from here. */

/** Every pose, in the order of its cells: the front view's row by row, then the back's. */
export const POSE_NAMES = [
  "idle",
  "readyPistol",
  "aimPistol",
  "firePistol",
  "readyRifle",
  "aimRifle",
  "fireRifle",
  "guard",
  "windup",
  "strike",
  "run1",
  "run2",
  "run3",
  "run4",
  "run5",
  "run6",
  "hurt",
  "fall",
  "dead",
  "cower",
  "handsUp",
  "talk",
  "phone",
  "point",
  "offer",
] as const;
export type PoseName = (typeof POSE_NAMES)[number];

/** One cell. `metre` is how many of its pixels a metre is, across the picture: a figure's
 * feet are on the ground at `foot`, half way along, and the top of an ordinary head is
 * `tall` above them. */
export const PERSON_CELL = { width: 192, height: 208, foot: 172, metre: 84, tall: 128 } as const;
export const SHEET_COLUMNS = 10;
export const SHEET = {
  width: SHEET_COLUMNS * PERSON_CELL.width,
  height: Math.ceil((POSE_NAMES.length * 2) / SHEET_COLUMNS) * PERSON_CELL.height,
} as const;

export const poseCell = (pose: PoseName, back: boolean): number =>
  POSE_NAMES.indexOf(pose) + (back ? POSE_NAMES.length : 0);

/** What a figure can be made of. The number is what its second sheet says at each pixel. */
export const MADE = {
  skin: 1,
  hair: 2,
  top: 3,
  inner: 4,
  bottom: 5,
  shoes: 6,
  leather: 7,
  trim: 8,
  metal: 9,
  glow: 10,
  dark: 11,
  white: 12,
  extra: 13,
  lip: 14,
} as const;
export type Made = keyof typeof MADE;
/** Kept this far apart, so nothing a decoder does can turn one into another. */
export const MADE_STEP = 17;
/** How bright a pixel is when what it is made of shows its own colour. */
export const FULL_LIGHT = 0.62;

/** Where the sheets live, for the tool that writes them. */
export const FULL_SHEETS = "public/images/people";

/** What a pose is held for: a long gun, a pistol, anything swung, anything at all. */
export const WEAPON_POSES: Record<PoseName, "long" | "pistol" | "melee" | "any" | "none"> = {
  idle: "none",
  readyPistol: "pistol",
  aimPistol: "pistol",
  firePistol: "pistol",
  readyRifle: "long",
  aimRifle: "long",
  fireRifle: "long",
  guard: "melee",
  windup: "melee",
  strike: "melee",
  run1: "any",
  run2: "any",
  run3: "any",
  run4: "any",
  run5: "any",
  run6: "any",
  hurt: "any",
  fall: "any",
  dead: "none",
  cower: "none",
  handsUp: "none",
  talk: "none",
  phone: "none",
  point: "none",
  offer: "none",
};
