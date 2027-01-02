import { itemName, type ItemKind } from "./catalog";
import { looksLikeGadget } from "./gadgets";
import { sellPrice } from "./shopSupply";
import type { Vendor } from "./vendors";

type SaleRow = {
  id: string;
  item_id: string;
  kind: string;
  slot: string | null;
  quantity: number;
  equipped: boolean;
  ammo_loaded: number | null;
  current_sp: number | null;
};

export function saleOffer(vendor: Vendor, row: SaleRow) {
  if (row.quantity < 1) return null;
  const kind = (row.slot === "weapon" ? "weapon" : row.kind) as ItemKind;
  const price = sellPrice(vendor, kind, row.item_id);
  if (price === null) return null;
  return { kind, name: itemName(kind, row.item_id), price };
}

/** One named inventory row and the terms the player saw before accepting. */
export function saleQuote(vendor: Vendor, row: SaleRow, day: number, cash: number) {
  const offer = saleOffer(vendor, row);
  if (!offer) return null;
  return {
    ...offer,
    vendorId: vendor.id,
    itemId: row.item_id,
    day,
    after: cash + offer.price,
    resale: looksLikeGadget(row.item_id),
    row: {
      id: row.id,
      kind: row.kind,
      slot: row.slot ?? null,
      quantity: row.quantity,
      equipped: row.equipped,
      ammo_loaded: row.ammo_loaded ?? null,
      current_sp: row.current_sp ?? null,
    },
  };
}

export type SaleQuote = NonNullable<ReturnType<typeof saleQuote>>;
