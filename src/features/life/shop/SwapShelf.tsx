import { useState, type ReactNode } from "react";
import { Bookmark, CalendarDays, ChevronRight, LockKeyhole, X } from "lucide-react";
import { ammoForms } from "@/engine";
import { stockItemKey } from "@/engine/shopStock";
import type { StockedItem } from "@/features/campaign/shopping";
import type { ShopController } from "../useShop";
import { type Inspect, tag } from "./CounterTop";
import { ItemThumb } from "./ItemThumb";
import { packLabel } from "./SwapReview";
import { eb } from "./SwapTicket";
import { findCard, restockLine, stockMark, type CounterSections } from "./shopViewModel";

type Pin = { id: string; name: string };
function loadPins(key: string): Pin[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(key) ?? "[]");
    if (Array.isArray(saved))
      return saved.filter((row) => typeof row?.id === "string" && typeof row?.name === "string");
  } catch {
    /* This browser may not allow storage. */
  }
  return [];
}

/** Like sheet pins, bookmarks only describe interest on this device. Resolve every
 * click against today's shelf so a bookmark can never grant access to an item. */
export function useSwapPins(campaignId: string) {
  const key = "nct:swap:pins:" + campaignId;
  const [pins, setPins] = useState(() => loadPins(key));
  const [localOnly, setLocalOnly] = useState(false);
  const write = (next: Pin[]) => {
    setPins(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {
      setLocalOnly(true);
    }
  };
  const remove = (id: string) => write(pins.filter((p) => p.id !== id));
  const has = (item: StockedItem) => pins.some((p) => p.id === stockItemKey(item));
  const toggle = (item: StockedItem) =>
    has(item)
      ? remove(stockItemKey(item))
      : write([...pins, { id: stockItemKey(item), name: item.name }]);
  return { pins, has, toggle, remove, localOnly };
}
type Pins = ReturnType<typeof useSwapPins>;

export function Save({ pins, item }: { pins: Pins; item: StockedItem }) {
  const pinned = pins.has(item);
  return (
    <button
      type="button"
      className="swap-save"
      aria-label={"Save " + item.name}
      aria-pressed={pinned}
      onClick={() => pins.toggle(item)}
    >
      <Bookmark size={19} fill={pinned ? "currentColor" : "none"} />
      {pinned ? "Saved" : "Save"}
    </button>
  );
}

export function itemLine(item: StockedItem, shop: ShopController) {
  if (!item.available || item.pickup || item.forYou || item.layer === "back_room")
    return tag(item, shop);
  const find = findCard(item.itemId);
  if (find) return find.tags;
  if (item.kind === "ammunition") return ammoForms(item.itemId).map(packLabel).join(" / ");
  return stockMark(item)?.text ?? "Always carried";
}

type ShelfProps = {
  shop: ShopController;
  sections: CounterSections;
  feature: StockedItem | undefined;
  pins: Pins;
  saved: boolean;
  refill: ReactNode;
  inspect: Inspect;
};
export function SwapShelf({ shop, sections, feature, pins, saved, refill, inspect }: ShelfProps) {
  const [filter, choose] = useState("All stock");
  const [expanded, expand] = useState(false);
  const { counter, line, backRoom } = sections;
  const ammo = shop.shelf.filter((i) => i.kind === "ammunition" && i.layer !== "back_room");
  const kit = shop.shelf.filter(
    (i) => i.kind === "gear" && i.layer !== "back_room" && !counter.includes(i),
  );
  const firstBasic = ammo.find((i) => i.itemId === "basic_ammo");
  const front = [
    ...counter,
    ...(firstBasic ? [firstBasic] : []),
    ...line,
    ...ammo.filter((i) => i.layer === "unusual"),
    ...backRoom,
  ];
  const all = Array.from(
    new Set([...front, ...sections.shelves.flatMap((s) => s.items), ...shop.shelf]),
  ).filter((i) => i !== feature);
  const groups: Record<string, StockedItem[]> = {
    "All stock": all,
    Finds: counter,
    Ammo: ammo,
    Kit: kit,
    "Back room": backRoom,
  };
  const items = saved ? shop.shelf.filter((i) => i.pickup || pins.has(i)) : (groups[filter] ?? all);
  const closed = !saved && filter === "Back room" && shop.backRoomClosed;
  const restock = restockLine(shop.restockIn);
  const compact = !saved && filter === "All stock" && !expanded;
  return (
    <section className="swap-shelf" aria-label={saved ? "Saved items" : "Shop stock"}>
      {saved ? (
        <>
          <h2 className="swap-title">Saved</h2>
          <p>
            Bookmarks stay {pins.localOnly ? "until you leave this counter" : "in this browser"}.
            Only a paid hold reserves an item.
          </p>
        </>
      ) : (
        <div className="swap-filter">
          <nav aria-label="Stock categories">
            {Object.keys(groups).map((name) => (
              <button
                key={name}
                type="button"
                aria-pressed={filter === name}
                onClick={() => {
                  choose(name);
                  expand(false);
                }}
              >
                {name}
              </button>
            ))}
          </nav>
          {restock && (
            <span>
              <CalendarDays size={17} />
              {restock}
            </span>
          )}
          {refill}
        </div>
      )}
      {closed ? (
        <p>
          <LockKeyhole size={18} />
          The back room opens to regulars.
        </p>
      ) : (
        <>
          {items.length === 0 && !saved && <p>No more stock in this section today.</p>}
          {saved && !items.length && !pins.pins.length && (
            <p>Use the bookmark on an item to keep it here.</p>
          )}
          <div className={compact ? "swap-preview" : "swap-grid"} key={filter}>
            {items.map((item) => (
              <div className="swap-card" key={stockItemKey(item)}>
                <button
                  type="button"
                  className="swap-open"
                  onClick={(e) => inspect(item, e.currentTarget)}
                >
                  <ItemThumb
                    kind={item.kind}
                    itemId={item.itemId}
                    hot={findCard(item.itemId)?.hot ?? false}
                    className="swap-thumb"
                  />
                  <span>
                    <b>{item.name}</b>
                    <strong>{item.available ? eb(item.price) : "Sold out"}</strong>
                  </span>
                  <small>{itemLine(item, shop)}</small>
                </button>
                <Save item={item} pins={pins} />
              </div>
            ))}
            {compact && items.length > 1 && (
              <button
                type="button"
                className="swap-more"
                aria-label="Show all stock"
                onClick={() => expand(true)}
              >
                <ChevronRight />
              </button>
            )}
          </div>
          {saved &&
            pins.pins
              .filter((p) => !items.some((i) => stockItemKey(i) === p.id))
              .map((p) => (
                <p key={p.id}>
                  {p.name} · Off the shelf{" "}
                  <button
                    type="button"
                    className="swap-secondary"
                    onClick={() => pins.remove(p.id)}
                  >
                    <X size={17} />
                    Remove
                  </button>
                </p>
              ))}
        </>
      )}
    </section>
  );
}
