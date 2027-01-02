import { useState } from "react";
import { ArrowLeft, ArrowRight, Box, CalendarDays, House, Wallet } from "lucide-react";
import { districtOfPlace } from "@/engine";
import { goodOf, piecesFrom, planOf } from "@/engine/homeRoom";
import type { StockedItem } from "@/features/campaign/shopping";
import type { ShopController } from "../useShop";
import type { Inspect } from "./CounterTop";
import { ItemThumb } from "./ItemThumb";
import { eb, greeting, homeCollection, pieceCard, restockLine, SPACE } from "./shopViewModel";
import "./home-showroom.css";

const COLLECTIONS: Record<string, { name: string; note: string }> = {
  k3: {
    name: "Off the workbench",
    note: "Small salvages from The Swap, each with a place at home.",
  },
  h4: { name: "Behind the till", note: "A few things Suzuki keeps for the neighborhood." },
  e7: { name: "Out of pawn", note: "Pieces Leung has put back into working order." },
  h3: {
    name: "After the last ride",
    note: "Seats, lights and sheet metal saved from the breaker.",
  },
  s1: { name: "Unclaimed freight", note: "Housewares from cargo nobody came to collect." },
  w5: { name: "After closing", note: "A second life for pieces from the amusement park." },
  b5: { name: "The loading dock", note: "Art that came down off the gallery walls." },
  t7: { name: "Room to grow", note: "Plants raised here and ready for a windowsill of their own." },
  r2: { name: "A night indoors", note: "Pieces for a place you’d want to come back to." },
};

export function ShowroomHero({
  shop,
  item,
  image,
  close,
  inspect,
}: {
  shop: ShopController;
  item: StockedItem | undefined;
  image: string | null;
  close: () => void;
  inspect: Inspect;
}) {
  const place = shop.vendor.place;
  const collection = place && COLLECTIONS[place];
  const painting = place === "h3" ? "/images/home-goods/steves-shed.webp" : image;
  const district = place ? districtOfPlace(place)?.name : null;
  return (
    <section className="home-showcase">
      {painting && <img className="home-showcase-art" src={painting} alt="" />}
      <header className="home-showcase-bar">
        <button type="button" onClick={close} aria-label="Leave the shop">
          <ArrowLeft size={18} /> Life
        </button>
        <span>
          <Wallet size={18} /> {eb(shop.eurobucks)}
        </span>
      </header>
      <div className="home-showcase-body">
        <div className="home-showcase-brand">
          {district && <small>{district}</small>}
          <h2>{shop.vendor.label}</h2>
          <p>{collection ? collection.note : shop.vendor.line}</p>
          {shop.keeper && <p className="home-showcase-keeper">“{greeting(shop, item)}”</p>}
        </div>
        <div className="home-showcase-product">
          {item ? (
            <>
              <button
                className="counter-feature home-showcase-feature"
                type="button"
                aria-label={`Inspect ${item.name} · ${item.price}eb`}
                onClick={(e) => inspect(item, e.currentTarget)}
              >
                <ItemThumb
                  kind={item.kind}
                  itemId={item.itemId}
                  className="home-feature-photo"
                  large
                />
                <span>
                  <b>{item.name}</b>
                  <small>{item.pickup ? "Balance due" : "Delivery to your home"}</small>
                  <strong>{eb(item.price)}</strong>
                </span>
                <ArrowRight size={22} />
              </button>
              <div className="counter-picks home-showcase-actions">
                {shop.room && (
                  <button type="button" onClick={(e) => inspect(item, e.currentTarget, "demo")}>
                    <House size={17} /> See at home
                  </button>
                )}
                <button type="button" onClick={(e) => inspect(item, e.currentTarget)}>
                  {item.pickup ? "Review hold" : "Review price"} <ArrowRight size={17} />
                </button>
              </div>
            </>
          ) : (
            <>
              <p className="counter-feature">
                {shop.loading ? "Checking what’s on the floor…" : "The showroom is empty today."}
              </p>
              <div className="counter-picks" />
            </>
          )}
        </div>
      </div>
    </section>
  );
}

const FILTERS = ["Available now", "Rare stock", "Collection"] as const;
type Filter = (typeof FILTERS)[number];

export function HomeShowroom({ shop, inspect }: { shop: ShopController; inspect: Inspect }) {
  const [filter, setFilter] = useState<Filter>("Available now");
  const place = shop.vendor.place ?? "";
  const collection = COLLECTIONS[place];
  const stock = shop.shelf.filter((i) => i.kind === "home" && i.available);
  const owned = new Set(shop.room ? piecesFrom(shop.room, place).map((good) => good.id) : []);
  const publicCollection = homeCollection(shop).filter(
    (good) => !shop.vendor.backRoom.includes(good.id) || owned.has(good.id) || !shop.backRoomClosed,
  );
  const rare = (id: string) => {
    const good = goodOf(id);
    return good?.offer === "weekly" || good?.offer === "work" || shop.vendor.backRoom.includes(id);
  };
  const visibleGoods =
    filter === "Collection"
      ? publicCollection
      : filter === "Rare stock"
        ? publicCollection.filter((good) => rare(good.id))
        : stock.map((item) => goodOf(item.itemId)).filter((good) => good !== undefined);
  const restock = restockLine(shop.restockIn);

  return (
    <section className="home-showroom" aria-label="Home showroom" tabIndex={-1}>
      <div className="home-showroom-header">
        <div>
          <p>
            <House size={17} /> For home
          </p>
          <h2>{collection?.name ?? "The showroom"}</h2>
          {collection && <p>{collection.note}</p>}
        </div>
        <div className="home-showroom-facts">
          <p>
            <Box size={16} />{" "}
            {shop.room
              ? `Delivers to your ${planOf(shop.room.plan).name.toLowerCase()}`
              : "A home is required for delivery"}
          </p>
          {restock && (
            <p>
              <CalendarDays size={16} /> {restock}
            </p>
          )}
        </div>
      </div>
      <div className="home-showroom-filters" role="group" aria-label="Furniture stock">
        {FILTERS.map((name) => (
          <button
            key={name}
            type="button"
            aria-pressed={filter === name}
            onClick={() => setFilter(name)}
          >
            {name}
          </button>
        ))}
      </div>
      {visibleGoods.length === 0 && (
        <p role="status">
          {filter === "Rare stock"
            ? "No rare pieces in this collection."
            : "Nothing on the floor today."}
        </p>
      )}
      <div className="home-showroom-grid">
        {visibleGoods.map((good) => {
          const item = stock.find((candidate) => candidate.itemId === good.id);
          const space = item ? shop.spaceFor(item.itemId) : null;
          const atHome = owned.has(good.id);
          const isRare = rare(good.id);
          const sold = shop.shelf.some(
            (row) => row.kind === "home" && row.itemId === good.id && row.key === "sold_out",
          );
          return (
            <article className="home-showroom-card" key={good.id}>
              <ItemThumb kind="home" itemId={good.id} className="home-showroom-thumb" wide />
              <div className="home-showroom-copy">
                <span className="home-stock-label">
                  {item?.pickup
                    ? "Held for you"
                    : atHome
                      ? "Already at home"
                      : item?.panel
                        ? "Made from your salvage"
                        : item
                          ? isRare
                            ? "Rare stock · One available"
                            : "Only here · In stock"
                          : sold
                            ? "Sold out this week"
                            : good.offer === "work"
                              ? "Made to order"
                              : "Off the floor"}
                </span>
                <h3>{good.name}</h3>
                <p>{good.line}</p>
                <small>{pieceCard(good.id)?.size}</small>
                {!item && !atHome && restock && good.offer !== "work" && (
                  <p className="home-restock">{restock}</p>
                )}
                {item && space && (
                  <p className="home-fit" data-fit={space}>
                    {SPACE[space]}
                  </p>
                )}
              </div>
              {item && (
                <div className="home-showroom-actions">
                  {shop.room && !item.pickup && (
                    <button
                      type="button"
                      aria-label={`Preview ${item.name} at home`}
                      onClick={(e) => inspect(item, e.currentTarget, "demo")}
                    >
                      <House size={17} /> See at home
                    </button>
                  )}
                  <button
                    type="button"
                    aria-label={`Review ${item.name} · ${eb(item.price)}`}
                    onClick={(e) => inspect(item, e.currentTarget)}
                  >
                    {item.pickup ? "Collect" : "Review"} · {eb(item.price)} <ArrowRight size={17} />
                  </button>
                </div>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}
