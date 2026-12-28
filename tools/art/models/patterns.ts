import type { MATERIALS } from "@/features/likeness/models/wardrobe";
import type { Sections } from "./mesh";

export type Cut = Exclude<keyof typeof MATERIALS, "moto">;
export type Pattern = {
  // Front centre, start of neck, source row at shoulders, body row at hem.
  centre: number;
  chin: number;
  shoulder: number;
  hem: number;
  // Usable half-widths at shoulder, underarm, waist and cuff.
  span: readonly [number, number, number, number];
  // Height in the bind pose, from neckline to hem. Thickness in mm.
  top: number;
  base: number;
  fullness: number;
  // Source row, outside and inside of the right sleeve.
  arm?: Sections;
};
export const patterns: Record<Cut, Pattern> = {
  duster: {
    centre: 443,
    chin: 66,
    shoulder: 167,
    hem: 875,
    span: [291, 222, 184, 226],
    top: 1574,
    base: 1011,
    fullness: 8,
    arm: [
      [154, 138, 178],
      [222, 106, 197],
      [362, 87, 182],
      [463, 64, 170],
      [603, 38, 142],
      [752, 32, 122],
      [864, 31, 111],
    ],
  },
  worker: {
    centre: 444,
    chin: 77,
    shoulder: 143,
    hem: 869,
    span: [283, 234, 184, 220],
    top: 1551,
    base: 1014,
    fullness: 5,
    arm: [
      [162, 141, 182],
      [245, 114, 161],
      [356, 69, 135],
      [449, 56, 174],
      [572, 29, 151],
      [702, 32, 142],
      [850, 29, 108],
    ],
  },
  street: {
    centre: 446,
    chin: 87,
    shoulder: 211,
    hem: 874,
    span: [306, 219, 209, 204],
    top: 1565,
    base: 1010,
    fullness: 9,
    arm: [
      [190, 133, 218],
      [258, 96, 178],
      [350, 71, 171],
      [458, 61, 188],
      [610, 33, 158],
      [753, 24, 135],
      [869, 31, 122],
    ],
  },
  formal: {
    centre: 447,
    chin: 68,
    shoulder: 116,
    hem: 863,
    span: [288, 223, 193, 232],
    top: 1556,
    base: 921,
    fullness: 0,
    arm: [
      [130, 151, 181],
      [197, 116, 170],
      [275, 98, 168],
      [399, 77, 185],
      [570, 43, 154],
      [772, 21, 106],
      [866, 24, 94],
    ],
  },
  field: {
    centre: 447,
    chin: 61,
    shoulder: 158,
    hem: 853,
    span: [280, 221, 202, 219],
    top: 1571,
    base: 996,
    fullness: 13,
    arm: [
      [135, 188, 207],
      [189, 130, 198],
      [260, 93, 180],
      [411, 54, 177],
      [563, 41, 153],
      [772, 19, 105],
      [855, 16, 88],
    ],
  },
  ribbed: {
    centre: 449,
    chin: 91,
    shoulder: 103,
    hem: 862,
    span: [298, 289, 240, 265],
    top: 1526,
    base: 1036,
    fullness: -11,
  },
  clubber: {
    centre: 444,
    chin: 41,
    shoulder: 129,
    hem: 856,
    span: [172, 251, 198, 239],
    top: 1569,
    base: 1036,
    fullness: -12,
  },
  hoodie: {
    centre: 443,
    chin: 119,
    shoulder: 168,
    hem: 853,
    span: [296, 228, 213, 224],
    top: 1552,
    base: 984,
    fullness: 9,
    arm: [
      [151, 150, 207],
      [219, 99, 171],
      [298, 69, 163],
      [399, 54, 167],
      [503, 43, 158],
      [612, 28, 141],
      [714, 23, 132],
      [797, 36, 126],
      [852, 44, 117],
    ],
  },
  shell: {
    centre: 445,
    chin: 43,
    shoulder: 144,
    hem: 835,
    span: [253, 222, 171, 217],
    top: 1572,
    base: 1040,
    fullness: -7,
    arm: [
      [137, 151, 193],
      [192, 110, 175],
      [250, 83, 185],
      [357, 80, 177],
      [449, 62, 149],
      [577, 46, 127],
      [710, 33, 97],
      [844, 27, 76],
    ],
  },
};
