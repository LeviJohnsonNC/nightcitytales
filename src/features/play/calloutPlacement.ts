import type { Point } from "@/engine";

/**
 * Where the battlefield's information card goes, in the board's own pixels.
 *
 * Presentation only. The card belongs to a person or a square, so it should sit
 * next to it without covering it, the board's controls or the board's edges:
 *
 *   above   over the head (or the square), the default
 *   below   under the feet, when there is no room above
 *   beside  to the side with more room, when there is room neither above nor below
 *
 * Before this, "no room above" hung the card a fixed 56 px under the head anchor,
 * which on a phone put it across the body of the person it was about, and "room"
 * was a fixed 56 px band that missed the place caption on a narrow screen.
 */
export type CalloutMode = "above" | "below" | "beside";

export interface CalloutPlacement {
  mode: CalloutMode;
  /** The card's centre, left to right. */
  left: number;
  /** above: the card's bottom; below: its top; beside: its middle. */
  top: number;
}

export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** With nothing measured, the band at the top of the board kept for its controls. */
export const CALLOUT_TOP = 56;
const EDGE = 8;
const GAP = 10;
/** Half a person's width on screen, which a card beside them keeps clear of. */
const BODY = 22;

export function placeCallout(
  /** Over the head, or just above a square. */
  over: { left: number; top: number },
  /** Under the feet, or just below the square; the same as `over` when unknown. */
  under: { left: number; top: number },
  card: { width: number; height: number },
  board: { width: number; height: number },
  /** Reserved screen space, including controls, objective pins and the combat message. */
  controls: readonly Box[] = [{ left: 0, top: 0, right: board.width, bottom: CALLOUT_TOP }],
  /** Everyone else on screen: covered only when every clear place covers someone. */
  people: readonly Box[] = [],
): CalloutPlacement {
  const centre = (x: number) =>
    Math.min(Math.max(x, EDGE + card.width / 2), board.width - EDGE - card.width / 2);
  const apart = (b: Box, c: Box) =>
    b.right <= c.left || c.right <= b.left || b.bottom <= c.top || c.bottom <= b.top;
  const clear = (b: Box) =>
    b.top >= EDGE && b.bottom <= board.height - EDGE && controls.every((c) => apart(b, c));
  const at = (mode: CalloutMode, left: number, top: number): Box => {
    const y = mode === "above" ? top - card.height : mode === "below" ? top : top - card.height / 2;
    return {
      left: left - card.width / 2,
      right: left + card.width / 2,
      top: y,
      bottom: y + card.height,
    };
  };
  const candidates: CalloutPlacement[] = [
    { mode: "above", left: centre(over.left), top: over.top },
    { mode: "below", left: centre(under.left), top: under.top + GAP },
  ];
  const middle = Math.min(
    Math.max((over.top + under.top) / 2, EDGE + card.height / 2),
    board.height - EDGE - card.height / 2,
  );
  candidates.push(
    { mode: "beside", left: under.left + BODY + GAP + card.width / 2, top: middle },
    { mode: "beside", left: under.left - BODY - GAP - card.width / 2, top: middle },
  );
  // the first clear place that covers nobody, else the clear place covering fewest
  let best: { c: CalloutPlacement; covered: number } | null = null;
  for (const c of candidates) {
    const b = at(c.mode, c.left, c.top);
    if (b.left < EDGE - 0.5 || b.right > board.width - EDGE + 0.5 || !clear(b)) continue;
    const covered = people.filter((p) => !apart(b, p)).length;
    if (!covered) return c;
    if (!best || covered < best.covered) best = { c, covered };
  }
  if (best) return best.c;
  // Short boards can have obstacles on every side. Slide the card up to the
  // nearest free edge, without a tail that would point at the wrong square.
  // A free rectangle can always slide until it meets a boundary on each axis.
  const halfW = card.width / 2;
  const halfH = card.height / 2;
  const xs = new Set([centre(over.left), EDGE + halfW, board.width - EDGE - halfW]);
  const ys = new Set([middle, EDGE + halfH, board.height - EDGE - halfH]);
  for (const box of controls) {
    xs.add(box.left - halfW).add(box.right + halfW);
    ys.add(box.top - halfH).add(box.bottom + halfH);
  }
  let nearest: CalloutPlacement | undefined;
  let score = Infinity;
  for (const left of xs) {
    if (left < EDGE + halfW || left > board.width - EDGE - halfW) continue;
    for (const top of ys) {
      const b = at("beside", left, top);
      if (!clear(b)) continue;
      const covered = people.filter((p) => !apart(b, p)).length;
      const cost =
        covered * (board.width + board.height) + Math.hypot(left - over.left, top - middle);
      if (cost < score) {
        score = cost;
        nearest = { mode: "beside", left, top };
      }
    }
  }
  // Even on a board too crowded to fit the card, never push it below the message.
  return nearest ?? { mode: "beside", left: centre(over.left), top: middle };
}

export const pinBox = (centre: Point, width: number, height = 20): Box => ({
  left: centre.x - width / 2,
  right: centre.x + width / 2,
  top: centre.y - height / 2,
  bottom: centre.y + height / 2,
});

/** Keep a short leader whenever possible. A deliberate pan off the feature
 * drops its pin, rather than leaving a floating label at the edge. */
export function pinOffset(
  anchor: Point,
  width: number,
  board: { width: number; height: number },
  avoid: readonly Box[],
) {
  if (anchor.x < 0 || anchor.x > board.width || anchor.y < 0 || anchor.y > board.height)
    return null;
  const sign = anchor.y < board.height / 2 ? -1 : 1;
  const margin = width / 2 + 5;
  let best: Point | null = null;
  let score = Infinity;
  for (const distance of [26, 50, 74, 98]) {
    for (const direction of [sign, -sign]) {
      const y = anchor.y + direction * distance;
      if (y < 15 || y > board.height - 15) continue;
      for (const dx of [0, -width / 2, width / 2, -width, width]) {
        const x = Math.max(margin, Math.min(board.width - margin, anchor.x + dx));
        const pin = pinBox({ x, y }, width);
        const offset = { x: x - anchor.x, y: y - anchor.y };
        const overlap = avoid.reduce(
          (area, b) =>
            area +
            Math.max(0, Math.min(pin.right, b.right + 4) - Math.max(pin.left, b.left - 4)) *
              Math.max(0, Math.min(pin.bottom, b.bottom + 4) - Math.max(pin.top, b.top - 4)),
          0,
        );
        if (!overlap) return offset;
        if (overlap < score) {
          score = overlap;
          best = offset;
        }
      }
    }
  }
  return best;
}
