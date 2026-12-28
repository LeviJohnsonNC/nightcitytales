import { expect, it } from "vitest";
import { squaresOutline } from "../stage/outline";

it("draws every side of a square whose neighbor is not one of them, and no other", () => {
  const block = [
    { col: 0, row: 0 },
    { col: 1, row: 0 },
    { col: 0, row: 1 },
    { col: 1, row: 1 },
  ];
  expect(squaresOutline(block)).toHaveLength(8);
  expect(squaresOutline([{ col: 3, row: 3 }])).toHaveLength(4);
});
