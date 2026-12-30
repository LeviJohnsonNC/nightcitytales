/** What the character would actually carry, without starting a fight. */
import { ammoForms, type AmmoForm } from "../ammoTypes";
import { readPurchaseEventData } from "../ledger";
import type { PricedStock } from "../shopQuote";
import { enlist, type Sheet } from "./enlist";
import { SKIRMISH, takesOf, type RoundId } from "./rules";

export type CounterKit = Omit<Sheet, "tile"> & { hasRocketTube?: boolean };
const kinds = SKIRMISH.kit.rounds as Record<string, RoundId | undefined>;
export const roundKindOf = (itemId: string): RoundId => kinds[itemId] ?? "basic";

export function ammoFits(sheet: CounterKit, itemId: string, form: AmmoForm) {
  if (!ammoForms(itemId).includes(form)) return false;
  if (form === "grenade") return itemId in SKIRMISH.kit.grenades;
  if (form === "rocket") return !!sheet.hasRocketTube;
  const { self } = enlist({ ...sheet, tile: { col: 0, row: 0 } });
  return self.guns.some((g) => takesOf(g.id).includes(roundKindOf(itemId)));
}

/** Repeat the last compatible buy, in its original form and pack count,
 * including when shopping somewhere else. An ambiguous old receipt is
 * never taken to mean ten rounds instead of a grenade. */
export function lastRefill(
  events: readonly { type: string; data?: unknown }[],
  shelf: readonly PricedStock[],
  sheet: CounterKit,
) {
  for (let n = events.length - 1; n >= 0; n--) {
    const event = events[n]!;
    if (event.type !== "purchase") continue;
    const p = readPurchaseEventData(event.data);
    if (!p || p.kind !== "ammunition" || p.quantity < 1) continue;
    const row = shelf.find(
      (i) =>
        i.itemId === p.itemId &&
        i.available &&
        i.kind === "ammunition" &&
        !i.pickup &&
        (i.left === null || i.left >= p.quantity),
    );
    if (!row) continue;
    const forms = ammoForms(p.itemId);
    const recorded = (event.data as { form?: unknown }).form;
    const form =
      recorded == null && forms.length === 1 ? forms[0] : forms.find((f) => f === recorded);
    if (form && ammoFits(sheet, p.itemId, form)) return { item: row, form, quantity: p.quantity };
  }
  return null;
}
