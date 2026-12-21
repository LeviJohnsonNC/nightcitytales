import { useRef, type ReactNode } from "react";
import { Input } from "@/components/ui/input";
import { TabsList, TabsTrigger } from "@/components/ui/tabs";
import { budgetStates, cartStacks } from "@/engine";
import { PurchaseError, eb } from "./market";
import type { ChargenState } from "./store";

/**
 * The shape both shops share: the shelves, and beside them what you have spent.
 *
 * Budget and cart used to be pinned over the list along with its tabs. With a
 * few things bought that block was taller than a phone's screen, and nothing on
 * sale could be seen at all. Now only the tabs, the search and one line of money
 * stay pinned. Where there is room the budget and cart stand beside the list and
 * stay in view; where there is not, they sit above it and the money line's
 * "Cart" goes back up to them.
 *
 * `--creator-bar` is the height of the bar with Back and Next, which everything
 * pinned here hangs beneath (set in ChargenWizard).
 */
export function ShopLayout({
  state,
  tabs,
  query,
  onQuery,
  error,
  note,
  aside,
  children,
}: {
  state: ChargenState;
  tabs: { id: string; label: string }[];
  query: string;
  onQuery: (query: string) => void;
  error: string | null;
  /** One more figure for the money line: what else this shop costs you. */
  note?: ReactNode;
  aside: ReactNode;
  children: ReactNode;
}) {
  const till = useRef<HTMLElement>(null);
  const budgets = state.method ? budgetStates(state.method, state.loadout) : [];
  const lines = cartStacks(state.loadout).length;

  function toTill() {
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    till.current?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  }

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_22rem] xl:items-start">
      <aside
        ref={till}
        aria-label="Your money and cart"
        className="min-w-0 scroll-mt-[calc(var(--creator-bar,4rem)+0.75rem)] space-y-3 xl:sticky xl:top-[calc(var(--creator-bar,4rem)+0.75rem)] xl:order-2 xl:max-h-[calc(100vh-var(--creator-bar,4rem)-1.5rem)] xl:overflow-y-auto"
      >
        {aside}
      </aside>

      <div className="min-w-0 xl:order-1">
        {/* Fully opaque, so the list goes under it instead of showing through. */}
        <div className="sticky top-[var(--creator-bar,4rem)] z-10 -mx-1 space-y-2 border-b border-border bg-background px-1 pb-3 pt-3 shadow-[0_10px_20px_-10px_rgba(0,0,0,0.9)]">
          <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-3">
            <TabsList className="h-auto max-w-full justify-start overflow-x-auto sm:flex-wrap sm:overflow-visible">
              {tabs.map((tab) => (
                <TabsTrigger key={tab.id} value={tab.id}>
                  {tab.label}
                </TabsTrigger>
              ))}
            </TabsList>
            <Input
              value={query}
              onChange={(e) => onQuery(e.target.value)}
              placeholder="Search this list…"
              aria-label="Search the current list"
              className="min-w-44 flex-1 sm:max-w-xs"
            />
          </div>
          <p className="flex flex-wrap gap-x-2.5 gap-y-1 font-mono sm:gap-x-4 text-xs tabular-nums text-text-dim xl:hidden">
            {budgets.map((b) => (
              <span key={b.id}>
                {b.id === "fashion" ? "Fashion" : "Left"}{" "}
                <span className={b.overspent ? "text-danger" : "text-ember"}>
                  {eb(b.remaining)}
                </span>
              </span>
            ))}
            {note}
            <button
              type="button"
              onClick={toTill}
              className="ml-auto text-text underline decoration-hairline underline-offset-4 hover:text-ember"
            >
              Cart {lines}
            </button>
          </p>
          <div aria-live="polite">
            <PurchaseError error={error} />
          </div>
        </div>
        {children}
      </div>
    </div>
  );
}

/**
 * The goods, one or two abreast. It measures itself rather than the window,
 * because the cart beside it takes a share of the page at some widths only.
 */
export function Shelf({ children }: { children: ReactNode }) {
  return (
    <div className="@container">
      <div className="grid gap-px border border-hairline bg-hairline @2xl:grid-cols-2 @2xl:[&>*:last-child:nth-child(odd)]:col-span-2">
        {children}
      </div>
    </div>
  );
}

/** One thing for sale: what it is across the full width, and under it what it costs. */
export function ShelfItem({ children, controls }: { children: ReactNode; controls: ReactNode }) {
  return (
    <div className="flex flex-col justify-between gap-3 bg-surface p-3 sm:p-4">
      <div className="min-w-0">{children}</div>
      <div className="flex flex-wrap items-center justify-end gap-3">{controls}</div>
    </div>
  );
}
