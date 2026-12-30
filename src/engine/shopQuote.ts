/** One set of terms from looking at the shelf to putting the money down. */
import { ammoCount, boughtAs, type AmmoForm } from "./ammoTypes";
import { itemName } from "./catalog";
import { readGadget } from "./gadgets";
import { haggledPrice } from "./haggle";
import { slotFor } from "./inventorySlot";
import { readLifeFightMarks } from "./ledger";
import { heldBalance, holdDeposit, holdPlacedEventData, type Hold } from "./merchantTies";
import type { ShelfStock } from "./shopStock";
import type { Vendor } from "./vendors";

export type PricedStock = ShelfStock & {
  /** A held item's price on the shelf is the outstanding balance. */
  asking?: number;
  pickup?: Hold;
  affordable: boolean;
  forYou?: boolean;
};

export function priceStock(
  item: ShelfStock,
  cash: number,
  percent = 0,
  hold?: Hold | null,
): PricedStock {
  const pickup =
    item.key === "held" && hold?.itemId === item.itemId && hold.kind === item.kind
      ? hold
      : undefined;
  const asking = item.price;
  const price = pickup
    ? heldBalance(pickup)
    : haggledPrice(
        asking,
        item.key === "last_one" || item.key === "held" || item.panel ? 0 : percent,
      );
  return { ...item, asking, price, affordable: cash >= price, ...(pickup && { pickup }) };
}

type Worn = {
  id: string;
  slot: string | null;
  item_id: string;
  equipped: boolean;
  current_sp: number | null;
};
export type QuoteOptions = {
  quantity?: number;
  form?: AmmoForm;
  hold?: boolean;
  /** Replacing worn armor always takes an explicit yes. */
  wear?: boolean;
};

/** All the terms that merit another look when they change before payment. */
export function shopQuote(
  vendor: Vendor,
  item: PricedStock,
  visit: { day: number; cash: number; charged: boolean; inventory: readonly Worn[] },
  options: QuoteOptions = {},
) {
  const { day, cash } = visit;
  const { kind, itemId, price, pickup, name } = item;
  const wanted =
    options.hold || !Number.isSafeInteger(options.quantity) ? 1 : Math.max(1, options.quantity!);
  const quantity = Math.min(wanted, item.left ?? wanted);
  const got = boughtAs(kind, itemId, quantity, pickup?.form ?? options.form);
  const what = got.form
    ? ammoCount(itemId, got.form, got.quantity)
    : (quantity > 1 ? quantity + "× " : "") + name;
  const hold = options.hold
    ? holdPlacedEventData({
        vendorId: vendor.id,
        vendorLabel: vendor.label,
        kind,
        itemId,
        name: what,
        ...(got.form && { form: got.form }),
        price,
        deposit: holdDeposit(price),
        day,
      })
    : null;
  const cost = hold?.deposit ?? price * quantity;
  const saved = pickup || hold ? 0 : ((item.asking ?? price) - price) * quantity;
  const slot = slotFor(kind, itemId);
  const worn =
    kind === "armor" && !hold
      ? visit.inventory
          .filter((i) => i.equipped && i.slot === slot)
          .map((i) => ({
            id: i.id,
            name: itemName("armor", i.item_id),
            sp: i.current_sp,
          }))
          .sort((a, b) => a.id.localeCompare(b.id))
      : [];
  const source = item.layer === "find" ? readGadget(itemId)?.provenance : null;
  return {
    vendorId: vendor.id,
    kind,
    itemId,
    day,
    stockKey: item.key,
    ...(item.panel && { panel: item.panel }),
    left: item.left,
    quantity,
    what,
    got,
    slot,
    worn,
    equip: kind === "armor" && !hold && (options.wear ?? worn.length === 0),
    cost,
    saved,
    after: cash - cost,
    pickup: pickup ?? null,
    hold,
    minutes: hold || visit.charged ? 0 : vendor.minutes,
    hot: source?.kind === "hot" ? source.factionId : null,
  };
}
export type ShopQuote = ReturnType<typeof shopQuote>;

export function shopBarred(
  events: readonly { type: string; data?: unknown }[],
  place: string | null,
  day: number,
) {
  if (!place) return false;
  return events.some((e) => {
    const marks = e.type === "life_fight_settled" ? readLifeFightMarks(e.data) : null;
    return marks?.at === place && marks.day === day && !!marks.barred && !marks.room;
  });
}
