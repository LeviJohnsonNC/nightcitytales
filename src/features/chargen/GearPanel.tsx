import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import {
  AMMUNITION,
  ARMOR,
  CATALOG_PENDING,
  GEAR,
  WEAPONS,
  ammoTypeOptions,
  ammoUnitFor,
  ammoVariantLabel,
  startingFunds,
  type AmmoType,
  type ArmorLocation,
} from "@/engine";
import { BudgetBars, Cart, defaultBudgetFor, eb, useLoadoutActions } from "./market";
import { Shelf, ShelfItem, ShopLayout } from "./ShopLayout";
import { ItemInfo } from "./ItemInfo";
import { ITEM_FLAVOR, VARIANT_FLAVOR } from "./itemFlavor";
import type { ChargenState } from "./store";

const TABS = [
  { id: "weapons", label: "Weapons" },
  { id: "armor", label: "Armor" },
  { id: "ammo", label: "Ammunition" },
  { id: "gear", label: "Gear" },
];

/** What every list needs. `buy` is the panel's own, so a refusal is said where the panel says it. */
type ListProps = {
  state: ChargenState;
  query: string;
  buy: ReturnType<typeof useLoadoutActions>["buy"];
};

const matches = (name: string, query: string) =>
  !query.trim() || name.toLowerCase().includes(query.trim().toLowerCase());

/** A row the character could never afford, even with every starting eurobuck, is not shown. */
const within = (funds: number) => (item: { cost: number }) => item.cost <= funds;
const fundsOf = (state: ChargenState) => (state.method ? startingFunds(state.method) : Infinity);

/** Market lists read alphabetically so items are easy to find. */
const byName = <T extends { name: string }>(rows: T[]) =>
  [...rows].sort((a, b) => a.name.localeCompare(b.name));

/**
 * Every market row shows a description. Terse catalog one-liners ("Explosive")
 * get replaced by the item's house-voice blurb so rows read consistently.
 */
function Blurb({ id, text }: { id: string; text: string | null | undefined }) {
  const flavor = ITEM_FLAVOR[id];
  const body = flavor ?? text;

  if (!body) return null;
  return (
    <p className="mt-1.5 text-xs leading-relaxed text-pretty sm:text-sm sm:leading-relaxed text-text-muted">
      {body}
    </p>
  );
}

function Stat({ label, value }: { label: string; value: string | number | null | undefined }) {
  if (value === null || value === undefined || value === "") return null;
  return (
    <span className="font-mono text-xs uppercase tracking-[0.15em] text-text-dim">
      {label} <span className="tabular-nums text-text-muted">{value}</span>
    </span>
  );
}

function QtyStepper({ qty, setQty }: { qty: number; setQty: (n: number) => void }) {
  return (
    <div className="flex items-center">
      <Button
        variant="outline"
        size="sm"
        aria-label="Decrease quantity"
        disabled={qty <= 1}
        onClick={() => setQty(Math.max(1, qty - 1))}
      >
        −
      </Button>
      <span className="w-8 text-center font-mono text-sm tabular-nums text-text">{qty}</span>
      <Button
        variant="outline"
        size="sm"
        aria-label="Increase quantity"
        onClick={() => setQty(qty + 1)}
      >
        +
      </Button>
    </div>
  );
}

function EmptyRow({ query }: { query: string }) {
  return (
    <p className="p-4 text-sm text-text-muted">
      Nothing matches “{query.trim()}”. Try a different search.
    </p>
  );
}

function WeaponTable({ state, query, buy }: ListProps) {
  const [qty, setQty] = useState<Record<string, number>>({});
  const [variant, setVariant] = useState<Record<string, string>>({});
  const rows = byName(WEAPONS.filter(within(fundsOf(state))).filter((w) => matches(w.name, query)));
  if (rows.length === 0)
    return (
      <div className="border border-hairline bg-surface">
        <EmptyRow query={query} />
      </div>
    );
  return (
    <Shelf>
      {rows.map((w) => {
        const n = qty[w.id] ?? 1;
        const variants = (w as unknown as { variants?: string[] }).variants;
        const chosen = variants ? (variant[w.id] ?? variants[0]!) : undefined;
        return (
          <ShelfItem
            key={w.id}
            controls={
              <>
                <QtyStepper qty={n} setQty={(v) => setQty((p) => ({ ...p, [w.id]: v }))} />
                <span className="font-mono text-sm tabular-nums text-ember">{eb(w.cost * n)}</span>
                <Button
                  size="sm"
                  aria-label={`Buy ${chosen ?? w.name}`}
                  onClick={() =>
                    buy({
                      kind: "weapon",
                      itemId: w.id,
                      qty: n,
                      ...(chosen ? { variant: chosen } : {}),
                      budget: defaultBudgetFor("weapon", w.id, state),
                    })
                  }
                >
                  Buy
                </Button>
              </>
            }
          >
            <div className="flex items-center gap-2">
              <p className="text-sm text-text">{w.name}</p>
              <ItemInfo kind="weapon" item={w} />
            </div>
            <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1">
              <Stat label="DMG" value={w.damage} />
              <Stat label="MAG" value={w.magazine ?? "None"} />
              <Stat label="ROF" value={w.rof} />
              <Stat label="HANDS" value={w.handsRequired} />
              <Stat label="SKILL" value={w.skill} />
            </div>
            {variants && (
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                <span className="font-mono text-xs uppercase tracking-[0.14em] text-text-dim">
                  Pick one
                </span>
                {variants.map((v) => (
                  <button
                    key={v}
                    type="button"
                    aria-pressed={chosen === v}
                    onClick={() => setVariant((p) => ({ ...p, [w.id]: v }))}
                    className={cn(
                      "border px-2 py-0.5 font-mono text-xs tracking-wide transition-colors",
                      chosen === v
                        ? "border-ember bg-ember/10 text-ember"
                        : "border-hairline text-text-muted hover:border-ember",
                    )}
                  >
                    {v}
                  </button>
                ))}
              </div>
            )}
            {variants ? (
              chosen && VARIANT_FLAVOR[chosen] ? (
                <p className="mt-1.5 text-xs leading-relaxed text-pretty sm:text-sm sm:leading-relaxed text-text-muted">
                  {VARIANT_FLAVOR[chosen]}
                </p>
              ) : null
            ) : (
              <Blurb id={w.id} text={w.notes} />
            )}
          </ShelfItem>
        );
      })}
    </Shelf>
  );
}

function ArmorTable({ state, query, buy }: ListProps) {
  const [locations, setLocations] = useState<Record<string, ArmorLocation>>({});
  const rows = byName(ARMOR.filter(within(fundsOf(state))).filter((a) => matches(a.name, query)));
  if (rows.length === 0)
    return (
      <div className="border border-hairline bg-surface">
        <EmptyRow query={query} />
      </div>
    );
  return (
    <Shelf>
      {rows.map((a) => {
        const location = locations[a.id] ?? a.locations[0]!;
        return (
          <ShelfItem
            key={a.id}
            controls={
              <>
                {a.locations.length > 1 ? (
                  <div className="flex gap-1">
                    {a.locations.map((loc) => (
                      <Button
                        key={loc}
                        size="sm"
                        variant={location === loc ? "default" : "outline"}
                        onClick={() => setLocations((prev) => ({ ...prev, [a.id]: loc }))}
                      >
                        {loc}
                      </Button>
                    ))}
                  </div>
                ) : (
                  <span className="font-mono text-xs uppercase text-text-dim">
                    {a.locations[0]}
                  </span>
                )}
                <span className="font-mono text-sm tabular-nums text-ember">{eb(a.cost)}</span>
                <Button
                  size="sm"
                  aria-label={`Wear ${a.name}`}
                  onClick={() =>
                    buy({
                      kind: "armor",
                      itemId: a.id,
                      location,
                      budget: defaultBudgetFor("armor", a.id, state),
                    })
                  }
                >
                  Wear
                </Button>
              </>
            }
          >
            <div className="flex items-center gap-2">
              <p className="text-sm text-text">{a.name}</p>
              <ItemInfo kind="armor" item={a} />
            </div>
            <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1">
              <Stat label="SP" value={a.sp ?? "None"} />
              <Stat label="HP" value={a.hp ?? undefined} />
              <Stat
                label="PENALTY"
                value={a.penalty ? `${a.penalty.value} ${a.penalty.stats.join("/")}` : "none"}
              />
            </div>
            <Blurb id={a.id} text={a.notes} />
          </ShelfItem>
        );
      })}
    </Shelf>
  );
}

function AmmoTable({ state, query, buy }: ListProps) {
  const [qty, setQty] = useState<Record<string, number>>({});
  const [type, setType] = useState<Record<string, AmmoType>>({});
  const rows = byName(
    AMMUNITION.filter(within(fundsOf(state))).filter((a) => matches(a.name, query)),
  );
  if (rows.length === 0)
    return (
      <div className="border border-hairline bg-surface">
        <EmptyRow query={query} />
      </div>
    );
  return (
    <Shelf>
      {rows.map((a) => {
        const n = qty[a.id] ?? 1;
        const options = ammoTypeOptions(a);
        const chosen = type[a.id] ?? options[0]!;
        return (
          <ShelfItem
            key={a.id}
            controls={
              <>
                <QtyStepper qty={n} setQty={(v) => setQty((p) => ({ ...p, [a.id]: v }))} />
                <span className="font-mono text-sm tabular-nums text-ember">{eb(a.cost * n)}</span>
                <Button
                  size="sm"
                  aria-label={`Buy ${a.name} (${chosen})`}
                  onClick={() =>
                    buy({
                      kind: "ammunition",
                      itemId: a.id,
                      qty: n,
                      variant: ammoVariantLabel(a, chosen),
                      budget: defaultBudgetFor("ammunition", a.id, state),
                    })
                  }
                >
                  Buy
                </Button>
              </>
            }
          >
            <div className="flex items-center gap-2">
              <p className="text-sm text-text">
                {a.name} <span className="text-text-dim">({ammoUnitFor(chosen)})</span>
              </p>
              <ItemInfo kind="ammunition" item={a} />
            </div>
            {options.length > 1 ? (
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                <span className="font-mono text-xs uppercase tracking-[0.14em] text-text-dim">
                  Pick one
                </span>
                {options.map((o) => (
                  <button
                    key={o}
                    type="button"
                    aria-pressed={chosen === o}
                    onClick={() => setType((p) => ({ ...p, [a.id]: o }))}
                    className={cn(
                      "border px-2 py-0.5 font-mono text-xs tracking-wide transition-colors",
                      chosen === o
                        ? "border-ember bg-ember/10 text-ember"
                        : "border-hairline text-text-muted hover:border-ember",
                    )}
                  >
                    {o}
                  </button>
                ))}
              </div>
            ) : (
              <p className="mt-1 text-xs text-text-muted sm:text-sm">{chosen}</p>
            )}
            <Blurb id={a.id} text={a.notes} />
          </ShelfItem>
        );
      })}
    </Shelf>
  );
}

function GearTable({ state, query, buy }: ListProps) {
  const [qty, setQty] = useState<Record<string, number>>({});
  const rows = byName(GEAR.filter(within(fundsOf(state))).filter((g) => matches(g.name, query)));
  if (rows.length === 0)
    return (
      <div className="border border-hairline bg-surface">
        <EmptyRow query={query} />
      </div>
    );
  return (
    <Shelf>
      {rows.map((g) => {
        const n = qty[g.id] ?? 1;
        return (
          <ShelfItem
            key={g.id}
            controls={
              <>
                <QtyStepper qty={n} setQty={(v) => setQty((p) => ({ ...p, [g.id]: v }))} />
                <span className="font-mono text-sm tabular-nums text-ember">{eb(g.cost * n)}</span>
                <Button
                  size="sm"
                  aria-label={`Buy ${g.name}`}
                  onClick={() =>
                    buy({
                      kind: "gear",
                      itemId: g.id,
                      qty: n,
                      budget: defaultBudgetFor("gear", g.id, state),
                    })
                  }
                >
                  Buy
                </Button>
              </>
            }
          >
            <div className="flex items-center gap-2">
              <p className="text-sm text-text">{g.name}</p>
              <ItemInfo kind="gear" item={g} />
            </div>
            <Blurb id={g.id} text={g.description} />
          </ShelfItem>
        );
      })}
    </Shelf>
  );
}

export function GearPanel({ state }: { state: ChargenState }) {
  const { buy, remove, removeStack, changeQty, error } = useLoadoutActions();
  const [query, setQuery] = useState("");

  if (!state.method || !state.roleId) {
    return (
      <div className="border border-dashed border-hairline bg-surface/50 p-6 text-sm text-text-muted">
        Choose a creation method and a Role first. Budgets depend on both.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Tabs defaultValue="weapons">
        <ShopLayout
          state={state}
          tabs={TABS}
          query={query}
          onQuery={setQuery}
          error={error}
          aside={
            <>
              <BudgetBars state={state} className="grid gap-3 sm:grid-cols-2 xl:grid-cols-1" />
              <Cart state={state} onRemove={remove} onRemoveStack={removeStack} onQty={changeQty} />
            </>
          }
        >
          <TabsContent value="weapons" className="mt-4">
            <WeaponTable state={state} query={query} buy={buy} />
          </TabsContent>
          <TabsContent value="armor" className="mt-4">
            <ArmorTable state={state} query={query} buy={buy} />
            <p className="mt-2 text-sm text-text-muted">
              One worn armor per location. Current SP is stored apart from base SP so ablation works
              in play.
            </p>
          </TabsContent>
          <TabsContent value="ammo" className="mt-4">
            <AmmoTable state={state} query={query} buy={buy} />
          </TabsContent>
          <TabsContent value="gear" className="mt-4">
            <GearTable state={state} query={query} buy={buy} />
          </TabsContent>
        </ShopLayout>
      </Tabs>

      <p className="text-sm text-text-muted">
        Anything priced above your {eb(fundsOf(state))} starting funds is not on the shelves.
      </p>

      {CATALOG_PENDING.length > 0 && (
        <div className="border border-dashed border-hairline bg-surface/50 p-4">
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-text-dim">
            Catalog coverage
          </p>
          <p className="mt-2 text-sm text-text-muted">
            The catalog does not yet include: {CATALOG_PENDING.join(", ")}. Those rows are marked
            pending in the rules data, so nothing here is invented to fill the gap.
          </p>
        </div>
      )}
    </div>
  );
}
