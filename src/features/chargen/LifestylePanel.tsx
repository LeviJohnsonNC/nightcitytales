import {
  FASHION_RULES,
  FASHION_SLOTS,
  FASHION_STYLES,
  LIFESTYLE_FAILURE_NOTE,
  fashionItemId,
  getFashion,
  getGearPackage,
  lineCost,
  startingLifestylePlan,
} from "@/engine";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { readGeneralLifepath, displayValue } from "./lifepathState";
import { BudgetBars, FashionWarning, PurchaseError, eb, useLoadoutActions } from "./market";
import { useState } from "react";
import { HomePicker } from "./HomePicker";
import type { ChargenState } from "./store";

const LOOK_TABLES = [
  { id: "clothing_style", label: "Clothing Style" },
  { id: "hairstyle", label: "Hairstyle" },
  { id: "affectation", label: "Affectation" },
];

function SectionTitle({ children }: { children: React.ReactNode }) {
  return <p className="font-mono text-xs uppercase tracking-[0.25em] text-text-dim">{children}</p>;
}

/** Clothing Style, Hairstyle and Affectation, straight from the Lifepath answers. */
function LookSummary({ state }: { state: ChargenState }) {
  const general = readGeneralLifepath(state.lifepath.general);
  const rows = LOOK_TABLES.map((t) => ({
    ...t,
    entry: general.entries[t.id],
  }));
  return (
    <div className="border border-hairline bg-surface p-4">
      <SectionTitle>The look your Lifepath gave you</SectionTitle>
      <dl className="mt-3 grid gap-3 sm:grid-cols-3">
        {rows.map((row) => (
          <div key={row.id}>
            <dt className="font-mono text-xs uppercase tracking-[0.15em] text-text-dim">
              {row.label}
            </dt>
            <dd className="text-sm text-text">
              {row.entry ? displayValue(row.entry) : "Not answered in the Lifepath step yet."}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function PackageOutfit({ state }: { state: ChargenState }) {
  if (!state.roleId) return null;
  const pkg = getGearPackage(state.roleId);
  return (
    <div className="border border-hairline bg-surface p-4">
      <SectionTitle>Your standard outfit</SectionTitle>
      <ul className="mt-3 space-y-1">
        {pkg.outfit.map((line) => (
          <li key={line} className="font-mono text-sm text-text">
            {line}
          </li>
        ))}
      </ul>
    </div>
  );
}

function FashionShop({ state }: { state: ChargenState }) {
  const { buy, remove, check, error } = useLoadoutActions();
  const bought = state.loadout.lines.filter((l) => l.kind === "fashion");
  return (
    <div className="@container">
      {/* The price table needs most of a page, so the money and the wardrobe only
        stand beside it on a wide one. */}
      <div className="grid gap-4 @7xl:grid-cols-[minmax(0,1fr)_22rem] @7xl:grid-rows-[auto_1fr] @7xl:items-start">
        <div className="min-w-0 space-y-4 @7xl:col-start-2">
          <BudgetBars state={state} className="grid gap-3 sm:grid-cols-2 @7xl:grid-cols-1" />
          <FashionWarning state={state} />
          <PurchaseError error={error} />
        </div>

        <div className="min-w-0 border border-hairline bg-surface @7xl:col-start-1 @7xl:row-span-2 @7xl:row-start-1">
          <div className="border-b border-hairline px-4 py-3">
            <SectionTitle>Fashion — priced per garment slot</SectionTitle>
            <p className="mt-1 text-sm text-text-muted">{FASHION_RULES._note}</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-hairline">
                  <th className="px-4 py-2 font-mono text-xs uppercase tracking-[0.15em] text-text-dim">
                    Style
                  </th>
                  {FASHION_SLOTS.map((slot) => (
                    <th
                      key={slot}
                      className="px-2 py-2 font-mono text-xs uppercase tracking-[0.15em] text-text-dim"
                    >
                      {slot}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {FASHION_STYLES.map((style) => (
                  <tr key={style.id} className="border-b border-hairline/60">
                    <th className="whitespace-nowrap px-4 py-2 text-sm font-medium text-text">
                      {style.name}
                    </th>
                    {FASHION_SLOTS.map((slot) => {
                      const itemId = fashionItemId(style.id, slot);
                      const price = style.prices[slot];
                      if (price === undefined) {
                        return (
                          <td key={slot} className="px-2 py-2 font-mono text-xs text-text-dim">
                            —
                          </td>
                        );
                      }
                      const allowed = check({ kind: "fashion", itemId, budget: "fashion" });
                      return (
                        <td key={slot} className="px-2 py-2">
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={!allowed.ok}
                            title={allowed.reason ?? undefined}
                            onClick={() => buy({ kind: "fashion", itemId, budget: "fashion" })}
                            className="w-full font-mono tabular-nums"
                          >
                            {eb(price)}
                          </Button>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="border border-hairline bg-surface @7xl:col-start-2">
          <p className="px-4 py-3 font-mono text-xs uppercase tracking-[0.2em] text-text-dim">
            Wardrobe — {bought.length} piece{bought.length === 1 ? "" : "s"}
          </p>
          {bought.length > 0 && (
            <ul className="divide-y divide-hairline border-t border-hairline">
              {bought.map((line) => (
                <li key={line.lineId} className="flex items-center justify-between gap-3 px-4 py-2">
                  <span className="text-sm text-text">{getFashion(line.itemId).name}</span>
                  <span className="flex items-center gap-3">
                    <span className="font-mono text-sm tabular-nums text-text-muted">
                      {eb(lineCost(line))}
                    </span>
                    <Button size="sm" variant="ghost" onClick={() => remove(line.lineId)}>
                      Remove
                    </Button>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

function HousingCard({ state }: { state: ChargenState }) {
  const plan = startingLifestylePlan(state.roleId, state.lifestyle.housingId);
  const [infoOpen, setInfoOpen] = useState(false);
  return (
    <div className="border border-hairline bg-surface p-4">
      <div className="flex items-center gap-2">
        <SectionTitle>Housing &amp; Lifestyle</SectionTitle>
        <button
          type="button"
          aria-label="Lifestyle failure rules"
          onClick={() => setInfoOpen(true)}
          className="flex h-5 w-5 items-center justify-center rounded-full border border-border font-mono text-xs text-muted-foreground transition-colors hover:border-accent hover:text-accent"
        >
          ?
        </button>
      </div>
      {plan.grantedByRoleAbility && plan.grantRule ? (
        <p className="mt-2 text-sm text-text-muted">{plan.grantRule}</p>
      ) : null}
      {plan.grantedByRoleAbility && plan.rentNote ? (
        <p className="mt-2 text-sm text-text-muted">{plan.rentNote}</p>
      ) : null}

      <div className="mt-4">
        <HomePicker state={state} />
      </div>

      <dl className="mt-5 grid gap-3 sm:grid-cols-2">
        <div className="border border-hairline bg-surface-raised p-3">
          <dt className="font-mono text-xs uppercase tracking-[0.15em] text-text-dim">
            Rent — {plan.housingName}
          </dt>
          <dd className="mt-1 font-mono text-sm tabular-nums text-text">
            {eb(plan.rent)} / {plan.rentPeriod}
          </dd>
        </div>
        <div className="border border-hairline bg-surface-raised p-3">
          <dt className="font-mono text-xs uppercase tracking-[0.15em] text-text-dim">
            Lifestyle — {plan.lifestyleName}
          </dt>
          <dd className="mt-1 font-mono text-sm tabular-nums text-text">
            {eb(plan.lifestyleCost)} / {plan.lifestyleCostPeriod}
          </dd>
        </div>
      </dl>

      {plan.lifestyleOption ? (
        <p className="mt-3 text-sm text-text-muted">{plan.lifestyleOption.entails}</p>
      ) : null}

      {plan.firstMonthFree ? (
        <p className="mt-3 text-sm text-text">
          <span className="text-ember">First month is free.</span> Payment starts in month two.{" "}
          {plan.firstMonthNote}
        </p>
      ) : null}

      {plan.lifestyleNote ? (
        <p className="mt-3 border border-cool/60 bg-cool/10 p-3 text-sm text-text">
          {plan.lifestyleNote} Free housing is not free everything — the {eb(plan.lifestyleCost)} /{" "}
          {plan.lifestyleCostPeriod} {plan.lifestyleName} Lifestyle is still yours to pay.
        </p>
      ) : null}

      <Dialog open={infoOpen} onOpenChange={setInfoOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Lifestyle Failure</DialogTitle>
            <DialogDescription className="text-sm leading-relaxed">
              {LIFESTYLE_FAILURE_NOTE}
            </DialogDescription>
          </DialogHeader>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export function LifestylePanel({ state }: { state: ChargenState }) {
  return (
    <div className="space-y-6">
      <LookSummary state={state} />
      {state.method === "complete_package" ? (
        <FashionShop state={state} />
      ) : (
        <PackageOutfit state={state} />
      )}
      <HousingCard state={state} />
    </div>
  );
}
