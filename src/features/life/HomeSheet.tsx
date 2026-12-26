/**
 * Home: where the character lives, what they eat, and what moving would cost.
 *
 * Every number on it is the engine's (`planMove` over the printed rents and
 * Lifestyles, and `moving-house.json`'s deposit and hours). It is a trade-off,
 * not a reward: a better flat is a deposit now and a bigger bill every month,
 * a cheaper one is money back every month and a worse door to come home to.
 */
import { useRef, useState } from "react";
import { Home as HomeIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import {
  buildingsFor,
  districtOfPlace,
  getDistrict,
  getPlace,
  HOME_RESALE_SHARE,
  homePrice,
  housingById,
  housingChoices,
  LIFESTYLE_OPTIONS,
  lifestyleById,
  type Home,
  type MoveVerdict,
} from "@/engine";
import { campaignHome } from "@/features/campaign/home";
import { HomeKind } from "@/features/home/HomeKind";
import { eb } from "@/features/home/homeWords";
import { moveVerdict } from "@/features/campaign/moving";
import { DockTile } from "./hud/DockTile";
import type { useLife } from "./useLife";

type Life = ReturnType<typeof useLife>;

function Label({ children }: { children: React.ReactNode }) {
  return (
    <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
      {children}
    </p>
  );
}

const sameHome = (a: Home, b: Home) => a.housingId === b.housingId && a.placeKey === b.placeKey;

/** Buying is a lot of money, so the button is pressed twice. */
function BuyButton({ price, ...rest }: { price: number; disabled: boolean; onClick: () => void }) {
  const [sure, setSure] = useState(false);
  return (
    <Button
      size="sm"
      variant={sure ? "default" : "outline"}
      disabled={rest.disabled}
      onBlur={() => setSure(false)}
      onClick={() => (sure ? rest.onClick() : setSure(true))}
    >
      {sure ? `Pay ${eb(price)}` : "Buy"}
    </Button>
  );
}

/** What it takes to get in, or why they cannot. */
function Terms({ name, verdict }: { name: string; verdict: MoveVerdict }) {
  const plan = verdict.ok ? verdict.plan : null;
  return (
    <p className="text-xs text-muted-foreground">
      <span className="text-foreground">{name}:</span>{" "}
      {plan
        ? [
            plan.cost > 0 &&
              (plan.buying ? `${eb(plan.cost)}, and no more rent` : `${eb(plan.cost)} deposit`),
            plan.sold > 0 && `your old place sells for ${eb(plan.sold)}`,
            `${eb(plan.perMonthAfter)} a month all in (now ${eb(plan.perMonthBefore)})`,
          ]
            .filter(Boolean)
            .join(" · ")
        : !verdict.ok && verdict.reason}
    </p>
  );
}

export function HomeSheet({
  life,
  trigger = <DockTile icon={<HomeIcon className="size-6" />} label="Home" />,
}: {
  life: Life;
  /** What opens it: the dock's tile, or a button in the room itself. */
  trigger?: React.ReactElement;
}) {
  const bundle = life.bundle;
  const [kind, setKind] = useState<string | null>(null);
  const terms = useRef<HTMLDivElement>(null);
  if (!bundle) return null;

  const home = campaignHome(bundle.campaign, bundle.character);
  const roleId = bundle.character.character.role ?? null;
  const housing = housingById(home.housingId);
  const lifestyle = lifestyleById(home.lifestyleId);
  const place = home.placeKey ? getPlace(home.placeKey) : undefined;
  const district = home.placeKey ? districtOfPlace(home.placeKey) : undefined;
  const choices = housingChoices(roleId);
  const chosen = kind ?? home.housingId;
  const buildings = buildingsFor(chosen);
  const price = homePrice(chosen);
  const at = (placeKey: string, owned: boolean): Home => ({
    housingId: chosen,
    lifestyleId: home.lifestyleId,
    placeKey,
    ...(owned ? { owned: true as const } : {}),
  });
  // They all cost the same, so the terms are said once.
  const example = buildings.find((b) => !sameHome(at(b.key, false), home));
  const stuck = life.moveBusy || bundle.phase !== "life";
  const go = (target: Home) => void life.moveTo(target).catch(() => {});

  return (
    <Sheet>
      <SheetTrigger asChild>{trigger}</SheetTrigger>
      <SheetContent
        side="right"
        className="w-full overflow-y-auto pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:max-w-md"
      >
        <SheetHeader>
          <SheetTitle>Home</SheetTitle>
        </SheetHeader>

        <div className="mt-4 space-y-5">
          <section className="space-y-1">
            <Label>Where you live</Label>
            <p className="text-sm">
              {housing?.name ?? home.housingId}
              {home.owned ? ", all yours," : ""}
              {place ? ` at ${place.name}` : ""}
              {district ? `, ${district.name}` : ""}
            </p>
            <p className="text-sm">
              {lifestyle?.name ?? home.lifestyleId}
              <span className="text-muted-foreground"> — {lifestyle?.entails}</span>
            </p>
          </section>

          <section>
            <Label>Move</Label>
            <p className="mt-1 text-xs text-muted-foreground">
              It takes most of a day. Everything you own comes along in boxes; paint and floors stay
              behind, and so does whatever came with the place.
              {home.owned &&
                ` This place is yours: it sells for ${eb(Math.floor((homePrice(home.housingId) ?? 0) * HOME_RESALE_SHARE))} when you go.`}
            </p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {choices.map((h) => (
                <HomeKind
                  key={h.id}
                  housingId={h.id}
                  buy
                  selected={h.id === chosen}
                  onPick={() => {
                    setKind(h.id);
                    // On a phone what it takes to get in is a long way under the pictures.
                    requestAnimationFrame(() =>
                      terms.current?.scrollIntoView({ block: "center", behavior: "smooth" }),
                    );
                  }}
                />
              ))}
            </div>
            {example && (
              <div className="mt-3 space-y-1" ref={terms}>
                <Terms name="Rent it" verdict={moveVerdict(bundle, at(example.key, false))} />
                {price !== null && (
                  <Terms name="Buy it" verdict={moveVerdict(bundle, at(example.key, true))} />
                )}
              </div>
            )}
            <ul className="mt-2">
              {buildings.map((b) => {
                const rent = at(b.key, false);
                const buy = at(b.key, true);
                const here = sameHome(rent, home);
                const mine = here && home.owned;
                return (
                  <li
                    key={b.key}
                    className="flex items-center gap-2 border-b border-border/50 py-2 last:border-b-0"
                  >
                    <span className="min-w-0 flex-1 text-sm">
                      <span className="block">{b.name}</span>
                      <span className="block text-xs text-muted-foreground">
                        {here
                          ? mine
                            ? "You live here, and it is yours"
                            : "You live here"
                          : getDistrict(b.districtKey)?.name}
                      </span>
                    </span>
                    {!here && (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={stuck || !moveVerdict(bundle, rent).ok}
                        onClick={() => go(rent)}
                      >
                        {housingById(chosen)?.rent ? "Rent" : "Move in"}
                      </Button>
                    )}
                    {price !== null && !mine && (
                      <BuyButton
                        price={price}
                        disabled={stuck || !moveVerdict(bundle, buy).ok}
                        onClick={() => go(buy)}
                      />
                    )}
                  </li>
                );
              })}
            </ul>
          </section>

          <section>
            <Label>What you eat</Label>
            <ul className="mt-1">
              {LIFESTYLE_OPTIONS.filter((l) => l.id !== home.lifestyleId).map((l) => {
                const target = { ...home, lifestyleId: l.id };
                const verdict = moveVerdict(bundle, target);
                return (
                  <li
                    key={l.id}
                    className="flex items-center gap-3 border-b border-border/50 py-2 last:border-b-0"
                  >
                    <span className="min-w-0 flex-1 text-sm">
                      <span className="block">
                        {l.name} · {eb(l.monthlyCost)} a month
                      </span>
                      <span className="block text-xs text-muted-foreground">
                        {verdict.ok
                          ? `${eb(verdict.plan.perMonthAfter)} a month all in (now ${eb(verdict.plan.perMonthBefore)})`
                          : verdict.reason}
                      </span>
                    </span>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={stuck || !verdict.ok}
                      onClick={() => go(target)}
                    >
                      Switch
                    </Button>
                  </li>
                );
              })}
            </ul>
          </section>

          {life.moveError && <p className="text-sm text-destructive">{life.moveError.message}</p>}
        </div>
      </SheetContent>
    </Sheet>
  );
}
