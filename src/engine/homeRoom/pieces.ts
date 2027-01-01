import { panelStory, type Salvage } from "../panelSalvage";
/** Pieces that one place in the city sells and nobody will send you: getting one home, and
 * whether there is anywhere at home for it to go. */
import { unpack } from "./change";
import { goodOf, HOME_STEP, piecesAt, planOf, type Good } from "./goods";
import {
  fitOf,
  SIDES,
  squareUp,
  wallLength,
  type HomeRoom,
  type PurchaseOrigin,
  type Turn,
  type Wish,
} from "./room";

/** The meter follows the actual sitter. Never write this temporary glow over
 * the setting the player chose. */
export function cabOccupied(home: HomeRoom, onSeat: (id: number) => boolean) {
  return (
    home.items.some((i) => i.good === "cab_light") &&
    home.items.some((i) => ["sofa", "sectional", "backseat"].includes(i.good) && onSeat(i.id))
  );
}
export function hiredCab(home: HomeRoom): HomeRoom {
  return {
    ...home,
    items: home.items.map((i) => (i.good === "cab_light" ? { ...i, glow: 1 } : i)),
  };
}

/** Which of a place's pieces they have, stood somewhere or still in a box. */
export function piecesFrom(home: HomeRoom, place: string): Good[] {
  const have = new Set([...home.items, ...home.boxes].map((it) => it.good));
  return piecesAt(place).filter((g) => have.has(g.id));
}
/** Home, in a box by the door. */
export const delivered = (
  home: HomeRoom,
  good: string,
  panel?: Salvage,
  origin?: PurchaseOrigin,
): HomeRoom => ({
  ...home,
  boxes: [
    ...home.boxes,
    {
      id: home.next,
      good,
      color: 0,
      second: 0,
      glow: 0,
      ...(origin && { origin }),
      ...(panel &&
        good === "last_stop_table" && {
          mark: { panel, kind: panel.damage, says: panelStory(panel) },
        }),
    },
  ],
  next: home.next + 1,
});

const steps = (from: number, to: number) =>
  Array.from({ length: Math.max(0, Math.floor((to - from) / HOME_STEP + 1e-6) + 1) }, (_, i) =>
    Math.min(to, from + i * HOME_STEP),
  );
function* wishes(home: HomeRoom, good: Good): Generator<Wish> {
  const plan = planOf(home.plan);
  for (const turn of [0, 1, 2, 3] as const satisfies readonly Turn[]) {
    if (good.on === "wall") {
      for (const along of steps(0, wallLength(plan, SIDES[turn]!)))
        yield squareUp(home, { good: good.id, turn, x: along, y: along });
      continue;
    }
    const [w, d] = turn % 2 ? [good.size[1], good.size[0]] : [good.size[0], good.size[1]];
    for (const x of steps(w / 2, plan.width - w / 2))
      for (const y of steps(d / 2, plan.depth - d / 2)) yield { good: good.id, turn, x, y };
  }
}
export type Space = "fits" | "crowded" | "too_big";
/** Use the exact box and unpacking rules to try an object in the room.
 * The copy never goes through the keeper, nor does any pet move in. */
export function firstFit(home: HomeRoom, id: string) {
  const good = goodOf(id);
  if (good) for (const wish of wishes(home, good)) if (fitOf(home, wish).ok) return wish;
  return null;
}
export function tryAtHome(home: HomeRoom, id: string, panel?: Salvage) {
  const good = goodOf(id);
  if (!good) return null;
  // Show a small object on furniture if there is a usable surface. Keep a
  // floor position as a fallback, using the same fit and placement rules.
  let at: Wish | undefined;
  for (const wish of wishes(home, good)) {
    const fit = fitOf(home, wish);
    if (!fit.ok) continue;
    at ??= wish;
    if (good.on !== "top" || fit.under !== undefined) {
      at = wish;
      break;
    }
  }
  if (!at) return null;
  const trial = unpack(delivered(home, id, panel), home.next, at);
  return trial.ok ? trial : null;
}
/** Whether it would go anywhere as the place is now, or would if something were moved. */
export function spaceFor(home: HomeRoom, id: string): Space {
  const goes = (room: HomeRoom) => firstFit(room, id) !== null;
  return goes(home) ? "fits" : goes({ ...home, items: [] }) ? "crowded" : "too_big";
}
