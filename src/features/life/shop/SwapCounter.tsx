import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Clock3,
  Coffee,
  LampDesk,
  Wrench,
  Handshake,
  House,
  MapPin,
  MessageCircle,
  PackageOpen,
  Phone,
  Play,
  RotateCcw,
  Store,
  Wallet,
  Zap,
} from "lucide-react";
import { districtOfPlace, formatTimeOfDay, vendorBuysUsed } from "@/engine";
import type { StockedItem } from "@/features/campaign/shopping";
import type { ShopController } from "../useShop";
import type { Talk } from "../TalkAcross";
import { MARROWS_MUG_DENT } from "../counterConversation";
import { SwapTalk } from "./SwapTalk";
import { SwapOrders, SwapBag, SwapReceipt } from "./SwapOrders";
import type { Inspect } from "./CounterTop";
import { ItemThumb } from "./ItemThumb";
import {
  counterPalette,
  demoName,
  featured,
  findCard,
  printedText,
  greeting,
  homeCollection,
  shortLine,
  tag,
  eb,
  itemLine,
  type CounterSections,
} from "./shopViewModel";
import { Spend, SwapPickup } from "./SwapTicket";
import { useSwapPins } from "./useSwapPins";
import { BookmarkItem, SwapShelf } from "./SwapShelf";
import "./swap.css";
import "./across.css";
import "./personal.css";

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
  talk: Talk | undefined;
  topic: string | null;
  ask: (topic: string | null) => void;
  covered: boolean;
  selling: ReactNode;
  tips: ReactNode;
  receipt: ReactNode;
  delivery?: { go: () => void; minutes: number } | undefined;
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
  conversation,
  onAsk,
  browseHome,
}: Pick<Props, "shop" | "image" | "inspect" | "haggle"> & {
  item: StockedItem | undefined;
  pins: ReturnType<typeof useSwapPins>;
  conversation: ReactNode;
  onAsk: () => void;
  browseHome: (() => void) | undefined;
}) {
  const { keeper, vendor } = shop;
  const rabbit = item?.itemId === "rabbit";
  const workbench = vendor.id === "street@k3" && !!keeper;
  const art = workbench
    ? rabbit
      ? "/images/swap/rabbit.webp"
      : "/images/swap/marrow.webp"
    : image;
  const [detail, setDetail] = useState<"mug" | "lamp" | "tray" | null>(null);
  const mug = shop.shelf.find((i) => i.itemId === "marrows_mug" && i.available && !i.pickup);
  const district = vendor.place ? districtOfPlace(vendor.place)?.name : null;
  const demo = (el: HTMLElement) => item && inspect(item, el, "demo");
  const quote = item && shop.payment.quote(item);
  const canBargain = item && !shop.haggleSpent && item.key !== "last_one";
  const featureTag = item && tag(item, shop);
  const featureLine = item && itemLine(item, shop);
  const photo = !workbench;
  const trial = item && !rabbit ? demoName(item, shop) : null;
  const TrialIcon = item?.kind === "home" ? House : Play;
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
          ) : item && !counterPalette(vendor.id) && !photo ? (
            <ItemThumb kind={item.kind} itemId={item.itemId} large className="swap-object" />
          ) : null}
          <div className="swap-location">
            {district && (
              <div className="swap-kicker">
                <MapPin size={18} />
                {district}
              </div>
            )}
            <h2 className="swap-title">{vendor.label}</h2>
          </div>
        </div>
        {workbench && (
          <div className="swap-bench-details">
            <div role="group" aria-label="Look around the workbench">
              {(
                [
                  ["mug", Coffee, "Mug"],
                  ["lamp", LampDesk, "Bench lamp"],
                  ["tray", Wrench, "Parts tray"],
                ] as const
              ).map(([id, Icon, label]) => (
                <button
                  key={id}
                  type="button"
                  aria-expanded={detail === id}
                  onClick={() => setDetail(detail === id ? null : id)}
                >
                  <Icon size={17} /> {label}
                </button>
              ))}
            </div>
            {detail && (
              <div className="swap-bench-note">
                <p>
                  {detail === "mug" &&
                    (mug
                      ? `${MARROWS_MUG_DENT} There’s a price on the tag.`
                      : "A coffee ring and an empty hook. The mug’s off the counter.")}
                  {detail === "lamp" &&
                    "The light came off an old loading crane. Marrow tips it toward the bench to check a solder joint."}
                  {detail === "tray" &&
                    "Old gears sit in a row, smallest first. Every working spring gets a second life."}
                </p>
                {detail === "mug" && mug && (
                  <button type="button" onClick={(e) => inspect(mug, e.currentTarget)}>
                    Review {mug.name} · {eb(mug.price)} <ArrowRight size={16} />
                  </button>
                )}
              </div>
            )}
          </div>
        )}
        <div className="swap-shopkeeper">
          <div className="swap-line">
            {keeper?.image && !workbench && (
              <img className="swap-keeper-photo" src={keeper.image} alt="" />
            )}
            <div className="swap-keeper-words">
              {keeper && <b>{keeper.name}</b>}
              <span>“{greeting(shop, item)}”</span>
            </div>
          </div>
          {!conversation && (
            <button className="swap-secondary swap-ask" type="button" onClick={onAsk}>
              <MessageCircle size={20} /> Talk to {keeper?.name ?? "seller"}
            </button>
          )}
        </div>
      </div>
      {conversation ??
        (item ? (
          <div className="counter-feature swap-info" tabIndex={-1}>
            <div className="swap-info-head">
              <span className="swap-kicker">{featureTag}</span>
              <BookmarkItem item={item} pins={pins} />
            </div>
            <h3 className={"swap-title" + (item.name.length > 10 ? " swap-long" : "")}>
              {item.name}
            </h3>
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
                {featureLine !== featureTag && <p className="swap-kind">{featureLine}</p>}
                <p className="swap-description">
                  {findCard(item.itemId)
                    ? shortLine(item)
                    : (printedText(item.kind, item.itemId) ?? shortLine(item))}
                </p>
              </>
            )}
            {photo && (
              <ItemThumb
                kind={item.kind}
                itemId={item.itemId}
                className="swap-feature-photo"
                wide={item.kind === "home"}
              />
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
              {trial && (
                <button
                  type="button"
                  className="swap-secondary swap-try"
                  onClick={(e) => demo(e.currentTarget)}
                >
                  <TrialIcon size={18} aria-hidden /> {trial}
                </button>
              )}
              {canBargain ? (
                <button
                  type="button"
                  className="swap-secondary"
                  disabled={shop.busy}
                  onClick={haggle}
                >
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
              {browseHome && !shop.furniture && (
                <button
                  type="button"
                  className="swap-secondary swap-home-entry"
                  onClick={browseHome}
                >
                  <House size={18} /> Browse the home collection
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="counter-feature swap-info" tabIndex={-1}>
            <h3 className="swap-title">Nothing on the counter today</h3>
            <p className="swap-description">
              {browseHome
                ? "You can still look through the collection."
                : "Ask what’s due in or check the next restock."}
            </p>
            {browseHome && (
              <div className="swap-tools">
                <button
                  type="button"
                  className="swap-secondary swap-home-entry"
                  onClick={browseHome}
                >
                  <House size={18} /> Browse the home collection
                </button>
              </div>
            )}
          </div>
        ))}
      {item && quote && (
        <div className="counter-picks swap-checkout">
          {conversation ? (
            <div className="swap-talk-actions">
              {canBargain && (
                <button
                  type="button"
                  disabled={shop.busy}
                  className="swap-secondary swap-try"
                  onClick={haggle}
                >
                  <Handshake size={21} />
                  Haggle
                </button>
              )}
              <button
                type="button"
                className="swap-primary"
                onClick={(e) => inspect(item, e.currentTarget)}
              >
                Review {item.name}{" "}
                <span>
                  {eb(quote.cost)} <ArrowRight />
                </span>
              </button>
            </div>
          ) : (
            <Spend deal={quote}>
              <button
                type="button"
                className="swap-primary"
                onClick={(e) => inspect(item, e.currentTarget)}
                aria-label={shop.furniture ? `Review ${item.name} · ${eb(quote.cost)}` : undefined}
              >
                Review purchase
                <span>
                  {eb(quote.cost)} <ArrowRight />
                </span>
              </button>
            </Spend>
          )}
        </div>
      )}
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
  talk,
  topic,
  ask,
  covered,
  selling,
  tips,
  receipt,
  delivery,
}: Props) {
  const [selected, setSelected] = useState<
    "Browse" | "Sell" | "Orders" | "Bookmarks" | "Inventory"
  >("Browse");
  const [filter, setFilter] = useState(shop.furniture ? "For home" : "All stock");
  const [draft, change] = useState("");
  const [lastTopic, setLastTopic] = useState<string | null>(null);
  const buysUsed = vendorBuysUsed(shop.vendor);
  const localSellers = shop.vendors.filter((seller) => seller.place);
  const fixer = shop.vendors.find((seller) => !seller.place);

  const ticket = shop.message?.receipt;
  const paid =
    ticket && ticket.deal.vendorId === shop.vendor.id && (!ticket.deal.hold || ticket.preview)
      ? ticket
      : null;
  const [view, setView] = useState<{ id: string; pickup: boolean }>();
  const pins = useSwapPins(shop.shopper.campaignId, shop.vendor.id);
  const root = useRef<HTMLDivElement>(null);
  const held = shop.shelf.find((i) => i.pickup);
  const hold = held?.pickup;
  const id = hold?.receiptId ?? (hold ? hold.itemId + "/" + hold.day : "");
  // A paid deposit from Saved, search or a conversation also needs its claim tag.
  const justHeld =
    held && ticket?.deal.hold && ticket.deal.vendorId === shop.vendor.id && !ticket.preview;
  const subject = !justHeld
    ? shop.shelf.find((i) => topic === i.itemId && i.available && !i.pickup)
    : undefined;
  const chatting = !justHeld && (subject || topic === "store");
  const tab = chatting || justHeld ? "Browse" : selected;
  const setTab = (name: typeof selected) => {
    if (justHeld) shop.clearMessage();
    ask(null);
    setSelected(name);
  };
  const pickup =
    !chatting && held && (justHeld || (view?.id === id ? view.pickup : feature?.pickup));
  const item =
    subject ??
    (feature?.pickup
      ? featured(shop.shelf.filter((i) => !i.pickup && (shop.furniture || i.kind !== "home")))
      : feature);
  const browseHome =
    homeCollection(shop).length > 0
      ? () => {
          setFilter("For home");
          requestAnimationFrame(() => {
            const showroom = root.current?.querySelector<HTMLElement>(".home-showroom");
            showroom?.focus({ preventScroll: true });
            showroom?.scrollIntoView({ block: "start" });
          });
        }
      : undefined;
  const closeSearch = () => {
    const details = root.current?.querySelector<HTMLDetailsElement>(".counter-lookup");
    if (details) details.open = false;
  };
  const open: Inspect = (i, el, mode) => {
    if (!i.pickup) return inspect(i, el, mode);
    closeSearch();
    setView({ id, pickup: true });
    setTab("Browse");
    requestAnimationFrame(() => {
      root.current?.scrollIntoView({ block: "start" });
      root.current?.querySelector<HTMLButtonElement>(".swap-back")?.focus({ preventScroll: true });
    });
  };
  const shopAgain = () => {
    setView({ id, pickup: false });
    setTab("Browse");
  };
  const backToBrowse = () => {
    shopAgain();
    root.current?.scrollIntoView({ block: "start" });
    root.current
      ?.querySelector<HTMLButtonElement>(".swap-browse-tab")
      ?.focus({ preventScroll: true });
  };
  const inventory = () => {
    shop.clearMessage();
    closeSearch();
    setTab("Inventory");
    root.current?.scrollIntoView({ block: "start" });
  };
  const leave = () => {
    shopAgain();
    requestAnimationFrame(() =>
      root.current?.querySelector<HTMLButtonElement>(".swap-ask")?.focus(),
    );
  };
  useEffect(() => {
    if (!topic) return;
    const panel = root.current;
    const timer = requestAnimationFrame(() => {
      const search = panel?.querySelector<HTMLDetailsElement>(".counter-lookup");
      if (search) search.open = false;
      panel?.querySelector(".swap-dialogue")?.scrollIntoView({ block: "nearest" });
    });
    return () => cancelAnimationFrame(timer);
  }, [topic]);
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
    <div ref={root} className="swap" data-store={counterPalette(shop.vendor.id)}>
      <div className="swap-header">
        <button type="button" onClick={close} className="swap-life">
          <ArrowLeft size={21} />
          <span>Back to Life</span>
        </button>
        <nav aria-label="Shop">
          {(["Browse", "Sell", "Orders", "Bookmarks"] as const)
            .filter((name) => name !== "Sell" || buysUsed)
            .map((name) => (
              <button
                type="button"
                key={name}
                className={name === "Browse" ? "swap-browse-tab" : undefined}
                aria-pressed={
                  (pickup && tab === "Browse") || tab === "Inventory"
                    ? name === "Orders"
                    : tab === name
                }
                onClick={() => {
                  closeSearch();
                  if (name === "Browse") shopAgain();
                  else setTab(name);
                }}
              >
                {name}
                {name === "Orders" && shop.hold && <sup aria-label="one hold">1</sup>}
              </button>
            ))}
        </nav>
        {search(open)}
        <div className="swap-quick">
          {fixer && (
            <button type="button" disabled={shop.busy} onClick={() => switchVendor(fixer.id)}>
              <Phone size={16} aria-hidden /> Call fixer
            </button>
          )}
          {shop.reloadable.length > 0 && (
            <button type="button" onClick={inventory}>
              Load up
            </button>
          )}
          <Refill shop={shop} inspect={open} />
        </div>
        <span className="swap-clock">
          <Clock3 size={17} />
          Day {shop.day}
          {shop.shopper.minute !== undefined && " · " + formatTimeOfDay(shop.shopper.minute)}
        </span>
        <span
          key={shop.eurobucks}
          className="swap-wallet"
          data-paid={(!!ticket && !ticket.preview) || undefined}
        >
          <Wallet size={18} />
          {eb(shop.eurobucks)}
        </span>
      </div>
      {localSellers.length > 1 && (
        <nav className="swap-local-sellers" aria-label="Counters at this location">
          {localSellers.map((seller) => (
            <button
              type="button"
              key={seller.id}
              aria-pressed={seller.id === shop.vendor.id}
              disabled={shop.busy}
              onClick={() => seller.id !== shop.vendor.id && switchVendor(seller.id)}
            >
              <Store size={16} aria-hidden /> {seller.label}
            </button>
          ))}
        </nav>
      )}
      {paid
        ? !covered && (
            <SwapReceipt shop={shop} ticket={paid} inventory={inventory} delivery={delivery} />
          )
        : receipt}
      {shop.loading ? (
        <p role="status">Looking over the shelves…</p>
      ) : tab === "Sell" ? (
        <section className="swap-selling">
          <header className="swap-selling-head">
            <h2 className="swap-title">Sell at {shop.vendor.label}</h2>
            <button type="button" className="swap-secondary" onClick={backToBrowse}>
              <ArrowLeft size={19} aria-hidden /> Back to browsing
            </button>
          </header>
          {selling}
        </section>
      ) : tab === "Orders" ? (
        <>
          <SwapOrders shop={shop} inspect={open} inventory={inventory} />
          <details className="swap-order-tips">
            <summary>Stock tips</summary>
            {tips}
          </details>
        </>
      ) : tab === "Inventory" ? (
        <SwapBag shop={shop} back={() => setTab("Orders")} />
      ) : pickup && tab === "Browse" ? (
        <SwapPickup key={id} item={held} shop={shop} back={shopAgain} />
      ) : tab === "Bookmarks" ? (
        <section className="swap-browse">
          <SwapShelf
            saved
            pins={pins}
            shop={shop}
            sections={sections}
            feature={item}
            inspect={open}
            refill={null}
          />
        </section>
      ) : null}
      {!shop.loading && (
        <section
          className="swap-browse swap-showcase"
          hidden={tab !== "Browse" || !!pickup}
          data-speaking={!!chatting || undefined}
        >
          <Window
            key={item?.itemId}
            shop={shop}
            item={item}
            image={image}
            inspect={open}
            haggle={haggle}
            pins={pins}
            onAsk={() => ask(item?.itemId ?? "store")}
            browseHome={browseHome}
            conversation={
              chatting ? (
                <SwapTalk
                  shop={shop}
                  item={subject}
                  tips={tips}
                  inspect={open}
                  leave={leave}
                  talk={
                    talk && {
                      ...talk,
                      busy: talk.busy || shop.busy,
                      draft: { value: draft, change },
                      last: lastTopic === topic ? talk.last : null,
                      onSay: async (text, to) => {
                        const ok = await talk.onSay(text, to);
                        if (ok) setLastTopic(topic);
                        return ok;
                      },
                    }
                  }
                />
              ) : null
            }
          />
          <SwapShelf
            saved={false}
            filter={filter}
            selectFilter={setFilter}
            pins={pins}
            shop={shop}
            sections={sections}
            feature={item}
            inspect={open}
            refill={<Refill shop={shop} inspect={open} />}
          />
        </section>
      )}
    </div>
  );
}
