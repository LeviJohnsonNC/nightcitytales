import { describe, expect, it } from "vitest";
import { pinBox, pinOffset, placeCallout } from "../calloutPlacement";

const card = { width: 120, height: 60 };
const board = { width: 390, height: 380 };

describe("where the information card goes", () => {
  it("sits over the person when there is room", () => {
    expect(placeCallout({ left: 200, top: 200 }, { left: 200, top: 280 }, card, board)).toEqual({
      mode: "above",
      left: 200,
      top: 200,
    });
  });

  it("goes under the feet, never across the body, when there is no room above", () => {
    const p = placeCallout({ left: 200, top: 90 }, { left: 200, top: 170 }, card, board);
    expect(p.mode).toBe("below");
    expect(p.top).toBeGreaterThanOrEqual(170);
  });

  it("goes beside the person when there is room neither above nor below", () => {
    const p = placeCallout({ left: 100, top: 90 }, { left: 100, top: 340 }, card, board);
    expect(p.mode).toBe("beside");
    expect(Math.abs(p.left - 100)).toBeGreaterThanOrEqual(card.width / 2 + 22);
  });

  it("keeps off the board's controls and caption as measured, not a fixed band", () => {
    const caption = { left: 0, top: 50, right: 280, bottom: 90 };
    const p = placeCallout({ left: 130, top: 140 }, { left: 130, top: 220 }, card, board, [
      caption,
    ]);
    expect(p.mode).toBe("below");
    // and with the caption elsewhere, the same card sits above
    expect(
      placeCallout({ left: 330, top: 160 }, { left: 330, top: 240 }, card, board, [caption]).mode,
    ).toBe("above");
  });

  it("stays inside the board's sides", () => {
    const p = placeCallout({ left: 5, top: 200 }, { left: 5, top: 280 }, card, board);
    expect(p.left - card.width / 2).toBeGreaterThanOrEqual(8);
  });
});

describe("the card and the people around it", () => {
  it("prefers a clear place that covers nobody, and covers someone only when it must", () => {
    const you = { left: 180, top: 180, right: 220, bottom: 250 };
    // no room above: below would land on the player, so it goes beside instead
    const p = placeCallout({ left: 200, top: 60 }, { left: 200, top: 150 }, card, board, [], [you]);
    expect(p.mode).toBe("beside");
    // crowded all round: still placed, on the fewest people
    const crowd = [0, 1, 2, 3].map((i) => ({
      left: i * 100,
      top: 0,
      right: i * 100 + 99,
      bottom: 380,
    }));
    expect(
      placeCallout({ left: 200, top: 200 }, { left: 200, top: 280 }, card, board, [], crowd),
    ).toBeTruthy();
  });
});

describe("Last Call route previews", () => {
  const stage = { width: 1122, height: 392 };
  const camera = { left: 760, top: 12, right: 1110, bottom: 62 };
  const message = { left: 24, top: 252, right: 686, bottom: 380 };
  const pins = [
    { left: 667, top: 94, right: 763, bottom: 126 },
    { left: 658, top: 144, right: 782, bottom: 176 },
    { left: 554, top: 35, right: 671, bottom: 67 },
  ];
  it("keeps the Shop bench stop clear of the opening combat message", () => {
    const bench = { left: 446, top: 137, right: 578, bottom: 165 };
    const placement = placeCallout(
      { left: 440, top: 155 },
      { left: 440, top: 234 },
      { width: 191, height: 74 },
      stage,
      [camera, message, bench],
    );
    expect(placement.mode).toBe("beside");
    expect(placement.left + 191 / 2).toBeLessThanOrEqual(bench.left);
  });
  it("slides past the starting ring when only one adjacent slot clears the controls", () => {
    const player = { left: 305, top: 109, right: 370, bottom: 189 };
    const bench = { left: 446, top: 137, right: 578, bottom: 165 };
    const placed = placeCallout(
      { left: 440, top: 155 },
      { left: 440, top: 234 },
      { width: 191, height: 74 },
      stage,
      [camera, message, bench],
      [player],
    );
    expect(placed.mode).toBe("beside");
    expect(
      placed.left + 95.5 <= player.left ||
        placed.left - 95.5 >= player.right ||
        placed.top + 37 <= player.top ||
        placed.top - 37 >= player.bottom,
    ).toBe(true);
  });
  it("keeps the Receiving card clear when all four initial choices collide", () => {
    const placement = placeCallout(
      { left: 716, top: 118 },
      { left: 716, top: 154 },
      { width: 280, height: 74 },
      stage,
      [camera, message, ...pins],
    );
    expect(placement.mode).toBe("beside");
    expect(placement.left - 140).toBeGreaterThanOrEqual(8);
    expect(placement.left + 140).toBeLessThanOrEqual(stage.width - 8);
    expect(placement.top - 37).toBeGreaterThanOrEqual(8);
    expect(placement.top + 37).toBeLessThanOrEqual(stage.height - 8);
    for (const box of [camera, message, ...pins]) {
      expect(
        placement.left - 140 >= box.right ||
          placement.left + 140 <= box.left ||
          placement.top - 37 >= box.bottom ||
          placement.top + 37 <= box.top,
      ).toBe(true);
    }
  });
  it("keeps a card on a short screen when a full-width message leaves no clear placement", () => {
    const placement = placeCallout(
      { left: 180, top: 120 },
      { left: 180, top: 150 },
      { width: 210, height: 82 },
      { width: 360, height: 180 },
      [{ left: 0, right: 360, top: 0, bottom: 148 }],
    );
    expect(placement.top + 41).toBeLessThanOrEqual(172);
  });
});

describe("objective labels in close views", () => {
  it("keeps Shop bench out from under the camera and the blocker", () => {
    const anchor = { x: 736, y: 46 };
    const avoid = [{ left: 754, right: 1104, top: 18, bottom: 56 }, pinBox({ x: 672, y: 20 }, 80)];
    const offset = pinOffset(anchor, 90, { width: 1122, height: 390 }, avoid)!;
    const box = pinBox({ x: anchor.x + offset.x, y: anchor.y + offset.y }, 90);
    for (const b of avoid)
      expect(
        box.right <= b.left - 4 ||
          box.left >= b.right + 4 ||
          box.top >= b.bottom + 4 ||
          box.bottom <= b.top - 4,
      ).toBe(true);
  });
  it("keeps an edge pin in bounds until its anchor pans offscreen", () => {
    const anchor = { x: 3, y: 9 };
    const offset = pinOffset(anchor, 104, board, [{ left: 0, right: 390, top: 0, bottom: 76 }])!;
    expect(anchor.x + offset.x).toBeGreaterThanOrEqual(57);
    expect(anchor.y + offset.y).toBeGreaterThanOrEqual(90);
    expect(pinOffset({ x: -1, y: 9 }, 104, board, [])).toBeNull();
  });
});
