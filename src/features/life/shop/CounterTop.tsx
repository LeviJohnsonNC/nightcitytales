import { useState, type MouseEventHandler } from "react";
import { ArrowUpRight, ChevronDown, RotateCcw, X } from "lucide-react";
import { districtOfPlace, shopGreeting, type ShopQuote } from "@/engine";
import { goodOf } from "@/engine/homeRoom";
import type { StockedItem } from "@/features/campaign/shopping";
import type { ShopController } from "../useShop";
import { KeeperFace } from "./KeeperFace";
import { ItemThumb } from "./ItemThumb";
import { demoName, findCard, restockLine, greeting, tag, shortLine } from "./shopViewModel";
import "./counter.css";

export type DetailMode = "review" | "demo" | "refill";
export type Inspect = (item: StockedItem, trigger: HTMLElement, mode?: DetailMode) => void;

/** A free, authored exchange. Anything linked comes off the same live shelf. */
export function CounterStory({
  shop,
  item,
  onOpen,
}: {
  shop: ShopController;
  item: StockedItem;
  onOpen: Inspect;
}) {
  if (!shop.keeper) return null;
  const other = (id: string) =>
    shop.shelf.find((i) => i.available && i.itemId === id && id !== item.itemId);
  const alternative =
    shop.vendor.id === "street@k3"
      ? [other("rabbit"), other("smoke_ammo"), other("grapple_gun")]
      : [];
  const lines: Record<string, string> = {
    rabbit:
      "“Gunner’s got your friend pinned? Wind her up. For one second every eye in the room’s on her.” Marrow sets his mug well out of reach.",
    last_stop:
      "“Look close. Next stop used to be my apartment.” Toggle puts his thumb on a cream dot. “If it holds, take it to the Shed.”",
    cab_light:
      "“My last fare was a tabby. Never paid.” He flips the switch under the lip. “You can run it yourself, too.”",
    dock: "Steve whistles through his teeth. Two metal ears spring up. “I tried a doorbell first. He liked the whistle better.”",
    borrowed_sun:
      "“Roof came off a sedan. Took me longer to find the right shade of eight in the morning.” He warms his hands underneath it.",
    last_stop_table: item.panel?.damage
      ? "“You want the holes filled, or are we telling people?” Steve slips the old timetable under the glass. Every scar still shows."
      : "“Look at that. All that trouble and the paint’s still good.” Steve polishes the unmarked enamel.",
  };
  const response =
    lines[item.itemId] ??
    (shop.vendor.id === "street@k3"
      ? "“Friend pinned down? Tell me who needs to move. And how much you’ve got.”"
      : shop.vendor.id === "gun_shop@d3" && item.kind === "weapon"
        ? "“I can read you the manual. Or we can put a target behind cover and see how you’d do.”"
        : shop.vendor.id === "home@h3"
          ? "“Most people measure the corner. Measure the door first.” Steve unclips a tape from his belt."
          : (findCard(item.itemId)?.what ?? shop.keeper?.who ?? shop.vendor.line));
  return (
    <div className="counter-story">
      <p>{response}</p>
      {alternative.some(Boolean) && (
        <div aria-label="Other ways out">
          {alternative.map(
            (i) =>
              i && (
                <button type="button" onClick={(e) => onOpen(i, e.currentTarget)} key={i.itemId}>
                  <b>
                    {i.name} · {i.price}eb
                  </b>
                  <span>
                    {i.itemId === "smoke_ammo"
                      ? "Screen a sightline"
                      : i.itemId === "grapple_gun"
                        ? "Move yourself only"
                        : "Clear one pin, no move"}
                  </span>
                </button>
              ),
          )}
        </div>
      )}
      {item.kind === "home" && !item.panel && (
        <small>{goodOf(item.itemId)?.size.slice(0, 2).join(" × ")} m · Arrives boxed</small>
      )}
    </div>
  );
}

export function Refill({
  quote,
  onClick,
}: {
  quote: ShopQuote;
  onClick: MouseEventHandler<HTMLButtonElement>;
}) {
  return (
    <button type="button" className="counter-refill" onClick={onClick}>
      <RotateCcw size={17} aria-hidden />
      <span>
        <strong>Refill</strong> · {quote.what}
      </span>
      <b>{quote.cost}eb</b>
      <ArrowUpRight size={16} aria-hidden />
    </button>
  );
}

export function CounterTop({
  shop,
  image,
  onClose,
  onOpen,
  item,
}: {
  shop: ShopController;
  image: string | null;
  onClose: () => void;
  onOpen: Inspect;
  item: StockedItem | undefined;
}) {
  const [ask, setAsk] = useState(false);
  const v = shop.vendor;
  const keeper = shop.keeper;
  const who = keeper?.name.split(" ")[0];
  const district = v.place ? districtOfPlace(v.place) : null;
  const demo = item && demoName(item, shop);
  return (
    <header className="counter-top" data-trade={v.id.split("@")[0]}>
      <div className="counter-place">
        <div className="counter-photo">
          {image && <img alt="" src={image} fetchPriority="high" />}
          <div className="counter-bar">
            <span className="counter-cash">
              Wallet <b className="num">{shop.eurobucks}eb</b>
            </span>
            <button type="button" onClick={onClose} aria-label="Leave the shop">
              <X size={15} aria-hidden /> Leave
            </button>
          </div>
          <div className="counter-shop-name">
            <small>{district?.name ?? (v.place ? "Night City" : "On the line")}</small>
            <h2>{v.label}</h2>
          </div>
        </div>
        <div className="counter-voice">
          {keeper && <KeeperFace keeper={keeper} fallback={v.label} className="size-12 shrink-0" />}
          <div>
            {keeper && <strong>{keeper.name}</strong>}
            <p>{greeting(shop, item)}</p>
          </div>
        </div>
      </div>
      <div className="counter-window">
        <div className="counter-strip">
          <b>{item ? tag(item, shop) : "Counter"}</b>
          <span>
            {v.markup > 1
              ? `+${Math.round((v.markup - 1) * 100)}% for reach`
              : restockLine(shop.restockIn)}
          </span>
        </div>
        {item ? (
          <>
            <button
              type="button"
              className="counter-feature"
              onClick={(e) => onOpen(item, e.currentTarget)}
              aria-label={`Inspect ${item.name} · ${item.price}eb`}
            >
              <ItemThumb
                kind={item.kind}
                itemId={item.itemId}
                hot={!!findCard(item.itemId)?.hot}
                className="counter-object"
                large
              />
              <span className="counter-copy">
                <strong>{item.name}</strong>
                <span>{shortLine(item)}</span>
                <b className="num">
                  {item.price}eb{item.pickup && " due"}
                </b>
              </span>
            </button>
            <div className="counter-picks">
              {demo && (
                <button type="button" onClick={(e) => onOpen(item, e.currentTarget, "demo")}>
                  {demo}
                </button>
              )}
              {who && (
                <button type="button" aria-expanded={ask} onClick={() => setAsk(!ask)}>
                  Ask {who}
                  <ChevronDown size={13} aria-hidden />
                </button>
              )}
              <button type="button" onClick={(e) => onOpen(item, e.currentTarget)}>
                Review <ArrowUpRight size={16} aria-hidden />
              </button>
            </div>
          </>
        ) : (
          <p className="m-auto py-4">
            {shop.loading ? "Checking the shelves…" : "Nothing out today."}
          </p>
        )}
      </div>
      {ask && item && <CounterStory item={item} shop={shop} onOpen={onOpen} />}
    </header>
  );
}

export function ShopScene({ shop }: { shop: ShopController }) {
  const v = shop.vendor;
  const scene =
    v.keeper && !shop.keeper ? v.scene.filter((line) => !line.includes(v.keeper!.name)) : v.scene;
  return scene.length ? (
    <details className="counter-setting">
      <summary>
        Look around {v.label}
        {shop.knowsYou ? " · They know you" : ""}
      </summary>
      {scene.map((line) => (
        <p key={line}>{line}</p>
      ))}
      {shop.keeper && <p>{shop.keeper.who}</p>}
      <p>
        {shopGreeting({
          knowsYou: shop.knowsYou,
          backRoomOpen: shop.knowsYou && !shop.backRoomClosed && v.backRoom.length > 0,
        })}
      </p>
    </details>
  ) : null;
}
