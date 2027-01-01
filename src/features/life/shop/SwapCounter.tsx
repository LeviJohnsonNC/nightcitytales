import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Clock3,
  Handshake,
  MapPin,
  MessageCircle,
  PackageOpen,
  Phone,
  Play,
  RotateCcw,
  Wallet,
  Zap,
} from "lucide-react";
import { districtOfPlace, formatTimeOfDay } from "@/engine";
import type { StockedItem } from "@/features/campaign/shopping";
import type { ShopController } from "../useShop";
import { CounterStory, type Inspect } from "./CounterTop";
import { ItemThumb } from "./ItemThumb";
import {
  featured,
  findCard,
  printedText,
  greeting,
  shortLine,
  tag,
  eb,
  itemLine,
  type CounterSections,
} from "./shopViewModel";
import { Spend, SwapPickup } from "./SwapTicket";
import { useSwapPins } from "./useSwapPins";
import { Save, SwapShelf } from "./SwapShelf";
import "./swap.css";

type Props = {
  shop: ShopController;
  sections: CounterSections;
  feature: StockedItem | undefined;
  image: string | null;
  inspect: Inspect;
  close: () => void;
  switchVendor: (id: string) => void;
  haggle: () => void;
  search: (open: Inspect) => ReactNode;
  canTalk: boolean;
  selling: ReactNode;
  dealings: (open: Inspect) => ReactNode;
  receipt: ReactNode;
};

function Refill({ shop, inspect }: { shop: ShopController; inspect: Inspect }) {
  const r = shop.refill;
  if (!r) return null;
  const quote = shop.payment.quote(r.item, { quantity: r.quantity, form: r.form });
  return (
    <button
      type="button"
      className="swap-refill"
      onClick={(e) => inspect(r.item, e.currentTarget, "refill")}
      aria-label={"Refill " + quote.what + " · " + eb(quote.cost)}
    >
      <RotateCcw size={17} />
      Refill {r.form === "rounds" ? quote.got.quantity + " rounds" : quote.what}
      <b>{eb(quote.cost)}</b>
      <ArrowUpRight size={16} />
    </button>
  );
}

function Window({
  shop,
  item,
  image,
  inspect,
  haggle,
  pins,
}: Pick<Props, "shop" | "image" | "inspect" | "haggle"> & {
  item: StockedItem;
  pins: ReturnType<typeof useSwapPins>;
}) {
  const [ask, setAsk] = useState(false);
  const { keeper, vendor } = shop;
  const rabbit = item.itemId === "rabbit";
  const art = keeper ? (rabbit ? "/images/swap/rabbit.webp" : "/images/swap/marrow.webp") : image;
  const district = vendor.place ? districtOfPlace(vendor.place)?.name : null;
  const demo = (el: HTMLElement) => inspect(item, el, "demo");
  const quote = shop.payment.quote(item);
  const canBargain = !shop.haggleSpent && item.key !== "last_one";
  return (
    <>
      <div className="swap-art">
        <div className="swap-stage">
          {art && <img src={art} fetchPriority="high" alt="" />}
          {rabbit && keeper ? (
            <button
              className="swap-wind"
              type="button"
              aria-label="Wind up Rabbit"
              onClick={(e) => demo(e.currentTarget)}
            >
              <span>
                Wind it up
                <svg viewBox="0 0 86 69" aria-hidden="true">
                  <path d="M5 5 C1 48 70 18 48 12S25 46 72 57M61 44 74 57 55 61" />
                </svg>
              </span>
            </button>
          ) : (
            <ItemThumb kind={item.kind} itemId={item.itemId} large className="swap-object" />
          )}
          <div className="swap-location">
            {district && (
              <div className="swap-kicker">
                <MapPin size={18} />
                {district}
              </div>
            )}
            <h2 className="swap-title">{vendor.label}</h2>
          </div>
          {keeper && (
            <button
              className="swap-secondary swap-ask"
              type="button"
              aria-expanded={ask}
              onClick={() => setAsk(!ask)}
            >
              <MessageCircle size={17} /> Ask {keeper.name}
            </button>
          )}
        </div>
        <div className="swap-line">
          {keeper && <b>{keeper.name}</b>}
          <span>“{greeting(shop, item)}”</span>
        </div>
        {ask && (
          <div className="swap-story">
            <CounterStory shop={shop} item={item} onOpen={inspect} />
          </div>
        )}
      </div>
      <div className="counter-feature swap-info" tabIndex={-1}>
        <div className="swap-info-head">
          <span className="swap-kicker">{tag(item, shop)}</span>
          <Save item={item} pins={pins} />
        </div>
        <h3 className={"swap-title" + (item.name.length > 10 ? " swap-long" : "")}>{item.name}</h3>
        {rabbit ? (
          <>
            <p className="swap-kind">Wind-up decoy</p>
            <p className="swap-description">
              Break a pin on yourself or a friend in sight. Both of you stay put.
            </p>
            <div className="swap-facts">
              <span>
                <Zap size={18} />1 action
              </span>
              <span>
                <PackageOpen size={18} />
                Single use
              </span>
            </div>
          </>
        ) : (
          <>
            <p className="swap-kind">{itemLine(item, shop)}</p>
            <p className="swap-description">
              {findCard(item.itemId)
                ? shortLine(item)
                : (printedText(item.kind, item.itemId) ?? shortLine(item))}
            </p>
          </>
        )}
        <div className="swap-tools">
          {rabbit && (
            <button
              type="button"
              className="swap-secondary swap-try"
              onClick={(e) => demo(e.currentTarget)}
            >
              <Play size={18} />
              {keeper ? "Try it free" : "Run it"}
            </button>
          )}
          {canBargain ? (
            <button type="button" className="swap-secondary" disabled={shop.busy} onClick={haggle}>
              <Handshake size={20} />
              Haggle for {shop.hagglePercent}%
            </button>
          ) : (
            <span>
              {shop.haggleDiscount > 0
                ? shop.haggleDiscount + "% off eligible items"
                : shop.haggleSpent
                  ? "Price argued today"
                  : "Price is firm"}
            </span>
          )}
        </div>
      </div>
      <div className="counter-picks swap-checkout">
        <Spend deal={quote}>
          <button
            type="button"
            className="swap-primary"
            onClick={(e) => inspect(item, e.currentTarget)}
          >
            Review purchase
            <span>
              {eb(quote.cost)} <ArrowRight />
            </span>
          </button>
        </Spend>
      </div>
    </>
  );
}

export function SwapCounter({
  shop,
  feature,
  sections,
  image,
  inspect,
  close,
  switchVendor,
  haggle,
  search,
  canTalk,
  selling,
  dealings,
  receipt,
}: Props) {
  const [tab, setTab] = useState<"Buy" | "Sell" | "Saved">("Buy");
  const [view, setView] = useState<{ id: string; pickup: boolean }>();
  const pins = useSwapPins(shop.shopper.campaignId);
  const root = useRef<HTMLDivElement>(null);
  const held = shop.shelf.find((i) => i.pickup);
  const hold = held?.pickup;
  const id = hold?.receiptId ?? (hold ? hold.itemId + "/" + hold.day : "");
  const pickup = held && (view?.id === id ? view.pickup : feature?.pickup);
  const item = feature?.pickup ? featured(shop.shelf.filter((i) => !i.pickup)) : feature;
  const closeSearch = () => {
    const details = root.current?.querySelector<HTMLDetailsElement>(".counter-lookup");
    if (details) details.open = false;
  };
  const open: Inspect = (i, el, mode) => {
    if (!i.pickup) return inspect(i, el, mode);
    closeSearch();
    setView({ id, pickup: true });
    setTab("Buy");
    requestAnimationFrame(() => {
      root.current?.scrollIntoView({ block: "start" });
      root.current?.querySelector<HTMLButtonElement>(".swap-back")?.focus({ preventScroll: true });
    });
  };
  const shopAgain = () => {
    setView({ id, pickup: false });
    setTab("Buy");
  };
  useEffect(() => {
    const keyboard = (e: KeyboardEvent) => {
      if (
        e.key !== "/" ||
        e.defaultPrevented ||
        e.metaKey ||
        e.ctrlKey ||
        e.altKey ||
        document.querySelector("[role=dialog]") ||
        (e.target instanceof HTMLElement &&
          (e.target.isContentEditable || e.target.matches("input,textarea,select")))
      )
        return;
      const details = root.current?.querySelector<HTMLDetailsElement>(".counter-lookup");
      if (details) {
        e.preventDefault();
        details.open = true;
        details.querySelector("input")?.focus();
      }
    };
    document.addEventListener("keydown", keyboard);
    return () => document.removeEventListener("keydown", keyboard);
  }, []);
  return (
    <div ref={root} className="swap">
      <div className="swap-header">
        <button type="button" onClick={close} className="swap-life" aria-label="Leave the shop">
          <ArrowLeft size={21} />
          <span>Life</span>
        </button>
        <nav aria-label="Shop">
          {(["Buy", "Sell", "Saved"] as const).map((name) => (
            <button
              type="button"
              key={name}
              aria-pressed={pickup && tab === "Buy" ? name === "Saved" : tab === name}
              onClick={() => {
                closeSearch();
                if (name === "Buy") shopAgain();
                else setTab(name);
              }}
            >
              {name}
              {name === "Saved" && held && <sup aria-label="one hold">1</sup>}
            </button>
          ))}
        </nav>
        {search(open)}
        <div className="swap-quick">
          {shop.vendors
            .filter((v) => v.id !== shop.vendor.id)
            .map((v) => (
              <button
                type="button"
                key={v.id}
                disabled={shop.busy}
                onClick={() => switchVendor(v.id)}
              >
                {v.place ? (
                  v.label
                ) : (
                  <>
                    <Phone size={16} />
                    Call fixer
                  </>
                )}
              </button>
            ))}
          <Refill shop={shop} inspect={open} />
        </div>
        <span className="swap-clock">
          <Clock3 size={17} />
          Day {shop.day}
          {shop.shopper.minute !== undefined && " · " + formatTimeOfDay(shop.shopper.minute)}
        </span>
        <span className="swap-wallet">
          <Wallet size={18} />
          {eb(shop.eurobucks)}
        </span>
      </div>
      {receipt}
      {shop.loading ? (
        <p role="status">Looking over the shelves…</p>
      ) : tab === "Sell" ? (
        <section className="swap-selling">
          <h2 className="swap-title">Sell at {shop.vendor.label}</h2>
          {selling}
        </section>
      ) : pickup && tab === "Buy" ? (
        <SwapPickup key={id} item={held} shop={shop} back={shopAgain} />
      ) : (
        <section className={tab === "Saved" ? "swap-browse" : "swap-browse swap-showcase"}>
          {tab === "Buy" && item && (
            <Window
              key={item.itemId}
              shop={shop}
              item={item}
              image={image}
              inspect={open}
              haggle={haggle}
              pins={pins}
            />
          )}
          <SwapShelf
            key={tab}
            saved={tab === "Saved"}
            pins={pins}
            shop={shop}
            sections={sections}
            feature={item}
            inspect={open}
            refill={<Refill shop={shop} inspect={open} />}
          />
        </section>
      )}
      <div className="swap-foot">
        {dealings(open)}
        {canTalk && (
          <button
            type="button"
            onClick={() =>
              document.getElementById("counter-talk")?.querySelector("textarea")?.focus()
            }
          >
            Talk across the counter
          </button>
        )}
      </div>
    </div>
  );
}
