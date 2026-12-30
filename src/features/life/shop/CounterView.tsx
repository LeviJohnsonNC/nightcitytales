/**
 * The Counter: a shop, inline in the main column, instead of a drawer over it.
 *
 * Opening a shop turns the scene into the shop: its own painting across the
 * top, this week's finds on the counter, the shop's line, the shelves behind,
 * the back room, and selling across the counter. Tapping anything opens it in
 * place, with what the engine guarantees it does set apart from what it is.
 *
 * Presentational only. Everything here is read off `ShopController`
 * (`useShop`), which reads the engine; nothing on this screen decides stock,
 * price or consequence. `/shop-review` renders it from fixtures.
 */
import { useMemo, useState, type ReactNode } from "react";
import { ArrowLeft, ChevronDown, DoorClosed, MapPin, Phone, Store, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import {
  panelStory,
  heldBalance,
  formatDuration,
  getFaction,
  type FactionId,
  MAX_SHOP_INTERESTS,
  SHOP_INTEREST_IDS,
  ammoForms,
  ammoPerPrice,
  catalogItem,
  getArmor,
  getGear,
  getWeapon,
  interestLabel,
  shopGreeting,
  stacksInInventory,
  type AmmoForm,
  type RangeBand,
  type ShopPlace,
} from "@/engine";
import type { StockedItem } from "@/features/campaign/shopping";
import { worthInAFight } from "@/features/skirmish/worthInAFight";
import { cn } from "@/lib/utils";
import { TalkAcross, type Talk } from "../TalkAcross";
import type { ShopController } from "../useShop";
import { ItemThumb } from "./ItemThumb";
import { ModeSwitch } from "./ModeSwitch";
import { HaggleScene } from "./HaggleScene";
import { KeeperFace } from "./KeeperFace";
import {
  backRoomAsk,
  pieceCard,
  SPACE,
  SHELF_LABELS,
  counterSections,
  findCard,
  restockLine,
  stockMark,
  shelfAnswer,
  type StockMark,
} from "./shopViewModel";

/** What a seller does, in a word, for the list of places to go. */
const KIND_NOUN: Record<string, string> = {
  street: "ammo & kit",
  gun_shop: "guns",
  armorer: "armor",
  home: "furniture",
};

/** How many rows a shelf shows before "show the whole shelf". */
const SHELF_PREVIEW = 8;

const itemKey = (item: { kind: string; itemId: string }) => `${item.kind}:${item.itemId}`;

// ---------------------------------------------------------------------------
// Small pieces.
// ---------------------------------------------------------------------------

function Label({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <p
      className={cn(
        "font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground",
        className,
      )}
    >
      {children}
    </p>
  );
}

const MARK_TONE: Record<StockMark["tone"], string> = {
  in: "border-cool/50 text-cool",
  low: "border-amber/60 text-amber",
  gone: "border-hairline text-text-muted line-through decoration-1",
  theirs: "border-accent/60 text-accent",
  hot: "border-danger/70 bg-danger/10 text-danger",
  held: "border-success/60 bg-success/10 text-success",
};

/** A stamped tag: the shelf's word on one thing. */
function Stamp({ mark }: { mark: StockMark }) {
  return (
    <span
      title={mark.title}
      className={cn(
        "inline-block -rotate-1 border px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-[0.16em]",
        MARK_TONE[mark.tone],
      )}
    >
      {mark.text}
    </span>
  );
}

/** The two or three numbers that decide whether you want a catalog thing. */
function summarize(kind: string, itemId: string): string {
  try {
    if (kind === "weapon") {
      const w = getWeapon(itemId);
      const mag = w.magazine === null ? "" : ` · ${w.magazine} rds`;
      return `${w.damage}${mag} · ROF ${w.rof}${w.concealable ? " · concealable" : ""}`;
    }
    if (kind === "armor") {
      const a = getArmor(itemId);
      const penalty = a.penalty ? ` · ${a.penalty.value} ${a.penalty.stats.join("/")}` : "";
      return `SP ${a.sp ?? "—"}${penalty} · ${a.locations.join(", ")}`;
    }
    if (kind === "ammunition")
      return ammoForms(itemId)
        .filter((form) => form !== "rocket")
        .map((form) => `${ammoWord(form)} ×${ammoPerPrice(form)}`)
        .join(" or ");
    if (kind === "gear") return getGear(itemId).priceCategory;
    if (kind === "home") return pieceCard(itemId)?.size ?? "";
  } catch {
    return "";
  }
  return "";
}

/** One of them, and what the printed price buys of it. */
const ammoWord = (form: AmmoForm) => (form === "rounds" ? "Rounds" : "Grenade");

/** What a catalog thing does, in its own printed words. */
function printedText(kind: string, itemId: string): string | null {
  try {
    const raw = catalogItem(kind as never, itemId) as {
      description?: string | null;
      notes?: string | null;
    };
    return raw.description ?? raw.notes ?? null;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// The storefront.
// ---------------------------------------------------------------------------

function Storefront({
  shop,
  image,
  onClose,
}: {
  shop: ShopController;
  image: string | null;
  onClose: () => void;
}) {
  const v = shop.vendor;
  const restock = restockLine(shop.restockIn);
  return (
    <header className="relative overflow-hidden border border-hairline bg-surface">
      <div className="relative aspect-[16/7] w-full sm:aspect-[16/6]">
        {image ? (
          <img
            src={image}
            alt=""
            className="absolute inset-0 h-full w-full animate-[counter-enter_1.6s_ease-out_both] object-cover motion-reduce:animate-none"
          />
        ) : (
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_30%_20%,rgba(161,92,255,0.35),transparent_60%),radial-gradient(ellipse_at_80%_80%,rgba(255,61,154,0.25),transparent_55%)]" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-background via-background/40 to-transparent" />
        <button
          type="button"
          onClick={onClose}
          className="absolute right-3 top-3 flex items-center gap-2 border-2 border-accent bg-background/90 px-4 py-2 font-mono text-sm font-bold uppercase tracking-[0.14em] text-foreground shadow-[0_0_18px_-4px_var(--color-accent)] backdrop-blur transition-colors hover:bg-accent hover:text-background focus-visible:outline-2 focus-visible:outline-accent"
        >
          <X className="size-4" strokeWidth={2.5} /> Leave the shop
        </button>
        <div className="num absolute left-2 top-2 border border-hairline bg-background/80 px-2 py-1 text-sm font-bold backdrop-blur">
          {shop.eurobucks}eb
        </div>
      </div>
      <div className="relative -mt-14 space-y-2 px-4 pb-4 sm:-mt-16">
        <h2 className="font-display text-3xl font-extrabold leading-none tracking-tight text-text drop-shadow-[0_3px_12px_rgba(0,0,0,0.9)] sm:text-4xl">
          {v.label}
        </h2>
        <p className="text-sm italic text-text-muted">{v.line}</p>
        <div className="flex flex-wrap gap-1.5">
          {shop.knowsYou && (
            <Stamp
              mark={{ text: "they know you", tone: "held", title: "You have bought here before." }}
            />
          )}
          {v.range && (
            <Stamp
              mark={{ text: "range out back", tone: "in", title: "Try a gun before you buy it." }}
            />
          )}
          {restock && (
            <span className="border border-dashed border-hairline px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-[0.16em] text-text-muted">
              ⟳ {restock}
            </span>
          )}
          {v.markup > 1 && (
            <span className="border border-hairline px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-[0.16em] text-text-muted">
              +{Math.round((v.markup - 1) * 100)}% for reach
            </span>
          )}
        </div>
        {shop.keeper && (
          <div className="flex items-center gap-3 pt-2">
            <KeeperFace keeper={shop.keeper} fallback={v.label} className="size-16 sm:size-20" />
            <div className="min-w-0">
              <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-text-muted">
                Behind the counter
              </p>
              <p className="font-display text-lg font-bold leading-tight">{shop.keeper.name}</p>
              <p className="text-sm text-text-muted">{shop.keeper.who}</p>
            </div>
          </div>
        )}
        {v.scene.length > 0 && (
          <div className="space-y-2 pt-2 text-[15px] leading-relaxed text-text sm:text-sm">
            {v.scene.map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
            <p className="italic text-text-muted">
              {shopGreeting({
                knowsYou: shop.knowsYou,
                backRoomOpen: shop.knowsYou && !shop.backRoomClosed && v.backRoom.length > 0,
              })}
            </p>
          </div>
        )}
      </div>
    </header>
  );
}

function CheckStock({ shelf }: { shelf: StockedItem[] }) {
  const [item, setItem] = useState("");
  return (
    <details className="text-sm border-b border-hairline pb-2">
      <summary className="cursor-pointer py-2">Check stock · Free</summary>
      <label>
        Item or category
        <input
          type="search"
          className="w-full p-2 text-base bg-background border border-hairline"
          value={item}
          maxLength={100}
          onChange={(event) => setItem(event.target.value)}
        />
      </label>
      <p role="status" className="mt-2 break-words">
        {item.trim()
          ? shelfAnswer(shelf, item.trim())
          : "Look at this shelf without speaking, spending time or buying."}
      </p>
    </details>
  );
}

// ---------------------------------------------------------------------------
// Your dealings: the hold, what you asked for, and the word from people who know you.
// ---------------------------------------------------------------------------

function YourDealings({ shop }: { shop: ShopController }) {
  const { hold, word, interests } = shop;
  const [open, setOpen] = useState(false);
  const toggle = (id: string) => {
    const next = interests.includes(id)
      ? interests.filter((i) => i !== id)
      : [...interests, id].slice(-MAX_SHOP_INTERESTS);
    shop.setInterests(next);
  };
  // One line that says what is going on, so the row is worth reading closed.
  const summary = [
    hold ? `${hold.name} held` : null,
    word.length ? `${word.length} set aside for you` : null,
    interests.length
      ? `looking for something ${interests.map((i) => interestLabel(i).toLowerCase()).join(" or ")}`
      : "not looking for anything",
  ].filter(Boolean);
  return (
    <section className="border border-hairline bg-surface/40">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center gap-3 px-3 py-2 text-left hover:bg-accent/5"
      >
        <span className="shrink-0 font-mono text-[10px] uppercase tracking-[0.2em] text-text-muted">
          Your dealings
        </span>
        <span className="min-w-0 flex-1 truncate text-sm">
          {(hold || word.length > 0) && (
            <span className="mr-1.5 inline-block size-2 rounded-full bg-amber align-middle" />
          )}
          {summary.join(" · ")}
        </span>
        <ChevronDown
          aria-hidden
          className={cn(
            "size-4 shrink-0 text-text-muted transition-transform",
            open && "rotate-180",
          )}
        />
      </button>
      {open && (
        <div className="space-y-3 border-t border-hairline px-3 py-3">
          {hold && (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-l-4 border-dashed border-success/70 bg-success/5 px-3 py-2">
              <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-success">
                Held
              </span>
              <span className="text-sm">
                <b>{hold.name}</b> at {hold.vendorLabel} · until day {hold.until} ·{" "}
                <span className="num">{hold.deposit}eb</span> down,{" "}
                <span className="num">{heldBalance(hold)}eb</span> to pay
              </span>
              <button
                type="button"
                className="ml-auto font-mono text-[10px] uppercase tracking-[0.14em] text-text-muted hover:text-danger"
                disabled={shop.busy}
                onClick={() => shop.callOffHold(hold)}
              >
                call it off · they keep the deposit
              </button>
            </div>
          )}
          {word.length > 0 && (
            <div>
              <Label className="text-accent">Word from people who know you</Label>
              <ul className="mt-1 space-y-0.5 text-sm">
                {word.map(({ vendor, item }) => (
                  <li key={`${vendor.id}:${item.itemId}`}>
                    <b>{vendor.label}</b> put a {item.name} aside for you ·{" "}
                    <span className="num">{item.price}eb</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <div className="flex flex-wrap items-center gap-1.5">
            <Label>Ask sellers to look out for</Label>
            {SHOP_INTEREST_IDS.map((id) => {
              const on = interests.includes(id);
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={on}
                  disabled={shop.busy}
                  onClick={() => toggle(id)}
                  className={cn(
                    "border px-2 py-0.5 text-xs transition-colors",
                    on
                      ? "border-accent bg-accent/15 text-foreground"
                      : "border-hairline text-text-muted hover:border-accent/50",
                  )}
                >
                  something {interestLabel(id).toLowerCase()}
                </button>
              );
            })}
            <p className="basis-full text-xs text-text-muted">
              {shop.knowsYou
                ? "Pick up to two. When a find like that turns up at any seller who knows you, they set it aside and send word."
                : "Pick up to two. Sellers you have bought from set aside finds like that and send word; buy something here and this one will too."}
            </p>
          </div>
        </div>
      )}
    </section>
  );
}

// ---------------------------------------------------------------------------
// The counter: this week's finds, large.
// ---------------------------------------------------------------------------

function FindCardView({ item, onOpen }: { item: StockedItem; onOpen: () => void }) {
  const card = findCard(item.itemId);
  const piece = item.kind === "home" ? pieceCard(item.itemId) : null;
  const mark = stockMark(item);
  return (
    <button
      type="button"
      onClick={onOpen}
      className={cn(
        "group relative flex flex-row overflow-hidden border bg-surface text-left sm:flex-col transition-[transform,box-shadow] hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-accent motion-reduce:transition-none",
        card?.hot
          ? "border-danger/50 hover:shadow-[0_0_18px_-6px_var(--color-danger)]"
          : "border-accent/40 hover:shadow-[0_0_18px_-6px_var(--color-accent)]",
        !item.available && "opacity-75",
      )}
    >
      <ItemThumb
        kind={item.kind}
        itemId={item.itemId}
        hot={card?.hot ?? false}
        className={cn(
          "aspect-square w-28 shrink-0 self-start sm:w-full sm:self-auto",
          !piece && "sm:aspect-[16/10]",
        )}
      />
      {item.forYou && (
        <span className="absolute right-2 top-2 z-10 hidden rotate-2 bg-amber sm:inline px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.14em] text-background shadow">
          set aside for you
        </span>
      )}
      <div className="flex flex-1 flex-col gap-1.5 p-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {mark && <Stamp mark={mark} />}
          {item.forYou && (
            <span className="bg-amber px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-[0.14em] text-background sm:hidden">
              set aside for you
            </span>
          )}
          {card && (
            <span className="font-mono text-[9px] uppercase tracking-[0.16em] text-text-muted">
              {card.tags}
            </span>
          )}
        </div>
        <p className="font-display text-lg font-bold leading-tight">{item.name}</p>
        {piece && (
          <>
            <p className="text-sm leading-snug text-text-muted">{piece.line}</p>
            <p className="num text-[11px] text-text-muted">{piece.size}</p>
          </>
        )}
        {card?.origin && (
          <p className={cn("text-xs italic", card.hot ? "text-danger" : "text-text-muted")}>
            {card.origin}
          </p>
        )}
        <p className="num mt-auto pt-1 text-sm font-bold">{item.price}eb</p>
      </div>
    </button>
  );
}

function Counter({
  items,
  furniture,
  onOpen,
}: {
  items: StockedItem[];
  furniture: boolean;
  onOpen: (item: StockedItem) => void;
}) {
  return (
    <section>
      <Label>{furniture ? "Out on the floor this week" : "On the counter this week"}</Label>
      {items.length === 0 ? (
        <p className="mt-1 border border-dashed border-hairline px-3 py-4 text-sm text-text-muted">
          {furniture
            ? "Nothing out on the floor this week. You have most of what they had."
            : "Nothing strange in this week. Ammo, kit, the usual."}
        </p>
      ) : (
        <div className="mt-2 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {items.map((item) => (
            <FindCardView key={itemKey(item)} item={item} onOpen={() => onOpen(item)} />
          ))}
        </div>
      )}
    </section>
  );
}

// ---------------------------------------------------------------------------
// The line and the shelves: rows.
// ---------------------------------------------------------------------------

function ShelfRow({ item, onOpen }: { item: StockedItem; onOpen: () => void }) {
  const mark = stockMark(item);
  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        className={cn(
          "flex w-full items-center gap-3 border-b border-hairline/60 py-2 text-left hover:bg-accent/5 focus-visible:outline-2 focus-visible:outline-accent",
          !item.available && "opacity-75",
        )}
      >
        <ItemThumb kind={item.kind} itemId={item.itemId} className="size-11 shrink-0" />
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2">
            <span className={cn("truncate text-sm", !item.affordable && "text-text-muted")}>
              {item.name}
            </span>
            {mark && <Stamp mark={mark} />}
          </span>
          <span className="block truncate font-mono text-[11px] text-text-muted">
            {summarize(item.kind, item.itemId)}
          </span>
        </span>
        <span
          className={cn("num shrink-0 text-sm font-bold", !item.affordable && "text-text-muted")}
        >
          {item.available ? `${item.price}eb` : "—"}
        </span>
      </button>
    </li>
  );
}

function Shelves({
  sections,
  onOpen,
}: {
  sections: { kind: string; items: StockedItem[] }[];
  onOpen: (item: StockedItem) => void;
}) {
  const [kind, setKind] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [all, setAll] = useState(false);
  const active = sections.find((s) => s.kind === kind) ?? sections[0];
  if (!active) return null;
  const q = query.trim().toLowerCase();
  const matching = active.items.filter((i) => !q || i.name.toLowerCase().includes(q));
  // A long shelf shows the first few until asked; a search shows everything it found.
  const items = all || q ? matching : matching.slice(0, SHELF_PREVIEW);
  return (
    <section>
      <div className="flex flex-wrap items-center gap-1.5">
        <Label className="mr-1">The shelves</Label>
        {sections.map((s) => (
          <button
            key={s.kind}
            type="button"
            onClick={() => {
              setKind(s.kind);
              setAll(false);
            }}
            className={cn(
              "border-b-2 px-1.5 pb-0.5 text-sm",
              s.kind === active.kind
                ? "border-accent text-foreground"
                : "border-transparent text-text-muted hover:text-foreground",
            )}
          >
            {SHELF_LABELS[s.kind] ?? s.kind}
          </button>
        ))}
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search the shelf…"
          className="ml-auto w-40 border border-hairline bg-background/60 px-2 py-1 text-xs placeholder:text-text-muted focus:border-accent focus:outline-none"
        />
      </div>
      <ul className="mt-1">
        {items.length === 0 ? (
          <li className="py-4 text-sm text-text-muted">Nothing on this shelf matches that.</li>
        ) : (
          items.map((item) => (
            <ShelfRow key={itemKey(item)} item={item} onOpen={() => onOpen(item)} />
          ))
        )}
      </ul>
      {matching.length > items.length && (
        <button
          type="button"
          onClick={() => setAll(true)}
          className="mt-1 w-full border border-dashed border-hairline py-2 font-mono text-[10px] uppercase tracking-[0.16em] text-text-muted hover:text-foreground"
        >
          Show the whole shelf · {matching.length}
        </button>
      )}
    </section>
  );
}

function BackRoom({
  shop,
  items,
  onOpen,
}: {
  shop: ShopController;
  items: StockedItem[];
  onOpen: (item: StockedItem) => void;
}) {
  if (!shop.backRoomClosed && items.length === 0) return null;
  return (
    <section className="border border-hairline bg-[repeating-linear-gradient(90deg,rgba(53,45,107,0.25)_0_2px,transparent_2px_14px)] p-3">
      <div className="flex items-center gap-2">
        <DoorClosed className="size-4 text-text-muted" aria-hidden />
        <Label>The back room</Label>
      </div>
      {shop.backRoomClosed ? (
        <p className="mt-1 text-sm text-text-muted">
          {shop.furniture ? backRoomAsk(shop.piecesHad) : "Open to regulars."}
        </p>
      ) : (
        <ul className="mt-1">
          {items.map((item) => (
            <ShelfRow key={itemKey(item)} item={item} onOpen={() => onOpen(item)} />
          ))}
        </ul>
      )}
    </section>
  );
}

// ---------------------------------------------------------------------------
// Across the counter: selling.
// ---------------------------------------------------------------------------

function SellCounter({ shop }: { shop: ShopController }) {
  if (!shop.offers.length) {
    return (
      <p className="py-4 text-sm text-text-muted">
        Nothing you are carrying is anything they would buy.
      </p>
    );
  }
  return (
    <ul>
      {shop.offers.map((offer) => {
        const record = shop.recordOf(offer.row, offer.name);
        return (
          <li
            key={offer.row.id}
            className="flex items-center gap-3 border-b border-hairline/60 py-2"
          >
            <ItemThumb
              kind={offer.row.kind}
              itemId={offer.row.item_id}
              className="size-11 shrink-0"
            />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm">
                {offer.name}
                {offer.row.quantity > 1 && (
                  <span className="text-text-muted"> ×{offer.row.quantity}</span>
                )}
                {offer.row.equipped && (
                  <span className="ml-1.5 font-mono text-[9px] uppercase tracking-[0.14em] text-text-muted">
                    worn
                  </span>
                )}
              </span>
              {record && (
                <span className="block truncate font-mono text-[10px] text-text-muted">
                  {record}
                </span>
              )}
            </span>
            <Button
              size="sm"
              variant="outline"
              className="num shrink-0"
              disabled={shop.busy}
              onClick={() => shop.sell(offer.row.id)}
            >
              Sell · {offer.price}eb
            </Button>
          </li>
        );
      })}
    </ul>
  );
}

// ---------------------------------------------------------------------------
// One thing, opened in place.
// ---------------------------------------------------------------------------

function RangeChart({ bands }: { bands: RangeBand[] }) {
  if (!bands.length) {
    return (
      <p className="text-xs text-text-muted">
        Nothing on this range tells you anything about that one.
      </p>
    );
  }
  return (
    <div
      className="flex items-end gap-1.5"
      role="img"
      aria-label="Your chance to hit at each range"
    >
      {bands.map((b) => (
        <div key={b.max} className="flex flex-1 flex-col items-center gap-1">
          <span className="num text-[10px] text-text-muted">{b.percent}%</span>
          <div className="flex h-20 w-full items-end bg-hairline/30">
            <div
              className={cn(
                "w-full",
                b.percent >= 60 ? "bg-cool" : b.percent >= 30 ? "bg-amber" : "bg-danger",
              )}
              style={{ height: `${Math.max(4, b.percent)}%` }}
            />
          </div>
          <span className="font-mono text-[9px] text-text-muted">≤{b.max}m</span>
        </div>
      ))}
    </div>
  );
}

function ReceiptCheck({ shop }: { shop: ShopController }) {
  const { pending, retry, saving } = shop.payment;
  return retry && pending ? (
    <div role="status" className="flex flex-wrap items-center gap-2 text-sm text-amber">
      {pending.what} · {pending.cost}eb unconfirmed.
      <Button disabled={saving} onClick={retry}>
        Check and retry same payment
      </Button>
    </div>
  ) : null;
}

function ItemDetail({
  shop,
  item,
  onBack,
}: {
  shop: ShopController;
  item: StockedItem;
  onBack: () => void;
}) {
  const [quantity, setQuantity] = useState(1);
  const [bands, setBands] = useState<RangeBand[] | null>(null);
  // Armor-piercing comes by the ten or as one grenade, for the same money.
  const forms = item.kind === "ammunition" ? ammoForms(item.itemId) : [];
  const [form, setForm] = useState<AmmoForm | undefined>(forms[0]);
  const choices = forms.filter((f) => f !== "rocket");
  const card = findCard(item.itemId);
  const mark = stockMark(item);
  const stackable =
    stacksInInventory(item.kind as never) && item.layer !== "find" && item.left !== 1;
  const most = item.left ?? 99;
  const [wear, setWear] = useState<boolean | undefined>(undefined);
  const quote = shop.payment.quote(item, {
    quantity: stackable ? quantity : 1,
    ...(form && { form }),
    ...(wear !== undefined && { wear }),
  });
  const reserve = shop.payment.quote(item, { hold: true });
  const total = quote.cost;
  const pay = async (deal: typeof quote) => {
    if (await shop.payment.submit(deal)) onBack();
  };
  const canHold =
    shop.knowsYou &&
    !shop.hold &&
    !item.panel &&
    item.available &&
    item.layer !== "staple" &&
    item.key !== "held";
  const printed = card ? null : printedText(item.kind, item.itemId);
  const fights = card || item.kind === "home" ? null : worthInAFight(item.itemId);
  const piece = item.kind === "home" ? pieceCard(item.itemId) : null;
  const space = piece ? shop.spaceFor(item.itemId) : null;

  const restock = restockLine(shop.restockIn);
  return (
    <section>
      <div className="grid gap-4 p-4 pr-10 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] sm:p-5 sm:pr-12">
        <ItemThumb
          kind={item.kind}
          itemId={item.itemId}
          hot={card?.hot ?? false}
          large
          className="aspect-[16/10] w-full border border-hairline sm:aspect-square"
        />
        <div className="space-y-3">
          <div>
            <div className="flex flex-wrap gap-1.5">{mark && <Stamp mark={mark} />}</div>
            <DialogTitle className="mt-1 font-display text-2xl font-extrabold leading-tight">
              {item.name}
            </DialogTitle>
            <DialogDescription className="font-mono text-[11px] text-text-muted">
              {card?.tags ?? summarize(item.kind, item.itemId)}
            </DialogDescription>
          </div>

          {piece ? (
            <div className="space-y-2">
              {item.panel && (
                <p className="font-mono text-xs text-accent">{panelStory(item.panel)}</p>
              )}
              <p className="text-base text-text">
                {item.panel
                  ? "Steve will build the table from this panel. You keep the transit number under glass."
                  : piece.line}
              </p>
              {piece.does && (
                <p className="text-sm text-text-muted">
                  <span className="font-semibold text-text">At home:</span> {piece.does}
                </p>
              )}
              <p className={cn("text-sm", space === "fits" ? "text-success" : "text-amber")}>
                {item.key === "sold_out"
                  ? "It's yours. New things wait in a box by the door at home."
                  : space
                    ? SPACE[space]
                    : "You'd need a place of your own to put it in."}
              </p>
            </div>
          ) : (
            <div className="border border-cool/40 bg-cool/5 p-2.5">
              <Label className="text-cool">What it does</Label>
              <p className="mt-1 font-mono text-[12px] leading-relaxed text-text">
                {card?.contract ?? printed ?? summarize(item.kind, item.itemId)}
              </p>
              {fights && (
                <p className="mt-1.5 text-sm leading-snug text-text">
                  <span className="font-semibold">In a fight:</span> {fights}
                </p>
              )}
            </div>
          )}

          {card && (
            <div className="space-y-1">
              <Label>What it is</Label>
              <p className="text-sm italic text-text-muted">{card.what}</p>
              {card.origin && (
                <p className={cn("text-sm italic", card.hot ? "text-danger" : "text-text-muted")}>
                  {card.origin}
                </p>
              )}
              <p className="text-xs text-text-muted">{card.quirk}</p>
            </div>
          )}

          {shop.vendor.range && item.kind === "weapon" && (
            <div className="space-y-1.5">
              <Button
                size="sm"
                variant="ghost"
                className="h-7 px-2 font-mono text-[10px] uppercase tracking-[0.14em]"
                onClick={() => setBands(bands ? null : shop.tryOnRange(item.itemId))}
              >
                {bands ? "Put it down" : "Try it on the range"}
              </Button>
              {bands && <RangeChart bands={bands} />}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2 border-t border-hairline pt-3">
            {choices.length > 1 && item.available && (
              <div className="flex basis-full gap-1" role="group" aria-label="Which kind">
                {choices.map((f) => (
                  <Button
                    key={f}
                    size="sm"
                    variant={f === form ? "default" : "outline"}
                    className="h-8"
                    aria-pressed={f === form}
                    onClick={() => setForm(f)}
                  >
                    {ammoWord(f)} ×{ammoPerPrice(f)}
                  </Button>
                ))}
              </div>
            )}
            {stackable && item.available && (
              <div className="flex items-center gap-1">
                <Button
                  size="sm"
                  variant="outline"
                  className="h-8 w-8 p-0"
                  disabled={quantity <= 1}
                  aria-label="One fewer"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                >
                  −
                </Button>
                <span className="num w-6 text-center text-sm font-bold">{quantity}</span>
                <Button
                  size="sm"
                  variant="outline"
                  className="h-8 w-8 p-0"
                  disabled={quantity >= most}
                  aria-label="One more"
                  onClick={() => setQuantity((q) => Math.min(most, q + 1))}
                >
                  +
                </Button>
              </div>
            )}
            {quote.worn.length > 0 && (
              <label className="flex basis-full items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={quote.equip}
                  onChange={(e) => setWear(e.target.checked)}
                />
                Wear now and pack {quote.worn.map((w) => w.name).join(", ")}
              </label>
            )}
            {item.available && (
              <p className="basis-full text-sm text-text-muted">
                {shop.vendor.label} · {quote.what} ·{" "}
                {quote.minutes ? formatDuration(quote.minutes) + " this visit" : "Visit paid"}
                {quote.pickup && (
                  <span className="block text-success">
                    {quote.pickup.price}eb agreed · {quote.pickup.deposit}eb paid · through day{" "}
                    {quote.pickup.until}
                  </span>
                )}
                {quote.hot && (
                  <span className="block text-danger">
                    {getFaction(quote.hot as FactionId).name} will hear who bought it.
                  </span>
                )}
              </p>
            )}
            {item.available ? (
              <Button
                className="num"
                disabled={shop.busy || total > shop.eurobucks || (!!piece && !space)}
                onClick={() => void pay(quote)}
              >
                {quote.pickup ? "Collect" : "Buy"} · {total}eb
              </Button>
            ) : (
              <span className="border border-dashed border-hairline px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.14em] text-text-muted">
                {piece ? "Yours" : "None left"}
                {restock && !piece ? ` · ${restock}` : ""}
              </span>
            )}
            {item.available && (
              <p
                className={cn(
                  "num basis-full text-xs",
                  quote.after < 0 ? "text-danger" : "text-text-muted",
                )}
              >
                {quote.after < 0
                  ? `You have ${shop.eurobucks}eb · ${-quote.after}eb short.`
                  : `You have ${shop.eurobucks}eb · ${quote.after}eb after.`}
              </p>
            )}
            {canHold && reserve.hold && (
              <div className="flex basis-full items-center gap-3 border-t border-hairline pt-3">
                <Button
                  variant="outline"
                  disabled={shop.busy || reserve.after < 0 || (!!piece && !space)}
                  onClick={() => void pay(reserve)}
                >
                  Hold · {reserve.cost}eb down
                </Button>
                <p className="text-xs text-text-muted">
                  {heldBalance(reserve.hold)}eb due through day {reserve.hold.until}.
                  {reserve.after >= 0 && ` ${reserve.after}eb left. `}Cancel or miss it and they
                  keep your deposit.
                </p>
              </div>
            )}
            {shop.message?.tone === "refused" && (
              <p role="status" className="basis-full text-sm text-danger">
                {shop.message.text}
              </p>
            )}
            <ReceiptCheck shop={shop} />
          </div>
        </div>
      </div>
      <div className="flex justify-start border-t border-hairline px-4 py-2 sm:px-5">
        <button
          type="button"
          onClick={onBack}
          className="flex items-center gap-1.5 py-1 font-mono text-[11px] uppercase tracking-[0.16em] text-text-muted hover:text-foreground"
        >
          <ArrowLeft className="size-3.5" /> Back to the counter
        </button>
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------
// Away from any shop.
// ---------------------------------------------------------------------------

function WhereToShop({
  near,
  imageOf,
  busy,
  onTravel,
  onCallFixer,
}: {
  near: ShopPlace[];
  imageOf: (placeKey: string) => string | null;
  busy: boolean;
  onTravel?: ((placeKey: string) => void) | undefined;
  onCallFixer: () => void;
}) {
  return (
    <section className="space-y-3">
      <div>
        <Label>Nothing for sale where you are standing</Label>
        <p className="mt-1 text-sm text-text-muted">
          Go to somebody who sells it, or call your fixer and pay for the favour.
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {near.map((place) => {
          const image = imageOf(place.placeKey);
          return (
            <div
              key={place.placeKey}
              className="flex overflow-hidden border border-hairline bg-surface"
            >
              <div className="relative w-24 shrink-0 bg-hairline/30">
                {image ? (
                  <img
                    src={image}
                    alt=""
                    loading="lazy"
                    className="absolute inset-0 h-full w-full object-cover"
                  />
                ) : (
                  <Store className="m-auto mt-6 size-8 text-text-muted" />
                )}
              </div>
              <div className="min-w-0 flex-1 p-2.5">
                <p className="truncate font-display font-bold">{place.name}</p>
                <p className="truncate font-mono text-[10px] uppercase tracking-[0.12em] text-text-muted">
                  {[
                    place.districtName,
                    ...place.vendors.map((v) => KIND_NOUN[v.id.split("@")[0]!] ?? ""),
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
                {onTravel && (
                  <Button
                    size="sm"
                    variant="outline"
                    className="mt-2 h-7 gap-1 px-2 text-xs"
                    disabled={busy}
                    onClick={() => onTravel(place.placeKey)}
                  >
                    <MapPin className="size-3" /> Go · {place.minutes} min
                  </Button>
                )}
              </div>
            </div>
          );
        })}
      </div>
      <button
        type="button"
        onClick={onCallFixer}
        className="flex w-full items-center gap-3 border border-accent/40 bg-accent/5 p-3 text-left hover:bg-accent/10"
      >
        <Phone className="size-5 text-accent" aria-hidden />
        <span>
          <span className="block font-display font-bold">Call your fixer</span>
          <span className="block text-xs text-text-muted">
            One call, then a wait, then a price. Works from anywhere.
          </span>
        </span>
      </button>
    </section>
  );
}

// ---------------------------------------------------------------------------
// The whole counter.
// ---------------------------------------------------------------------------

export function CounterView({
  shop,
  image,
  near,
  imageOf,
  onClose,
  onTravel,
  travelBusy = false,
  onTalk,
  talk,
}: {
  shop: ShopController;
  /** The painting of where this seller is, or null to draw the stand-in. */
  image: string | null;
  /** The shops nearest, for when the character is standing nowhere that sells. */
  near: ShopPlace[];
  imageOf: (placeKey: string) => string | null;
  onClose: () => void;
  onTravel?: ((placeKey: string) => void) | undefined;
  travelBusy?: boolean;
  /** Leave the counter for the scene. */
  onTalk?: (() => void) | undefined;
  /** Talk across the counter without leaving it. Absent in the review page. */
  talk?: Talk | undefined;
}) {
  const [open, setOpen] = useState<string | null>(null);
  const [tab, setTab] = useState<"buy" | "sell">("buy");
  const [haggling, setHaggling] = useState(false);
  const sections = useMemo(
    () => counterSections(shop.shelf, shop.vendor.deals),
    [shop.shelf, shop.vendor.deals],
  );
  const opened = open ? (shop.shelf.find((i) => itemKey(i) === open) ?? null) : null;
  const away =
    !shop.atShop && !shop.vendor.place && shop.vendor.id === "fixer" && !shop.fixerChosen;

  return (
    <div className="flex flex-col gap-4">
      <ReceiptCheck shop={shop} />
      {away ? (
        <>
          <header className="flex items-center justify-between border-b border-hairline pb-2">
            <h2 className="font-display text-2xl font-extrabold">Spending money</h2>
            <button
              type="button"
              onClick={onClose}
              className="flex items-center gap-1 font-mono text-[10px] uppercase tracking-[0.16em] text-text-muted hover:text-foreground"
            >
              <X className="size-3" /> Back to scene
            </button>
          </header>
          <WhereToShop
            near={near}
            imageOf={imageOf}
            busy={travelBusy}
            onTravel={onTravel}
            onCallFixer={() => shop.chooseFixer()}
          />
          <YourDealings shop={shop} />
        </>
      ) : (
        <>
          {onTalk && (
            <ModeSwitch
              mode="counter"
              seller={shop.vendor.place ? shop.vendor.label : "Your fixer"}
              onCounter={() => {}}
              onScene={onTalk}
            />
          )}
          <Storefront shop={shop} image={image} onClose={onClose} />
          <CheckStock key={"stock/" + shop.vendor.id + "/" + shop.day} shelf={shop.shelf} />
          {talk && (
            <TalkAcross
              talk={talk}
              ask={`Say something to ${shop.vendor.place ? "them" : "your fixer"}…`}
              label="Say something across the counter"
            />
          )}

          {shop.vendors.length > 1 && (
            <nav className="-mt-2 flex flex-wrap gap-1.5" aria-label="Who you deal with">
              {shop.vendors.map((v) => (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => {
                    shop.setVendor(v.id);
                    setOpen(null);
                  }}
                  className={cn(
                    "border px-2.5 py-1 text-sm",
                    v.id === shop.vendor.id
                      ? "border-accent bg-accent/15"
                      : "border-hairline text-text-muted hover:border-accent/50",
                  )}
                >
                  {v.place ? v.label : "Call your fixer"}
                </button>
              ))}
            </nav>
          )}

          {shop.message && (
            <p
              className={cn(
                "border-l-2 px-3 py-2 text-sm",
                shop.message.tone === "bought"
                  ? "border-success bg-success/10"
                  : "border-danger bg-danger/10 text-danger",
              )}
            >
              {shop.message.text}
            </p>
          )}

          {(!shop.furniture || shop.hold) && <YourDealings shop={shop} />}

          <div className="flex flex-wrap items-center gap-3 border-b border-hairline">
            {(shop.furniture ? (["buy"] as const) : (["buy", "sell"] as const)).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => {
                  setTab(t);
                  setOpen(null);
                }}
                className={cn(
                  "-mb-px border-b-2 px-1 pb-1.5 font-display text-lg font-bold",
                  tab === t
                    ? "border-accent text-foreground"
                    : "border-transparent text-text-muted hover:text-foreground",
                )}
              >
                {t === "buy" ? "Buy" : "Sell"}
              </button>
            ))}
            <span className="ml-auto flex items-center gap-2 pb-1">
              {shop.haggleSpent ? (
                <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-text-muted">
                  {shop.haggleDiscount > 0
                    ? `${shop.haggleDiscount}% off eligible purchases today`
                    : "price argued"}
                </span>
              ) : (
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-7 px-2 text-xs"
                  disabled={shop.busy}
                  onClick={() => setHaggling(true)}
                >
                  Talk the price down · {shop.hagglePercent}%
                </Button>
              )}
            </span>
          </div>

          {shop.loading ? (
            <p className="py-6 text-sm text-text-muted">Looking over the shelves…</p>
          ) : tab === "sell" && !shop.furniture ? (
            <SellCounter shop={shop} />
          ) : (
            <>
              <Counter
                items={sections.counter}
                furniture={shop.furniture}
                onOpen={(i) => setOpen(itemKey(i))}
              />
              {sections.line.length > 0 && (
                <section>
                  <Label>Their line · always carried</Label>
                  <ul className="mt-1">
                    {sections.line.map((item) => (
                      <ShelfRow
                        key={itemKey(item)}
                        item={item}
                        onOpen={() => setOpen(itemKey(item))}
                      />
                    ))}
                  </ul>
                </section>
              )}
              <BackRoom shop={shop} items={sections.backRoom} onOpen={(i) => setOpen(itemKey(i))} />
              <Shelves sections={sections.shelves} onOpen={(i) => setOpen(itemKey(i))} />
            </>
          )}

          <HaggleScene
            key={shop.vendor.id + "/" + shop.day}
            shop={shop}
            open={haggling}
            onOpenChange={setHaggling}
          />

          <Dialog open={!!opened} onOpenChange={(o) => !o && setOpen(null)}>
            <DialogContent className="max-h-[92vh] max-w-3xl gap-0 overflow-y-auto border-accent/40 bg-surface p-0 sm:rounded-none">
              {opened && <ItemDetail shop={shop} item={opened} onBack={() => setOpen(null)} />}
            </DialogContent>
          </Dialog>

          {shop.reloadable.length > 0 && tab === "buy" && (
            <section className="border border-hairline p-3">
              <Label>Load up · {shop.spareRounds} spare rounds</Label>
              <ul className="mt-1 space-y-1">
                {shop.reloadable.map((w) => (
                  <li key={w.row.id} className="flex items-center justify-between gap-2 text-sm">
                    <span className="num truncate">
                      {w.name}{" "}
                      <span className="text-text-muted">
                        {w.loaded}/{w.magazine}
                      </span>
                    </span>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={shop.busy}
                      onClick={() => shop.reload(w.row.id)}
                    >
                      Reload
                    </Button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </div>
  );
}
