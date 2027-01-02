import { useState, type ReactNode } from "react";
import { Bookmark, CalendarDays, ChevronRight, LockKeyhole, X } from "lucide-react";
import type { Pins } from "./useSwapPins";
import { stockItemKey } from "@/engine/shopStock";
import type { StockedItem } from "@/features/campaign/shopping";
import type { ShopController } from "../useShop";
import type { Inspect } from "./CounterTop";
import { HomeShowroom } from "./HomeShowroom";
import { ItemThumb } from "./ItemThumb";
import {
  findCard,
  homeCollection,
  restockLine,
  eb,
  itemLine,
  type CounterSections,
} from "./shopViewModel";

export function BookmarkItem({ pins, item }: { pins: Pins; item: StockedItem }) {
  const pinned = pins.has(item);
  return (
    <button
      type="button"
      className="swap-save"
      aria-label={"Bookmark " + item.name}
      title={pinned ? "Remove bookmark" : "Bookmark to find it again. Stock and prices can change."}
      aria-pressed={pinned}
      onClick={() => pins.toggle(item)}
    >
      <Bookmark size={19} fill={pinned ? "currentColor" : "none"} />
      {pinned ? "Bookmarked" : "Bookmark"}
    </button>
  );
}

type ShelfProps = {
  shop: ShopController;
  sections: CounterSections;
  feature: StockedItem | undefined;
  pins: Pins;
  saved: boolean;
  filter?: string;
  selectFilter?: (filter: string) => void;
  refill: ReactNode;
  inspect: Inspect;
};
export function SwapShelf({
  shop,
  sections,
  feature,
  pins,
  saved,
  filter = "All stock",
  selectFilter,
  refill,
  inspect,
}: ShelfProps) {
  const [expanded, expand] = useState(false);
  const { counter, line, backRoom } = sections;
  const ammo = shop.shelf.filter((i) => i.kind === "ammunition" && i.layer !== "back_room");
  const kit = shop.shelf.filter(
    (i) => i.kind === "gear" && i.layer !== "back_room" && !counter.includes(i),
  );
  const weapons = shop.shelf.filter((i) => i.kind === "weapon" && i.layer !== "back_room");
  const armor = shop.shelf.filter((i) => i.kind === "armor" && i.layer !== "back_room");
  const bodega = shop.vendor.id === "street@h4";
  const firstBasic = ammo.find((i) => i.itemId === "basic_ammo");
  const front = [
    ...(shop.vendor.id === "gun_shop@e7" ? weapons.filter((i) => i.available) : []),
    ...(shop.vendor.id === "armorer@g15" ? armor.filter((i) => i.available) : []),
    ...(bodega ? kit.filter((i) => i.available) : []),
    ...counter.filter((i) => i.kind !== "home"),
    ...(firstBasic ? [firstBasic] : []),
    ...counter.filter((i) => i.kind === "home"),
    ...line,
    ...ammo.filter((i) => i.layer === "unusual"),
    ...backRoom,
  ];
  const all = Array.from(
    new Set([...front, ...sections.shelves.flatMap((s) => s.items), ...shop.shelf]),
  ).filter((i) => i !== feature);
  const groups: Record<string, StockedItem[]> = {
    "All stock": all,
    ...(counter.some((i) => i.kind === "gear") && {
      Finds: counter.filter((i) => i.kind === "gear"),
    }),
    ...(homeCollection(shop).length > 0 && {
      "For home": shop.shelf.filter((i) => i.kind === "home"),
    }),
    ...(shop.vendor.deals.includes("weapon") && {
      Weapons: weapons,
    }),
    ...(armor.length > 0 && { Armor: armor }),
    ...(bodega && kit.length > 0 && { Essentials: kit }),
    ...(ammo.length > 0 && { Ammo: ammo }),
    ...(!bodega && kit.length > 0 && { Kit: kit }),
    ...(shop.vendor.backRoom.length > 0 && { "Back room": backRoom }),
  };
  const items = saved
    ? shop.shelf.filter((i) => !i.pickup && pins.has(i))
    : (groups[filter] ?? all);
  const closed = !saved && filter === "Back room" && shop.backRoomClosed;
  const restock = restockLine(shop.restockIn);
  const compact = !saved && filter === "All stock" && !expanded;
  return (
    <section className="swap-shelf" aria-label={saved ? "Bookmarked items" : "Shop stock"}>
      {saved ? (
        <>
          <h2 className="swap-title">Bookmarks</h2>
          <p>
            Find items again {pins.localOnly ? "while you’re at this counter" : "in this browser"}.
            Stock and prices can change. To reserve something, choose Hold for me when reviewing it.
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
                  selectFilter?.(name);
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
      {!saved && filter === "For home" ? (
        <HomeShowroom shop={shop} inspect={inspect} />
      ) : closed ? (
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
                    wide
                  />
                  <span>
                    <b>{item.name}</b>
                    <strong>{item.available ? eb(item.price) : "Sold out"}</strong>
                  </span>
                  <small>{itemLine(item, shop)}</small>
                </button>
                <BookmarkItem item={item} pins={pins} />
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
