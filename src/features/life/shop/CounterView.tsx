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
import { useMemo, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, Search, ChevronDown, DoorClosed, MapPin, Phone, Store, X } from "lucide-react";
import { ammoFits } from "@/engine/skirmish/counter";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import {
  panelStory,
  heldBalance,
  formatDuration,
  getFaction,
  hasFullCounter,
  type FactionId,
  MAX_SHOP_INTERESTS,
  SHOP_INTEREST_IDS,
  ammoForms,
  ammoPerPrice,
  getArmor,
  getGear,
  getWeapon,
  interestLabel,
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
import { RoomTrial } from "./RoomTrial";
import { RangeLane, GunCut } from "./RangeLane";
import { RabbitDemo } from "./RabbitDemo";
import { TestBench } from "./TestBench";
import {
  CounterStory,
  CounterTop,
  Refill,
  ShopScene,
  type DetailMode,
  type Inspect,
} from "./CounterTop";
import { SwapCounter } from "./SwapCounter";
import { SwapReview } from "./SwapReview";
import { SaleDesk, SaleReceipt } from "./SaleDesk";
import { HomeShowroom, ShowroomHero } from "./HomeShowroom";
import { HaggleScene } from "./HaggleScene";
import {
  backRoomAsk,
  counterPalette,
  demoName,
  featured,
  laneFor,
  pieceCard,
  SPACE,
  SHELF_LABELS,
  counterSections,
  findCard,
  restockLine,
  stockMark,
  printedText,
  shelfAnswer,
  shelfMatches,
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
const ammoWord = (form: AmmoForm) =>
  form === "rounds" ? "Rounds" : form === "grenade" ? "Grenade" : "Rocket";

function CheckStock({
  shelf,
  onOpen,
  swap = false,
}: {
  shelf: StockedItem[];
  onOpen: Inspect;
  swap?: boolean;
}) {
  const [item, setItem] = useState("");
  const query = item.trim();
  const matches = useMemo(() => (query ? shelfMatches(shelf, query) : []), [shelf, query]);
  return (
    <details
      className="counter-lookup"
      onToggle={(e) => {
        if (swap && e.currentTarget.open)
          e.currentTarget.querySelector("input")?.focus({ preventScroll: true });
      }}
      onKeyDown={(e) => {
        if (swap && e.key === "Escape" && e.currentTarget.open) {
          e.preventDefault();
          e.currentTarget.open = false;
          e.currentTarget.querySelector("summary")?.focus();
        }
      }}
    >
      <summary aria-label={swap ? "Search stock" : undefined}>
        <Search aria-hidden size={17} />
        {swap ? (
          <>
            <span>Search stock or describe a need</span>
            <kbd>/</kbd>
          </>
        ) : (
          <>
            Check stock · Free
            <ChevronDown aria-hidden size={15} />
          </>
        )}
      </summary>
      <div>
        <label>
          <span className="sr-only">Item or category</span>
          <input
            type="search"
            placeholder="Try “rifle”, “light” or “pinned friend 50eb”"
            value={item}
            maxLength={100}
            onChange={(event) => setItem(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && matches.length === 1) {
                event.preventDefault();
                onOpen(matches[0]!, event.currentTarget);
              }
            }}
          />
        </label>
        <p role="status" className="mt-2 break-words text-sm text-text-muted">
          {query
            ? shelfAnswer(shelf, query)
            : "Search this seller’s stock by name, use or budget. No time passes."}
        </p>
        {!!matches.length && (
          <ul className="mt-2">
            {matches.map((i) => (
              <ShelfRow key={itemKey(i)} item={i} onOpen={onOpen} />
            ))}
          </ul>
        )}
      </div>
    </details>
  );
}

// ---------------------------------------------------------------------------
// Your dealings: the hold, what you asked for, and the word from people who know you.
// ---------------------------------------------------------------------------

function StockTips({ shop }: { shop: ShopController }) {
  const { word, interests } = shop;
  const toggle = (id: string) => {
    const next = interests.includes(id)
      ? interests.filter((i) => i !== id)
      : [...interests, id].slice(-MAX_SHOP_INTERESTS);
    shop.setInterests(next);
  };
  return (
    <>
      {word.length > 0 && (
        <div>
          <Label className="text-accent">Word from people who know you</Label>
          <ul className="mt-1 space-y-0.5 text-sm">
            {word.map(({ vendor, item }) => (
              <li key={`${vendor.id}:${item.itemId}`}>
                <b>{vendor.label}</b> has {item.name} · <span className="num">{item.price}eb</span>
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
              {interestLabel(id)}
            </button>
          );
        })}
        <p className="basis-full text-xs text-text-muted">
          Choose up to {MAX_SHOP_INTERESTS}. Regular sellers send word when a match turns up. Only a
          paid hold reserves it.
        </p>
      </div>
    </>
  );
}

function YourDealings({ shop }: { shop: ShopController }) {
  const { hold, word, interests } = shop;
  const [open, setOpen] = useState(false);
  // One line that says what is going on, so the row is worth reading closed.
  const summary = [
    hold ? `${hold.name} held` : null,
    word.length ? `${word.length} stock ${word.length === 1 ? "tip" : "tips"}` : null,
    interests.length
      ? `looking for ${interests.map((i) => interestLabel(i).toLowerCase()).join(" or ")}`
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
          <StockTips shop={shop} />
        </div>
      )}
    </section>
  );
}

// ---------------------------------------------------------------------------
// The counter: this week's finds, large.
// ---------------------------------------------------------------------------

function FindCardView({ item, onOpen }: { item: StockedItem; onOpen: Inspect }) {
  const card = findCard(item.itemId);
  const piece = item.kind === "home" ? pieceCard(item.itemId) : null;
  const mark = stockMark(item);
  return (
    <button
      type="button"
      onClick={(e) => onOpen(item, e.currentTarget)}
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
          matches your request
        </span>
      )}
      <div className="flex flex-1 flex-col gap-1.5 p-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {mark && <Stamp mark={mark} />}
          {item.forYou && (
            <span className="bg-amber px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-[0.14em] text-background sm:hidden">
              matches your request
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
  onOpen: Inspect;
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
        <div className="mt-2 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {items.map((item) => (
            <FindCardView key={itemKey(item)} item={item} onOpen={onOpen} />
          ))}
        </div>
      )}
    </section>
  );
}

// ---------------------------------------------------------------------------
// The line and the shelves: rows.
// ---------------------------------------------------------------------------

function ShelfRow({ item, onOpen }: { item: StockedItem; onOpen: Inspect }) {
  const mark = stockMark(item);
  return (
    <li>
      <button
        type="button"
        onClick={(e) => onOpen(item, e.currentTarget)}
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
  onOpen: Inspect;
}) {
  const [kind, setKind] = useState<string | null>(null);
  const [all, setAll] = useState(false);
  const active = sections.find((s) => s.kind === kind) ?? sections[0];
  if (!active) return null;
  const matching = active.items;
  const items = all ? matching : matching.slice(0, SHELF_PREVIEW);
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
      </div>
      <ul className="mt-1">
        {items.length === 0 ? (
          <li className="py-4 text-sm text-text-muted">Nothing on this shelf matches that.</li>
        ) : (
          items.map((item) => <ShelfRow key={itemKey(item)} item={item} onOpen={onOpen} />)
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
  onOpen: Inspect;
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
            <ShelfRow key={itemKey(item)} item={item} onOpen={onOpen} />
          ))}
        </ul>
      )}
    </section>
  );
}

// ---------------------------------------------------------------------------
// Across the counter: selling.
// ---------------------------------------------------------------------------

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

function ReceiptCheck({ shop, onPaid }: { shop: ShopController; onPaid?: () => void }) {
  const { pending, retry, saving } = shop.payment;
  if (!pending || !retry) return null;
  const sale = "row" in pending;
  return (
    <div role="status" className="flex flex-wrap items-center gap-2 text-sm text-amber">
      {sale ? pending.name : pending.what} · {sale ? pending.price : pending.cost}eb unconfirmed.
      <Button
        disabled={saving}
        onClick={async () => {
          if (await retry()) onPaid?.();
        }}
      >
        {sale ? "Check and retry same sale" : "Check and retry same payment"}
      </Button>
    </div>
  );
}

function ItemDetail({
  shop,
  item,
  onBack,
  mode,
  onOther,
  ask,
}: {
  ask: () => void;
  onOther: Inspect;
  mode: DetailMode;
  shop: ShopController;
  item: StockedItem;
  onBack: () => void;
}) {
  const [trying, setTrying] = useState(mode === "demo");
  const [asking, setAsking] = useState(false);
  const repeat = mode === "refill" && shop.refill?.item.itemId === item.itemId ? shop.refill : null;
  const [quantity, setQuantity] = useState(repeat?.quantity ?? 1);
  const [bands, setBands] = useState<RangeBand[] | null>(null);
  // Armor-piercing comes by the ten or as one grenade, for the same money.
  const forms = item.kind === "ammunition" ? ammoForms(item.itemId) : [];
  const [form, setForm] = useState<AmmoForm | undefined>(
    repeat?.form ?? item.pickup?.form ?? forms[0],
  );
  const choices = item.pickup?.form ? [item.pickup.form] : forms;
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
  const reserve = shop.payment.quote(item, { hold: true, ...(form && { form }) });
  const total = quote.cost;
  const pay = async (deal: typeof quote) => {
    if (await shop.payment.submit(deal, !!repeat)) onBack();
  };
  const swap = hasFullCounter(shop.vendor.id);
  if (repeat && !swap)
    return (
      <section className="grid gap-4 p-5 sm:grid-cols-[130px_1fr]">
        <ItemThumb kind={item.kind} itemId={item.itemId} className="h-24 w-32" />
        <div className="space-y-3">
          <DialogTitle className="font-display text-2xl font-bold">
            Refill at {shop.vendor.label}
          </DialogTitle>
          <DialogDescription>{quote.what} · In stock</DialogDescription>
          <p className="text-sm">
            {quote.minutes ? formatDuration(quote.minutes) + " this visit" : "Visit paid"} ·{" "}
            {quote.after < 0 ? -quote.after + "eb short" : quote.after + "eb left"}
          </p>
          <Button disabled={shop.busy || quote.after < 0} onClick={() => void pay(quote)}>
            Confirm refill · {quote.cost}eb
          </Button>
          <Button variant="ghost" onClick={onBack}>
            Back
          </Button>
          {shop.message?.tone === "refused" && <p role="alert">{shop.message.text}</p>}
          <ReceiptCheck shop={shop} onPaid={onBack} />
        </div>
      </section>
    );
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
  const demo = demoName(item, shop);
  const local =
    !item.pickup &&
    (item.layer === "local" || (shop.vendor.id === "home@h3" && item.itemId === "dock"));
  if (trying && demo)
    return (
      <section
        className={cn("grid gap-3 p-4 sm:p-6", item.itemId === "rabbit" && "swap-rabbit-screening")}
      >
        <DialogTitle className="font-display text-2xl pr-10 font-bold">{item.name}</DialogTitle>
        <DialogDescription>
          {shop.vendor.label} · {piece ? "Apartment preview" : "Free demonstration"} · {item.price}
          eb {item.pickup ? "due" : "to buy"}
        </DialogDescription>
        {piece && shop.room ? (
          <RoomTrial room={shop.room} item={item} outside={shop.outside} />
        ) : item.kind === "weapon" ? (
          <RangeLane itemId={item.itemId} shop={shop} />
        ) : (
          <>
            {item.itemId === "rabbit" ? (
              <RabbitDemo named={!!shop.keeper} />
            ) : (
              <TestBench named={!!shop.keeper} />
            )}
            <p className="text-sm text-cool swap-demo-effect">{fights || printed}</p>
          </>
        )}
        <div className="flex flex-wrap gap-3">
          <Button onClick={() => setTrying(false)}>Review price · {item.price}eb</Button>
          <Button variant="outline" onClick={onBack}>
            Back to counter
          </Button>
        </div>
      </section>
    );
  if (swap || piece) {
    const armor = item.kind === "armor" ? getArmor(item.itemId) : null;
    return (
      <SwapReview
        ask={swap && item.available && !item.pickup ? ask : undefined}
        onBack={onBack}
        other={onOther}
        shop={shop}
        item={item}
        quote={quote}
        reserve={canHold && !repeat ? reserve : null}
        repeat={!!repeat}
        choices={choices}
        setForm={setForm}
        most={stackable ? most : 1}
        setQuantity={setQuantity}
        pay={pay}
        demo={demo ? { label: demo, open: () => setTrying(true) } : null}
        description={piece?.line ?? printed ?? card?.contract ?? ""}
        specs={armor ? "Armor" : summarize(item.kind, item.itemId)}
        home={piece ? { size: piece.size, space } : null}
        effect={fights ?? null}
        details={
          <>
            {armor && (
              <dl className="swap-armor-stats">
                <div>
                  <dt>Stopping power</dt>
                  <dd>{armor.sp === null ? "—" : `${armor.sp} SP`}</dd>
                </div>
                <div>
                  <dt>Coverage</dt>
                  <dd>{armor.locations.join(", ")}</dd>
                </div>
                <div>
                  <dt>Penalty</dt>
                  <dd>
                    {armor.penalty
                      ? `${armor.penalty.value} ${armor.penalty.stats.join("/")}`
                      : "None"}
                  </dd>
                </div>
              </dl>
            )}
            {item.kind === "weapon" && shop.kit && <GunCut itemId={item.itemId} shop={shop} />}
            {shop.vendor.range && item.kind === "weapon" && (
              <details className="swap-book-ranges">
                <summary>Printed RED ranges</summary>
                <p>
                  Book values use RED range bands. The combat lane uses the game’s tile and cover
                  rules.
                </p>
                <RangeChart bands={shop.tryOnRange(item.itemId)} />
              </details>
            )}
            {item.panel && <p>{panelStory(item.panel)}</p>}
          </>
        }
        wear={
          quote.worn.length > 0
            ? {
                active: quote.equip,
                names: quote.worn.map((w) => w.name),
                change: setWear,
              }
            : null
        }
      >
        <ReceiptCheck shop={shop} onPaid={onBack} />
      </SwapReview>
    );
  }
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

          {(demo || local) && (
            <div className="flex flex-wrap gap-2">
              {demo && (
                <Button variant="outline" onClick={() => setTrying(true)}>
                  {demo}
                </Button>
              )}
              {shop.keeper && local && (
                <Button variant="ghost" aria-expanded={asking} onClick={() => setAsking(!asking)}>
                  Ask {shop.keeper.name}
                </Button>
              )}
            </div>
          )}
          {asking && <CounterStory shop={shop} item={item} onOpen={onOther} />}
          {item.kind === "weapon" && shop.kit && <GunCut itemId={item.itemId} shop={shop} />}
          {piece ? (
            <div className="space-y-2">
              {item.panel && (
                <p className="font-mono text-xs text-accent">{panelStory(item.panel)}</p>
              )}
              <p className="text-base text-text">
                {item.panel
                  ? "The Shed will build the table from this panel. You keep the transit number under glass."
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
                {bands ? "Hide book ranges" : "Printed RED ranges"}
              </Button>
              {bands && (
                <>
                  <p className="text-xs text-text-muted">
                    Book values use RED range bands. The combat lane uses the game’s tile and cover
                    rules.
                  </p>
                  <RangeChart bands={bands} />
                </>
              )}
              {!laneFor(shop, item.itemId) && shop.tryOnRange(item.itemId).length > 0 && (
                <p className="text-xs text-amber">
                  No gun comparison for this weapon on the combat lane.
                </p>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2 border-t border-hairline pt-3">
            {choices.length > 1 && item.available && (
              <div className="flex flex-wrap basis-full gap-1" role="group" aria-label="Which kind">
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
            {form && shop.kit && item.available && (
              <div className="basis-full text-sm">
                {ammoFits(shop.kit, item.itemId, form) ? (
                  <span className="text-success">
                    {form === "grenade" ? "You can throw this by hand." : "Fits your combat kit."}
                  </span>
                ) : (
                  <span className="text-amber">
                    None of the weapons you’ll take into combat can use this.
                  </span>
                )}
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
                  {reserve.what} · {heldBalance(reserve.hold)}eb due through day{" "}
                  {reserve.hold.until}.{reserve.after >= 0 && ` ${reserve.after}eb left. `}Cancel or
                  miss it and they keep your deposit.
                </p>
              </div>
            )}
            {shop.message?.tone === "refused" && (
              <p role="status" className="basis-full text-sm text-danger">
                {shop.message.text}
              </p>
            )}
            <ReceiptCheck shop={shop} onPaid={onBack} />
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
  fromLead,
  delivery,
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
  fromLead?: string | undefined;
  delivery?: { go: () => void; minutes: number } | undefined;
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
  /** Talk across the counter without leaving it. Optional on static fixtures. */
  talk?: Talk | undefined;
}) {
  const [open, setOpen] = useState<string | null>(null);
  const [mode, setMode] = useState<DetailMode>("review");
  const returnTo = useRef<{ el: HTMLElement; scroll: number } | null>(null);
  const inspect: Inspect = (item, trigger, what = "review") => {
    // WebKit doesn't always focus tapped buttons. Remember the actual opener.
    returnTo.current = { el: trigger, scroll: window.scrollY };
    setMode(what);
    setOpen(itemKey(item));
  };
  const swap = hasFullCounter(shop.vendor.id);
  const usualFeature = featured(
    shop.shelf.filter(
      (i) =>
        shop.vendor.id !== "street@k3" || i.kind !== "home" || i.pickup || i.itemId === fromLead,
    ),
    fromLead,
  );
  const featuredKind =
    shop.vendor.id === "gun_shop@e7"
      ? "weapon"
      : shop.vendor.id === "armorer@g15"
        ? "armor"
        : shop.vendor.id === "street@h4"
          ? "gear"
          : null;
  const specialties = shop.shelf.filter(
    (item) => item.kind === featuredKind && item.available && !item.pickup,
  );
  const feature =
    fromLead || usualFeature?.pickup || usualFeature?.forYou
      ? usualFeature
      : ((featuredKind === "armor"
          ? specialties.find((item) => item.affordable && item.layer === "line")
          : null) ??
        specialties.find((item) => item.affordable) ??
        specialties[0] ??
        usualFeature);
  const [tab, setTab] = useState<"buy" | "sell">("buy");
  const [topic, setTopic] = useState<string | null>(null);
  const [haggling, setHaggling] = useState(false);
  const sections = useMemo(
    () => counterSections(shop.shelf, shop.vendor.deals),
    [shop.shelf, shop.vendor.deals],
  );
  const opened = open ? (shop.shelf.find((i) => itemKey(i) === open) ?? null) : null;
  const away =
    !shop.atShop && !shop.vendor.place && shop.vendor.id === "fixer" && !shop.fixerChosen;

  const receipt = shop.message && !shop.message.saleReceipt && (
    <div
      className={cn(
        "counter-receipt",
        shop.message.tone === "bought" ? "border-success" : "border-danger text-danger",
      )}
    >
      <p role="status" className="flex-1">
        {shop.message.text}
      </p>
      {shop.message.delivery && delivery && (
        <button
          type="button"
          disabled={travelBusy || shop.busy}
          onClick={delivery.go}
          className="min-h-11 text-success underline underline-offset-4"
        >
          {delivery.minutes ? "Go home · " + formatDuration(delivery.minutes) : "Your place"}
        </button>
      )}
      <button
        type="button"
        aria-label="Dismiss receipt"
        onClick={shop.clearMessage}
        className="grid size-11 place-items-center"
      >
        <X size={15} aria-hidden />
      </button>
    </div>
  );
  return (
    <div className="counter-screen flex flex-col gap-3" data-swap={swap || undefined}>
      <ReceiptCheck shop={shop} />
      <SaleReceipt shop={shop} />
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
          {swap ? (
            <SwapCounter
              key={`${shop.shopper.campaignId}/${shop.vendor.id}`}
              shop={shop}
              sections={sections}
              image={image}
              feature={feature}
              inspect={inspect}
              close={onClose}
              switchVendor={(id) => {
                shop.setVendor(id);
                setTopic(null);
                setTab("buy");
                setOpen(null);
              }}
              haggle={() => setHaggling(true)}
              search={(openItem) => (
                <CheckStock swap key={shop.day} shelf={shop.shelf} onOpen={openItem} />
              )}
              selling={<SaleDesk shop={shop} key={shop.vendor.id} />}
              tips={<StockTips shop={shop} />}
              talk={talk}
              topic={topic}
              ask={setTopic}
              covered={!!opened || haggling}
              delivery={delivery}
              receipt={receipt}
            />
          ) : (
            <>
              {shop.furniture ? (
                <ShowroomHero
                  key={shop.vendor.id}
                  shop={shop}
                  item={feature}
                  image={image}
                  close={onClose}
                  inspect={inspect}
                />
              ) : (
                <CounterTop
                  shop={shop}
                  key={shop.vendor.id + feature?.itemId}
                  item={feature}
                  image={image}
                  onClose={onClose}
                  onOpen={inspect}
                />
              )}
              {shop.refill && tab === "buy" && (
                <Refill
                  quote={shop.payment.quote(shop.refill.item, {
                    form: shop.refill.form,
                    quantity: shop.refill.quantity,
                  })}
                  onClick={(e) => inspect(shop.refill!.item, e.currentTarget, "refill")}
                />
              )}
              <div className="counter-controls">
                <CheckStock
                  key={"stock/" + shop.vendor.id + "/" + shop.day}
                  shelf={shop.shelf}
                  onOpen={inspect}
                />
                <nav className="flex flex-wrap items-center gap-2" aria-label="Who you deal with">
                  {shop.vendors
                    .filter((v) => v.id !== shop.vendor.id)
                    .map((v) => (
                      <button
                        key={v.id}
                        type="button"
                        disabled={shop.busy}
                        onClick={() => {
                          shop.setVendor(v.id);
                          setTab("buy");
                          setOpen(null);
                        }}
                        className="flex min-h-10 items-center gap-2 border border-hairline px-3 text-sm hover:border-accent"
                      >
                        {v.place ? (
                          v.label
                        ) : (
                          <>
                            <Phone size={14} aria-hidden />
                            Call your fixer
                          </>
                        )}
                      </button>
                    ))}
                  {talk && (
                    <button
                      type="button"
                      className="min-h-10 px-2 text-sm underline underline-offset-4"
                      onClick={() =>
                        document.getElementById("counter-talk")?.querySelector("textarea")?.focus()
                      }
                    >
                      Talk
                    </button>
                  )}
                  {onTalk && (
                    <button
                      type="button"
                      onClick={onTalk}
                      className="ml-auto flex min-h-10 items-center gap-1 text-sm text-text-muted"
                    >
                      <ArrowLeft size={16} aria-hidden /> Back to scene
                    </button>
                  )}
                </nav>
              </div>
              {receipt}
              <div className="counter-dealings">
                <YourDealings shop={shop} />
                <div className="flex flex-wrap items-center gap-3 border-b border-hairline">
                  {!shop.furniture &&
                    (["buy", "sell"] as const).map((t) => (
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
                        className="min-h-10 px-2 text-sm"
                        disabled={shop.busy}
                        onClick={() => setHaggling(true)}
                      >
                        Talk the price down · {shop.hagglePercent}%
                      </Button>
                    )}
                  </span>
                </div>
              </div>
              {shop.loading ? (
                <p className="py-6 text-sm text-text-muted">Looking over the shelves…</p>
              ) : shop.furniture ? (
                <>
                  <HomeShowroom key={shop.vendor.id} shop={shop} inspect={inspect} />
                  {shop.backRoomClosed && (
                    <BackRoom shop={shop} items={sections.backRoom} onOpen={inspect} />
                  )}
                </>
              ) : tab === "sell" ? (
                <SaleDesk shop={shop} key={shop.vendor.id} />
              ) : (
                <>
                  {(sections.counter.some((i) => i !== feature) || !feature) && (
                    <Counter
                      items={sections.counter.filter((i) => i !== feature)}
                      furniture={shop.furniture}
                      onOpen={inspect}
                    />
                  )}
                  {sections.line.length > 0 && (
                    <section>
                      <Label>Their line · always carried</Label>
                      <ul className="mt-1">
                        {sections.line.map((item) => (
                          <ShelfRow key={itemKey(item)} item={item} onOpen={inspect} />
                        ))}
                      </ul>
                    </section>
                  )}
                  <BackRoom shop={shop} items={sections.backRoom} onOpen={inspect} />
                  <Shelves sections={sections.shelves} onOpen={inspect} />
                </>
              )}
            </>
          )}
          {!swap && (
            <>
              <ShopScene shop={shop} />
              <div id="counter-talk">
                {talk && (
                  <>
                    <p className="text-sm text-text-muted">Say something · Takes a turn in Life</p>
                    <TalkAcross
                      talk={{ ...talk, onSay: (text) => talk.onSay(text, shop.vendor.id) }}
                      ask={`Say something to ${shop.vendor.place ? "them" : "your fixer"}…`}
                      label="Say something across the counter"
                    />
                  </>
                )}
              </div>
            </>
          )}
          <HaggleScene
            key={shop.vendor.id + "/" + shop.day}
            shop={shop}
            open={haggling}
            onOpenChange={setHaggling}
          />

          <Dialog open={!!opened} onOpenChange={(o) => !o && setOpen(null)}>
            <DialogContent
              onOpenAutoFocus={(e) => {
                e.preventDefault();
                const el = e.currentTarget as HTMLElement;
                el.focus({ preventScroll: true });
              }}
              onCloseAutoFocus={(e) => {
                e.preventDefault();
                const back = returnTo.current;
                if (!back) return;
                const target = back.el.isConnected
                  ? back.el
                  : document.querySelector<HTMLElement>(".counter-feature");
                target?.focus({ preventScroll: true });
                window.scrollTo({ top: back.scroll, behavior: "instant" });
                returnTo.current = null;
              }}
              data-swap={swap || shop.furniture || undefined}
              data-store={counterPalette(shop.vendor.id)}
              className="counter-sheet counter-item-sheet max-h-[92dvh] max-w-3xl gap-0 overflow-y-auto border-accent/40 bg-surface p-0 sm:rounded-none"
            >
              {opened && (
                <ItemDetail
                  ask={() => {
                    returnTo.current = null;
                    setOpen(null);
                    setTopic(opened.itemId);
                  }}
                  onOther={(i) => {
                    setMode("review");
                    setOpen(itemKey(i));
                  }}
                  key={itemKey(opened)}
                  mode={mode}
                  shop={shop}
                  item={opened}
                  onBack={() => setOpen(null)}
                />
              )}
            </DialogContent>
          </Dialog>

          {!swap && shop.reloadable.length > 0 && tab === "buy" && (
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
