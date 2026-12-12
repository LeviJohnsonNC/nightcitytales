import type { ShiftLook } from "./lastCallAppearance";

/** The dispatcher wears a two-way headset and a lime staff lanyard. */
export const dispatcher: ShiftLook = {
  id: "dispatcher",
  color: "#cdff82",
  seam: "#328777",
  head: [
    ["#0d1e2f", "M2 14L6 5L13 1H23L29 7L30 19L24 26L15 31L5 27Z"],
    ["#1f5360", "M2 15L7 5L16 2L23 4L27 9L25 19L19 16L17 9L13 13L10 11Z"],
    ["#87f9bc", "M2 16L6 6L14 2L10 7L17 4L14 9L9 8ZM17 3L22 3L27 7L27 15L23 13L23 7Z"],
    ["#a7eaa5", "M3 17L16 14L11 20L5 20Z"],
    ["#cdff82", "M20 14L26 12L31 15L30 21L24 24L19 20ZM24 21L21 27L10 28V26L20 25Z"],
    ["#275365", "M22 16L27 15L28 19L23 21Z"],
    ["#fff7ba", "M8 24H14V28H8Z"],
  ],
};

/** Generated crews have one to three members. The faceplates deliberately
 * differ in outline and value, including under the red emergency lights. */
export const dispatchGuards: readonly ShiftLook[] = [
  {
    id: "arc",
    color: "#ff9878",
    seam: "#ad393c",
    head: [
      ["#130e20", "M1 11L8 4L20 1L28 6L31 15L27 25L18 31L6 28L2 23Z"],
      ["#c6bbb9", "M3 12L10 4L21 3L28 9L29 14L23 22L16 18L16 11Z"],
      ["#fff6dc", "M2 12L10 4L21 3L17 7L24 6L18 10L9 10ZM4 21L15 22L22 26L16 29L6 26Z"],
      ["#412438", "M2 12L17 9L22 14L17 20L3 19ZM24 12L29 15L24 20L21 18Z"],
      ["#ff4750", "M1 14L18 12L21 15L16 18L2 18ZM22 17L25 14L26 17L24 19Z"],
      ["#fff9cf", "M2 15L15 14L12 17H2Z"],
    ],
  },
  {
    id: "cross",
    color: "#cc9dff",
    seam: "#65377d",
    head: [
      ["#191426", "M0 10L10 4L17 2L27 6L29 15L32 19L26 30H8L4 18Z"],
      ["#8047aa", "M1 10L10 5L18 3L26 7L28 14L17 11L8 13ZM8 19L18 22L25 18L29 24L18 29L8 27Z"],
      ["#d7b7ff", "M0 10L10 5L18 3L15 7L24 9L4 12ZM24 24L29 20L28 28L17 30Z"],
      ["#452339", "M1 15L12 10L22 15L16 22L2 19Z"],
      ["#ff4370", "M2 11L12 14L17 10L22 13L16 16L19 21L11 17L4 21L1 18L7 15Z"],
      ["#ffe5b4", "M6 16L12 14L16 16L11 18Z"],
    ],
  },
  {
    id: "crest",
    color: "#ffbd44",
    seam: "#b34224",
    head: [
      ["#1e1322", "M3 17L8 9L22 6L29 15L27 25L16 31L5 28Z"],
      ["#ae3923", "M2 17L7 6L20 2L30 1L25 9L12 14L8 20Z"],
      ["#ffbd44", "M1 13L7 5L14 2L12 6L21 1L20 4L30 0L23 7L7 13ZM18 15L27 11L25 20L18 25Z"],
      ["#fff2bc", "M4 10L9 4L14 3L9 8L18 5L13 9ZM22 16L25 13L23 18Z"],
      ["#b13134", "M1 17L15 13L18 18L8 23L3 21ZM6 25L17 23L14 29L7 28Z"],
      ["#ffec96", "M1 18L13 16L8 20L2 20Z"],
    ],
  },
];
